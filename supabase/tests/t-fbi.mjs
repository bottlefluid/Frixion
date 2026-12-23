// Tests for functions/_lib/frixion-fbi.js (#128, v4.86): the heat reducers and how they stack and run out, a star off
// per hour online (gaps and the per-heartbeat cap), the display-name disguise, Identity Erasing, Wanted Removal, the
// Flashbang Trigger's cooldown and credit math, frozen cards, and every fbiAction against an in-memory stand-in for the
// database. No database or server needed: run it with plain node.
import * as F from '../../functions/_lib/frixion-fbi.js';

let pass = 0, fail = 0;
const section = t => console.log('\n' + t);
const check = (label, ok, info) => {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { fail++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 400) : '')); }
};
const near = (a, b) => Math.abs(a - b) < 1e-9;
const MIN = 60000, T0 = Date.UTC(2026, 11, 21, 12, 0, 0);
const hkWith = (wanted = {}, extra = {}) => ({ hotHeat: 0, wanted: { stars: 0, bounty: 0, reasons: [], lastCrimeAt: 0, ...wanted }, protections: {}, ...extra });

section('1. Heat gain multiplier');
check('Nothing: x1', F.heatGainMultiplier(hkWith(), T0) === 1);
check('Garbage doc: x1', F.heatGainMultiplier(null, T0) === 1 && F.heatGainMultiplier({ wanted: 'x' }, T0) === 1);
check('Disguise with 1 star: x0.9', near(F.heatGainMultiplier(hkWith({ stars: 1, disguise: true }), T0), 0.9));
check('Disguise at 0 stars does nothing', F.heatGainMultiplier(hkWith({ stars: 0, disguise: true }), T0) === 1);
check('One live Wanted Removal: x0.95', near(F.heatGainMultiplier(hkWith({ removals: [T0 + 30000] }), T0), 0.95));
check('Three live: x0.85', near(F.heatGainMultiplier(hkWith({ removals: [T0 + 1, T0 + 2, T0 + 3] }), T0), 0.85));
check('Seven live: capped at 25% off (x0.75)', near(F.heatGainMultiplier(hkWith({ removals: [1, 2, 3, 4, 5, 6, 7].map(k => T0 + k) }), T0), 0.75));
check('Expired stacks don\'t count', near(F.heatGainMultiplier(hkWith({ removals: [T0 - 1, T0, T0 + 5] }), T0), 0.95));
check('A stack ends right at its time', F.heatGainMultiplier(hkWith({ removals: [T0 + 60000] }), T0 + 60000) === 1);
check('Disguise and 5 stacks multiply: x0.675', near(F.heatGainMultiplier(hkWith({ stars: 3, disguise: true, removals: [1, 2, 3, 4, 5].map(k => T0 + k) }), T0), 0.675));
check('Junk in removals is ignored', near(F.heatGainMultiplier(hkWith({ removals: ['x', null, T0 + 9] }), T0), 0.95));
const respected = { buffs: { got: 50000 } };   // Respected Status II: 20% less
check('With Respected Status II: x0.8 x0.9 = 0.72', near(F.totalHeatMultiplier(hkWith({ stars: 1, disguise: true }), respected, T0), 0.72));

section('2. Laundering with Identity Erasing');
check('Not erased: the real count', [1, 2, 3, 4, 5].every(n => F.launderHeatCount(hkWith(), n) === n));
check('Erased: every count is the best one (5)', [1, 2, 3, 4, 5].every(n => F.launderHeatCount(hkWith({}, { identityErased: true }), n) === 5));
check('No doc: the real count', F.launderHeatCount(null, 3) === 3);

section('3. The heat reducers list');
check('Nobody has any', F.heatMods(hkWith(), {}, T0).length === 0);
{
  const mods = F.heatMods(hkWith({ stars: 2, disguise: true, removals: [T0 + 10000, T0 + 50000, T0 - 5] }, { identityErased: true }), { buffs: { got: 250000 } }, T0);
  const by = Object.fromEntries(mods.map(m => [m.id, m]));
  check('Respected Status III: 30%', by.respect && by.respect.pct === 30 && by.respect.name === 'Respected Status III', by.respect);
  check('Identity Erasing listed (works on laundering)', by.identityErase && by.identityErase.pct === 0 && by.identityErase.launder === true);
  check('Disguise: 10%', by.disguise && by.disguise.pct === 10);
  check('Wanted Removal: 2 live stacks, 10%, ends at the last one', by.wantedRemoval && by.wantedRemoval.pct === 10 && by.wantedRemoval.stacks === 2
    && by.wantedRemoval.nextDropAt === T0 + 10000 && by.wantedRemoval.endsAt === T0 + 50000, by.wantedRemoval);
  check('Every entry has a name and plain text, no emoji', mods.every(m => m.name && m.text && !/[\u{1F000}-\u{1FFFF}\u2600-\u27BF]/u.test(m.name + m.text)));
}
check('Disguise left over at 0 stars isn\'t listed', !F.heatMods(hkWith({ stars: 0, disguise: true }), {}, T0).some(m => m.id === 'disguise'));
{
  const s = F.fbiSummary(hkWith({ stars: 2, onlineMs: 20 * MIN }, { protections: { absoluteZero: true, flashbang: true, flashbangAt: T0 }, blackMarket: { darkestShades: true } }), {}, T0);
  check('fbiSummary: online time and time to the next star', s.wanted.onlineMs === 20 * MIN && s.wanted.nextStarMs === 40 * MIN, s.wanted);
  check('fbiSummary: protections and Darkest Shades', s.protections.absoluteZero && s.protections.flashbang && s.protections.flashbangReadyAt === T0 + 3600000 && s.darkestShades === true, s);
}

section('4. A star off per hour online');
{
  let hk = hkWith({ stars: 2, bounty: 30000 });
  let r = F.starDecayTick(hk, T0);
  check('The first heartbeat only starts the clock', r.removed === 0 && r.counted === 0 && r.hk.wanted.lastTick === T0 && r.hk.wanted.onlineMs === 0, r);
  hk = r.hk;
  let removed = 0;
  for (let k = 1; k <= 11; k++) { r = F.starDecayTick(hk, T0 + k * 5 * MIN); hk = r.hk; removed += r.removed; }
  check('55 minutes online: no star off yet', removed === 0 && hk.wanted.stars === 2 && hk.wanted.onlineMs === 55 * MIN, hk.wanted);
  r = F.starDecayTick(hk, T0 + 60 * MIN); hk = r.hk;
  check('60 minutes: one star off, bounty follows (15,000)', r.removed === 1 && hk.wanted.stars === 1 && hk.wanted.bounty === 15000 && hk.wanted.onlineMs === 0, hk.wanted);
  r = F.starDecayTick(hk, T0 + 60 * MIN + 2 * 3600000); hk = r.hk;
  check('A 2-hour gap (offline) counts only 6 minutes', r.counted === 6 * MIN && r.removed === 0 && hk.wanted.onlineMs === 6 * MIN, r);
  r = F.starDecayTick(hk, T0 + 60 * MIN + 2 * 3600000 - 1000); hk = r.hk;
  check('A heartbeat from the past counts nothing', r.counted === 0, r);
}
{
  const hk = hkWith({ stars: 1, bounty: 15000, disguise: true, onlineMs: 59 * MIN, lastTick: T0 - 3 * MIN, reasons: ['Escaped Frixion Prison'] });
  const r = F.starDecayTick(hk, T0);
  check('Last star off: bounty 0, disguise over, clock reset', r.removed === 1 && r.hk.wanted.stars === 0 && r.hk.wanted.bounty === 0
    && r.hk.wanted.disguise === false && r.hk.wanted.onlineMs === 0 && r.hk.wanted.reasons.length === 0, r.hk.wanted);
  check('The doc passed in isn\'t changed', hk.wanted.stars === 1 && hk.wanted.onlineMs === 59 * MIN);
}
{
  const r = F.starDecayTick(hkWith({ stars: 0, onlineMs: 40 * MIN, disguise: true, lastTick: T0 - MIN }), T0);
  check('At 0 stars the clock doesn\'t bank time', r.removed === 0 && r.hk.wanted.onlineMs === 0 && r.hk.wanted.disguise === false && r.hk.wanted.lastTick === T0, r.hk.wanted);
  const r2 = F.starDecayTick(hkWith({ stars: 3, onlineMs: 150 * MIN, lastTick: T0 - 5 * MIN }), T0);
  check('Stored time over an hour takes several stars at once (never below 0)', r2.removed === 2 && r2.hk.wanted.stars === 1 && r2.hk.wanted.onlineMs === 35 * MIN, r2);
  const r3 = F.starDecayTick(hkWith({ stars: 9, onlineMs: -5, lastTick: 'x' }), T0);
  check('Junk numbers are made safe (stars capped at 5)', r3.removed === 0 && r3.hk.wanted.stars === 5 && r3.hk.wanted.onlineMs === 0, r3.hk.wanted);
}

section('5. The display-name disguise');
{
  let hk = hkWith({ stars: 1 });
  hk = F.disguiseCheck(hk, 'Al', T0);
  check('First look only remembers the name', hk.wanted.disguise !== true && hk.wanted.nameSeen === 'n:Al', hk.wanted);
  hk = F.disguiseCheck(hk, '  Al ', T0);
  check('Same name (spaces trimmed): nothing', hk.wanted.disguise !== true);
  hk = F.disguiseCheck(hk, 'Bo', T0);
  check('A new name with 1+ stars: disguise on', hk.wanted.disguise === true && hk.wanted.nameSeen === 'n:Bo');
  hk = F.disguiseCheck(hk, 'Al', T0);
  check('Changing back keeps it on', hk.wanted.disguise === true);
  hk = F.disguiseCheck({ ...hk, wanted: { ...hk.wanted, stars: 0 } }, 'Al', T0);
  check('At 0 stars it\'s off', hk.wanted.disguise === false);
}
{
  let hk = F.disguiseCheck(hkWith({ stars: 0 }), 'Al', T0);
  hk = F.disguiseCheck(hk, 'Bo', T0);
  check('A change at 0 stars doesn\'t count...', hk.wanted.disguise === false && hk.wanted.nameSeen === 'n:Bo');
  hk = F.disguiseCheck({ ...hk, wanted: { ...hk.wanted, stars: 1 } }, 'Bo', T0);
  check('...even after a star shows up', hk.wanted.disguise === false);
  hk = F.disguiseCheck(hk, '', T0);
  check('Clearing the display name (back to the username) is a change', hk.wanted.disguise === true && hk.wanted.nameSeen === 'n:');
}
{
  const hk = F.disguiseCheck(hkWith({ stars: 2, nameSeen: '' }), 'Al', T0);
  check('An empty nameSeen counts as never seen (no disguise)', hk.wanted.disguise !== true && hk.wanted.nameSeen === 'n:Al');
  const hk2 = F.disguiseCheck(F.rememberDisplayName(hkWith({ stars: 2 }), 'Al'), 'Al', T0);
  check('rememberDisplayName then the same name: no disguise', hk2.wanted.disguise !== true);
}

section('6. Identity Erasing and Wanted Removal');
{
  const hk = hkWith({ stars: 4, bounty: 60000, disguise: true, onlineMs: 10 * MIN, removals: [T0 + 1000], nameSeen: 'n:Al' }, { hotHeat: 73 });
  const e = F.applyIdentityErase(hk);
  check('Stars and bounty to 0, heat halved', e.wanted.stars === 0 && e.wanted.bounty === 0 && near(e.hotHeat, 36.5), e);
  check('Erased; disguise and clock over; stacks and name kept', e.identityErased === true && e.wanted.disguise === false && e.wanted.onlineMs === 0
    && e.wanted.removals.length === 1 && e.wanted.nameSeen === 'n:Al');
  check('A sentence ends it', F.clearOnSentence(e).identityErased === false && F.clearOnSentence(null).identityErased === false);
  check('The doc passed in isn\'t changed', hk.wanted.stars === 4 && hk.hotHeat === 73 && !hk.identityErased);
}
{
  let hk = hkWith({ stars: 3, bounty: 45000, removals: [T0 - 1] });
  hk = F.applyWantedRemoval(hk, T0);
  check('A star off, bounty follows, a 60 s stack (the expired one dropped)', hk.wanted.stars === 2 && hk.wanted.bounty === 30000
    && hk.wanted.removals.length === 1 && hk.wanted.removals[0] === T0 + 60000, hk.wanted);
  for (let k = 1; k <= 6; k++) hk = { ...F.applyWantedRemoval({ ...hk, wanted: { ...hk.wanted, stars: 5 } }, T0 + k * 1000) };
  check('Only the 5 newest live stacks are kept', hk.wanted.removals.length === 5 && hk.wanted.removals[0] === T0 + 2000 + 60000, hk.wanted.removals);
  check('...which is still 25% off', near(F.heatGainMultiplier(hk, T0 + 6000), 0.75));
  check('61 s after the last one: nothing left', F.heatGainMultiplier(hk, T0 + 6000 + 61000) === 1);
  const last = F.applyWantedRemoval(hkWith({ stars: 1, bounty: 15000, disguise: true, onlineMs: 5 }), T0);
  check('The last star: disguise and clock over', last.wanted.stars === 0 && last.wanted.bounty === 0 && last.wanted.disguise === false && last.wanted.onlineMs === 0);
}

section('7. Flashbang Trigger');
{
  check('Not owned: nothing', F.flashbangOnHack({ victimHk: hkWith(), hackerCredit: 100, now: T0 }) === null);
  const victim = hkWith({}, { protections: { flashbang: true } });
  const r = F.flashbangOnHack({ victimHk: victim, hackerHasShades: false, hackerCredit: 100, now: T0 });
  check('Goes off: white theme for 5 minutes, credit 100 -> 75', r && r.theme && r.theme.id === F.FLASHBANG_THEME_ID && r.theme.until === T0 + 5 * MIN
    && r.credit === 75 && r.creditDelta === -25, r);
  check('Starts the victim\'s cooldown (the doc passed in isn\'t changed)', r.victimHk.protections.flashbangAt === T0 && victim.protections.flashbangAt === undefined);
  check('Within the hour: nothing', F.flashbangOnHack({ victimHk: r.victimHk, hackerCredit: 100, now: T0 + 59 * MIN }) === null);
  const again = F.flashbangOnHack({ victimHk: r.victimHk, hackerCredit: 100, now: T0 + 60 * MIN });
  check('After an hour: goes off again', again && again.victimHk.protections.flashbangAt === T0 + 60 * MIN);
  const shades = F.flashbangOnHack({ victimHk: victim, hackerHasShades: true, hackerCredit: 100, now: T0 });
  check('Darkest Shades: no theme, 10% off (90)', shades && shades.theme === null && shades.credit === 90, shades);
  check('flashbangReadyAt: an hour after it went off, 0 if never', F.flashbangReadyAt(r.victimHk) === T0 + 3600000 && F.flashbangReadyAt(victim) === 0);
  check('...and 0 once that hour is over', F.flashbangReadyAt(r.victimHk, T0 + 59 * MIN) === T0 + 3600000 && F.flashbangReadyAt(r.victimHk, T0 + 3600000) === 0);
}
{
  const cases = [
    [100, false, 75], [100, true, 90], [0, false, -25], [0, true, -10], [-30, false, -55], [-30, true, -40],
    [1, false, 0], [1, true, 0], [3, false, 2], [7, false, 5], [7, true, 6], [15, true, 13], [400, false, 300], ['50', false, 37], ['x', false, -25], [12.9, false, 9],
  ];
  for (const [score, sh, want] of cases) check(`Credit ${JSON.stringify(score)}${sh ? ' with Shades' : ''} -> ${want}`, F.flashbangCredit(score, sh) === want, F.flashbangCredit(score, sh));
}

section('8. Frozen cards');
check('Missing or 0: not frozen', !F.cardFrozen({}, T0) && !F.cardFrozen({ frozenUntil: 0 }, T0) && !F.cardFrozen(null, T0));
check('-1: forever', F.cardFrozen({ frozenUntil: -1 }, T0) && F.cardFrozen({ frozenUntil: '-1' }, T0 + 1e12));
check('A future time: frozen; past: not', F.cardFrozen({ frozenUntil: T0 + 1 }, T0) && !F.cardFrozen({ frozenUntil: T0 }, T0) && !F.cardFrozen({ frozenUntil: T0 - 1 }, T0));
check('Other negatives and junk: not frozen', !F.cardFrozen({ frozenUntil: -5 }, T0) && !F.cardFrozen({ frozenUntil: 'soon' }, T0));
check('Freeze ends: forever, unfreeze, a time, a length', F.freezeUntilFrom({ until: -1 }, T0) === -1 && F.freezeUntilFrom({ until: 0 }, T0) === 0
  && F.freezeUntilFrom({ until: T0 + 5000 }, T0) === T0 + 5000 && F.freezeUntilFrom({ forMs: 3600000 }, T0) === T0 + 3600000);
check('Freeze ends that make no sense', [{ until: T0 - 1 }, { until: T0 }, {}, { until: null }, { until: 'x' }, { forMs: 0 }, { forMs: -9 }].every(x => F.freezeUntilFrom(x, T0) === null));
check('A freeze ends within 100 years', F.freezeUntilFrom({ until: T0 + 1e15 }, T0) === T0 + F.FREEZE_MAX_MS && F.freezeUntilFrom({ forMs: 1e15 }, T0) === T0 + F.FREEZE_MAX_MS);

section('9. Staff rank and the Escape button');
const ar = (env, name, u) => (!u || u.sfMode === true ? 0 : u.owner === true ? 3 : u.coowner === true ? 2 : u.op === true ? 1 : 0);
check('Real rank ignores /sfmode', F.staffRealRank({ op: true, sfMode: true }, null, 'x', { authorityRank: ar }) === 1
  && F.staffRealRank({ owner: true, sfMode: true }, null, 'x', null) === 3 && F.staffRealRank({}, null, 'x', null) === 0);
check('Escape: Admin, /sfmode, jailed', F.canStaffEscape(hkWith(), 1, true, true));
check('...not without /sfmode, not a player, not out of jail', !F.canStaffEscape(hkWith(), 1, false, true) && !F.canStaffEscape(hkWith(), 0, true, true) && !F.canStaffEscape(hkWith(), 2, true, false));
check('...not when someone ranked higher jailed them', !F.canStaffEscape(hkWith({}, { jail: { byHigherRank: true, enforcerRank: 3 } }), 2, true, true)
  && F.canStaffEscape(hkWith({}, { jail: { byHigherRank: true, enforcerRank: 2 } }), 2, true, true));
check('...not when the sentence started outside /sfmode (jail.sfMode false)', !F.canStaffEscape(hkWith({}, { jail: { sfMode: false } }), 1, true, true)
  && F.canStaffEscape(hkWith({}, { jail: { sfMode: true } }), 1, true, true));

// ---- fbiAction against an in-memory database ----
class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const clone = x => JSON.parse(JSON.stringify(x));
function makeWorld() {
  const store = new Map();
  let ver = 0;
  const put = (path, data) => store.set(path, { data: clone(data), updateTime: 't' + (++ver) });
  const get = path => (store.has(path) ? clone(store.get(path)) : null);
  let commits = 0;
  const deps = {
    fail: (status, msg) => { throw new Fail(status, msg); },
    fsGetMany: async (env, paths) => paths.map(get),
    fsCommit: async (env, writes) => {
      for (const w of writes) {
        const path = w.set || w.update?.name || w.transform?.document;
        const pre = w.pre || w.currentDocument || {};
        const cur = store.get(path);
        if (pre.exists === false && cur) return null;
        if (pre.updateTime && (!cur || cur.updateTime !== pre.updateTime)) return null;
      }
      commits++;
      for (const w of writes) {
        if (w.set) put(w.set, w.data);
        else if (w.update) {
          const cur = store.get(w.update.name);
          const data = cur ? clone(cur.data) : {};
          for (const f of w.updateMask.fieldPaths) data[f] = w.update.fields[f];
          put(w.update.name, data);
        } else if (w.transform) {
          const cur = store.get(w.transform.document);
          const data = cur ? clone(cur.data) : {};
          for (const t of w.transform.fieldTransforms) data[t.fieldPath] = (Number(data[t.fieldPath]) || 0) + t.increment;
          put(w.transform.document, data);
        }
      }
      return { writeResults: [] };
    },
    mine: (prof, me) => { if (!prof) throw new Fail(403, 'Not a Frixion account.'); return prof.data; },
    slowDown: () => {},
    docName: (env, p) => p,
    enc: v => v,
    prepareCardCharge: async (env, me, prof, u, amount) => {
      if ((Number(prof.data.orbs) || 0) < amount) throw new Fail(402, 'Not enough Orbs.');
      return { selfMainDelta: -amount, extraWrites: [], paidWith: { id: 'main', isMain: true } };
    },
    walletPath: n => `referralCodes/bank_user_${n}`,
    cardPath: pan => `referralCodes/bank_card_${pan}`,
    EGGS: Object.fromEntries(Array.from({ length: 130 }, (_, i) => ['egg' + i, 'e'])),
    authorityRank: ar,
  };
  const hackUserPath = n => `referralCodes/hack_user_${n}`;
  const defaultHackData = () => ({
    hotHeat: 0, wanted: { stars: 0, bounty: 0, reasons: [], lastCrimeAt: 0 }, protections: { hw2fa: false },
    jail: { until: 0, startedAt: 0, days: 0, clicks: 0, byHigherRank: false, enforcerRank: 0 }, court: { active: false },
  });
  // like frixion-hack.js's normHackData: only the fields it knows (so the #128 ones have to survive it)
  const normHackData = raw => {
    const d = defaultHackData();
    if (!raw) return d;
    return { hotHeat: Number(raw.hotHeat) || 0, wanted: { ...d.wanted, ...(raw.wanted || {}) }, protections: { ...d.protections, ...(raw.protections || {}) },
      jail: { ...d.jail, ...(raw.jail || {}) }, court: { ...d.court, ...(raw.court || {}) } };
  };
  const ctxFor = (name, b, now) => ({
    env: {}, b, deps, me: { name, uid: 'uid-' + name }, now,
    resU: async (n, u) => u,
    normHackData, defaultHackData, hackUserPath,
    isJailed: (hk, t) => Number(hk && hk.jail && hk.jail.until) > t,
    publicHackSummary: (hk, u) => ({ wanted: hk.wanted, hotHeat: hk.hotHeat, identityErased: !!hk.identityErased, darkestShades: F.hasDarkestShades(hk), jail: hk.jail, protections: hk.protections }),
    setDocWrite: (env, path, obj, pre) => ({ set: path, data: obj, pre }),
  });
  const run = (name, action, b = {}, now = T0) => F.fbiAction(action, ctxFor(name, { action, ...b }, now));
  const user = (name, data) => put(`users/${name}`, { authUid: 'uid-' + name, orbs: 5000000, ...data });
  const hack = (name, data) => put(hackUserPath(name), data);
  const hkOf = name => get(hackUserPath(name)) && get(hackUserPath(name)).data;
  return { store, deps, run, user, hack, hkOf, get, put, commits: () => commits };
}
const rejects = async (p, status) => { try { await p; return false; } catch (e) { return e instanceof Fail && (status == null || e.status === status); } };

section('10. bm_buy');
{
  const W = makeWorld();
  W.user('Al', {});
  W.hack('Al', { wanted: { stars: 0, bounty: 0 }, hotHeat: 40, jailShop: { owned: { spoon: true } } });
  check('Something not sold here: 400', await rejects(W.run('Al', 'bm_buy', { item: 'rocket' }), 400));
  const a = await W.run('Al', 'bm_buy', { item: 'darkestShades' });
  check('Darkest Shades: bought, 200,000 Orbs', a.ok && a.darkestShades === true && a.cost === 200000 && W.get('users/Al').data.orbs === 4800000, a);
  check('The jail /shop data survives the write', W.hkOf('Al').jailShop && W.hkOf('Al').jailShop.owned.spoon === true, W.hkOf('Al'));
  check('Darkest Shades twice: 409', await rejects(W.run('Al', 'bm_buy', { item: 'darkestShades' }), 409));
  check('Wanted Removal at 0 stars: 400', await rejects(W.run('Al', 'bm_buy', { item: 'wantedRemoval' }), 400));
  W.hack('Al', { ...W.hkOf('Al'), wanted: { stars: 2, bounty: 30000 } });
  const r = await W.run('Al', 'bm_buy', { item: 'wantedRemoval' }, T0 + 1000);
  check('Wanted Removal: a star off and a 60 s stack', r.wanted.stars === 1 && r.wanted.bounty === 15000 && r.wanted.removals[0] === T0 + 61000
    && W.get('users/Al').data.orbs === 4750000, r.wanted);
  check('Darkest Shades is still there', W.hkOf('Al').blackMarket.darkestShades === true);
  check('Identity Erasing with 99 eggs: 403', await (async () => {
    W.put('eggs/Al', { found: [...Array.from({ length: 99 }, (_, i) => 'egg' + i), 'notanegg', 'egg1'] });
    return rejects(W.run('Al', 'bm_buy', { item: 'identityErase' }), 403);
  })());
  W.put('eggs/Al', { found: Array.from({ length: 100 }, (_, i) => 'egg' + i) });
  const e = await W.run('Al', 'bm_buy', { item: 'identityErase' });
  check('Identity Erasing with 100 eggs: 0 stars, heat halved', e.identityErased === true && e.wanted.stars === 0 && e.hotHeat === 20
    && W.get('users/Al').data.orbs === 3750000, e);
  check('...and stays erased in the doc', W.hkOf('Al').identityErased === true);
  check('Identity Erasing twice: 409', await rejects(W.run('Al', 'bm_buy', { item: 'identityErase' }), 409));
  W.user('Po', { orbs: 10 });
  W.hack('Po', { wanted: { stars: 3 } });
  const before = JSON.stringify(W.hkOf('Po'));
  check('Not enough Orbs: 402 and nothing changes', await rejects(W.run('Po', 'bm_buy', { item: 'wantedRemoval' }), 402) && JSON.stringify(W.hkOf('Po')) === before);
  W.user('Jo', {});
  W.hack('Jo', { wanted: { stars: 2 }, jail: { until: T0 + 3600000 } });
  check('From jail: 403', await rejects(W.run('Jo', 'bm_buy', { item: 'wantedRemoval' }), 403));
  W.user('Ow', { owner: true });
  W.hack('Ow', { wanted: { stars: 2 } });
  check('Owner (immune, stars hidden): no Wanted Removal', await rejects(W.run('Ow', 'bm_buy', { item: 'wantedRemoval' }), 400));
  check('No profile: refused', await rejects(W.run('Ghost', 'bm_buy', { item: 'darkestShades' }), 403));
}

section('11. online_tick');
{
  const W = makeWorld();
  W.user('Al', {});
  W.hack('Al', { wanted: { stars: 2, bounty: 30000 } });
  let r = await W.run('Al', 'online_tick', {}, T0);
  check('First tick: starts the clock', r.ok && r.removed === 0 && W.hkOf('Al').wanted.lastTick === T0);
  for (let k = 1; k <= 12; k++) r = await W.run('Al', 'online_tick', {}, T0 + k * 5 * MIN);
  check('An hour of 5-minute ticks: one star off', r.removed === 1 && W.hkOf('Al').wanted.stars === 1 && W.hkOf('Al').wanted.bounty === 15000, W.hkOf('Al').wanted);
  r = await W.run('Al', 'online_tick', {}, T0 + 60 * MIN + 5 * 3600000);
  check('After 5 hours away: only 6 minutes count', W.hkOf('Al').wanted.onlineMs === 6 * MIN && W.hkOf('Al').wanted.stars === 1);
  W.user('Bo', {});
  W.hack('Bo', { wanted: { stars: 0 } });
  const n0 = W.commits();
  r = await W.run('Bo', 'online_tick', {}, T0);
  check('0 stars: no write', r.ok && r.removed === 0 && W.commits() === n0);
  W.user('Cy', {});
  r = await W.run('Cy', 'online_tick', {}, T0);
  check('No hack doc: no write', r.ok && W.commits() === n0 && !W.hkOf('Cy'));
}

section('12. disguise_check');
{
  const W = makeWorld();
  W.user('Al', { displayName: 'Al' });
  W.hack('Al', { wanted: { stars: 1, bounty: 15000 } });
  let r = await W.run('Al', 'disguise_check');
  check('First check remembers the name', r.ok && r.disguiseOn === false && W.hkOf('Al').wanted.nameSeen === 'n:Al');
  const n0 = W.commits();
  r = await W.run('Al', 'disguise_check');
  check('Same name again: no write', r.disguiseOn === false && W.commits() === n0);
  W.put('users/Al', { ...W.get('users/Al').data, displayName: 'Mystery' });
  r = await W.run('Al', 'disguise_check');
  check('New name with a star: disguise on', r.disguiseOn === true && r.turnedOn === true && W.hkOf('Al').wanted.disguise === true);
  check('...which means 10% less heat', near(F.heatGainMultiplier(W.hkOf('Al'), T0), 0.9));
  r = await W.run('Al', 'disguise_check');
  check('Checking again: still on, not "turned on" again', r.disguiseOn === true && r.turnedOn === false);
  W.user('Bo', { displayName: 'Bo' });
  r = await W.run('Bo', 'disguise_check');
  check('No hack doc: nothing written', r.ok && r.disguiseOn === false && !W.hkOf('Bo'));
}

section('13. stars_reset');
{
  const W = makeWorld();
  W.user('Pl', {});
  W.hack('Pl', { wanted: { stars: 3, bounty: 45000 } });
  check('A player can\'t: 403', await rejects(W.run('Pl', 'stars_reset'), 403));
  W.user('Ad', { op: true });
  W.hack('Ad', { wanted: { stars: 3, bounty: 45000, disguise: true, removals: [T0 + 5000] } });
  const r = await W.run('Ad', 'stars_reset');
  check('An Admin: 0 stars and bounty', r.reset === true && W.hkOf('Ad').wanted.stars === 0 && W.hkOf('Ad').wanted.bounty === 0 && W.hkOf('Ad').wanted.disguise === false);
  check('...Wanted Removal stacks are kept', W.hkOf('Ad').wanted.removals.length === 1);
  W.user('Sf', { op: true, sfMode: true });
  W.hack('Sf', { wanted: { stars: 2, bounty: 30000 } });
  const s = await W.run('Sf', 'stars_reset');
  check('An Admin in /sfmode can too', s.reset === true && W.hkOf('Sf').wanted.stars === 0);
  const again = await W.run('Sf', 'stars_reset');
  check('Nothing to reset: ok, no change', again.ok && again.reset === false);
}

section('14. staff_escape');
{
  const W = makeWorld();
  const jail = { until: T0 + 86400000, startedAt: T0 - 1000, days: 1, clicks: 120, bailEligible: false };
  W.user('Sf', { op: true, sfMode: true });
  W.hack('Sf', { wanted: { stars: 2, bounty: 30000 }, jail, jailShop: { owned: { spoon: true }, shotUntil: T0 + 10000 } });
  const r = await W.run('Sf', 'staff_escape');
  check('Admin in /sfmode: out of jail', r.ok && r.escaped === true && W.hkOf('Sf').jail.until === 0 && W.hkOf('Sf').jail.clicks === 0, W.hkOf('Sf').jail);
  check('...no stars added', W.hkOf('Sf').wanted.stars === 2);
  check('...the jail /shop is kept (through jailOnRelease)', W.hkOf('Sf').jailShop && W.hkOf('Sf').jailShop.owned.spoon === true);
  check('Not in jail any more: 400', await rejects(W.run('Sf', 'staff_escape'), 400));
  W.user('Ad', { op: true });
  W.hack('Ad', { jail });
  check('Admin without /sfmode: 403', await rejects(W.run('Ad', 'staff_escape'), 403));
  W.user('Pl', { sfMode: true });
  W.hack('Pl', { jail });
  check('A player (even with sfMode set): 403', await rejects(W.run('Pl', 'staff_escape'), 403));
  W.user('Co', { coowner: true, sfMode: true });
  W.hack('Co', { jail: { ...jail, byHigherRank: true, enforcerRank: 3 } });
  check('Jailed by someone ranked higher: 403', await rejects(W.run('Co', 'staff_escape'), 403));
  W.user('Ad2', { op: true, sfMode: true });
  W.hack('Ad2', { jail: { ...jail, sfMode: false } });
  check('Jailed before turning /sfmode on (jail.sfMode false): 403', await rejects(W.run('Ad2', 'staff_escape'), 403));
}

section('15. card_freeze');
{
  const W = makeWorld();
  const A = '4532000000000001', B = '4532000000000002', C = '4532000000000003', X = '4532000000000099';
  W.user('Al', {});
  W.hack('Al', { protections: {} });
  W.put('referralCodes/bank_user_Al', { mainCardId: A, cardIds: [A, B, C] });
  W.put(`referralCodes/bank_card_${A}`, { id: A, number: A, owner: 'Al', type: 'debit', isMain: true, gubbyUnits: '12345678901234567890' });
  W.put(`referralCodes/bank_card_${B}`, { id: B, number: B, owner: 'Al', type: 'credit', frozenUntil: 0 });
  W.put(`referralCodes/bank_card_${C}`, { id: C, number: C, owner: 'Bo', type: 'debit' });   // (in the list but not Al's)
  W.put(`referralCodes/bank_card_${X}`, { id: X, number: X, owner: 'Bo', type: 'debit' });
  check('Without Absolute Zero: 403', await rejects(W.run('Al', 'card_freeze', { cards: 'all', until: -1 }), 403));
  W.hack('Al', { protections: { absoluteZero: true } });
  check('A silly end time: 400', await rejects(W.run('Al', 'card_freeze', { cards: 'all', until: T0 - 5 }), 400));
  check('No cards picked: 400', await rejects(W.run('Al', 'card_freeze', { cards: [], until: -1 }), 400));
  check('Someone else\'s card: 404', await rejects(W.run('Al', 'card_freeze', { cards: [X], until: -1 }), 404));
  check('A card in the list that isn\'t yours: 404', await rejects(W.run('Al', 'card_freeze', { cards: [C], until: -1 }), 404));
  let r = await W.run('Al', 'card_freeze', { cards: 'all', until: -1 });
  const card = id => W.get(`referralCodes/bank_card_${id}`).data;
  check('Freeze all forever: just your own cards', r.ok && r.changed === 2 && r.frozenCards.length === 2 && card(A).frozenUntil === -1 && card(B).frozenUntil === -1
    && card(C).frozenUntil === undefined, r);
  check('Only frozenUntil is written (the rest of the card is untouched)', card(A).gubbyUnits === '12345678901234567890' && card(A).isMain === true);
  check('cardFrozen agrees', F.cardFrozen(card(A), T0 + 1e12));
  r = await W.run('Al', 'card_freeze', { cards: [B], until: 0 });
  check('Unfreeze one card', r.changed === 1 && card(B).frozenUntil === 0 && card(A).frozenUntil === -1);
  r = await W.run('Al', 'card_freeze', { cards: [B, B, 'junk'], forMs: 2 * 3600000 });
  check('Freeze one for 2 hours (duplicates and junk ignored)', r.changed === 1 && card(B).frozenUntil === T0 + 2 * 3600000 && r.frozenCards.length === 1);
  const n0 = W.commits();
  r = await W.run('Al', 'card_freeze', { cards: [A], until: -1 });
  check('Already like that: no write', r.ok && r.changed === 0 && W.commits() === n0);
  W.hack('Al', { protections: { absoluteZero: true }, jail: { until: T0 + 1000 } });
  check('Freezing from jail: 403', await rejects(W.run('Al', 'card_freeze', { cards: 'all', until: -1 }), 403));
  check('Unfreezing from jail works', (await W.run('Al', 'card_freeze', { cards: 'all', until: 0 })).ok && card(A).frozenUntil === 0);
}

section('16. Unknown action');
{
  const W = makeWorld();
  W.user('Al', {});
  check('Unknown: 400', await rejects(W.run('Al', 'nope'), 400));
  check('FBI_ACTIONS lists the six', F.FBI_ACTIONS.length === 6 && ['bm_buy', 'online_tick', 'disguise_check', 'stars_reset', 'staff_escape', 'card_freeze'].every(a => F.FBI_ACTIONS.includes(a)));
  check('Prices', F.BM_ITEMS.darkestShades.cost === 200000 && F.BM_ITEMS.identityErase.cost === 1000000 && F.BM_ITEMS.identityErase.eggs === 100
    && F.BM_ITEMS.wantedRemoval.cost === 50000 && F.SECURITY_ITEMS.absoluteZero.cost === 150000 && F.SECURITY_ITEMS.flashbang.cost === 80000);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
