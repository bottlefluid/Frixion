// Frixion jail /shop (request #128, v4.85). It only opens in jail (typing /shop into a message box, on the page) and sells
// things for the barred window, free bails and passes. It takes clean Orbs only: the buyer's own Orbs or one of their own
// cards. Stolen card details are refused, and stolen Orbs (the hack doc's hotOrbs) can't be spent anywhere anyway.
// State: the hack doc's jailShop field (referralCodes/hack_user_{name}, written only by the server), shaped by
// normJailShop(). frixion-hack.js uses the helpers here (click power, passes, auto bail, Smooth Criminal) and hands the
// jailshop_* actions to jailShopAction(). Don't import frixion-hack.js here: it imports this file.

export const JAIL_SHOT_MS = 30000;          // a Strength Shot lasts 30 s (each use starts the 30 s again)
export const JAIL_SHOT_STEP = 1.5;          // each shot adds 1.5x: 1.5, 3, 4.5, 6, 7.5 (added, not multiplied)
export const JAIL_SHOT_MAX_STACKS = 5;      // so 7.5x at most
export const JAIL_LASER_HPS = 10;           // Laser Cutter: 10 hits a second while held (the page sends them)
export const JAIL_HITS = 1000000;           // what the barred window takes before it breaks (#155; 1,000 until 2026-12-28)
export const JAIL_OD_HOLD_MS = 5000;        // hold the window 5 s straight for Overdrive...
export const JAIL_OD_ON_MS = 5000;          // ...which lasts 5 s...
export const JAIL_OD_COOLDOWN_MS = 5000;    // ...and then can't start again for 5 s
export const JAIL_OD_MULT = 5;
export const JAIL_OD_SLACK_MS = 1500;       // (the page's clicks reach the server in batches)
export const JAIL_HOLD_GAP_MS = 4000;       // a longer gap between click batches ends a hold
export const CLEAN_TICKET_LOSS = 0.1;       // the Clean Ticket's chance to break each time it's used

// Cheapest first. kind: equip (permanent, one equipped at a time), use (held until used, at most `max`),
// passive (always on), pass (unlocks something while jailed). Items with `max` are counted; the rest are owned once.
export const JAIL_ITEMS = {
  spoon: { name: 'Metal Spoon', cost: 10000, kind: 'equip', power: 1, text: 'Adds 1 to your click power on the window.' },
  shot: { name: 'Strength Shot', cost: 50000, kind: 'use', max: 1, text: 'Your clicks hit 1.5x harder for 30 s. Use more to stack it, up to 7.5x.' },
  crowbar: { name: 'Crowbar', cost: 125000, kind: 'equip', power: 3, text: 'Adds 3 to your click power on the window.' },
  laser: { name: 'Laser Cutter', cost: 300000, kind: 'equip', power: 0, text: 'Hold the window down: 10 hits a second. Hold it 5 s straight for Overdrive, 5x power for 5 s.' },
  c4: { name: 'C4', cost: 625000, kind: 'use', max: 1, text: 'Blows the window open instantly.' },
  bailTicket: { name: 'Bail Ticket', cost: 1000000, kind: 'passive', text: 'Free bail, used automatically whenever your bail is allowed.' },
  shopPass: { name: 'Shop and Codes Access', cost: 5000000, kind: 'pass', pass: 'shop', text: 'Unlocks the Shop, Codes, music and decorating, and lets you take off the white theme.' },
  gamesPass: { name: 'Games and Friends Access', cost: 5000000, kind: 'pass', pass: 'games', text: 'Unlocks games (they don\'t pay Orbs) and the Friends tab.' },
  chatPass: { name: 'Chatterbox Pass Unlimited', cost: 7500000, kind: 'pass', pass: 'chat', text: 'No text limit, and you can chat in servers again.' },
  smooth: { name: 'Smooth Criminal', cost: 10000000, kind: 'passive', text: 'The window is always open. One click to escape.' },
  cleanTicket: { name: 'Clean Ticket', cost: 25000000, kind: 'passive', max: 1, text: 'Free bail for any sentence (a Bail Ticket is used first when possible). Each use has a 10% chance to break it.' },
};
const ITEM_IDS = Object.keys(JAIL_ITEMS);

const has = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const clampNum = (v, lo = 0, hi = Number.MAX_SAFE_INTEGER) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const clampInt = (v, lo, hi) => Math.floor(clampNum(v, lo, hi));
const timeOf = v => clampNum(v, 0, 8.64e15);   // a ms timestamp (0 = none)

// jailShop = { owned: { spoon: true, shot: 1, ... }, bought: { id: times bought }, equipped: 'spoon' | 'crowbar' | 'laser'
// | null, shotStacks: 0-5, shotUntil: ms (running), shotLeftMs: ms (paused while out of jail), odStart, holdSince, lastHitAt }.
// Anything else (junk, unknown items, out-of-range numbers) is dropped or clamped.
export function normJailShop(raw) {
  const r = isObj(raw) ? raw : {};
  const ro = isObj(r.owned) ? r.owned : {};
  const rb = isObj(r.bought) ? r.bought : {};
  const owned = {}, bought = {};
  for (const id of ITEM_IDS) {
    const d = JAIL_ITEMS[id];
    const v = has(ro, id) ? ro[id] : 0;
    if (d.max) {
      const n = v === true ? 1 : clampInt(v, 0, d.max);
      if (n > 0) owned[id] = n;
    } else if (v === true || Number(v) > 0) {
      owned[id] = true;
    }
    const c = has(rb, id) ? clampInt(rb[id], 0, 1e9) : 0;
    if (c > 0) bought[id] = c;
  }
  const eq = typeof r.equipped === 'string' && has(JAIL_ITEMS, r.equipped) && JAIL_ITEMS[r.equipped].kind === 'equip' && owned[r.equipped]
    ? r.equipped : null;
  const stacks = clampInt(r.shotStacks, 0, JAIL_SHOT_MAX_STACKS);
  return {
    owned,
    bought,
    equipped: eq,
    shotStacks: stacks,
    shotUntil: stacks ? timeOf(r.shotUntil) : 0,
    shotLeftMs: stacks ? clampNum(r.shotLeftMs, 0, JAIL_SHOT_MS) : 0,
    odStart: timeOf(r.odStart),
    holdSince: timeOf(r.holdSince),
    lastHitAt: timeOf(r.lastHitAt),
  };
}

const countOf = (s, id) => (JAIL_ITEMS[id].max ? (s.owned[id] || 0) : (s.owned[id] ? 1 : 0));
const basePower = s => 1 + (s.equipped ? (JAIL_ITEMS[s.equipped].power || 0) : 0);
const allBought = s => ITEM_IDS.every(id => (s.bought[id] || 0) > 0);

// The Strength Shot at `now`. A paused one (left jail with time on it) still counts: it starts again on the next sentence.
function shotState(s, now) {
  if (s.shotStacks > 0 && s.shotUntil > now) {
    return { stacks: s.shotStacks, mult: JAIL_SHOT_STEP * s.shotStacks, leftMs: Math.min(JAIL_SHOT_MS, s.shotUntil - now), paused: false };
  }
  if (s.shotStacks > 0 && s.shotLeftMs > 0) {
    return { stacks: s.shotStacks, mult: JAIL_SHOT_STEP * s.shotStacks, leftMs: s.shotLeftMs, paused: true };
  }
  return { stacks: 0, mult: 1, leftMs: 0, paused: false };
}

// Starts a paused shot again, and drops one whose time is up. (Only for someone who's in jail right now.)
function settleShot(s, now) {
  if (s.shotStacks > 0 && !(s.shotUntil > now) && s.shotLeftMs > 0) s.shotUntil = now + s.shotLeftMs;
  s.shotLeftMs = 0;
  if (!(s.shotStacks > 0) || !(s.shotUntil > now)) { s.shotStacks = 0; s.shotUntil = 0; }
  if (s.shotUntil > now + JAIL_SHOT_MS) s.shotUntil = now + JAIL_SHOT_MS;
  return s;
}

// Which passes someone has: { shop, games, chat }. They only matter while jailed.
export function jailPasses(js) {
  const o = normJailShop(js).owned;
  return { shop: !!o.shopPass, games: !!o.gamesPass, chat: !!o.chatPass };
}

// Smooth Criminal: the window is always open, so jail_escape doesn't need the JAIL_HITS.
export function jailFreeEscape(js) { return !!normJailShop(js).owned.smooth; }

// Which pass lets a jailed player past an assertNotJailed() label ('shop' | 'games' | 'chat' | ''), the server's side of
// hacker.js's jailPassForLabel(). Earning Orbs never opens up: Games and Friends Access gives games without Orbs.
export function jailPassForLabel(label) {
  const s = String(label || '').toLowerCase();
  if (!s || /\bearn/.test(s)) return '';
  if (/\b(shop|bundle|banners?|wish ?list|codes?|seasonal pass|music|decorat\w*|avatars?|themes?|fonts?|deliver\w*|holiday|winter|factory|driver)\b/.test(s)) return 'shop';
  if (/\b(games?|friends?)\b/.test(s)) return 'games';
  if (/\b(servers?|chat|texts?|messages?)\b/.test(s)) return 'chat';
  return '';
}
export function jailPassAllows(js, label) {
  const p = jailPassForLabel(label);
  return !!p && jailPasses(js)[p];
}

// One click batch on the barred window: the power of each hit and the new state (it keeps the Laser Cutter's hold and
// Overdrive timing; the caller saves js on the hack doc with the click count). opts.od: the page says Overdrive is on.
// It's accepted only with the Laser Cutter equipped, after about 5 s of holding, for 5 s, and then not again for 5 s.
// Power = (1 + spoon 1 / crowbar 3) x Strength Shot (1.5 per stack) x Overdrive (5). It can end in .5.
export function jailClickPower(js, now = Date.now(), opts = {}) {
  const s = normJailShop(js);
  const t = Number(now) || Date.now();
  settleShot(s, t);
  // one hold = click batches with no long gap between them
  if (!(s.lastHitAt > 0) || Math.abs(t - s.lastHitAt) > JAIL_HOLD_GAP_MS || !(s.holdSince > 0) || s.holdSince > t) s.holdSince = t;
  s.lastHitAt = t;
  if (s.odStart > t + 60000) s.odStart = 0;   // (junk from the future)
  let od = false;
  if (s.equipped !== 'laser') {
    s.odStart = 0;
  } else if (opts && opts.od === true) {
    const since = t - s.odStart;
    if (s.odStart > 0 && since < JAIL_OD_ON_MS + JAIL_OD_SLACK_MS) {
      od = true;                                                             // still in this Overdrive
    } else if ((!(s.odStart > 0) || since >= JAIL_OD_ON_MS + JAIL_OD_COOLDOWN_MS - JAIL_OD_SLACK_MS)
      && t - s.holdSince >= JAIL_OD_HOLD_MS - JAIL_OD_SLACK_MS) {
      s.odStart = t;                                                         // a new one starts
      od = true;
    }
  }
  const mult = s.shotStacks > 0 && s.shotUntil > t ? JAIL_SHOT_STEP * s.shotStacks : 1;
  return { power: basePower(s) * mult * (od ? JAIL_OD_MULT : 1), js: s, od };
}

// A free way out when a sentence starts (or on status while jailed): a Bail Ticket for a sentence with bail allowed, or
// else the Clean Ticket for any sentence (10% chance it breaks; rng is for tests). null: no ticket covers it.
// The caller frees them (like a paid bail: no stars), then calls jailOnRelease().
export function jailAutoBail(js, jail, rng = Math.random) {
  const s = normJailShop(js);
  if (!isObj(jail) || !(Number(jail.until) > 0)) return null;
  if (jail.self === true) return null;   // (#154 /jail: it can't be undone, and no ticket is used up for it)
  if (s.owned.bailTicket && jail.bailEligible !== false) return { by: 'bail', lostClean: false, js: s };
  if ((s.owned.cleanTicket || 0) > 0) {
    const r = Number(typeof rng === 'function' ? rng() : Math.random());
    const lostClean = Number.isFinite(r) && r < CLEAN_TICKET_LOSS;
    if (lostClean) delete s.owned.cleanTicket;
    return { by: 'clean', lostClean, js: s };
  }
  return null;
}

// Leaving jail (bail, escape, a ticket, or the time ran out: then pass the jail's own end time as now). A Strength Shot
// with time left is paused with its boost, and the Overdrive timing starts over.
export function jailOnRelease(js, now = Date.now()) {
  const s = normJailShop(js);
  const t = Number(now) || Date.now();
  if (s.shotStacks > 0 && s.shotUntil > t) {
    s.shotLeftMs = Math.min(JAIL_SHOT_MS, s.shotUntil - t);
    s.shotUntil = 0;
  } else if (!(s.shotLeftMs > 0)) {
    s.shotStacks = 0;
    s.shotUntil = 0;
  }
  s.odStart = 0;
  s.holdSince = 0;
  s.lastHitAt = 0;
  return s;
}

// A new sentence starts: a paused Strength Shot picks up where it left off.
export function jailOnJailed(js, now = Date.now()) {
  const s = normJailShop(js);
  settleShot(s, Number(now) || Date.now());
  s.odStart = 0;
  s.holdSince = 0;
  s.lastHitAt = 0;
  return s;
}

// What the page sees (publicHackSummary's jailShop): the catalog with what's owned, and the numbers for the window.
// power is without Overdrive (the page shows x5 on top while its Overdrive runs).
export function jailPublic(js, now = Date.now()) {
  const s = normJailShop(js);
  const t = Number(now) || Date.now();
  const shot = shotState(s, t);
  const base = basePower(s);
  const items = ITEM_IDS.map(id => {
    const d = JAIL_ITEMS[id];
    const count = countOf(s, id);
    return {
      id, name: d.name, cost: d.cost, kind: d.kind, text: d.text, max: d.max || 1, power: d.power || 0,
      owned: count > 0, count, equipped: s.equipped === id, canBuy: count < (d.max || 1), bought: s.bought[id] || 0,
    };
  });
  return {
    items,
    owned: { ...s.owned },
    equipped: s.equipped,
    shot: { mult: shot.mult, leftMs: shot.leftMs, stacks: shot.stacks, paused: shot.paused, maxMult: JAIL_SHOT_STEP * JAIL_SHOT_MAX_STACKS },
    power: base * shot.mult,
    basePower: base,
    laser: s.equipped === 'laser',
    smooth: !!s.owned.smooth,
    passes: jailPasses(s),
    bailTicket: !!s.owned.bailTicket,
    cleanTicket: (s.owned.cleanTicket || 0) > 0,
    allBought: allBought(s),
    rules: {
      laserHitsPerSec: JAIL_LASER_HPS, odHoldMs: JAIL_OD_HOLD_MS, odOnMs: JAIL_OD_ON_MS, odCooldownMs: JAIL_OD_COOLDOWN_MS,
      odMult: JAIL_OD_MULT, shotMs: JAIL_SHOT_MS, shotStep: JAIL_SHOT_STEP, cleanLossPct: Math.round(CLEAN_TICKET_LOSS * 100),
    },
  };
}

// The hack route's jailshop_* actions:
//   jailshop_status                       -> the shop (egg 'jailshop' the first time it's opened in jail)
//   jailshop_buy { item, card, cardId }   -> buy one (jailed only; clean Orbs only); egg 'jailbuy', 'jailall'
//   jailshop_equip { item | null }        -> equip a Metal Spoon, Crowbar or Laser Cutter you own (null: take it off)
//   jailshop_use { item: 'shot' | 'c4' }  -> a Strength Shot stacks 1.5x for 30 s; C4 puts all the hits in (the page
//                                            then calls jail_escape)
// ctx = { env, b, deps, me, now, resU, normHackData, isJailed, publicHackSummary, defaultHackData, hackUserPath,
// setDocWrite }; deps are the hack route's (fsGetMany, fsCommit, docName, enc, fail, mine, prepareCardCharge, infinite,
// orbsAfter, slowDown). Every answer: { ok, ...publicHackSummary, jailed, cleanOrbs (Main card Orbs, null when
// infinite), jailShop: jailPublic() } plus bought/paidWith/orbs, equipped, used (+ clicks, readyToBreak for C4), egg/eggs.
export async function jailShopAction(action, ctx) {
  const c = ctx || {};
  const deps = c.deps || {};
  const env = c.env;
  const b = isObj(c.b) ? c.b : {};
  const me = c.me;
  const fail = deps.fail || c.fail;
  const now = Number(c.now) || Date.now();
  const setDocWrite = c.setDocWrite || deps.setDocWrite;
  const hackPath = c.hackUserPath || (n => `referralCodes/hack_user_${n}`);
  const resU = typeof c.resU === 'function' ? c.resU : (async (nm, rawU) => rawU);
  const normHk = typeof c.normHackData === 'function' ? c.normHackData : (raw => ({ ...(isObj(raw) ? raw : {}), jail: { ...(raw && raw.jail) } }));
  const jailedNow = typeof c.isJailed === 'function' ? c.isJailed : ((hk, t) => !!(hk && hk.jail && Number(hk.jail.until) > t));
  const infinite = typeof deps.infinite === 'function' ? deps.infinite : (u => !!u && u.infOrbs === true);
  const NOT_JAILED = 'The jail shop only opens while you\'re in jail.';
  const freeJail = () => {
    const d = typeof c.defaultHackData === 'function' ? c.defaultHackData() : null;
    return isObj(d && d.jail) ? { ...d.jail } : { until: 0, startedAt: 0, days: 0, reason: '', msgsUsed: 0, msgsMax: 15, bailCost: 0, bailEligible: true, clicks: 0, crimeSeverity: 1, byHigherRank: false, enforcerRank: 0 };
  };

  if (!/^jailshop_(status|buy|equip|use)$/.test(String(action))) fail(400, 'That isn\'t a jail shop action.');
  if (action !== 'jailshop_status' && typeof deps.slowDown === 'function') deps.slowDown('jailshop:' + me.name, 40);

  // one read for everything: the profile (to pay), the hack doc (jail + shop), the eggs found (so eggs go out once)
  const load = async pays => {
    const [prof, hkDoc, eggDoc, wal] = await deps.fsGetMany(env, [`users/${me.name}`, hackPath(me.name), `eggs/${me.name}`, ...(pays ? [deps.walletPath(me.name)] : [])]); if (pays && prof) prof.purse = [wal, hkDoc];
    const u = await resU(me.name, deps.mine(prof, me));
    const hk = normHk(hkDoc && hkDoc.data);
    if (!isObj(hk.jail)) hk.jail = {};
    // (normHackData's copy when it has one: it may have settled a sentence that ran out)
    const js = normJailShop(isObj(hk.jailShop) ? hk.jailShop : (hkDoc && hkDoc.data && hkDoc.data.jailShop));
    const found = new Set(eggDoc && eggDoc.data && Array.isArray(eggDoc.data.found) ? eggDoc.data.found : []);
    return { prof, hkDoc, u, hk, js, found, jailed: !!jailedNow(hk, now, u, env, me.name, deps) };
  };
  const answer = (st, extra = {}) => {
    st.hk.jailShop = st.js;
    const summary = typeof c.publicHackSummary === 'function' ? c.publicHackSummary(st.hk, st.u, now, env, me.name, deps) : {};
    return {
      ok: true,
      ...summary,
      jailed: st.jailed,
      cleanOrbs: infinite(st.u) ? null : Math.max(0, Math.floor(Number(st.u && st.u.orbs) || 0)),
      jailShop: jailPublic(st.js, now),
      ...extra,
    };
  };
  const saveShop = st => {
    st.hk.jailShop = st.js;
    return setDocWrite(env, hackPath(me.name), st.hk, st.hkDoc ? { updateTime: st.hkDoc.updateTime } : { exists: false });
  };

  if (action === 'jailshop_status') {
    const st = await load(), egg = st.jailed && !st.found.has('jailshop');
    if (egg && deps.eggEarned) await deps.fsCommit(env, deps.eggEarned(env, me.name, 'jailshop'));
    return answer(st, egg ? { egg: 'jailshop' } : {});
  }

  if (action === 'jailshop_buy') {
    const id = String(b.item || '');
    const def = has(JAIL_ITEMS, id) ? JAIL_ITEMS[id] : null;
    if (!def) fail(400, 'That isn\'t in the jail shop.');
    for (let i = 0; i < 5; i++) {
      const st = await load(true);
      if (!st.jailed) fail(403, NOT_JAILED);
      const have = countOf(st.js, id);
      if (have >= (def.max || 1)) {
        fail(409, def.kind === 'use' ? `You can only hold one ${def.name} at a time. Use it first.`
          : def.max ? `You already have a ${def.name}.` : `You already have the ${def.name}.`);
      }
      // (skipJailCheck: prisoners can pay in here, like their own bail)
      const chg = await deps.prepareCardCharge(env, me, st.prof, st.u, def.cost, {
        card: b.card, cardId: b.cardId, label: `Jail Shop: ${def.name}`, skipJailCheck: true,
      });
      if (!chg || !chg.paidWith || chg.paidWith.owner !== me.name) {
        fail(403, 'Only clean Orbs work in here. Pay with your own Orbs or one of your own cards.');
      }
      // (a frozen card can't pay; frozenUntil -1 is forever, which prepareCardCharge's own check doesn't know yet)
      const fz = Number(chg.card && chg.card.frozenUntil) || 0;
      if (fz === -1 || fz > now) fail(423, 'That card is frozen. Pick another one or unfreeze it first.');
      const js = st.js;
      if (def.max) js.owned[id] = have + 1; else js.owned[id] = true;
      js.bought[id] = (js.bought[id] || 0) + 1;
      if (def.kind === 'equip') { js.equipped = id; js.odStart = 0; js.holdSince = 0; }   // (wear what you just bought)
      // a Bail Ticket (bail allowed) or Clean Ticket works at once, in the same write: out like a paid bail, no stars
      let freed = null;
      if (id === 'bailTicket' || id === 'cleanTicket') {
        const ab = jailAutoBail(js, st.hk.jail, typeof c.rng === 'function' ? c.rng : Math.random);
        if (ab) {
          freed = { autoBail: ab.by, lostClean: ab.lostClean === true };
          st.js = jailOnRelease(ab.js, now);
          st.hk.jail = freeJail();
          st.jailed = false;
        }
      }
      const writes = [
        ...(chg.selfMainDelta ? [{
          transform: { document: deps.docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: deps.enc(chg.selfMainDelta) }] },
          currentDocument: { updateTime: st.prof.updateTime },
        }] : []),
        ...(chg.extraWrites || []),
        saveShop(st),
      ];
      const eggs = [];
      if (!st.found.has('jailbuy')) eggs.push('jailbuy');
      if (allBought(st.js) && !st.found.has('jailall')) eggs.push('jailall');
      if (eggs.length && deps.eggEarned) writes.push(...deps.eggEarned(env, me.name, ...eggs));
      const done = await deps.fsCommit(env, writes);
      if (!done) continue;
      const bal = chg.selfMainDelta && typeof deps.orbsAfter === 'function' ? deps.orbsAfter(done, 0) : null;
      return answer(st, {
        bought: id,
        paidWith: chg.paidWith,
        ...(freed || {}),
        ...(bal != null ? { cleanOrbs: bal, orbs: bal } : {}),
        ...(eggs.length ? { egg: eggs[eggs.length - 1], eggs } : {}),
      });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'jailshop_equip') {
    const raw = b.item;
    const id = raw == null || raw === '' || raw === 'none' ? null : String(raw);
    if (id !== null && !(has(JAIL_ITEMS, id) && JAIL_ITEMS[id].kind === 'equip')) fail(400, 'You can\'t equip that.');
    for (let i = 0; i < 5; i++) {
      const st = await load();
      if (!st.jailed) fail(403, NOT_JAILED);
      if (id && !st.js.owned[id]) fail(403, `You don't have the ${JAIL_ITEMS[id].name} yet.`);
      if (st.js.equipped === id) return answer(st, { equipped: id });
      st.js.equipped = id;
      st.js.odStart = 0;
      st.js.holdSince = 0;
      if (await deps.fsCommit(env, [saveShop(st)])) return answer(st, { equipped: id });
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  // jailshop_use
  const id = String(b.item || '');
  if (id !== 'shot' && id !== 'c4') fail(400, 'You can only use a Strength Shot or C4.');
  for (let i = 0; i < 5; i++) {
    const st = await load();
    if (!st.jailed) fail(403, NOT_JAILED);
    const js = st.js;
    if (!(countOf(js, id) > 0)) fail(400, `You don't have ${id === 'c4' ? 'any C4' : 'a Strength Shot'}. Buy one first.`);
    const extra = { used: id };
    if (id === 'shot') {
      settleShot(js, now);
      js.shotStacks = Math.min(JAIL_SHOT_MAX_STACKS, js.shotStacks + 1);
      js.shotUntil = now + JAIL_SHOT_MS;
    } else {
      if (js.owned.smooth) fail(400, 'Your window is already open. You don\'t need C4.');
      if ((Number(st.hk.jail.clicks) || 0) >= JAIL_HITS) fail(400, 'The window is already broken. Climb out.');
      st.hk.jail.clicks = JAIL_HITS;
      extra.clicks = JAIL_HITS;
      extra.readyToBreak = true;
    }
    js.owned[id] = countOf(js, id) - 1;
    if (!(js.owned[id] > 0)) delete js.owned[id];
    if (await deps.fsCommit(env, [saveShop(st)])) return answer(st, extra);
  }
  fail(409, 'Frixion is busy. Try again.');
}
