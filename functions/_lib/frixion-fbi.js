// Frixion FBI extras (request #128, v4.86). The Black Market's Darkest Shades, Identity Erasing and Wanted Removal; the
// heat reducers (a new display name while wanted, Wanted Removal stacks) and the list the Black Market shows of them;
// a star off per hour online; the staff Reset stars and Escape; the Flashbang Trigger; and the Absolute Zero card
// freeze. frixion-hack.js imports this and hands fbiAction its own helpers in ctx (this file must never import
// frixion-hack.js, which imports it). Everything here is decided on the server: the page only asks.
//
// Where things live (all written only by the server):
// - the hack doc, referralCodes/hack_user_<name> (normHackData in frixion-hack.js):
//     wanted.disguise (bool), wanted.nameSeen ('n:' + the display name last seen; '' or missing = never seen),
//     wanted.onlineMs (online time counted toward the next star off), wanted.lastTick (the last heartbeat, ms),
//     wanted.removals ([end ms, ...] of live Wanted Removal stacks), identityErased (bool),
//     blackMarket.darkestShades (bool), protections.absoluteZero / flashbang (bool), protections.flashbangAt (ms)
// - bank card docs, referralCodes/bank_card_<pan>: frozenUntil (0 or missing: not frozen, -1: forever, else ms)
// - users/<name>.forcedTheme = { id, until } and users/<name>.credit: frixion-hack.js writes them from flashbangOnHack()
import { respectPct, respectTier } from './frixion-buffs.js';
import { jailOnRelease } from './frixion-jail.js';

export const BM_ITEMS = {
  darkestShades: { name: 'Darkest Shades', cost: 200000 },
  identityErase: { name: 'Identity Erasing', cost: 1000000, eggs: 100 },
  wantedRemoval: { name: 'Wanted Removal', cost: 50000 },
};
export const SECURITY_ITEMS = {
  absoluteZero: { name: 'Absolute Zero Transactions Freezer', cost: 150000 },
  flashbang: { name: 'Flashbang Trigger', cost: 80000 },
};
// The hack route actions fbiAction() answers (frixion-hack.js hands these over).
export const FBI_ACTIONS = ['bm_buy', 'online_tick', 'disguise_check', 'stars_reset', 'staff_escape', 'card_freeze'];

export const BOUNTY_PER_STAR = 15000;         // a bounty is always stars x 15,000
export const STAR_ONLINE_MS = 60 * 60000;     // a star off per 60 minutes online
export const ONLINE_TICK_CAP_MS = 6 * 60000;  // one heartbeat counts at most this much (the page sends one every 5 minutes)
export const DISGUISE_PCT = 10;               // a new display name while wanted: 10% less heat until 0 stars
export const REMOVAL_PCT = 5;                 // each Wanted Removal: 5% less heat for 60 s...
export const REMOVAL_MS = 60000;
export const REMOVAL_MAX_PCT = 25;            // ...stacking up to 25% (5 stacks)
const REMOVAL_MAX_STACKS = REMOVAL_MAX_PCT / REMOVAL_PCT;
export const LAUNDER_BEST_COUNT = 5;          // laundering into 5 accounts has the lowest heat (hack_cashout's splitRisk)
export const FLASHBANG_CD_MS = 3600000;       // a Flashbang Trigger goes off at most once an hour
export const FLASHBANG_THEME_MS = 5 * 60000;  // the hacker wears the white theme for 5 minutes
// NOTE: script.js has no theme called "Purest White". The jail's white look is the free Light theme ('light'), so the
// Flashbang uses that. If a real Purest White theme is added, put its id here.
export const FLASHBANG_THEME_ID = 'light';
export const FREEZE_MAX_MS = Math.round(100 * 365.25 * 86400000);   // a dated card freeze ends within 100 years

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const clampStars = v => Math.min(5, Math.max(0, Math.floor(num(v))));
const wantedOf = hk => obj(hk && hk.wanted);
const liveRemovals = (w, now) => (Array.isArray(w.removals) ? w.removals : [])
  .map(Number).filter(t => Number.isFinite(t) && t > now).sort((a, b) => a - b);
const normName = v => (typeof v === 'string' ? v.trim().slice(0, 64) : '');
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export const hasDarkestShades = hk => !!(hk && obj(hk.blackMarket).darkestShades === true);
// When the victim's Flashbang Trigger can go off again (0: it never has; given `now`, also 0 once it's ready).
export const flashbangReadyAt = (hk, now = 0) => {
  const at = num(obj(hk && hk.protections).flashbangAt);
  const ready = at > 0 ? at + FLASHBANG_CD_MS : 0;
  return now > 0 && ready <= now ? 0 : ready;
};
const disguiseLive = w => w.disguise === true && clampStars(w.stars) >= 1;

// What heat GAINS are multiplied by for the #128 reducers: x0.9 with the disguise (while 1+ stars), and 5% off per live
// Wanted Removal stack (up to 25%). They multiply each other; Respected Status is frixion-buffs.js's heatAfterRespect,
// applied on top by frixion-hack.js.
export function heatGainMultiplier(hk, now = Date.now()) {
  const w = wantedOf(hk);
  const disguise = disguiseLive(w) ? DISGUISE_PCT : 0;
  const removal = Math.min(REMOVAL_MAX_PCT, liveRemovals(w, now).length * REMOVAL_PCT);
  return ((100 - disguise) * (100 - removal)) / 10000;
}
// Everything together, Respected Status included (what a gain of 1 heat really adds).
export function totalHeatMultiplier(hk, u, now = Date.now()) {
  return ((100 - respectPct(u)) / 100) * heatGainMultiplier(hk, now);
}

// The account count to work laundering heat out with: with Identity Erasing every count (1 to 5) gets the lowest heat.
export function launderHeatCount(hk, n) {
  return hk && hk.identityErased === true ? LAUNDER_BEST_COUNT : n;
}

// The heat reducers someone has, for the Black Market's stash, vault and cash out lists. pct: how much less heat each
// gain is (0 for Identity Erasing, which works on laundering instead).
export function heatMods(hk, u, now = Date.now()) {
  const out = [];
  const w = wantedOf(hk);
  const rt = respectTier(u);
  if (rt > 0) {
    const pct = respectPct(u);
    out.push({ id: 'respect', name: `Respected Status ${ROMAN[rt - 1] || rt}`, pct, text: `${pct}% less heat` });
  }
  if (hk && hk.identityErased === true) {
    out.push({ id: 'identityErase', name: 'Identity Erasing', pct: 0, launder: true, text: 'Lowest heat when laundering into 1 to 5 accounts' });
  }
  if (disguiseLive(w)) {
    out.push({ id: 'disguise', name: 'New display name', pct: DISGUISE_PCT, text: `${DISGUISE_PCT}% less heat until you're back to 0 stars` });
  }
  const live = liveRemovals(w, now);
  if (live.length) {
    const pct = Math.min(REMOVAL_MAX_PCT, live.length * REMOVAL_PCT);
    out.push({
      id: 'wantedRemoval', name: 'Wanted Removal', pct, stacks: live.length, nextDropAt: live[0], endsAt: live[live.length - 1],
      text: `${pct}% less heat, ${live.length} use${live.length === 1 ? '' : 's'} active`,
    });
  }
  return out;
}

// The #128 bits of the hack summary, for publicHackSummary to merge in (wanted and protections are partial: merge them
// into the summary's own wanted and protections).
export function fbiSummary(hk, u, now = Date.now()) {
  const w = wantedOf(hk);
  const p = obj(hk && hk.protections);
  const starred = clampStars(w.stars) >= 1;
  const onlineMs = starred ? Math.min(STAR_ONLINE_MS, Math.max(0, num(w.onlineMs))) : 0;
  return {
    wanted: { disguise: disguiseLive(w), onlineMs, nextStarMs: starred ? STAR_ONLINE_MS - onlineMs : 0 },
    identityErased: !!(hk && hk.identityErased === true),
    darkestShades: hasDarkestShades(hk),
    heatMods: heatMods(hk, u, now),
    protections: { absoluteZero: p.absoluteZero === true, flashbang: p.flashbang === true, flashbangReadyAt: flashbangReadyAt(hk, now) },
  };
}

// The online heartbeat: counts the real time since the last one (at most ONLINE_TICK_CAP_MS; nothing for the first),
// takes a star off per STAR_ONLINE_MS online, keeps the bounty at stars x 15,000, and ends the disguise at 0 stars.
// The clock only runs with 1+ stars (at 0 it starts over).
export function starDecayTick(hk, now = Date.now()) {
  const h = { ...(hk || {}) };
  const w = { ...wantedOf(hk) };
  h.wanted = w;
  const last = Math.max(0, num(w.lastTick));
  const counted = last > 0 && now > last ? Math.min(ONLINE_TICK_CAP_MS, now - last) : 0;
  w.lastTick = now;
  const stars = clampStars(w.stars);
  if (stars < 1) {
    w.onlineMs = 0;
    w.disguise = false;
    return { hk: h, removed: 0, counted: 0 };
  }
  let online = Math.max(0, num(w.onlineMs)) + counted;
  const removed = Math.min(stars, Math.floor(online / STAR_ONLINE_MS));
  online -= removed * STAR_ONLINE_MS;
  const left = stars - removed;
  w.stars = left;
  if (removed > 0) w.bounty = left * BOUNTY_PER_STAR;
  if (left < 1) {
    w.onlineMs = 0;
    w.disguise = false;
    w.bounty = 0;
    w.reasons = [];
  } else {
    w.onlineMs = online;
  }
  return { hk: h, removed, counted };
}

// Remembers the display name without judging it (for wherever stars go up from 0, so a name changed while at 0
// stars never counts as a disguise later).
export function rememberDisplayName(hk, displayName) {
  return { ...(hk || {}), wanted: { ...wantedOf(hk), nameSeen: 'n:' + normName(displayName) } };
}
// The display name (users/<name>.displayName, read on the server) against the one last seen: a change while at 1+
// stars turns the disguise on; at 0 stars it's off. The first look only remembers the name.
export function disguiseCheck(hk, displayName, now = Date.now()) {
  void now;
  const h = { ...(hk || {}) };
  const w = { ...wantedOf(hk) };
  h.wanted = w;
  const seen = typeof w.nameSeen === 'string' && w.nameSeen.startsWith('n:') ? w.nameSeen : null;
  const cur = 'n:' + normName(displayName);
  if (clampStars(w.stars) < 1) w.disguise = false;
  else if (seen !== null && seen !== cur) w.disguise = true;
  w.nameSeen = cur;
  return h;
}

// Identity Erasing: 0 stars (no bounty), the current heat halved, and laundering's lowest heat until a sentence.
export function applyIdentityErase(hk) {
  const h = { ...(hk || {}) };
  h.wanted = { ...wantedOf(hk), stars: 0, bounty: 0, reasons: [], disguise: false, onlineMs: 0 };
  h.hotHeat = Math.max(0, num(h.hotHeat)) / 2;
  h.identityErased = true;
  return h;
}

// Wanted Removal: a star off (the bounty follows) and a new 60 s stack of 5% less heat (the 5 newest live ones count).
export function applyWantedRemoval(hk, now = Date.now()) {
  const h = { ...(hk || {}) };
  const w0 = wantedOf(hk);
  const w = { ...w0 };
  h.wanted = w;
  const stars = Math.max(0, clampStars(w0.stars) - 1);
  w.stars = stars;
  w.bounty = stars * BOUNTY_PER_STAR;
  w.removals = [...liveRemovals(w0, now), now + REMOVAL_MS].sort((a, b) => a - b).slice(-REMOVAL_MAX_STACKS);
  if (stars < 1) {
    w.disguise = false;
    w.onlineMs = 0;
    w.reasons = [];
  }
  return h;
}

// An AI Judge's sentence (caught or snitched) ends Identity Erasing.
export function clearOnSentence(hk) {
  return { ...(hk || {}), identityErased: false };
}

// A hacker's credit score after a Flashbang: 25% off (10% with Darkest Shades), at least 1 point; at 0 or less it drops
// by 25 points (10 with Darkest Shades).
export function flashbangCredit(score, shades = false) {
  const c = Math.trunc(num(score));
  const pct = shades ? 10 : 25;
  if (c <= 0) return c - pct;
  return c - Math.max(1, Math.round((c * pct) / 100));
}
// When a hack, drain or rob of a victim's card goes through: null if the victim has no Flashbang Trigger or it went off
// in the last hour. Otherwise the victim's hack doc with the cooldown started, the theme to force on the hacker
// (users/<hacker>.forcedTheme; null with Darkest Shades) and the hacker's new credit score (creditDelta: the change).
export function flashbangOnHack({ victimHk, hackerHasShades = false, hackerCredit = 0, now = Date.now() } = {}) {
  const p = obj(victimHk && victimHk.protections);
  if (p.flashbang !== true) return null;
  const at = Math.max(0, num(p.flashbangAt));
  if (at > 0 && now - at < FLASHBANG_CD_MS) return null;
  const before = Math.trunc(num(hackerCredit));
  const credit = flashbangCredit(before, !!hackerHasShades);
  return {
    victimHk: { ...victimHk, protections: { ...p, flashbangAt: now } },
    theme: hackerHasShades ? null : { id: FLASHBANG_THEME_ID, until: now + FLASHBANG_THEME_MS },
    credit,
    creditDelta: credit - before,
  };
}

// A card frozen by its owner (Absolute Zero) or by the Auto-Freeze Tripwire can't pay, be hacked or be robbed.
export function cardFrozen(card, now = Date.now()) {
  const f = num(card && card.frozenUntil);
  return f === -1 || f > now;
}

// A freeze's end from the page: { until: ms timestamp | -1 (forever) | 0 (unfreeze) } or { forMs: a length }. null if
// it makes no sense.
export function freezeUntilFrom(b, now = Date.now()) {
  const src = obj(b);
  if (src.forMs != null && src.forMs !== '') {
    const ms = Math.floor(num(src.forMs));
    return ms > 0 ? now + Math.min(FREEZE_MAX_MS, ms) : null;
  }
  if (src.until === null || src.until === undefined || src.until === '') return null;
  const t = Number(src.until);
  if (t === -1 || t === 0) return t;
  if (!Number.isFinite(t) || t <= now) return null;
  return Math.min(Math.floor(t), now + FREEZE_MAX_MS);
}

// Someone's real staff rank: their op / coowner / owner flags as the server resolves them (the Cloudflare root Owner
// included, made-up flags not), with /sfmode ignored. 1 = Admin, 2 = Co-Owner, 3+ = Owner.
export function staffRealRank(u, env = null, name = null, deps = null) {
  const plain = { ...obj(u), sfMode: false };
  if (deps && typeof deps.authorityRank === 'function') return Number(deps.authorityRank(env, name, plain)) || 0;
  return plain.owner === true ? 3 : plain.coowner === true ? 2 : plain.op === true ? 1 : 0;
}
// The Escape button: an Admin or higher, in /sfmode, in jail, and not put there by someone ranked above them. If the
// jail record says they weren't in /sfmode when the sentence started (jail.sfMode === false), turning it on later
// doesn't count. (A record without jail.sfMode is taken as fine.)
export function canStaffEscape(hk, realRank, sfMode, jailed) {
  if (!(num(realRank) >= 1) || sfMode !== true || !jailed) return false;
  const j = obj(hk && hk.jail);
  if (j.sfMode === false) return false;
  return !(j.byHigherRank === true && num(j.enforcerRank) > num(realRank));
}

const eggsFound = (eggDoc, EGGS) => {
  const list = eggDoc && eggDoc.data && Array.isArray(eggDoc.data.found) ? eggDoc.data.found : [];
  return new Set(list.filter(id => typeof id === 'string' && (!EGGS || own(EGGS, id)))).size;
};

// The hack route's #128 actions. ctx = { env, b, deps, me, now, resU, normHackData, isJailed, publicHackSummary,
// defaultHackData, hackUserPath, setDocWrite }; deps is the hack route's own (fsGetMany, fsCommit, fail, mine,
// slowDown, docName, enc, prepareCardCharge, walletPath, cardPath, EGGS, authorityRank). Every answer is
// { ok: true, ...publicHackSummary, ...the action's own fields }.
export async function fbiAction(action, ctx) {
  const { env, deps, me } = ctx;
  const b = obj(ctx.b);
  const now = num(ctx.now) || Date.now();
  const { fsGetMany, fsCommit, fail } = deps;
  const setDocWrite = ctx.setDocWrite || deps.setDocWrite;
  const hackPath = ctx.hackUserPath || deps.hackUserPath;
  const slow = (key, most) => { if (typeof deps.slowDown === 'function') deps.slowDown(`${key}:${me.name}`, most); };

  // the hack doc through frixion-hack.js's normHackData, keeping the #128 fields even if it doesn't know them
  const normHk = hkDoc => {
    const raw = hkDoc && hkDoc.data;
    const base = typeof ctx.normHackData === 'function' ? ctx.normHackData(raw)
      : { ...(typeof ctx.defaultHackData === 'function' ? ctx.defaultHackData() : {}), ...obj(raw) };
    const hk = { ...base };
    if (raw && typeof raw === 'object') {
      for (const k of ['identityErased', 'blackMarket', 'jailShop']) if (hk[k] === undefined && raw[k] !== undefined) hk[k] = raw[k];
    }
    hk.wanted = { ...obj(hk.wanted) };
    hk.protections = { ...obj(hk.protections) };
    return hk;
  };
  const load = async (extra = []) => {
    const docs = await fsGetMany(env, [`users/${me.name}`, hackPath(me.name), ...extra]);
    const prof = docs[0], hkDoc = docs[1];
    const u0 = deps.mine(prof, me);
    const u = typeof ctx.resU === 'function' ? await ctx.resU(me.name, u0) : u0;
    return { prof, hkDoc, u, hk: normHk(hkDoc), rest: docs.slice(2) };
  };
  const answer = (hk, u, extra = {}) => ({
    ok: true,
    ...(typeof ctx.publicHackSummary === 'function' ? ctx.publicHackSummary(hk, u, now, env, me.name, deps) : {}),
    ...extra,
  });
  const hkWrite = (hk, hkDoc) => setDocWrite(env, hackPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false });
  const jailedNow = (hk, u) => (typeof ctx.isJailed === 'function'
    ? !!ctx.isJailed(hk, now, u, env, me.name, deps)
    : num(obj(hk.jail).until) > now);
  const orbsWrites = (chg, prof) => (chg && chg.selfMainDelta
    ? [{ transform: { document: deps.docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: deps.enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }]
    : []);
  const maskWrite = (path, fields, updateTime) => ({
    update: { name: deps.docName(env, path), fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, deps.enc(v)])) },
    updateMask: { fieldPaths: Object.keys(fields) },
    currentDocument: { updateTime },
  });

  if (action === 'bm_buy') {
    const item = String(b.item || '');
    const def = own(BM_ITEMS, item) ? BM_ITEMS[item] : null;
    if (!def) fail(400, "That isn't sold here.");
    slow('hackbm', 20);
    for (let i = 0; i < 5; i++) {
      const { prof, hkDoc, u, hk, rest } = await load(item === 'identityErase' ? [`eggs/${me.name}`] : []);
      if (jailedNow(hk, u)) fail(403, "You can't shop here from jail.");
      if (item === 'darkestShades' && hasDarkestShades(hk)) fail(409, 'You already have Darkest Shades.');
      if (item === 'identityErase') {
        if (hk.identityErased === true) fail(409, 'Your identity is already erased.');
        const found = eggsFound(rest[0], deps.EGGS);
        if (found < def.eggs) fail(403, `You need ${def.eggs} easter eggs found for this (you have ${found}).`);
      }
      if (item === 'wantedRemoval') {
        const immune = staffRealRank(u, env, me.name, deps) >= 2 && u && u.sfMode !== true;   // (their stars are hidden and cleared)
        if (immune || clampStars(hk.wanted.stars) < 1) fail(400, "You don't have any stars to remove.");
      }
      const chg = await deps.prepareCardCharge(env, me, prof, u, def.cost, { card: b.card, cardId: b.cardId, label: `Black Market: ${def.name}` });
      const next = item === 'darkestShades' ? { ...hk, blackMarket: { ...obj(hk.blackMarket), darkestShades: true } }
        : item === 'identityErase' ? applyIdentityErase(hk)
        : applyWantedRemoval(hk, now);
      const done = await fsCommit(env, [...orbsWrites(chg, prof), ...(chg.extraWrites || []), hkWrite(next, hkDoc)]);
      if (done) return answer(next, u, { item, cost: def.cost, paidWith: chg.paidWith || null });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'online_tick') {
    slow('hacktick', 6);
    for (let i = 0; i < 4; i++) {
      const { hkDoc, u, hk } = await load();
      const w = hk.wanted;
      if (!hkDoc || (clampStars(w.stars) < 1 && w.disguise !== true && !num(w.onlineMs))) return answer(hk, u, { removed: 0 });
      const { hk: next, removed } = starDecayTick(hk, now);
      if (await fsCommit(env, [hkWrite(next, hkDoc)])) return answer(next, u, { removed });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'disguise_check') {
    slow('hackname', 10);
    for (let i = 0; i < 4; i++) {
      const { prof, hkDoc, u, hk } = await load();
      const before = hk.wanted;
      const next = disguiseCheck(hk, prof && prof.data ? prof.data.displayName : '', now);
      const turnedOn = next.wanted.disguise === true && before.disguise !== true;
      const changed = next.wanted.nameSeen !== before.nameSeen || (next.wanted.disguise === true) !== (before.disguise === true);
      const extra = () => ({ disguiseOn: disguiseLive(next.wanted), turnedOn });
      // (no hack doc yet means no stars yet: nothing worth a write)
      if (!changed || !hkDoc) return answer(hkDoc ? next : hk, u, hkDoc ? extra() : { disguiseOn: false, turnedOn: false });
      if (await fsCommit(env, [hkWrite(next, hkDoc)])) return answer(next, u, extra());
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'stars_reset') {
    slow('hackreset', 10);
    for (let i = 0; i < 4; i++) {
      const { hkDoc, u, hk } = await load();
      if (staffRealRank(u, env, me.name, deps) < 1) fail(403, "You can't do that.");
      const w = hk.wanted;
      if (!hkDoc || (clampStars(w.stars) < 1 && num(w.bounty) <= 0)) return answer(hk, u, { reset: false });
      const next = { ...hk, wanted: { ...w, stars: 0, bounty: 0, reasons: [], disguise: false, onlineMs: 0 } };
      if (await fsCommit(env, [hkWrite(next, hkDoc)])) return answer(next, u, { reset: true });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'staff_escape') {
    for (let i = 0; i < 4; i++) {
      const { hkDoc, u, hk } = await load();
      const jailed = jailedNow(hk, u);
      if (!jailed) fail(400, "You're not in jail.");
      if (!canStaffEscape(hk, staffRealRank(u, env, me.name, deps), !!(u && u.sfMode === true), jailed)) fail(403, "You can't do that.");
      const freeJail = typeof ctx.defaultHackData === 'function' ? ctx.defaultHackData().jail : { until: 0, clicks: 0 };
      const next = { ...hk, jail: freeJail, ...(hk.jailShop ? { jailShop: jailOnRelease(hk.jailShop, now) } : {}) };
      if (await fsCommit(env, [hkWrite(next, hkDoc)])) return answer(next, u, { escaped: true, staffEscape: true });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'card_freeze') {
    slow('hackfreeze', 20);
    const until = freezeUntilFrom(b, now);
    if (until === null) fail(400, 'Pick how long to freeze them for.');
    const all = b.cards === 'all';
    const list = Array.isArray(b.cards) ? b.cards : (typeof b.cards === 'string' && !all ? [b.cards] : []);
    const want = all ? null : [...new Set(list.map(x => String(x == null ? '' : x).replace(/\D+/g, '')).filter(x => /^\d{16}$/.test(x)))];
    if (!all && !want.length) fail(400, 'Pick at least one card.');
    if (want && want.length > 60) fail(400, 'That is too many cards at once.');
    for (let i = 0; i < 5; i++) {
      const { u, hk, rest } = await load([deps.walletPath(me.name)]);
      if (until !== 0 && jailedNow(hk, u)) fail(403, "You can't do that from jail.");   // (unfreezing is fine, or nobody could pay their bail)
      if (hk.protections.absoluteZero !== true) fail(403, 'You need the Absolute Zero Transactions Freezer for that.');
      const wal = rest[0] && rest[0].data ? rest[0].data : {};
      const myIds = [...new Set((Array.isArray(wal.cardIds) ? wal.cardIds : []).map(x => String(x || '')).filter(Boolean))];
      const ids = all ? myIds.slice(0, 60) : want;
      if (!all && ids.some(id => !myIds.includes(id))) fail(404, "That card isn't yours.");
      if (!ids.length) fail(400, "You don't have any cards to freeze.");
      const cDocs = await fsGetMany(env, ids.map(deps.cardPath));
      const writes = [], cards = [];
      for (let k = 0; k < ids.length; k++) {
        const d = cDocs[k];
        if (!d || !d.data || d.data.owner !== me.name) {
          if (all) continue;
          fail(404, "That card isn't yours.");
        }
        const c = d.data;
        cards.push({ id: ids[k], last4: String(c.number || ids[k]).slice(-4), type: c.type || '', isMain: !!c.isMain, frozenUntil: until });
        if (num(c.frozenUntil) !== until) writes.push(maskWrite(deps.cardPath(ids[k]), { frozenUntil: until }, d.updateTime));
      }
      if (!cards.length) fail(400, "You don't have any cards to freeze.");
      if (!writes.length || await fsCommit(env, writes)) return answer(hk, u, { until, frozenCards: cards, changed: writes.length });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  fail(400, 'Unknown hack action.');
}
