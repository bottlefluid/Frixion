// The Seasonal Pass, Christmas Day's gifts, the Ball Drop's daily popper and New Years (asked 2026-12-21): the server
// half. Everything is decided here: XP, quests, what each level gives, what's inside a gift, and what date it is.
//   POST /api/admin/season { token, action, ... }
//     status                         the pass, your XP and level, quests, gifts or poppers (also starts today's quests,
//                                    and pays finished ones by itself)
//     claim { season, row, level }   one reward: row 'f' (the free row) or 'p' (Seasonal Pass+, needs Frixion Pro or up),
//                                    or row 'e': every endless reward waiting past the last level
//     claim_all { season }           everything you've reached and can have
//     open { kind, n }               opens 1 to 10 of your gifts (kind 'gift', Christmas) or party poppers ('popper')
//     round_start                    starts a round of the catching game; { round }
//     round_end { round, score }     finishes it; good rounds give a gift or popper, a few times
//     pop                            the Ball Drop's one little popper a day
//     welcome                        New Years: the welcome gift, once
//     prize { id }                   August's Prize Counter: buys one prize with your tickets
//     raid_start { n }               September's Air Raids: raid n begins; { plan }
//     raid_end { n, won, hits, rockets, down }   it's over; the first win gives its item
//     haggle { n, how, ask }         November's bargain n: how 'ask' (for so many Orbs), 'leave' (go to the door) or 'take'
//                                    (his offer); { deal }
//     globe { t, k, b, w, on }       December's Your Globe: puts these things into it ({ open: true }: only what you have for it)
//     shake { of }                   shakes somebody's globe on their profile; { shaken: how often it was }
//     present                        Frixion's birthday: opens the present of August 22
//     quiz { i, pick }               the walk through the first year: answers one question
//     owner_look { to }              Owner only: how far someone is in the pass that's on
//     owner_give { to, xp }          Owner only: gives them exactly that much XP
//     fest_owner { username, what, n }  the real Owner only (Dragon Dance's Owner panel): gives lucky envelopes, or resets
//                                    someone's record there
//     test, test_go, test_plus, test_xp, test_gifts, test_quests, test_stop, month, log     the Owner's test (see below)
//   GET /api/admin/season-items?m=2027-02   what a month adds (its items, effects and theme backgrounds), only once that
//                                    month has begun (404 before that). Without m: January's, for pages from before that
//   GET /api/admin/season-log        the Update Log's entries for the passes that have come out so far, newest first (the
//                                    user, 2026-12-28: a new pass is in the Update Log on the day it arrives)
// One document per player holds it all: referralCodes/season_<username>, which only the server can read or write (that
// table has no access for players at all, so this needed no new SQL):
//   { s: { <season>: { xp, f: [levels], p: [levels], e } },     XP from quests and gifts, and what's been claimed (e: how
//                                                               many endless rewards)
//     d / w: { k, b, q: [ids], done: [ids] },                   today's and this week's quests: b is where you started
//     c, ca,                                                    your counters at the last call, and when that was
//     x / y / h: { b, n, o, q, g, r, ... },                     Christmas Day / New Years / Easter: n earned, o opened
//     p,                                                        the last day the Ball Drop's popper was popped
//     bd }                                                      Frixion's birthday (frixion-birthday.js)
//   What a month's own part keeps (everyone's goal, hidden path, Golden Hour, choose 1 of 3): frixion-season-extra.js
// XP from games is counted by the Orbs route itself (earn in [[path]].js, gameXpFields here) on orbDays/<username>, in a
// write it already makes. Quests only use numbers the server or the database keep honest: never messages sent or
// anything else a player's own page can write, and nothing from the Casino.
import { MONTHLY_ITEMS, MONTHLY_LOG } from './frixion-monthly-items.js';
import { eventAt, limitedItemById, CHRISTMAS_AT, CHRISTMAS_DAY_END, NEW_YEAR_AT, EVENTS, hash32, rng } from '../../holiday-data.js';
import { SHIFTS_A_DAY } from '../../jobs/rules.js';
import { JANUARY, POPPERS, NEWYEAR_ITEMS } from './frixion-newyears.js';
import { FEBRUARY, LUNAR_PACK } from './frixion-lunar.js';
import { MARCH, OVERGROWN_PACK } from './frixion-overgrown.js';
import { APRIL, MEADOW_PACK } from './frixion-meadow.js';
import { MAY, HEIST_PACK } from './frixion-heist.js';
import { JUNE, SAND_PACK } from './frixion-sandcastle.js';
import { JULY, HORIZON_PACK } from './frixion-horizon.js';
import { AUGUST, ANNIVERSARY_PACK } from './frixion-anniversary.js';
import { SEPTEMBER, HQ_PACK } from './frixion-hq.js';
import { OCTOBER, MANOR_PACK } from './frixion-manor.js';
import { NOVEMBER, NOOB_PACK } from './frixion-noob.js';
import { DECEMBER27, GLOBE_PACK } from './frixion-globe.js';
import { BIRTHDAY, BIRTHDAY_ITEMS, PRESENT, STOPS, QUESTIONS, QUIZ_ORBS, QUIZ_WAIT, WALK_REWARDS, isPresentDay, birthdayOn, birthdayDoc, questionFor, stopDone, stopsDone, waitFor } from './frixion-birthday.js';
import { EASTER, EASTER_ITEMS, EGGS, READY } from './frixion-easter.js';
import { LUNARFEST, LUNARFEST_ITEMS, LUCKY, OPEN, RIDDLE_DAYS, animalsOut, riddleDay, riddlesOf } from './frixion-lunarfest.js';
import { extraReward, extraItems, keptExtras, extraView, allPath, goalTotal, goalsReady, goldenAt, goldenMult, chooseLevels, leftAt, pathLevel, puzzleOf, solves, digsLeft, digUp, closedSquares, growTo, ticketsLeft, prizesLeft, closeCounter, raidPlan, raidCount, raidFair, MOST, dealsOpen, bargain, closeDeals, globeFrom, shakeGlobe, globeLook, globeView } from './frixion-season-extra.js';

const DAY = 86400000, HOUR = 3600000;
// The season clock. SEASON_SHIFT_MS only exists on the local test server (to see January in December).
export const seasonNow = env => Date.now() + (Number(env && env.SEASON_SHIFT_MS) || 0);
export const seasonPath = name => `referralCodes/season_${name}`;

// ---------- The Owner's test ----------
// (the user, 2026-12-28: "I need a way to test these events and battlepasses".) The Owner picks a date in the Owner Panel,
// and from then on the pass, the events and Your 2026 show THEM that date, on every device they're signed in on. Everyone
// else sees nothing of it. What happens in a test is kept in referralCodes/seasontest_<username>, which is deleted when it
// ends: { on, at, set, plus, doc, items, hol, t }. Nothing is really given, paid or taken, and the real pass isn't touched.
// Only the name in OWNER_USERNAME is ever asked about, so this costs nobody else a read.
export const testPath = name => `referralCodes/seasontest_${name}`;
export async function testOf(env, name, deps) {
  if (!deps.isRoot || !deps.isRoot(env, name)) return null;
  const [d] = await deps.fsGetMany(env, [testPath(name)]);
  return testIn(d);
}
const testIn = d => (d && d.data && d.data.on === true ? { data: d.data, updateTime: d.updateTime, now: num(d.data.at) + Math.max(0, Date.now() - num(d.data.set)) } : null);
// Someone's profile as it is in their test: with the test's items, deals and upgrades, and nothing on its way
export function testUser(u, T) {
  const n = { ...u, holiday: obj(T.data.hol), deliveries: [] };
  for (const id of Array.isArray(T.data.items) ? T.data.items : []) { const f = fieldOf(id); if (f && !listOf(n, f).includes(id)) n[f] = [...listOf(n, f), id]; }
  return n;
}
// Saves a test: false when something else changed it first
export const saveTest = (env, name, T, change, deps) => deps.fsCommit(env, [deps.setDocWrite(env, testPath(name), { ...T.data, ...change }, { updateTime: T.updateTime })]);
// Orbs from games count in a test too, from the moment its day begins: got is what came in since then, and its XP is added
// to the test's pass. t: { k: the test's day, n: the Orbs from games before it, x: the XP already added }
function testDay(T, day, now) {
  const tot = num(day && day.tot), k = dayKey(now), old = obj(T.data.t), t = old.k === k && num(old.n) <= tot ? { ...old } : { k, n: tot, x: 0 };
  const got = tot - num(t.n), more = gameXpBase(got) - num(t.x);     // (what a Golden Hour adds comes with addXp)
  t.x = gameXpBase(got);
  return { t, more: Math.max(0, more), day: { day: k, got, tot } };
}

// ---------- The passes ----------
// Every pass has to be finishable in its own month with any Frixion subscription, also the ones without an XP boost (the
// user, 2026-12-21: "Make sure every battlepass has that"). grow: [XP, levels] sets how fast the levels get longer, and
// t-season.mjs fails when a pass asks for more than games and the quests that are always there can give.
// end: the title everyone gets for finishing the pass (claimed as one level past the last, on the free row).
const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
const DECEMBER = {
  id: '2026-12', name: 'A Frixion Christmas', month: 'December', theme: 'christmas', from: Date.UTC(2026, 11, 1, 5), until: NEW_YEAR_AT,
  levels: 50, boost: 2, boostWhy: 'This pass started late, so all XP is doubled.', blurb: 'Christmas items, only available until New Years.',
  free: {
    5: 'lim_d_bd_mitten', 10: 'lim_d_dc_snowcrown', 17: 'lim_d_np_cocoa', 25: 'lim_d_bn_toytrain', 33: 'lim_d_np_pines',
    42: 'lim_d_pf_peppermint', 50: 'lim_d_th_northpole',
  },
  plus: {
    0: 'lim_d_dc_goldantlers', 10: 'lim_d_pe_ornaments', 15: 'lim_d_bd_goldbell', 25: 'lim_d_pf_northstar', 30: 'lim_d_th_silverbells',
    36: 'lim_d_bn_route', 43: 'lim_d_mk_nutcracker', 50: 'lim_d_pe_tree',
  },
  end: 'lim_d_ti_nutcracker', grow: [15, 5],
  gubbyFree: { 8: S, 21: S, 29: S, 38: M, 46: M },
  gubbyPlus: { 5: S, 13: S, 21: S, 28: M, 34: M, 40: M, 47: L },
};
// (look: the files with how the page looks that month, when season-view.js doesn't have it itself)
export const SEASONS = [DECEMBER, JANUARY, FEBRUARY, MARCH, APRIL, MAY, JUNE, JULY, AUGUST, SEPTEMBER, OCTOBER, NOVEMBER, DECEMBER27];
export const seasonAt = now => SEASONS.find(s => now >= s.from && now < s.until) || null;
const seasonById = id => SEASONS.find(s => s.id === id) || null;
const CLAIM_AFTER = 7 * DAY;     // rewards you reached can still be claimed for a week after a pass ends
export const MILESTONES = [10, 25, 50, 75, 100];
const PLUS_RANK = 3;             // Frixion Pro
const XP_MULT = { ultra: 1.5, max: 2 };

// Past the last level it never ends (the user, 2026-12-21, about Nitro Type's season: "you can just infinetly get orbs"):
// every ENDLESS.xp more is ENDLESS.orbs again, the same for everyone.
export const ENDLESS = { xp: 250, orbs: 2500 };

// XP for one level: 50 each for the first five, 100 for the next five, then a little more every few levels (grow: how much
// more, after how many levels, and what stands in for the 100 when a pass has very many levels)
export const xpNeed = (lv, season) => { const [more, every, base = 100] = season.grow; return lv <= 5 ? 50 : lv <= 10 ? base : base + more * Math.ceil((lv - 10) / every); };
export function levelOf(xp, season) {
  const max = season.levels, need = lv => xpNeed(lv, season);
  let level = 0, into = Math.floor(Math.max(0, Number(xp) || 0) + 1e-6);
  while (level < max && into >= need(level + 1)) { into -= need(level + 1); level++; }
  if (level < max) return { level, into, need: need(level + 1), endless: 0 };
  return { level, into: into % ENDLESS.xp, need: ENDLESS.xp, endless: Math.floor(into / ENDLESS.xp) };
}
// How far up the free row someone can claim: the title at the end is one past the last level
const reachOf = (season, level) => (season.end && level >= season.levels ? season.levels + 1 : level);
const to50 = n => Math.round(n / 50) * 50;
// What a level gives on a row: { t: 'item', id } | { t: 'pick', ids } (one of them) | { t: 'gubby', units } | { t: 'orbs', n }, or null (level 0, free row)
export function rewardOf(season, row, level) {
  if (row === 'g' || row === 'h') return extraReward(season, row, level);
  const items = row === 'p' ? season.plus : season.free, gubby = row === 'p' ? season.gubbyPlus : season.gubbyFree;
  if (row !== 'p' && season.end && level === season.levels + 1) return { t: 'item', id: season.end };
  if (!Number.isInteger(level) || level < 0 || level > season.levels) return null;
  if (row !== 'p' && season.choose && season.choose[level]) return { t: 'pick', ids: season.choose[level] };
  if (items[level]) return { t: 'item', id: items[level] };
  if (level === 0) return null;
  if (gubby[level]) return { t: 'gubby', units: gubby[level] };
  return { t: 'orbs', n: to50(row === 'p' ? 900 + level * 70 : 300 + level * 28) };
}

// ---------- XP from games (called by earn, which saves these with the day's Orbs) ----------
const XP_PER_ORBS = 20, GAME_XP_DAY = 300;
const gameXpBase = got => Math.min(GAME_XP_DAY, Math.floor(Math.max(0, got) / XP_PER_ORBS));
const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
export const planMult = plan => (plan && XP_MULT[plan.id]) || 1;
export function gameXpFields(prev, { got, add, plan, now }) {
  const p = prev || {}, s = seasonAt(now), out = { tot: num(p.tot) + add };
  if (p.sk) { out.sk = p.sk; out.sx = num(p.sx); }
  if (p.pk) { out.pk = p.pk; out.px = num(p.px); }
  if (!s) return { fields: out, xp: 0 };
  const xp = (gameXpBase(got + add) - gameXpBase(got)) * s.boost * planMult(plan) * goldenMult(s, now);
  if (out.sk !== s.id) { if (out.sk) { out.pk = out.sk; out.px = out.sx; } out.sk = s.id; out.sx = 0; }
  out.sx += xp;
  return { fields: out, xp };
}
const gameXpOf = (day, id) => (day ? (day.sk === id ? num(day.sx) : day.pk === id ? num(day.px) : 0) : 0);

// ---------- Counters ----------
// (every list a Shop item can end up in. An item counts when it's there: one still on its way could be cancelled again)
export const OWNED = ['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedBadges', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedFonts', 'ownedAvatar'];
const NOT_BOUGHT = /^lim_[dgjceloahrvbtwyx]_/;      // (pass, gift and popper items don't count as something new from the Shop)
const MINED_PER_MINUTE = 306113 * 60;
const listOf = (u, f) => (u && Array.isArray(u[f]) ? u[f] : []);
// (job, rng and game: the saves of Jobs, Overcontrol RNG and the month's 3D game, when they're this sign-in's. Rolls are
// handed out for 3 minutes at a time and count once those are used. had: the ones from before they were counted)
export function countersOf({ u, day, gu, eggs, job, rng, game }) {
  let items = 0;
  for (const f of OWNED) for (const id of new Set(listOf(u, f))) if (!NOT_BOUGHT.test(id)) items++;   // (each once: a list may name one twice)
  return {
    tot: num(day && day.tot), min: num(u.stats && u.stats.gameMinutes), chess: num(u.chess && u.chess.games), wins: num(u.chess && u.chess.wins),
    gifts: num(u.buffs && u.buffs.gifts), items, mined: Math.floor(num(gu && gu.totalMinedUnits) / MINED_PER_MINUTE), eggs: Array.isArray(eggs && eggs.found) ? eggs.found.length : 0,
    shifts: Object.values(obj(job && job.exp)).reduce((a, n) => a + num(n), 0), rolls: Math.max(0, num(rng && rng.rolls) - num(rng && rng.had)), ...(game ? { [game.id]: num(game.n) } : {}),
  };
}

// ---------- Quests ----------
// c: a counter, since the day or week began. today: Orbs from games today. deals: event deals used today.
// Nothing here is done on the side, not even by opening Frixion (the user, 2027-01-01: "make the passes a bit harder so
// that you actually have to go out of your way to get them [...] I'm talking about the quests"). A quest that gets
// another goal needs another id: whoever still has one that isn't in these lists gets today's new ones right away.
const DAILY = {
  orbs25: { text: 'Earn 2,500 Orbs from games', need: 2500, xp: 90, today: true },
  min40: { text: 'Play games for 40 minutes', need: 40, xp: 100, c: 'min' },
  orbs60: { text: 'Earn 6,000 Orbs from games', need: 6000, xp: 120, today: true },
  win1: { text: 'Win an online chess game', need: 1, xp: 120, c: 'wins' },
  item3: { text: 'Get 3 new items from the Shop', need: 3, xp: 90, c: 'items' },
  gift2: { text: 'Gift people 2 items from the Shop', need: 2, xp: 120, c: 'gifts' },
  mine20: { text: 'Mine GubbyCoin for 20 minutes', need: 20, xp: 90, c: 'mined' },
  shift2: { text: 'Get paid for 2 shifts at your job', need: 2, xp: 110, c: 'shifts' },
  roll400: { text: 'Roll 400 times in Overcontrol RNG', need: 400, xp: 110, c: 'rolls' },
  deal2: { text: 'Use 2 event deals', need: 2, xp: 100, deals: true },
};
const WEEKLY = {
  orbs20k: { text: 'Earn 20,000 Orbs from games', need: 20000, xp: 200, c: 'tot' },
  min240: { text: 'Play games for 4 hours', need: 240, xp: 200, c: 'min' },
  chess5: { text: 'Finish 5 online chess games', need: 5, xp: 220, c: 'chess' },
  win3: { text: 'Win 3 online chess games', need: 3, xp: 240, c: 'wins' },
  item10: { text: 'Get 10 new items from the Shop', need: 10, xp: 200, c: 'items' },
  gift5: { text: 'Gift people 5 items from the Shop', need: 5, xp: 220, c: 'gifts' },
  mine120: { text: 'Mine GubbyCoin for 2 hours', need: 120, xp: 200, c: 'mined' },
  egg2: { text: 'Find 2 easter eggs', need: 2, xp: 250, c: 'eggs' },
  shift6: { text: 'Get paid for 6 shifts at your job', need: 6, xp: 200, c: 'shifts' },
  roll2500: { text: 'Roll 2,500 times in Overcontrol RNG', need: 2500, xp: 220, c: 'rolls' },
  // one in the month's own 3D game, while it's open
  freeze10: { text: 'Survive 10 nights in The Long Freeze', need: 10, xp: 250, c: 'freeze' },
  cruise8: { text: 'Survive 8 days on The Jade Empress', need: 8, xp: 250, c: 'cruise' },
  heist5: { text: 'Finish 5 break-ins in Ten Vaults', need: 5, xp: 250, c: 'heist' },
  space150: { text: 'Shoot down 150 aliens in Last Orbit', need: 150, xp: 250, c: 'space' },
  air60: { text: 'Shoot down 60 planes in Squadron', need: 60, xp: 250, c: 'air' },
};
// Which month has such a game: [its quest, its id in frixion-monthly.js, what its save counts there]. The other months'
// games can be played to their end, so a quest in them might not be possible any more.
const MONTH_GAME = { '2027-01': ['freeze10', 'freeze', 'total'], '2027-02': ['cruise8', 'cruise', 'total'], '2027-05': ['heist5', 'heist', 'jobs'], '2027-07': ['space150', 'space', 'kills'], '2027-09': ['air60', 'air', 'kills'] };
const monthGame = now => { const s = seasonAt(now); return (s && MONTH_GAME[s.id]) || null; };
const monthGamePath = (now, name) => { const g = monthGame(now); return g && `referralCodes/mg_${g[1]}_${name}`; };
const dayKey = now => new Date(now).toISOString().slice(0, 10);
const dayStart = now => Math.floor(now / DAY) * DAY;
const weekStart = now => dayStart(now) - ((new Date(now).getUTCDay() + 6) % 7) * DAY;
// ---------- Only quests this player can do ----------
// (the user, 2027-01-01: "Make it so theres a feature where all the quests are doable. example: if you have all the easter
// eggs you would not get an easter egg quest. or if you own all the shop items"). can: what's left for them, made in go():
//   orbs (what they have), earn and cap (Orbs games can still pay today, and on a whole day), items (the cheapest in the
//   Shop they don't own), gifts (wishlist items of other people; null: not known) and deals: each { prices, coming: on
//   their way }, eggs { left, all, coming } (left: without the very hard ones), job, shifts (left today)
// roomFor: how much more of something they can still get. days: whole days left after today
function roomFor(c, can, days) {
  if (c === 'items' || c === 'gifts' || c === 'deals') return can[c] ? can[c].prices.length + can[c].coming : Infinity;
  if (c === 'eggs') return can.eggs.all + can.eggs.coming;
  if (c === 'shifts') return (can.job || days > 0 ? can.shifts : 0) + SHIFTS_A_DAY * days;
  if (c === 'tot') return can.earn + can.cap * days;
  return Infinity;
}
const counterOf = q => (q.deals ? 'deals' : q.today ? '' : q.c);
const stillPossible = (q, have, can, days) => !can || have + roomFor(counterOf(q), can, days) >= q.need;
// Handed out only with a little room: what has to be bought costs no more than they have and the Orbs quest next to it
// brings, one shift may go wrong, and no egg is a very hard one
function canGive(q, can, days, brings) {
  const c = counterOf(q);
  if (!can) return true;
  if (c === 'items' || c === 'gifts' || c === 'deals') return !!can[c] && can[c].prices.length >= q.need && can[c].prices.slice(0, q.need).reduce((t, n) => t + n, 0) <= can.orbs + brings;
  if (c === 'eggs') return can.eggs.left >= q.need;
  return roomFor(c, can, days) >= q.need + (c === 'shifts' ? 1 : 0);
}
// Everyone gets the same quests, in an order made from the date. Whoever can't do one gets the next in that order
const dealsOn = t => { const e = eventAt(t); return !!e && e.deals.length > 0; };   // (asked for the whole day: a deal quest nobody could finish isn't one)
function shuffled(seed, pool) {
  const R = rng(hash32('season|' + seed)), left = pool.slice(), out = [];
  while (left.length) out.push(left.splice(Math.floor(R() * left.length), 1)[0]);
  return out;
}
// (the month's game: only while it's open, and not in a week it closes in)
const questSet = {
  d: { defs: DAILY, brings: 2500, days: () => 0, fixed: () => ['orbs25', 'min40'], n: () => 3, seed: dayKey,
    pool: now => ['orbs60', 'win1', 'item3', 'gift2', 'mine20', 'shift2', 'roll400', ...(dealsOn(dayStart(now)) && dealsOn(dayStart(now) + DAY - 1) ? ['deal2'] : [])] },
  w: { defs: WEEKLY, brings: 20000, days: now => Math.round((weekStart(now) + 6 * DAY - dayStart(now)) / DAY), fixed: now => ['orbs20k', 'min240', ...monthQuest(now)], n: now => 3 - monthQuest(now).length, seed: now => dayKey(weekStart(now)),
    pool: () => ['chess5', 'win3', 'item10', 'gift5', 'mine120', 'shift6', 'roll2500', 'egg2'] },
};
const monthQuest = now => { const g = monthGame(now); return g && seasonAt(weekStart(now) + 7 * DAY - 1) === seasonAt(now) ? [g[0]] : []; };
const spareQuests = (k, now, can, has = []) => { const s = questSet[k]; return shuffled(s.seed(now), s.pool(now)).filter(id => !has.includes(id) && canGive(s.defs[id], can, s.days(now), s.brings)); };
const newQuests = (k, now, can) => [...questSet[k].fixed(now), ...spareQuests(k, now, can).slice(0, questSet[k].n(now))];
// An event's quests are the same for everybody, so one that can't be done any more (everything owned, nobody wishes for
// anything, too few days left) turns into the first of these that can. Its reward stays
const STAND_INS = {
  roll: { text: 'Roll 1,000 times in Overcontrol RNG', need: 1000, c: 'rolls' },
  wins: { text: 'Win 3 online chess games', need: 3, c: 'wins' },
  eggs: { text: 'Find 2 easter eggs', need: 2, c: 'eggs' },
  shift: { text: 'Get paid for 4 shifts at your job', need: 4, c: 'shifts' },
  mine: { text: 'Mine GubbyCoin for 90 minutes', need: 90, c: 'mined' },
};
const boxQuest = (q, x) => { const s = STAND_INS[obj(obj(x).alt)[q.id]]; return s ? { id: q.id, gives: q.gives, orbs: q.orbs, ...s } : q; };
function boxPossible(box, q, x, have, can, now) {
  const days = Math.max(0, Math.round((dayStart(box.earnUntil - 1) - dayStart(now)) / DAY));
  if (q.own === 'days') return have + days >= q.need;
  if (q.own === 'ft') return have + box.hunt.perDay * (days + 1) - (x.fd || []).length >= q.need;
  if (q.own === 'rl') return have + riddlesLeft(now, x.rd) >= q.need;
  if (q.per) return have + Math.max(0, num(x.n) - num(x.o)) + q.per * (days + 1) >= q.need;
  return !q.c || stillPossible(q, have, can, days);
}
// (3 lantern riddles a day, each with one answer)
const riddlesLeft = (now, answered) => { const d = riddleDay(now), all = now < LUNARFEST.stalls.riddles ? RIDDLE_DAYS : d < 0 ? 0 : RIDDLE_DAYS - d; return Math.max(0, all * 3 - (d < 0 ? 0 : Object.keys(obj(answered)).length)); };

// ---------- Christmas Day ----------
const GIFTS = {
  id: 'x', kind: 'gift', earnFrom: CHRISTMAS_AT, earnUntil: CHRISTMAS_DAY_END, openUntil: EVENTS.find(e => e.id === 'newyears').endsAt,
  daily: false, free: 0, games: { per: 1000, max: 5 }, round: { game: 'gifts', max: 4, tiers: [[8, 1], [20, 2]] },
  every: 3, itemChance: 0.1,
  items: ['lim_g_th_morning', 'lim_g_bn_undertree', 'lim_g_np_tissue', 'lim_g_pf_goldbow', 'lim_g_pe_gifts', 'lim_g_dc_bow', 'lim_g_mk_reindeer', 'lim_g_bd_ornament'],
  table: [[26, { orbs: 500 }], [26, { orbs: 1000 }], [16, { orbs: 2000 }], [6, { orbs: 5000 }], [20, { xp: 60 }], [6, { units: S }]],
  quests: [
    { id: 'hello', text: 'Open Frixion on Christmas Day', need: 1, own: 'days', gives: 2 },
    { id: 'min', text: 'Play games for 30 minutes', need: 30, c: 'min', gives: 2 },
    { id: 'gift', text: 'Gift someone an item from the Shop', need: 1, c: 'gifts', gives: 2 },
    { id: 'chess', text: 'Finish an online chess game', need: 1, c: 'chess', gives: 1 },
    { id: 'shop', text: 'Get a new item from the Shop', need: 1, c: 'items', gives: 1 },
    { id: 'pass', text: 'Claim a Seasonal Pass reward', need: 1, own: 'claims', gives: 1 },
  ],
};
const BOXES = [GIFTS, POPPERS, ...(OPEN ? [LUCKY] : []), ...(READY ? [EGGS] : [])];
const boxAt = now => BOXES.find(b => now >= b.earnFrom && now < b.earnUntil) || null;
const ROUND_MS = 30000;          // one round of the catching game
// The game a round is played in: an event has one (round), or several, each with its own time and daily limit (rounds)
const gameOf = (box, id) => (box.rounds ? (Object.hasOwn(box.rounds, id) ? box.rounds[id] : null) : { ms: ROUND_MS, ...box.round });
// The hidden eggs: every player has their own places each day, picked from their name and the date. The page gets only a
// code for each one and compares it with the places it knows. (Reading the codes early gains nothing: there are only as
// many eggs a day as anyone can find by looking.)
const spotKey = (name, day, place) => hash32(`egg|${name}|${day}|${place}`).toString(36);
export function spotsOf(hunt, name, now) {
  const day = dayKey(now), R = rng(hash32(`hunt|${name}|${day}`)), left = hunt.places.slice(), out = [];
  while (out.length < hunt.perDay && left.length) { const [id, hint] = left.splice(Math.floor(R() * left.length), 1)[0]; out.push({ id, hint, key: spotKey(name, day, id) }); }
  return out;
}
// Which of the 24 eggs each of them is, for one day: the first two are ones you don't have yet, as long as there are any
function dayKinds(hunt, have) {
  const left = hunt.kinds.map((_, i) => i).filter(i => !have.includes(i)), any = () => Math.floor(roll() * hunt.kinds.length);
  return Array.from({ length: hunt.perDay }, (_, i) => (i < 2 && left.length ? left.splice(Math.floor(roll() * left.length), 1)[0] : any()));
}

// ---------- A player's document ----------
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const ints = v => (Array.isArray(v) ? v.filter(n => Number.isInteger(n) && n >= 0) : []);
function normDoc(raw) {
  const r = obj(raw), s = {};
  for (const [k, v] of Object.entries(obj(r.s))) s[k] = { xp: num(obj(v).xp), f: ints(obj(v).f), p: ints(obj(v).p), e: Math.floor(num(obj(v).e)), ...keptExtras(obj(v)) };
  return { ...r, s, d: obj(r.d), w: obj(r.w) };
}
const seasonState = (doc, id) => doc.s[id] || (doc.s[id] = { xp: 0, f: [], p: [], e: 0 });
// What a pass leaves on a profile for good: December 2027's globe. It comes with the server's answer when somebody opens that
// profile (profile_check in frixion-hack.js, which reads the document at keepPath along with the rest), yours with every status
const KEEPS = () => SEASONS.find(s => s.globe);
export const keepPath = (env, name) => (seasonNow(env) >= KEEPS().from ? seasonPath(name) : null);
export const keepOf = (raw, own) => { const s = KEEPS(), gl = (normDoc(raw).s[s.id] || {}).gl; return gl && (own || gl.on) ? globeLook(s, gl) : null; };
// (Yearly Overviews show the December pass: frixion-recap.js)
export const passLevelOf = (raw, day, id) => { const s = seasonById(id); return s ? levelOf(totalXp(normDoc(raw), id, day), s).level : 0; };
const totalXp = (doc, id, day) => num(doc.s[id] && doc.s[id].xp) + gameXpOf(day, id);

// Brings a player's document up to now: today's and this week's quests, finished ones paid, gifts and poppers earned.
// ctx: { now, u, day, gu, eggs, plan, can }. -> { doc, news: [{ text, xp?, gives?, kind?, orbs? }], orbs, items }
export function advance(raw, ctx) {
  const { now, u, day, plan, can } = ctx, doc = normDoc(raw), cur = countersOf(ctx), news = [], season = seasonAt(now), out = { doc, news, orbs: 0, items: [] };
  const today = dayKey(now), got = day && day.day === today ? num(day.got) : 0;
  const mult = (season ? season.boost : 1) * planMult(plan) * goldenMult(season, now), golden = goldenAt(season, now);
  if (golden && golden.on) { const st = seasonState(doc, season.id); if (!st.gh || st.gk !== golden.i) { st.gh = num(st.gh) + 1; st.gk = golden.i; } }     // (you were there for it)
  const addXp = base => { if (!season) return 0; const x = base * mult, st = seasonState(doc, season.id); st.xp = Math.min(XP_MOST, st.xp + x); return x; };
  out.addXp = addXp;
  // (what you did since the last call still counts for the new day, unless that was long ago)
  const from = doc.c && now - num(doc.ca) < 36 * HOUR ? doc.c : cur;
  if (doc.d.k !== today) doc.d = { k: today, b: from, q: newQuests('d', now, can), done: [] };
  const week = dayKey(weekStart(now)), old = (set, defs) => set.q.some(id => !defs[id]);
  if (doc.w.k !== week) doc.w = { k: week, b: from, q: newQuests('w', now, can), done: [] };
  // (quests that were replaced since: the new ones, and what you did since the day or week began counts for them)
  if (old(doc.d, DAILY)) doc.d = { ...doc.d, q: newQuests('d', now, can), done: [] };
  if (old(doc.w, WEEKLY)) doc.w = { ...doc.w, q: newQuests('w', now, can), done: [] };
  // (something that wasn't counted when the day or week began counts from now on)
  for (const set of [doc.d, doc.w]) set.b = { ...cur, ...obj(set.b) };
  const coming = new Set(listOf(u, 'deliveries').map(e => obj(e).deal));   // (a deal still on its way could be cancelled again)
  const dealUses = () => Object.entries(obj(obj(u.holiday).uses)).filter(([id, at]) => Number(at) >= dayStart(now) && !coming.has(id)).length;
  const since = (b, c) => Math.max(0, cur[c] - num(obj(b)[c]));
  const value = (q, b) => (q.today ? got : q.deals ? dealUses() : q.c ? since(b, q.c) : 1);
  for (const [k, set, defs] of [['d', doc.d, DAILY], ['w', doc.w, WEEKLY]]) {
    // (one that can't be done any more, for instance because they bought everything since: another one. What they did since
    // the day or week began counts for it)
    set.q = set.q.slice();
    set.q.forEach((id, i) => {
      if (set.done.includes(id) || stillPossible(defs[id], value(defs[id], set.b), can, questSet[k].days(now))) return;
      const [next] = spareQuests(k, now, can, set.q);
      if (next) set.q[i] = next;
    });
    set.have = {};
    for (const id of set.q) {
      const q = defs[id];
      if (!q) continue;
      const v = Math.min(q.need, value(q, set.b));
      set.have[id] = set.done.includes(id) ? q.need : v;
      if (v >= q.need && !set.done.includes(id)) { set.done.push(id); news.push({ text: q.text, xp: addXp(q.xp) }); }
    }
  }
  const box = boxAt(now);
  if (box) {
    const x = doc[box.id] = { n: 0, o: 0, q: [], g: 0, r: 0, days: 0, claims: 0, b: cur, ...obj(doc[box.id]) };
    if (x.dk !== today) { if (box.daily || !x.dk) x.days++; x.dk = today; if (box.daily) { x.g = 0; x.r = 0; x.gd = {}; if (box.hunt) { x.fd = []; x.tk = dayKinds(box.hunt, x.kd || []); } x.n += box.free; if (box.free) news.push({ text: 'Today\'s party popper', gives: box.free, kind: box.kind }); } }
    // (the riddles change at midnight Eastern, not with the rest of the day: answered ones stay answered until then)
    if (box.stalls && x.rk !== riddleDay(now)) { x.rk = riddleDay(now); x.rd = {}; }
    const fromGames = Math.min(box.games.max, Math.floor((box.daily ? got : since(x.b, 'tot')) / box.games.per));
    if (fromGames > x.g) { news.push({ text: 'Orbs from games', gives: fromGames - x.g, kind: box.kind }); x.n += fromGames - x.g; x.g = fromGames; }
  }
  // Frixion's birthday: whoever is here on August 22 has the present. Left unopened, it opens by itself when the event ends
  if (isPresentDay(now) && !birthdayDoc(doc.bd).on) doc.bd = { ...birthdayDoc(doc.bd), on: 1 };
  if (now >= BIRTHDAY.endsAt && obj(doc.bd).on && !doc.bd.op) { doc.bd = { ...birthdayDoc(doc.bd), op: 1 }; out.orbs += PRESENT.orbs; out.items.push(...PRESENT.items); news.push({ note: `Your birthday present from August 22: a badge, a title and ${PRESENT.orbs.toLocaleString('en-US')} Orbs.` }); }
  if (box) doc[box.id].b = { ...cur, ...obj(doc[box.id].b) };
  doc.c = cur; doc.ca = now;
  boxQuests(out, now, can);
  return out;
}
// The quests of Christmas Day and New Years: marks and pays the ones that are done. Also run after a claim or an opening,
// because those count for a quest themselves. out: { doc, news, orbs, items, addXp }
function boxQuests(out, now, can) {
  const box = boxAt(now), x = box && out.doc[box.id], cur = out.doc.c;
  if (!x) return;
  x.have = {};
  const value = q => Math.min(q.need, q.own ? num(x[q.own]) : Math.max(0, cur[q.c] - num(obj(x.b)[q.c])));
  for (const def of box.quests) {
    // (not on Christmas Day: a stand-in is too much for one day)
    let q = boxQuest(def, x);
    if (can && box !== GIFTS && !x.q.includes(q.id) && !boxPossible(box, q, x, value(q), can, now)) {
      const days = Math.max(0, Math.round((dayStart(box.earnUntil - 1) - dayStart(now)) / DAY)), taken = Object.values(obj(x.alt));
      const next = Object.keys(STAND_INS).find(id => !taken.includes(id) && canGive(STAND_INS[id], can, days, 0));
      if (next) { x.alt = { ...obj(x.alt), [q.id]: next }; q = boxQuest(def, x); }
    }
    const v = value(q);
    x.have[q.id] = x.q.includes(q.id) ? q.need : v;
    if (v < q.need || x.q.includes(q.id)) continue;
    x.q.push(q.id); x.n += q.gives;
    const orbs = q.orbs || 0;
    out.orbs += orbs;
    out.news.push({ text: q.text, gives: q.gives, kind: box.kind, ...(orbs ? { orbs } : {}), ...(box.questXp ? { xp: out.addXp(box.questXp) } : {}) });
  }
  if (box.allDone && x.q.length >= box.quests.length && !x.all) { x.all = true; out.items.push(box.allDone); out.news.push({ text: box.allText || 'Every resolution kept', item: box.allDone }); }
}
// what in the document is worth a write (the counters alone are, once they've changed)
const gist = d => JSON.stringify([d && d.s, d && d.d && [d.d.k, d.d.q, d.d.done], d && d.w && [d.w.k, d.w.q, d.w.done], d && d.x, d && d.y, d && d.h, d && d.n, d && d.c, d && d.p, d && d.bd]);

// ---------- What only the server has until its month begins ----------
// items, fx (a file with their drawn effects), css with anims (moving theme backgrounds the page doesn't have), and event
// (an event that begins with that month's pass)
export const PACKS = { '2027-01': { items: [...NEWYEAR_ITEMS, ...MONTHLY_ITEMS['2027-01']], fx: './season-fx-2.js?v=1' }, '2027-02': OPEN ? { ...LUNAR_PACK, fx: './season-fx-8.js?v=1', items: [...LUNAR_PACK.items, ...LUNARFEST_ITEMS, ...MONTHLY_ITEMS['2027-02']], event: LUNARFEST } : LUNAR_PACK, '2027-03': { ...OVERGROWN_PACK, items: [...OVERGROWN_PACK.items, ...MONTHLY_ITEMS['2027-03']] }, '2027-04': READY ? { ...MEADOW_PACK, items: [...MEADOW_PACK.items, ...EASTER_ITEMS, ...MONTHLY_ITEMS['2027-04']], event: EASTER } : MEADOW_PACK, '2027-05': { ...HEIST_PACK, items: [...HEIST_PACK.items, ...MONTHLY_ITEMS['2027-05']] }, '2027-06': { ...SAND_PACK, items: [...SAND_PACK.items, ...MONTHLY_ITEMS['2027-06']] }, '2027-07': { ...HORIZON_PACK, items: [...HORIZON_PACK.items, ...MONTHLY_ITEMS['2027-07']] }, '2027-08': { ...ANNIVERSARY_PACK, items: [...ANNIVERSARY_PACK.items, ...MONTHLY_ITEMS['2027-08']] }, '2027-09': HQ_PACK, '2027-10': MANOR_PACK, '2027-11': NOOB_PACK, '2027-12': GLOBE_PACK, '2027-08-22': { items: BIRTHDAY_ITEMS, event: BIRTHDAY } };
// What the Owner can test: every pass and event there is, with its dates
const TEST_PLAN = { id: 'pro', name: 'Frixion Pro', rank: PLUS_RANK }, TEST_FROM = DECEMBER.from, TEST_TO = Date.UTC(2028, 0, 1, 5);
const testList = T => ({
  ok: true, on: !!T, now: T ? T.now : 0,
  passes: SEASONS.map(s => ({ id: s.id, name: s.name, month: s.month, levels: s.levels, from: s.from, until: s.until })),
  events: [...EVENTS.map(e => ({ id: e.id, name: e.name, from: Math.max(e.from, TEST_FROM), until: e.endsAt })), { id: 'gifts', name: 'Christmas Day', from: CHRISTMAS_AT, until: CHRISTMAS_DAY_END }].sort((a, b) => a.from - b.from),
});
// (LATE: a pack that comes later than its month's pass, so that nothing of it shows before its own day)
const LATE = { '2027-08-22': BIRTHDAY.from };
const monthsOut = now => [...SEASONS.filter(s => PACKS[s.id] && now >= s.from).map(s => s.id), ...Object.keys(LATE).filter(id => now >= LATE[id])];

// ---------- What the page sees ----------
const gubbyText = units => (units / 1e16).toFixed(8).replace(/0+$/, '');
const shown = r => (!r ? null : r.t === 'gubby' ? { t: 'gubby', n: gubbyText(r.units) } : r.t === 'item' ? { t: 'item', cat: (limitedItemById(r.id) || {}).cat, id: r.id } : r.t === 'pick' ? { t: 'pick', of: r.ids.map(id => shown({ t: 'item', id })) } : r);
function readyLevels(season, st, level, plus, all) {
  const out = goalsReady(season, st, level, all).map(n => ['g', n]);
  for (let lv = 0; lv <= reachOf(season, level); lv++) {
    if (lv && !st.f.includes(lv)) out.push(['f', lv]);
    if (plus && !st.p.includes(lv) && rewardOf(season, 'p', lv)) out.push(['p', lv]);
  }
  return out;
}
const endlessReady = (st, at) => Math.max(0, at.endless - st.e);
function viewOf(doc, ctx, news = []) {
  const { now, u, day, plan } = ctx, season = seasonAt(now), plus = !!plan && plan.rank >= PLUS_RANK, mult = planMult(plan), ev = eventAt(now);
  const today = dayKey(now), got = day && day.day === today ? num(day.got) : 0;
  const quests = (set, defs) => set.q.filter(id => defs[id]).map(id => ({ id, text: defs[id].text, have: set.have ? set.have[id] || 0 : 0, need: defs[id].need, xp: defs[id].xp * (season ? season.boost : 1) * mult * goldenMult(season, now), done: set.done.includes(id) }));
  const res = {
    ok: true, now, months: monthsOut(now), event: ev && { id: ev.id, name: ev.name, endsAt: ev.endsAt }, news,
    plan: { id: plan ? plan.id : null, name: plan ? plan.name : '', plus, mult }, season: null, prev: null, box: null, leftover: null, popper: null,
    daily: { endsAt: dayStart(now) + DAY, quests: quests(doc.d, DAILY) }, weekly: { endsAt: weekStart(now) + 7 * DAY, quests: quests(doc.w, WEEKLY) },
  };
  if (season) {
    const st = seasonState(doc, season.id), xp = totalXp(doc, season.id, day), at = levelOf(xp, season), levels = [];
    for (let lv = 0; lv <= season.levels; lv++) levels.push({ need: lv ? xpNeed(lv, season) : 0, f: shown(rewardOf(season, 'f', lv)), p: shown(rewardOf(season, 'p', lv)) });
    const quick = goldenMult(season, now), ready = readyLevels(season, st, at.level, plus, ctx.all);
    res.season = { id: season.id, name: season.name, month: season.month, theme: season.theme, look: season.look || null, blurb: season.blurb, endsAt: season.until, boost: season.boost, boostWhy: season.boostWhy || '', levels, end: season.end ? shown(rewardOf(season, 'f', season.levels + 1)) : null, milestones: season.milestones || MILESTONES.filter(m => m <= season.levels), endless: ENDLESS };
    res.xp = { total: Math.floor(xp), ...at, games: gameXpBase(got) * season.boost * mult, gamesMax: GAME_XP_DAY * season.boost * mult, perOrbs: XP_PER_ORBS / (season.boost * mult * quick) };
    res.claimed = { f: st.f, p: st.p, e: st.e, m: st.m || {} };
    res.ready = ready.length + endlessReady(st, at);
    res.choose = ready.filter(([r, lv]) => r === 'f' && (season.choose || {})[lv]).length;     // (of those, the ones with something to choose)
    Object.assign(res, extraView(season, st, { name: ctx.name, level: at.level, all: ctx.all, now }, shown));
  }
  const keep = now >= KEEPS().from && keepOf(doc, true);
  if (keep) res.keep = keep;
  const last = SEASONS.find(s => now >= s.until && now < s.until + CLAIM_AFTER);
  if (last && doc.s[last.id] || last && gameXpOf(day, last.id)) {
    const st = seasonState(doc, last.id), at = levelOf(totalXp(doc, last.id, day), last), n = readyLevels(last, st, at.level, plus, ctx.all).length + endlessReady(st, at) + digsLeft(last, st, at.level) + closeCounter(last, st, at.level, true).n + closeDeals(last, st, at.level, true).n;
    if (n) res.prev = { id: last.id, name: last.name, month: last.month, ready: n, until: last.until + CLAIM_AFTER };
  }
  const waiting = b => (now >= b.earnFrom && now < b.openUntil && doc[b.id] ? Math.max(0, num(doc[b.id].n) - num(doc[b.id].o)) : 0);
  const box = boxAt(now) || BOXES.find(waiting) || null;
  // (Christmas gifts you haven't opened yet, once something newer is on)
  const left = BOXES.find(b => b !== box && waiting(b));
  res.leftover = left ? { kind: left.kind, have: waiting(left), openUntil: left.openUntil } : null;
  if (box) {
    const x = doc[box.id] || {}, earning = now >= box.earnFrom && now < box.earnUntil, owned = id => ownsItem(u, id);
    res.box = {
      kind: box.kind, have: Math.max(0, num(x.n) - num(x.o)), earned: num(x.n), opened: num(x.o), earning, earnUntil: box.earnUntil, openUntil: box.openUntil,
      items: box.items.map(id => ({ cat: (limitedItemById(id) || {}).cat, id, owned: owned(id) })), nextItem: box.items.every(owned) ? 0 : box.every - (num(x.o) % box.every),
      games: { per: box.games.per, max: box.games.max, got: num(x.g), daily: box.daily }, ...(box.round ? { round: { game: box.round.game, max: box.round.max, got: num(x.r), daily: box.daily, tiers: box.round.tiers, ms: ROUND_MS } } : {}),
      ...(box.rounds ? { rounds: Object.entries(box.rounds).map(([id, r]) => ({ id, ms: r.ms, max: r.max, got: num(obj(x.gd)[id]), tiers: r.tiers, ...(box.best ? { best: num(obj(x.bs)[id]) } : {}), ...(box.stalls ? { from: box.stalls[id] } : {}) })) } : {}),
      ...(box.stalls ? stallsView(box, x, ctx.name, now, owned) : {}),
      ...(box.arms ? { arms: { carrots: num(x.ca), guns: box.arms.guns.map((g, i) => ({ id: g.id, name: g.name, price: g.price, top: g.top, owned: !i || (x.gu || []).includes(g.id) })) } } : {}),
      ...(box.hunt ? { hunt: huntView(box.hunt, x, ctx.name, now, owned) } : {}),
      quests: box.quests.map(q => boxQuest(q, x)).map(q => ({ id: q.id, text: q.text, need: q.need, have: x.have ? x.have[q.id] || 0 : 0, gives: q.gives, orbs: q.orbs || 0, done: (x.q || []).includes(q.id) })),
      ...(box.allDone ? { allDone: { cat: (limitedItemById(box.allDone) || {}).cat, id: box.allDone, owned: owned(box.allDone) } } : {}),
      ...(box.welcome ? { welcome: { taken: !!x.wel, orbs: box.welcome.orbs, gives: box.welcome.gives, item: now < box.welcome.itemUntil ? box.welcome.item : null } } : {}),
    };
  }
  if (birthdayOn(now)) res.birthday = birthdayView(birthdayDoc(doc.bd), ctx.name, now, u);
  if (ev && ev.id === 'balldrop') res.popper = { ready: doc.p !== today, nextAt: dayStart(now) + DAY };
  return res;
}
// Frixion's birthday: the present, and the walk with its questions (the right answer only once it was picked)
const quizFor = (name, i) => questionFor(i, rng(hash32(`firstyear|${name}|${i}`)));
const birthdayView = (bd, name, now, u) => ({
  present: { yours: !!bd.on, opened: !!bd.op, today: isPresentDay(now), orbs: PRESENT.orbs, items: PRESENT.items.map(id => ({ cat: (limitedItemById(id) || {}).cat, id })) },
  orbs: QUIZ_ORBS, done: stopsDone(bd), right: bd.r.length,
  stops: STOPS.map(([month, title, qs], k) => ({ month, title, done: stopDone(bd, k), q: qs.map((_, j) => { const i = k * 3 + j, q = quizFor(name, i), wait = waitFor(bd, i, now); return { i, text: q.text, answers: q.answers, ...(bd.r.includes(i) ? { right: q.right } : wait ? { wrong: bd.w[i][0], wait } : {}) }; }) })),
  rewards: WALK_REWARDS.map(([at, id]) => ({ at, r: shown({ t: 'item', id }), got: stopsDone(bd) >= at, owned: ownsItem(u, id) })),
});
// The night market: today's riddles (with your answer and, only then, the right one), the zodiac animals and New Year's Day
const dayRiddles = (name, now) => { const d = riddleDay(now); return d < 0 ? null : riddlesOf(d, rng(hash32(`riddle|${name}|${d}`))); };
const stallsView = (box, x, name, now, owned) => ({
  riddles: { from: box.stalls.riddles, endsAt: box.stalls.riddles + (riddleDay(now) + 1) * DAY, solved: num(x.rl), today: (dayRiddles(name, now) || []).map((q, i) => { const p = obj(x.rd)[i]; return { text: q.text, answers: q.answers, ...(Number.isInteger(p) ? { picked: p, right: q.right } : {}) }; }) },
  animals: { names: box.animals, open: animalsOut(now), next: animalsOut(now) < box.animals.length ? box.earnFrom + animalsOut(now) * 2 * DAY : 0, solved: x.tg || [], title: { cat: 'titles', id: box.zodiac, owned: owned(box.zodiac) } },
  ...(now >= box.newyear.from && now < box.newyear.until ? { newyear: { taken: !!x.ny, orbs: box.newyear.orbs, gives: box.newyear.gives, item: box.newyear.item } } : {}),
});
const huntView = (hunt, x, name, now, owned) => ({
  endsAt: dayStart(now) + DAY, all: hunt.all, total: num(x.ft),
  today: spotsOf(hunt, name, now).map((s, i) => ({ key: s.key, hint: s.hint, kind: num((x.tk || [])[i]), found: (x.fd || []).includes(s.id) })),
  kinds: hunt.kinds.map((text, i) => ((x.kd || []).includes(i) ? text : '')), title: { cat: 'titles', id: hunt.done, owned: owned(hunt.done) },
});
const FIELD = { decorations: 'ownedDecorations', masks: 'ownedDecorations', nameplates: 'ownedNameplates', profile_effects: 'ownedProfileEffects', profile_frames: 'ownedProfileFrames', badges: 'ownedBadges', titles: 'ownedBadges', themes: 'ownedThemes', banners: 'ownedBanners', fonts: 'ownedFonts' };
const fieldOf = id => { const it = limitedItemById(id); return it ? FIELD[it.cat] : null; };
const ownsItem = (u, id) => listOf(u, fieldOf(id)).includes(id);

// ---------- Luck (only here, never in the page) ----------
const roll = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
function rollBox(box, opened, left, season) {
  if (left.length && ((opened + 1) % box.every === 0 || roll() < box.itemChance)) return { item: left[Math.floor(roll() * left.length)] };
  const table = season ? box.table : box.table.filter(([, r]) => !r.xp);   // (no XP while there's no pass)
  let x = roll() * table.reduce((a, [w]) => a + w, 0);
  for (const [w, r] of table) { x -= w; if (x < 0) return r; }
  return table[0][1];
}

// The Owner gives as much XP as they want (the user, 2026-12-23: "any number from 0 - infinite"). A pass holds up to the
// biggest number that is still counted exactly, and Inf fills it up.
export const XP_MOST = Number.MAX_SAFE_INTEGER;
const givenXp = v => { const t = String(v ?? '').replace(/[,\s]/g, ''); return /^(?:inf|infinite|infinity|\u221e)$/i.test(t) ? XP_MOST : /^\d+$/.test(t) ? Math.min(XP_MOST, Number(t)) : NaN; };

export async function seasonRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, enc, encAny, setDocWrite, fail, slowDown, infinite, activeSubPlanOf, resolveEffectiveUser,
    assertNotBricked, jailCheck, walletPath, hackUserPath, gubbyUserPath, gubbyCreditWrites } = deps;
  const b = obj(body), action = String(b.action || 'status');
  const me = await caller(env, b.token);
  slowDown('season:' + me.name, 60);
  const test = /^(owner_|test$|test_(go|stop)$)/.test(action) ? null : await testOf(env, me.name, deps);
  if (b.tested === true && !test && !/^(owner_|test$|test_(go|stop)$|status$)/.test(action)) fail(409, 'The test has ended. Reload Frixion.');   // (that page still shows it)
  const now = test ? test.now : seasonNow(env), path = test ? testPath(me.name) : seasonPath(me.name);

  // One go at it: reads everything, brings the document up to now, lets `act` change it, and saves it all together.
  // act(c) may set c.orbs, c.units and c.items (what to give) and returns what to add to the answer.
  const allOf = SEASONS.find(s => s.goals && s.goals.of === 'all' && now >= s.from && now < s.until + CLAIM_AFTER) || null;
  const mg = monthGame(now), mgPath = monthGamePath(now, me.name), own = d => (d && d.data && d.data.auth === me.uid ? d.data : null);     // (a save belongs to one sign-in)
  let envBack = 0;     // (Orbs of your Red Envelopes that nobody took: they come back with the first status after their day)
  // What's left for this player, so that no quest asks for something they can't do (see `can` at roomFor). Other people's
  // wishlists are only looked at while a gift quest is open or a new set is made
  async function whatsLeft({ u, day, eggs, job }, raw) {
    const doc = obj(raw), d = obj(doc.d), w = obj(doc.w), box = boxAt(now), x = box && obj(doc[box.id]), today = dayKey(now), jobDay = obj(obj(job).day);
    const open = (set, k) => set.k !== k || (set.q || []).some(id => (DAILY[id] || WEEKLY[id] || {}).c === 'gifts' && !(set.done || []).includes(id));
    const asks = open(d, today) || open(w, dayKey(weekStart(now))) || !!box && box.quests.some(q => boxQuest(q, x).c === 'gifts' && !(x.q || []).includes(q.id));
    const cap = deps.earnCapOf(u);
    return {
      orbs: infinite(u) ? Infinity : num(u.orbs), cap, earn: Math.max(0, cap - (day && day.day === today ? num(day.got) : 0)),
      items: deps.shopLeft(u), eggs: deps.eggsLeft(eggs), deals: deps.dealsOpen(u, now), gifts: asks ? await deps.wishesLeft(env, me.name, now, u) : null,
      job: !!obj(obj(job).job).id, shifts: Math.max(0, SHIFTS_A_DAY - (jobDay.d === today ? num(jobDay.shifts) : 0)) + (obj(obj(job).shift).id ? 1 : 0),
    };
  }
  async function go(act, giving) {
    for (let t = 0; t < 6; t++) {
      const [prof, kept, dayDoc, guDoc, eggDoc, wDoc, hkDoc, jobDoc, rngDoc, mgDoc, allDoc] = await fsGetMany(env, [`users/${me.name}`, path, `orbDays/${me.name}`, gubbyUserPath(me.name), `eggs/${me.name}`, walletPath(me.name), hackUserPath(me.name), deps.jobsPath(me.name), deps.ocrngPath(me.name), mgPath || path, ...(allOf ? [allPath(allOf.id)] : [])]);
      const T = test && testIn(kept), sDoc = T ? { data: T.data.doc } : kept, D = T && testDay(T, dayDoc && dayDoc.data, now);
      if (test && !T) fail(409, 'The test is over.');
      if (!T && !act && !envBack && deps.envelopesBack && Object.values(obj(kept && kept.data.re)).some(x => now >= x)) { envBack = await deps.envelopesBack(env, me.name, now) || -1; continue; }
      const real = await resolveEffectiveUser(env, me.name, mine(prof, me)), u = T ? testUser(real, T) : real;
      if (giving) {
        assertNotBricked(u, wDoc && wDoc.data);
        jailCheck(hkDoc, u, env, me.name, giving);
      }
      const ctx = { now, name: me.name, u, day: D ? D.day : dayDoc && dayDoc.data, gu: guDoc && guDoc.data, eggs: eggDoc && eggDoc.data, job: own(jobDoc), rng: own(rngDoc), game: mg && { id: mg[1], n: num(obj(obj(own(mgDoc)).v)[mg[2]]) }, plan: T && T.data.plus === true ? TEST_PLAN : T && T.data.plus === false ? null : activeSubPlanOf(u, Date.now()) };
      const can = ctx.can = await whatsLeft(ctx, sDoc && sDoc.data);
      const before = gist(normDoc(sDoc && sDoc.data)), a = advance(sDoc && sDoc.data, ctx), c = { ...ctx, doc: a.doc, news: a.news, addXp: a.addXp, orbs: a.orbs, units: 0, items: a.items };
      if (D && D.more) c.addXp(D.more);
      // The levels you got since the last call go to everyone's total (a test only pretends to have one)
      let up = 0;
      const count = () => {
        const lv = allOf && now < allOf.until ? levelOf(totalXp(a.doc, allOf.id, ctx.day), allOf).level : 0, st = lv && seasonState(a.doc, allOf.id);
        if (st && lv > num(st.c)) { up += lv - num(st.c); st.c = lv; }
        c.all = ctx.all = !allOf ? 0 : T ? num(T.data.all) + num((a.doc.s[allOf.id] || {}).c) : num(allDoc && allDoc.data.n) + up;
      };
      count();
      // July's growing items follow the level (also when the pass ended before you came back)
      const grown = [], older = new Set(), grow = () => {
        for (const x of SEASONS) {
          const g = x.grows && now >= x.from && (a.doc.s[x.id] || gameXpOf(ctx.day, x.id)) && growTo(x, seasonState(a.doc, x.id), levelOf(totalXp(a.doc, x.id, ctx.day), x).level);
          if (!g) continue;
          for (const id of Object.values(g.off).flat()) older.add(id);
          c.items = [...c.items.filter(id => !older.has(id)), ...g.on]; c.news.push({ note: g.text }); grown.push(g);
        }
      };
      grow();
      const extra = act ? await act(c) : null;
      if (act) { boxQuests(c, now, can); count(); grow(); }
      const answer = () => ({ recap: deps.yearOver ? deps.yearOver(now) : 0, ...viewOf(a.doc, { ...ctx, u: c.items.length ? withItems(u, c.items, older) : u }, a.news), ...(T ? { test: { on: true, plus: !!ctx.plan && ctx.plan.rank >= PLUS_RANK } } : {}), ...(envBack > 0 ? { envelopesBack: envBack, note: `${envBack.toLocaleString('en-US')} Orbs from your Red Envelopes weren't opened. You have them back.` } : {}), ...(extra || {}) });
      if (T) { if (await saveTest(env, me.name, T, { doc: a.doc, t: D.t, items: [...new Set([...(T.data.items || []), ...c.items])].filter(id => !older.has(id)) }, deps)) return answer(); continue; }
      if (gist(a.doc) === before && !c.orbs && !c.units && !c.items.length) return answer();
      const writes = [setDocWrite(env, path, a.doc, sDoc ? { updateTime: sDoc.updateTime } : { exists: false })];
      const tf = [], byField = {}, fields = {};
      if (c.orbs > 0 && !infinite(u)) tf.push({ fieldPath: 'orbs', increment: enc(c.orbs) });
      for (const id of c.items) { const f = fieldOf(id); if (f && !ownsItem(u, id)) (byField[f] = byField[f] || []).push(id); }
      for (const g of grown) {
        for (const [f, ids] of Object.entries(g.off)) { const gone = ids.filter(id => listOf(u, f).includes(id)); if (gone.length) tf.push({ fieldPath: f, removeAllFromArray: { values: gone.map(x => enc(x)) } }); }
        for (const w of g.wear) if (w.from.includes(u[w.field])) fields[w.field] = enc(w.to);     // (whoever wears it goes on wearing it)
      }
      for (const [f, ids] of Object.entries(byField)) tf.push({ fieldPath: f, appendMissingElements: { values: ids.map(x => enc(x)) } });
      if (byField.ownedBadges && !Array.isArray(u.equippedBadges)) fields.equippedBadges = encAny(listOf(u, 'ownedBadges'));   // (as the Shop's buy does)
      if (up) writes.push({ transform: { document: docName(env, allPath(allOf.id)), fieldTransforms: [{ fieldPath: 'n', increment: enc(up) }] } });
      const name = docName(env, `users/${me.name}`);
      if (Object.keys(fields).length) writes.unshift({ update: { name, fields }, updateMask: { fieldPaths: Object.keys(fields) }, updateTransforms: tf, currentDocument: { updateTime: prof.updateTime } });
      else if (tf.length) writes.unshift({ transform: { document: name, fieldTransforms: tf }, currentDocument: older.size ? { updateTime: prof.updateTime } : { exists: true } });
      if (c.units > 0) writes.push(...await gubbyCreditWrites(env, me.name, u, BigInt(c.units), c.title || 'Seasonal Pass reward'));
      if (await fsCommit(env, writes)) return answer();
    }
    return fail(409, 'Frixion is busy. Try again.');
  }
  const withItems = (u, ids, off) => { const n = { ...u }; if (off.size) for (const f of OWNED) if (Array.isArray(n[f])) n[f] = n[f].filter(id => !off.has(id)); for (const id of ids) { const f = fieldOf(id); if (f && !listOf(n, f).includes(id)) n[f] = [...listOf(n, f), id]; } return n; };

  if (action === 'status') return go();

  if (action === 'claim' || action === 'claim_all') {
    const season = seasonById(String(b.season || ''));
    if (!season || now < season.from) fail(404, 'That pass isn\'t out.');
    if (now >= season.until + CLAIM_AFTER) fail(410, 'That pass is over.');
    const row = ['p', 'e', 'g'].includes(b.row) ? b.row : 'f', level = Number(b.level);
    if (action === 'claim' && row !== 'e' && !rewardOf(season, row, level)) fail(404, 'There\'s no reward there.');
    return go(c => {
      const st = seasonState(c.doc, season.id), xp = levelOf(totalXp(c.doc, season.id, c.day), season), at = xp.level, plus = !!c.plan && c.plan.rank >= PLUS_RANK;
      let list = [], endless = 0, digs = 0, prizes = 0, deals = 0;
      if (row === 'e' && action === 'claim') {
        endless = endlessReady(st, xp);
        if (!endless) fail(409, at < season.levels ? 'Finish the whole pass first.' : 'Nothing to claim right now.');
      } else if (action === 'claim' && row === 'g') {
        if ((st.g || []).includes(level)) fail(409, 'You already claimed that reward.');
        if (!goalsReady(season, st, at, c.all).includes(level)) fail(403, goalTotal(season, st, c.all) >= season.goals.steps[level - 1].at ? 'Reach level 1 first.' : 'That goal isn\'t reached yet.');
        list = [[row, level]];
      } else if (action === 'claim') {
        if (row === 'p' && !plus) fail(403, 'Seasonal Pass+ comes with Frixion Pro, Ultra and Max.');
        if (level > reachOf(season, at)) fail(403, level > season.levels ? 'Finish the whole pass to get its title.' : `You need level ${level} for that reward.`);
        if (st[row].includes(level)) fail(409, 'You already claimed that reward.');
        list = [[row, level]];
      } else {
        // (what has to be chosen is left out, except once the pass is over: then it's the first one you don't have)
        list = readyLevels(season, st, at, plus, c.all).filter(([r, lv]) => now >= season.until || r !== 'f' || !(season.choose || {})[lv]);
        endless = endlessReady(st, xp);
        digs = now >= season.until ? digsLeft(season, st, at) : 0;     // (the field is closed then: what you could still dig up comes along)
        prizes = now >= season.until ? closeCounter(season, st, at, true).n : 0;     // (the counter is closed then too)
        deals = now >= season.until ? closeDeals(season, st, at, true).n : 0;     // (and he sells nothing any more)
        if (!list.length && !endless && !digs && !prizes && !deals) fail(409, 'Nothing to claim right now.');
      }
      const got = { orbs: endless * ENDLESS.orbs, units: 0, items: [] }, n = list.length + endless + digs + prizes + deals;
      if (digs) for (const w of digUp(season, st, closedSquares(season, st).slice(0, digs), roll)) { if (w.t === 'orbs') got.orbs += w.n; else if (w.t === 'gubby') got.units += w.units; else got.items.push(w.id); }
      if (deals) { const w = closeDeals(season, st, at); got.orbs += w.orbs; got.items.push(...w.items); }
      if (prizes) { const w = closeCounter(season, st, at); got.orbs += w.orbs; got.items.push(...w.items); }
      for (const [r, lv] of list) {
        const w = rewardOf(season, r, lv);
        if (w.t === 'pick') {
          const id = w.ids.includes(b.pick) ? b.pick : action === 'claim_all' ? w.ids.find(x => !ownsItem(c.u, x)) || w.ids[0] : fail(400, 'Choose one of the three first.');
          st.m = { ...st.m, [lv]: id }; got.items.push(id);
          const k = chooseLevels(season).indexOf(lv) + 1;
          if (st.e >= k) got.items.push(...leftAt(season, st, k));     // (chosen after that endless reward was claimed)
        }
        st[r] = [...(st[r] || []), lv].sort((x, y) => x - y);
        if (w.t === 'orbs') got.orbs += w.n; else if (w.t === 'gubby') got.units += w.units; else if (w.t === 'item') got.items.push(w.id);
      }
      chooseLevels(season).forEach((lv, i) => { if (i >= st.e && i < st.e + endless) got.items.push(...leftAt(season, st, i + 1)); });     // (the pairs you left)
      st.e += endless;
      const box = boxAt(now), x = box && c.doc[box.id];
      if (x && (!box.pass || box.pass === season.id)) x.claims = num(x.claims) + n;
      c.orbs += got.orbs; c.units += got.units; c.items.push(...got.items);
      return { got: { n, endless, orbs: got.orbs, gubby: got.units ? gubbyText(got.units) : '', items: got.items.map(id => ({ cat: limitedItemById(id).cat, id })) } };
    }, 'claim Seasonal Pass rewards');
  }

  // The Owner's test: what's on and what can be tried, starting one (or moving its date), and ending it
  if (/^(test|month$|log$)/.test(action)) {
    if (!deps.isRoot(env, me.name)) fail(403, 'Owner only.');
    if (!test && !/^test(_go|_stop)?$/.test(action)) fail(409, 'There\'s no test running.');
    if (action === 'month') { const id = String(b.m || ''); return monthsOut(now).includes(id) ? PACKS[id] : fail(404, 'Not yet.'); }
    if (action === 'log') return { log: logAt(now) };
    if (action === 'test_go') {
      const to = Math.floor(Number(b.at));
      if (!(to >= TEST_FROM && to < TEST_TO)) fail(400, 'Pick a date from December 2026 to December 2027.');
      for (let t = 0; t < 5; t++) {
        const [old] = await fsGetMany(env, [testPath(me.name)]), keep = old && !b.fresh ? old.data : {};
        if (await fsCommit(env, [setDocWrite(env, testPath(me.name), { ...keep, on: true, at: to, set: Date.now() }, old ? { updateTime: old.updateTime } : { exists: false })])) return testList({ on: true, now: to });
      }
      return fail(409, 'Frixion is busy. Try again.');
    }
    if (action === 'test_stop') {
      await fsCommit(env, [{ delete: docName(env, testPath(me.name)) }]);
      return testList(null);
    }
    if (action === 'test') return testList(await testOf(env, me.name, deps));
    if (action === 'test_plus') {
      if (!await saveTest(env, me.name, test, { plus: b.on === true }, deps)) fail(409, 'Frixion is busy. Try again.');
      return go();
    }
    // February's goal for everyone: more levels by all the others
    if (action === 'test_all') {
      if (!await saveTest(env, me.name, test, { all: Math.min(99999, num(test.data.all) + Math.floor(num(b.n))) }, deps)) fail(409, 'Frixion is busy. Try again.');
      return go();
    }
    // XP: some (xp), or as much as the next levels take (levels; more than there are finishes the pass)
    if (action === 'test_xp') return go(c => {
      const season = seasonAt(now), st = season && seasonState(c.doc, season.id);
      if (!st) fail(409, 'There\'s no Seasonal Pass on this date.');
      const xp = Math.floor(num(b.xp)), up = Math.min(season.levels, Math.floor(num(b.levels)));
      if (xp) st.xp = Math.min(XP_MOST, st.xp + xp);
      for (let i = 0; i < up; i++) { const at = levelOf(st.xp, season); if (at.level >= season.levels) break; st.xp = Math.ceil(st.xp + at.need - at.into); }
    });
    // Ten more gifts, poppers or eggs to open, and carrots for Bunny Shooter
    if (action === 'test_gifts') return go(c => {
      const box = boxAt(now), x = box && c.doc[box.id];
      if (!x) fail(409, 'There\'s nothing to open on this date.');
      x.n += 10;
      if (box.arms) x.ca = Math.min(99999, num(x.ca) + 2500);
    });
    // Today's and this week's quests and the event's, all done
    if (action === 'test_quests') return go(c => {
      for (const [set, defs] of [[c.doc.d, DAILY], [c.doc.w, WEEKLY]]) for (const id of set.q) if (defs[id] && !set.done.includes(id)) { set.done.push(id); set.have = { ...obj(set.have), [id]: defs[id].need }; c.news.push({ text: defs[id].text, xp: c.addXp(defs[id].xp) }); }
      const box = boxAt(now), x = box && c.doc[box.id];
      if (x) for (const q of box.quests.map(y => boxQuest(y, x))) if (!x.q.includes(q.id)) { x.q.push(q.id); x.n += q.gives; c.news.push({ text: q.text, gives: q.gives, kind: box.kind }); }
    });
    fail(400, 'Unknown season action.');
  }

  // System Hub (the user, 2026-12-21: "Make it so OWNER ONLY can give XP"). Exactly that much: never doubled, and it
  // counts for nothing else (no quest, no gifts). Co-Owners and Admins are refused here too.
  if (action === 'owner_look' || action === 'owner_give') {
    const to = String(b.to || '').trim(), xp = givenXp(b.xp), giving = action === 'owner_give';
    if (!deps.USERNAME.test(to)) fail(400, 'Enter a username.');
    for (let t = 0; t < 6; t++) {
      const [prof, them, sDoc, dayDoc] = await fsGetMany(env, [`users/${me.name}`, `users/${to}`, seasonPath(to), `orbDays/${to}`]);
      const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), season = seasonAt(now);
      if (!deps.isOwner(u)) fail(403, 'Owner only.');
      if (!them || them.data.terminated === true) fail(404, 'No account has that username.');
      if (giving && !(xp >= 0)) fail(400, 'Enter a whole number, or Inf.');
      if (!season && giving) fail(409, 'There\'s no Seasonal Pass right now.');
      if (!season) return { ok: true, to, season: null };
      const doc = normDoc(sDoc && sDoc.data);
      if (giving) { const st = seasonState(doc, season.id); st.xp = Math.min(XP_MOST, st.xp + xp); }
      const total = totalXp(doc, season.id, dayDoc && dayDoc.data), answer = { ok: true, to, season: { id: season.id, name: season.name, levels: season.levels }, xp: { total: Math.floor(total), ...levelOf(total, season) }, full: num(doc.s[season.id] && doc.s[season.id].xp) >= XP_MOST };
      if (!giving || !xp || await fsCommit(env, [setDocWrite(env, seasonPath(to), doc, sDoc ? { updateTime: sDoc.updateTime } : { exists: false })])) return answer;
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  // Dragon Dance's Owner panel: lucky envelopes for a player, or their record back to nothing. Only the real Owner.
  if (action === 'fest_owner') {
    if (!deps.isRoot(env, me.name)) fail(403, 'Owner only.');
    const to = String(b.username || '').trim(), reset = b.what === 'reset', n = Math.floor(Number(b.n)), box = boxAt(now);
    if (!deps.USERNAME.test(to)) fail(400, 'Enter a username.');
    if (!box || !box.stalls) fail(410, 'The event isn\'t open right now.');
    if (!reset && !(b.what === 'give' && n >= 1 && n <= 1000)) fail(400, 'Enter a number from 1 to 1,000.');
    const change = x => { if (reset) { const bs = { ...obj(x.bs) }; delete bs.dragon; x.bs = bs; } else x.n = Math.min(999999, num(x.n) + n); return x; };
    const said = who => (reset ? `${who === me.name ? 'Your' : who + '\'s'} record is reset.` : `${who === me.name ? 'You' : who} got ${n === 1 ? 'a lucky envelope' : n.toLocaleString('en-US') + ' lucky envelopes'}.`);
    if (to.toLowerCase() === me.name.toLowerCase()) return go(c => { change(c.doc[box.id]); return { done: said(me.name) }; });
    for (let t = 0; t < 6; t++) {
      const [them, sDoc] = await fsGetMany(env, [`users/${to}`, seasonPath(to)]);
      if (!them || them.data.terminated === true) fail(404, 'No account has that username.');
      const doc = normDoc(sDoc && sDoc.data); doc[box.id] = change({ ...obj(doc[box.id]) });
      if (await fsCommit(env, [setDocWrite(env, seasonPath(to), doc, sDoc ? { updateTime: sDoc.updateTime } : { exists: false })])) return { done: said(to) };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  // A step of March's hidden path: the solution is played through here
  if (action === 'solve') {
    const season = seasonAt(now), n = Math.floor(Number(b.step));
    if (!season || !season.path) fail(410, 'The hidden path isn\'t open right now.');
    return go(c => {
      const st = seasonState(c.doc, season.id), w = rewardOf(season, 'h', n);
      if (!w || n !== num(st.h) + 1) fail(409, 'That step is already open.');
      if (levelOf(totalXp(c.doc, season.id, c.day), season).level < pathLevel(n)) fail(403, `You need level ${pathLevel(n)} for that step.`);
      if (!solves(puzzleOf(me.name, season, n), b.answer)) fail(400, 'That isn\'t solved yet.');
      st.h = n;
      if (w.t === 'orbs') c.orbs += w.n; else if (w.t === 'gubby') c.units += w.units; else c.items.push(w.id);
      return { got: { n: 1, endless: 0, orbs: w.t === 'orbs' ? w.n : 0, gubby: w.t === 'gubby' ? gubbyText(w.units) : '', items: w.t === 'item' ? [{ cat: limitedItemById(w.id).cat, id: w.id }] : [] } };
    }, 'open that');
  }

  // June's Treasure Dig: the squares you picked, up to 10 in one go
  if (action === 'dig') {
    const season = seasonAt(now), list = Array.isArray(b.at) ? b.at : [];
    if (!season || !season.dig) fail(410, 'There\'s nothing to dig up right now.');
    if (!list.length || list.length > 10 || new Set(list).size !== list.length || !list.every(i => Number.isInteger(i) && i >= 0 && i < season.dig.w * season.dig.h)) fail(400, 'Pick a square first.');
    return go(c => {
      const st = seasonState(c.doc, season.id), left = digsLeft(season, st, levelOf(totalXp(c.doc, season.id, c.day), season).level);
      if (list.some(i => (st.dg || []).includes(i))) fail(409, 'That square is already dug up.');
      if (left < list.length) fail(403, left ? 'You don\'t have that many digs left.' : 'You get your next dig with your next level.');
      const got = { orbs: 0, units: 0, items: [] };
      for (const w of digUp(season, st, list, roll)) { if (w.t === 'orbs') got.orbs += w.n; else if (w.t === 'gubby') got.units += w.units; else got.items.push(w.id); }
      c.orbs += got.orbs; c.units += got.units; c.items.push(...got.items); c.title = 'Dug up in the Seasonal Pass';
      return { got: { n: list.length, endless: 0, orbs: got.orbs, gubby: got.units ? gubbyText(got.units) : '', items: got.items.map(id => ({ cat: limitedItemById(id).cat, id })) } };
    }, 'dig that up');
  }

  // August's Prize Counter
  if (action === 'prize') {
    const season = seasonAt(now), id = String(b.id || '');
    if (!season || !season.counter) fail(410, 'The Prize Counter is closed.');
    return go(c => {
      const st = seasonState(c.doc, season.id), p = season.counter.prizes.find(x => x.item === id), left = ticketsLeft(season, st, levelOf(totalXp(c.doc, season.id, c.day), season).level);
      if (!p) fail(404, 'That prize isn\'t here.');
      if (!prizesLeft(season, st).includes(p)) fail(409, 'You already have that prize.');
      if (left < p.cost) fail(402, `You need ${p.cost - left} more tickets for that.`);
      st.pz = [...(st.pz || []), id]; c.items.push(id);
      return { got: { n: 1, endless: 0, orbs: 0, gubby: '', items: [{ cat: limitedItemById(id).cat, id }] } };
    }, 'get that');
  }

  // November's Haggling: one move in the bargain of a level. His real limit never leaves the server before the bargain is closed
  if (action === 'haggle') {
    const season = seasonAt(now), n = Number(b.n), how = ['ask', 'leave', 'take'].includes(b.how) ? b.how : fail(400, 'Ask for more, go to the door or take it.'), ask = Number(b.ask);
    if (!season || !season.haggle) fail(410, 'Haggling is over.');
    const d = season.haggle[n - 1];
    if (!d) fail(404, 'There\'s no bargain there.');
    return go(c => {
      const st = seasonState(c.doc, season.id), level = levelOf(totalXp(c.doc, season.id, c.day), season).level, on = (st.hg || {})[n];
      if (level < d.level) fail(403, `You need level ${d.level} for that.`);
      if (!dealsOpen(season, st, level).includes(n)) fail(409, 'That bargain is closed.');
      if (how === 'leave' && on && on.w) fail(409, 'You already went to the door.');
      if (how === 'ask' && !(Number.isInteger(ask) && ask % 10 === 0 && ask > (on ? on.o : d.first) && ask <= d.first * MOST)) fail(400, 'Ask for more than his offer.');
      const w = bargain(season, st, n, how, ask, roll);
      if (w.done === undefined) return { deal: { n, m: w.m } };
      c.orbs += w.done; c.items.push(d.item); c.title = 'Haggling in the Seasonal Pass';
      return { deal: { n, m: w.m, done: w.done }, got: { n: 1, endless: 0, orbs: w.done, gubby: '', items: [{ cat: limitedItemById(d.item).cat, id: d.item }] } };
    }, 'do that');
  }

  // December's Your Globe: what you put into it, with what your levels brought. It can be changed after the pass is over too
  if (action === 'globe') {
    const season = KEEPS();
    if (now < season.from) fail(410, 'There\'s no globe here.');
    return go(c => {
      const mine = c.doc.s[season.id], level = levelOf(totalXp(c.doc, season.id, c.day), season).level;
      if (now >= season.until && !(mine && mine.gl)) fail(410, 'Your Globe was part of December\'s Seasonal Pass.');
      if (b.open !== true) globeFrom(season, seasonState(c.doc, season.id), level, b, fail);
      return { globe: globeView(season, level) };
    });
  }
  // Somebody shakes a globe. Once a day it counts for each person, everything after that only moves on their own screen
  if (action === 'shake') {
    const season = KEEPS(), to = String(b.of || '');
    if (now < season.from) fail(410, 'There\'s no globe here.');
    if (!deps.USERNAME.test(to)) fail(400, 'Enter a username.');
    if (to !== me.name && await deps.hidden(env, me.name, to)) fail(404, 'There\'s no globe here.');
    for (let t = 0; t < 6; t++) {
      const [them] = await fsGetMany(env, [to === me.name && test ? testPath(to) : seasonPath(to)]), doc = normDoc(them && (to === me.name && test ? them.data.doc : them.data)), gl = (doc.s[season.id] || {}).gl;
      if (!gl || !gl.on && to !== me.name) fail(404, 'There\'s no globe here.');
      if (test || to === me.name || !shakeGlobe(gl, me.name, dayKey(now))) return { shaken: num(gl.n) };     // (your own, or in a test: nothing is counted)
      if (await fsCommit(env, [setDocWrite(env, seasonPath(to), doc, { updateTime: them.updateTime })])) return { shaken: gl.n };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  // September's Air Raids. One that is won already can be flown again, without anything being kept
  if (action === 'raid_start') {
    const season = seasonAt(now), n = Number(b.n);
    if (!season || !season.raids) fail(410, 'The air raids are over.');
    if (!season.raids.list[n - 1]) fail(404, 'That raid isn\'t here.');
    return go(c => {
      const st = seasonState(c.doc, season.id);
      if (levelOf(totalXp(c.doc, season.id, c.day), season).level < season.raids.list[n - 1].level) fail(403, `This raid begins at level ${season.raids.list[n - 1].level}.`);
      if ((st.rw || []).includes(n)) return { plan: { ...raidPlan(season, n), again: true } };
      st.rn = { n, at: now };
      return { plan: raidPlan(season, n, num((st.rf || {})[n])) };
    }, 'start that raid');
  }
  if (action === 'raid_end') {
    const season = seasonAt(now), n = Number(b.n), whole = v => Math.min(1e6, Math.floor(num(v)));
    if (!season || !season.raids) fail(410, 'The air raids are over.');
    return go(c => {
      const st = seasonState(c.doc, season.id), on = st.rn, lost = num((st.rf || {})[n]);
      if (!on || on.n !== n || (st.rw || []).includes(n)) fail(409, 'That raid is already over.');
      const plan = raidPlan(season, n, lost), down = Math.min(raidCount(plan), whole(b.down));
      if (b.won !== true) {
        // (it only counts, and makes the raid easier, once somebody has really been in it for a while)
        const real = now - on.at > 20000; delete st.rn;
        if (real) { st.rf = { ...obj(st.rf), [n]: Math.min(99, lost + 1) }; st.rk = num(st.rk) + (now - on.at > down * 1000 ? down : 0); }
        return { lost: num((st.rf || {})[n]) };
      }
      if (!raidFair(plan, now - on.at, { hits: whole(b.hits), rockets: whole(b.rockets), down: whole(b.down) })) fail(409, 'This raid can\'t be counted. Try it again.');
      const id = season.raids.list[n - 1].item;
      st.rw = [...(st.rw || []), n]; st.rk = num(st.rk) + down; delete st.rn; c.items.push(id);
      return { got: { n: 1, endless: 0, orbs: 0, gubby: '', items: [{ cat: limitedItemById(id).cat, id }] } };
    }, 'finish that raid');
  }

  // Frixion's birthday: the present of August 22, and a question of the walk through the first year
  if (action === 'present') {
    if (!birthdayOn(now)) fail(410, 'The birthday is over.');
    return go(c => {
      const bd = c.doc.bd = birthdayDoc(c.doc.bd);
      if (!bd.on) fail(403, 'The present was for everyone who opened Frixion on August 22.');
      if (bd.op) fail(409, 'You already opened your present.');
      bd.op = 1; c.orbs += PRESENT.orbs; c.items.push(...PRESENT.items);
      return { present: { orbs: PRESENT.orbs, items: PRESENT.items.map(id => ({ cat: limitedItemById(id).cat, id })) } };
    }, 'open your present');
  }
  if (action === 'quiz') {
    const i = Number(b.i), pick = Number(b.pick);
    if (!birthdayOn(now)) fail(410, 'The birthday is over.');
    if (!Number.isInteger(i) || i < 0 || i >= QUESTIONS || !Number.isInteger(pick) || pick < 0 || pick > 3) fail(400, 'Pick an answer.');
    return go(c => {
      const bd = c.doc.bd = birthdayDoc(c.doc.bd), had = stopsDone(bd);
      if (bd.r.includes(i)) fail(409, 'You already answered that one.');
      if (waitFor(bd, i, now)) fail(429, 'You can answer that one again later.');
      if (quizFor(me.name, i).right !== pick) { bd.w = { ...bd.w, [i]: [pick, now] }; return { quiz: { i, right: false, wait: now + QUIZ_WAIT } }; }
      bd.w = { ...bd.w }; delete bd.w[i];
      bd.r = [...bd.r, i].sort((x, y) => x - y); c.orbs += QUIZ_ORBS;
      const done = stopsDone(bd), won = done > had && WALK_REWARDS.find(([at]) => at === done);
      if (won) c.items.push(won[1]);
      return { quiz: { i, right: true, orbs: QUIZ_ORBS, stop: done > had, item: won ? { cat: limitedItemById(won[1]).cat, id: won[1] } : null } };
    }, 'answer that');
  }

  if (action === 'open') {
    const n = Math.max(1, Math.min(10, Math.floor(Number(b.n)) || 1));
    return go(c => {
      const has = x => now >= x.earnFrom && now < x.openUntil && c.doc[x.id] && c.doc[x.id].n > c.doc[x.id].o;
      const box = b.kind ? BOXES.find(x => x.kind === b.kind && has(x)) : BOXES.find(has);
      if (!box) fail(409, 'There\'s nothing left to open.');
      c.title = box.from || (box.kind === 'popper' ? 'From a party popper' : 'From a gift');
      const x = c.doc[box.id], got = [], left = box.items.filter(id => !ownsItem(c.u, id));
      for (let i = 0; i < n && x.n > x.o; i++) {
        const r = rollBox(box, x.o, left, seasonAt(now));
        x.o++;
        if (r.item) { left.splice(left.indexOf(r.item), 1); c.items.push(r.item); got.push({ item: { cat: limitedItemById(r.item).cat, id: r.item } }); }
        else if (r.orbs) { c.orbs += r.orbs; got.push({ orbs: r.orbs }); }
        else if (r.units) { c.units += r.units; got.push({ gubby: gubbyText(r.units) }); }
        else got.push({ xp: Math.floor(c.addXp(r.xp)) });
      }
      return { opened: got };
    }, 'open that');
  }

  if (action === 'round_start') {
    const id = 'r' + Math.floor(roll() * 1e15).toString(36);
    return go(c => {
      const box = boxAt(now), x = box && c.doc[box.id];
      if (!x) fail(410, 'That game isn\'t open right now.');
      const game = gameOf(box, String(b.game || ''));
      if (!game) fail(404, 'There\'s no such game.');
      if (box.stalls && now < box.stalls[String(b.game)]) fail(403, 'That stall isn\'t open yet.');
      x.rs = { id, at: now, ...(box.rounds ? { g: String(b.game) } : {}) };
      return { round: id, ms: game.ms };
    });
  }
  if (action === 'round_end') {
    let score = Math.max(0, Math.min(999, Math.floor(Number(b.score)) || 0));
    return go(c => {
      const box = boxAt(now), x = box && c.doc[box.id];
      if (!x || !x.rs || x.rs.id !== String(b.round || '')) fail(409, 'That round doesn\'t count. Start a new one.');
      const took = now - num(x.rs.at), id = x.rs.g, game = gameOf(box, id);
      x.rs = null;
      if (!game) fail(409, 'That round doesn\'t count. Start a new one.');
      if (took < (game.min || game.ms - 2000) || took > game.ms + 90000) return { gave: 0, score, late: took > game.ms };
      if (game.rate) score = Math.min(score, Math.floor(took / 1000 * game.rate));
      // (the zodiac animals: each one counts once, and only those that are out)
      if (box.animals && id === 'tangram') {
        const at = Math.floor(Number(b.at)), had = x.tg || [];
        if (!score || !(at >= 0) || at >= animalsOut(now)) return { gave: 0, score: 0 };
        x.won = num(x.won) + 1; if (!(x.gk || []).includes(id)) x.gk = [...(x.gk || []), id]; x.games = x.gk.length;
        if (had.includes(at)) return { gave: 0, score: 1, again: true };
        x.tg = [...had, at].sort((p, q) => p - q); x.tn = x.tg.length; x.n++;
        if (x.tn === box.animals.length) { c.items.push(box.zodiac); c.news.push({ text: 'All 12 zodiac animals', item: box.zodiac }); }
        return { gave: 1, score: 1 };
      }
      let best = false;
      if (box.best) { if (score > num(obj(x.bs)[id])) { best = num(obj(x.bs)[id]) > 0; x.bs = { ...obj(x.bs), [id]: score }; } if (id === 'dragon') x.pl = num(x.pl) + score; }
      const tier = game.tiers.filter(([s]) => score >= s).pop(), had = box.rounds ? num(obj(x.gd)[id]) : x.r, gives = tier && had < game.max ? tier[1] : 0;
      if (gives) { if (box.rounds) x.gd = { ...obj(x.gd), [id]: had + 1 }; else x.r++; x.n += gives; }
      if (tier && box.rounds) { x.won = num(x.won) + 1; if (!(x.gk || []).includes(id)) x.gk = [...(x.gk || []), id]; x.games = x.gk.length; }
      // (Bunny Shooter's carrots: never more than a round with the best gun you own can bring)
      if (box.arms && box.arms.game === id) {
        const top = Math.max(...box.arms.guns.filter((g, i) => !i || (x.gu || []).includes(g.id)).map(g => g.top)), got = Math.max(0, Math.min(top, score * 60, Math.floor(Number(b.carrots)) || 0));
        x.ca = Math.min(99999, num(x.ca) + got);
        return { gave: gives, score, carrots: got };
      }
      return { gave: gives, score, ...(best ? { best: true } : {}) };
    });
  }

  // A gun for Bunny Shooter, paid with its carrots
  if (action === 'gun') {
    return go(c => {
      const box = boxAt(now), x = box && box.arms && c.doc[box.id], gun = x && box.arms.guns.find((g, i) => i && g.id === String(b.id || ''));
      if (!gun) fail(404, 'That isn\'t for sale right now.');
      if ((x.gu || []).includes(gun.id)) fail(409, 'You already have this.');
      if (num(x.ca) < gun.price) fail(402, 'You don\'t have enough carrots.');
      x.ca = num(x.ca) - gun.price; x.gu = [...(x.gu || []), gun.id]; x.guns = x.gu.length + 1;
      return { bought: gun.id };
    }, 'buy that');
  }

  // One of today's hidden eggs
  if (action === 'find') {
    const key = String(b.key || '');
    return go(c => {
      const box = boxAt(now), hunt = box && box.hunt, x = box && c.doc[box.id];
      if (!hunt || !x) fail(410, 'The egg hunt isn\'t on right now.');
      const spots = spotsOf(hunt, me.name, now), at = spots.findIndex(p => p.key === key), s = spots[at], had = x.fd || [], kd = x.kd || [];
      if (!s) fail(404, 'That egg isn\'t there anymore.');
      if (had.includes(s.id)) fail(409, 'You already found that one.');
      x.fd = [...had, s.id]; x.ft = num(x.ft) + 1; x.n++;
      const kind = num((x.tk || [])[at]), fresh = !kd.includes(kind);
      if (fresh) x.kd = [...kd, kind].sort((p, q) => p - q);
      const all = x.fd.length >= hunt.perDay, done = fresh && x.kd.length === hunt.kinds.length;
      if (all) x.n += hunt.all;
      if (done) { c.items.push(hunt.done); c.news.push({ text: `All ${hunt.kinds.length} painted eggs found`, item: hunt.done }); }
      return { found: { kind, name: hunt.kinds[kind], fresh, have: (x.kd || []).length, today: x.fd.length, all } };
    }, 'pick that up');
  }

  // One of today's three lantern riddles: one try each
  if (action === 'riddle') {
    const i = Number(b.i), pick = Number(b.pick);
    return go(c => {
      const box = boxAt(now), x = box && box.stalls && c.doc[box.id], today = x && dayRiddles(me.name, now);
      if (!today) fail(410, 'There are no riddles right now.');
      if (!today[i] || !Number.isInteger(pick) || pick < 0 || pick > 3) fail(400, 'Pick an answer.');
      if (Number.isInteger(obj(x.rd)[i])) fail(409, 'You already answered that one.');
      const right = today[i].right === pick;
      x.rd = { ...obj(x.rd), [i]: pick };
      if (right) { x.rl = num(x.rl) + 1; x.n++; }
      return { riddle: { right, answer: today[i].right, gave: right ? 1 : 0 } };
    }, 'answer that');
  }

  if (action === 'newyear') {
    const box = boxAt(now), w = box && box.newyear;
    if (!w || now < w.from || now >= w.until) fail(410, 'That\'s only here on New Year\'s Day.');
    return go(c => {
      const x = c.doc[box.id];
      if (x.ny) fail(409, 'You already opened it.');
      x.ny = true; x.n += w.gives; c.orbs += w.orbs; c.items.push(w.item);
      return { welcomed: { orbs: w.orbs, gives: w.gives, item: { cat: limitedItemById(w.item).cat, id: w.item } } };
    }, 'open that');
  }

  if (action === 'pop') {
    const ev = eventAt(now);
    if (!ev || ev.id !== 'balldrop') fail(410, 'The event is over.');
    return go(c => {
      const today = dayKey(now);
      if (c.doc.p === today) fail(409, 'You already popped today\'s. Come back tomorrow.');
      c.doc.p = today;
      const orbs = 200 + Math.floor(roll() * 9) * 50;
      c.orbs += orbs;
      return { popped: { orbs, xp: Math.floor(c.addXp(40)) } };
    }, 'pop that');
  }

  if (action === 'welcome') {
    const box = boxAt(now), w = box && box.welcome;
    if (!w) fail(410, 'That\'s not open right now.');
    return go(c => {
      const x = c.doc[box.id];
      if (x.wel) fail(409, 'You already opened it.');
      x.wel = true; x.n += w.gives; c.orbs += w.orbs;
      if (now < w.itemUntil) c.items.push(w.item);
      return { welcomed: { orbs: w.orbs, gives: w.gives, item: now < w.itemUntil ? { cat: limitedItemById(w.item).cat, id: w.item } : null } };
    }, 'open that');
  }
  return fail(400, 'Unknown season action.');
}

// What a month adds: 404 until it begins, then the same for everyone, so browsers can keep it for a day.
export function seasonItems(env, month) {
  const id = month || '2027-01', head = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
  if (!monthsOut(seasonNow(env)).includes(id)) return new Response('{"error":"Not yet."}', { status: 404, headers: { ...head, 'Cache-Control': 'no-store' } });
  return new Response(JSON.stringify(PACKS[id]), { headers: { ...head, 'Cache-Control': 'public, max-age=86400' } });
}

// The Update Log's part about the passes. Only the ones that are out, from January 2027 on, and nothing about a later one.
const day = (ms, opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...opts }).format(ms);
const logAt = now => {
  const passes = SEASONS.filter(s => s.id >= '2027' && now >= s.from).map(s => {
    const items = new Set([...Object.values(s.free), ...Object.values(s.plus), ...extraItems(s), s.end].filter(Boolean)).size;
    return {
      id: s.id, from: s.from, date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(s.from), title: `${s.name}`, notes: [
        `The ${s.month} Seasonal Pass is out: ${s.levels} levels with Orbs, GubbyCoin and ${items} limited items.`,
        ...(s.log || []),
        `It's available until ${day(s.until - 1, { month: 'long', day: 'numeric' })}. Seasonal Pass+ needs Frixion Pro or higher.`,
      ],
    };
  });
  const games = MONTHLY_LOG.filter(g => now >= g.from).map(g => ({ ...g, date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(g.from) }));
  return [...passes, ...games].sort((a, b) => b.from - a.from);
};
export function seasonLog(env) {
  return new Response(JSON.stringify({ log: logAt(seasonNow(env)) }), { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
}
