// Buffs (#141, v4.85; made new for requests 153 and 157, 2026-12-28). Only the Factory's discount is permanent
// (frixion-delivery.js); every buff here runs out. A tier lasts BUFF_SECONDS. script.js shows them with the same numbers
// (the Buffs window), so change both together. What they are worth is decided here, never by the page:
//   Giving      users.buffs.giving / respect / income = { t: tier, until, last }   buying something from someone's wishlist
//   Gambling    users.casino (streak, grace; the Jackpot comes from day, n and at)  playing, winning, inviting people
//   Gaming      orbDays/<name> (day, got, at)                                       earning Orbs from games
//   Mischievous the hack document's buffs { ghost, gear, cloakUntil }               laundering, hacking, breaking out of jail
// users.buffs also keeps the totals { given, got, gifts, gotGifts } for the titles.
export const BUFF_SECONDS = [60, 120, 240, 480, 1000];
const num = v => Math.max(0, Number(v) || 0);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const msOf = v => (v instanceof Date ? v.getTime() : typeof v === 'string' ? Date.parse(v) || 0 : num(v));
export const lasts = t => (t > 0 ? BUFF_SECONDS[Math.min(t, 5) - 1] * 1000 : 0);
const day = now => new Date(now).toISOString().slice(0, 10);

// The tier a buff has now (0: none, or it ran out)
export const tierNow = (b, max, now = Date.now()) => (isObj(b) && num(b.until) > now ? Math.min(max, Math.floor(num(b.t))) : 0);
// One more of what gives a buff. `amount`: what was paid for it. At least as much as the last time: the next tier with its
// whole time. Less: that part of the tier's time comes back. At the highest tier nothing changes until it runs out.
export function raised(b, max, now, amount = 0) {
  const t = tierNow(b, max, now), last = num(isObj(b) && b.last);
  if (t >= max) return b;
  if (t > 0 && amount < last) return { ...b, until: Math.min(now + lasts(t), num(b.until) + Math.floor(lasts(t) * amount / last)) };
  return { t: t + 1, until: now + lasts(t + 1), last: amount };
}

// ---------- Giving ----------
export const GIVING_MAX = 5, RESPECT_MAX = 3, INCOME_MAX = 5;
export const givingTier = (u, now) => tierNow(u && u.buffs && u.buffs.giving, GIVING_MAX, now);
export const respectTier = (u, now) => tierNow(u && u.buffs && u.buffs.respect, RESPECT_MAX, now);
export const shopDiscountPct = (u, now) => givingTier(u, now) * 2;       // 2, 4, 6, 8 and 10% off the Shop
export const respectPct = (u, now) => respectTier(u, now) * 10;          // +10, 20 and 30% credit score gains, 10, 20 and 30% less FBI heat
// A Shop price after the Blessing of Giving, in whole Orbs.
export const discounted = (price, pct) => (pct > 0 && price > 0 ? price - Math.floor(price * pct / 100) : price);
// FBI heat someone with Respected Status picks up (it's added to a 0-100 meter, so it may have a fraction).
export const heatAfterRespect = (u, gain) => gain * (100 - respectPct(u)) / 100;

// Passive Income: every second a part of the Orbs on the main card, 0.0002% a tier (the whole 1,000 seconds of V: 1%), at
// most 20,000 a day. Worked out when it's collected: from the last time until now, on the smaller of what was there then
// and what is there now.
export const INCOME_RATE = 0.000002, INCOME_DAY = 20000;
export function incomeDue(u, now) {
  const b = isObj(u && u.buffs) ? u.buffs : {}, inc = isObj(b.income) ? b.income : null, d = isObj(b.incomeDay) ? b.incomeDay : {};
  if (!inc || !(num(inc.from) > 0) || num(inc.from) >= num(inc.until)) return null;
  const to = Math.min(now, num(inc.until)), sec = Math.max(0, to - num(inc.from)) / 1000, got = d.d === day(now) ? num(d.n) : 0;
  const base = Math.min(num(inc.base), num(u.orbs)), sum = base * INCOME_RATE * Math.min(INCOME_MAX, num(inc.t)) * sec + Math.min(1, num(inc.rest));
  const gain = Number.isFinite(sum) ? Math.max(0, Math.min(Math.floor(sum), INCOME_DAY - got)) : 0;
  return { gain, over: to >= num(inc.until), income: { ...inc, from: to, base: num(u.orbs) + gain, rest: Number.isFinite(sum) ? sum - Math.floor(sum) : 0 }, incomeDay: { d: day(now), n: got + gain } };
}
// Orbs that go to somebody else, to another card or into cash don't earn here anymore, also not when as many are back by the
// time it's collected (one pile of Orbs would earn on many accounts). Goes along with the charge, in the giver's transforms.
export const incomeLess = (u, delta, enc, now = Date.now()) => (delta < 0 && tierNow(u && u.buffs && u.buffs.income, INCOME_MAX, now) ? [{ fieldPath: 'buffs.income.base', minimum: enc(Math.max(0, num(u.orbs) + delta)) }] : []);
// What buying something from a wishlist does to the buyer's three buffs: { gain (Passive Income so far), fields of users.buffs }
export function afterGift(u, amount, now) {
  const b = isObj(u && u.buffs) ? u.buffs : {}, due = incomeDue(u, now), gain = due ? due.gain : 0;
  const was = tierNow(b.income, INCOME_MAX, now), inc = raised(due ? due.income : b.income, INCOME_MAX, now, amount);
  return { gain, set: {
    giving: raised(b.giving, GIVING_MAX, now, amount), respect: raised(b.respect, RESPECT_MAX, now, amount),
    income: was ? inc : { ...inc, from: now, base: num(u.orbs) + gain, rest: 0 },
    ...(due ? { incomeDay: due.incomeDay } : {}),
  } };
}

// ---------- Gambling ----------
// What they add is paid on top of a bet's result; the draws (casino-fair.js) stay as they are. All of them at their highest
// tier give 2.5 of every 100 Orbs bet, and the house keeps 3 (2.7 in Roulette), so the Casino stays ahead. In Blackjack, where
// it keeps about 1, they work at a fifth.
export const JACKPOT_AT = [10, 30, 60, 100, 150];     // Casino games today
const JACKPOT_PCT = 0.001, STREAK_CHANCE = 0.0015, GRACE_CHANCE = [0, 0.006, 0.0125];
export const jackpotTier = (c, now) => { const t = isObj(c) && c.day === day(now) ? JACKPOT_AT.filter(n => num(c.n) >= n).length : 0; return t && msOf(c.at) + lasts(t) > now ? t : 0; };
export const streakTier = (c, now) => tierNow(c && c.streak, 5, now);
export const graceTier = (c, now) => tierNow(c && c.grace, 2, now);
// What the buffs add to a finished bet: { n: Orbs, by: which buffs }. a and b: this bet's two random numbers (0 to 1).
export function casinoBonus(c, stake, payout, a, b, blackjack, now) {
  const k = blackjack ? 0.2 : 1, by = [];
  let n = 0;
  if (payout > stake) {
    const j = Math.floor(payout * JACKPOT_PCT * jackpotTier(c, now) * k);
    if (j > 0) { n += j; by.push('jackpot'); }
    if (a < STREAK_CHANCE * streakTier(c, now) * k) { n += payout; by.push('streak'); }
  } else if (payout < stake && b < GRACE_CHANCE[graceTier(c, now)] * k) { n = stake - payout; by.push('grace'); }
  return n > 0 && Number.isFinite(n) ? { n, by } : null;
}
// Welcoming Grace: everyone who joined with your code is worth one tier, and it starts with your next Casino game.
export function graceStart(c, friends, now) {
  const g = isObj(c && c.grace) ? c.grace : {}, left = Math.max(0, Math.floor(num(friends)) - Math.floor(num(g.used))), t = graceTier(c, now), add = Math.min(2 - t, left);
  return add > 0 ? { t: t + add, until: now + lasts(t + add), used: num(g.used) + add } : null;
}

// ---------- Gaming ----------
export const MAGNET_AT = [500, 2000, 5000, 10000];    // Orbs earned from games today
export const magnetTier = (d, now) => { const t = isObj(d) && d.day === day(now) ? MAGNET_AT.filter(n => num(d.got) >= n).length : 0; return t && msOf(d.at) + lasts(t) > now ? t : 0; };
export const magnetPct = t => t * 20;                 // 20, 40, 60 and 80% more

// ---------- Mischievous ----------
export function normHackBuffs(raw) {
  const r = isObj(raw) ? raw : {}, one = b => (isObj(b) ? { t: Math.floor(num(b.t)), until: num(b.until), last: num(b.last) } : { t: 0, until: 0, last: 0 }), g = isObj(r.ghost) ? r.ghost : {};
  return { ghost: { ...one(g), from: num(g.from), day: typeof g.day === 'string' ? g.day : '', n: num(g.n) }, gear: one(r.gear), cloakUntil: num(r.cloakUntil) };
}
export const ghostTier = (hk, now) => tierNow(hk && hk.buffs && hk.buffs.ghost, 5, now);
export const gearTier = (hk, now) => tierNow(hk && hk.buffs && hk.buffs.gear, 5, now);
export const cloaked = (hk, now) => num(hk && hk.buffs && hk.buffs.cloakUntil) > now;
export const CLOAK_MS = 60000;
// Ghost Cloner: every 5 seconds a 4% chance a tier for ghost Orbs, 1% of the stash each time (1 to 500), at most 10,000 a day.
// Works out the time since the last look, changes hk and says how often it hit: null if there was nothing to look at yet.
export const GHOST_MS = 5000, GHOST_CHANCE = 0.04, GHOST_DAY = 10000;
export function ghostWork(hk, now, rand) {
  const g = hk && hk.buffs && hk.buffs.ghost;
  if (!g || !(g.from > 0) || g.from >= g.until) return null;
  const ticks = Math.floor((Math.min(now, g.until) - g.from) / GHOST_MS), over = now >= g.until;
  if (ticks < 4 && !over) return null;
  if (g.day !== day(now)) { g.day = day(now); g.n = 0; }
  let hits = 0, made = 0;
  for (let i = 0; i < Math.min(ticks, 200) && hk.hotOrbs > 0 && g.n < GHOST_DAY; i++) {
    if (rand() >= GHOST_CHANCE * Math.min(5, g.t)) continue;
    const n = Math.min(GHOST_DAY - g.n, Math.max(1, Math.min(500, Math.round(hk.hotOrbs / 100))));
    hk.hotOrbs += n; g.n += n; made += n; hits++;
  }
  g.from = over ? g.until : g.from + ticks * GHOST_MS;
  return { hits, made };
}
// Laundering raises the Ghost Cloner (by how much was laundered), a card cracked raises the Gear Enhancement
export function afterLaunder(hk, amount, now) {
  const g = hk.buffs.ghost, was = tierNow(g, 5, now);
  hk.buffs.ghost = { ...g, ...raised(g, 5, now, amount), from: was ? g.from : now };
}
export function afterCrack(hk, now) { hk.buffs.gear = { ...hk.buffs.gear, ...raised(hk.buffs.gear, 5, now) }; }
// Gear Enhancement: the 2FA target 10% wider and 5% slower a tier, and one byte less to sort from III on
export const geared = (pin, t) => ({ ...pin, width: Math.round(pin.width * (1 + t / 10)), speed: Math.round(pin.speed * (1 - t / 20) * 100) / 100 });
export const gearedBytes = (n, t) => Math.max(2, n - (t >= 3 ? 1 : 0));
// for the page
export const hackBuffsView = (hk, now) => { const b = normHackBuffs(hk.buffs); return { ghost: { t: ghostTier(hk, now), until: b.ghost.until, today: b.ghost.day === day(now) ? b.ghost.n : 0 }, gear: { t: gearTier(hk, now), until: b.gear.until }, cloakUntil: cloaked(hk, now) ? b.cloakUntil : 0 }; };
