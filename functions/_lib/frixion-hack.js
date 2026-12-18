// Server-side engine for #116 (Hacker Consoles, Card Hacking, FBI, AI Judge Court,
// Solitary Jail & 1,000-click Escape, Wanted Stars, Snitching, Profile Visibility w/ 1% bypass)
// and #117 (6 Bank Security Protection Upgrades).
// Stored in existing service_role-only `referralCodes/*` table (zero SQL migrations).

export const hackUserPath = name => `referralCodes/hack_user_${name}`;

export const DAY_MS = 86400000;
export const SIX_HOURS_MS = 6 * 3600 * 1000;
export const FIVE_MIN_MS = 5 * 60 * 1000;
export const TWELVE_HOURS_MS = 12 * 3600 * 1000;
export const SEVEN_DAYS_MS = 7 * DAY_MS;
export const FOURTEEN_DAYS_MS = 14 * DAY_MS;

export const CONSOLE_DEFS = {
  1: { tier: 1, id: 't1', name: 'Greedy Noobz Hacks', orbCost: 50000, eggReq: 25, cap: 125000, maxTries: 10, transferCdMs: FIVE_MIN_MS },
  2: { tier: 2, id: 't2', name: 'Card Overrider Plus+', orbCost: 100000, eggReq: 50, cap: 500000, maxTries: 25, transferCdMs: 0 },
  3: { tier: 3, id: 't3', name: 'OV3RC0NTROL Console', orbCost: 1000000, eggReq: 'all', cap: Infinity, maxTries: Infinity, transferCdMs: 0 },
};

export const PROTECTION_COSTS = {
  cvvRotator: 35000,
  honeypot: 15000,
  hw2fa: 75000,
  tripwire: 10000,
  insurance: 25000,
  vpnPing: 20000,
};

export const CARD_REPLACE_FEE = 2500;
export const JAIL_MSG_ALLOWANCE = 15;

// v4.87: the Delivery system, security extras, Black Market tools and the secret in-jail /shop.
export const SHOP_OWNED = {
  decorations: 'ownedDecorations', masks: 'ownedDecorations', nameplates: 'ownedNameplates',
  profile_effects: 'ownedProfileEffects', profile_frames: 'ownedProfileFrames', badges: 'ownedBadges',
  themes: 'ownedThemes', banners: 'ownedBanners', music: 'ownedMusic', pings: 'ownedPings',
  fonts: 'ownedFonts',
};
export const DELIVERY_UPGRADES = {
  trucks: { cost: 100000, name: 'Donate Newer Trucks' },
  raise: { cost: 500000, name: 'Pay Raise!' },
  ai: { cost: 1000000, name: 'AI Drivers' },
  instant: { cost: 15000000, name: 'Instant Orders' },
};
export const MAX_DELIVERY_SEC = 300;
export function deliveryDelaySec(delivery) {
  const d = delivery || {};
  const up = d.upgrades || {};
  if (up.instant) return 0;
  if (up.ai) return 60;
  const base = Math.max(60, Math.min(MAX_DELIVERY_SEC, Number(d.configSec) || MAX_DELIVERY_SEC));
  let sec = base;
  if (up.trucks) sec *= 0.85;
  if (up.raise) sec *= 0.75;
  return Math.max(30, Math.round(sec));
}
export function deliveryApplies(hk, u, env, name, deps) {
  const d = hk && hk.delivery;
  if (!d) return false;
  if (d.upgrades && d.upgrades.instant) return false;
  const rank = deps && typeof deps.authorityRank === 'function' ? deps.authorityRank(env, name, u) : 0;
  if (d.adminBypass && rank >= 1) return false;
  return true;
}
// Adds pending deliveries for purchased Shop items. Returns true when the purchase was queued (not granted yet).
export function queueDelivery(hk, items, now, updater) {
  const delay = deliveryDelaySec(hk.delivery) * 1000;
  const readyAt = now + delay;
  const pending = hk.delivery.pending || (hk.delivery.pending = []);
  const queued = [];
  for (const it of items) {
    const entry = {
      id: 'dl_' + now.toString(36) + Math.random().toString(36).slice(2, 7),
      cat: it.cat, itemId: it.itemId, name: String(it.name || it.itemId).slice(0, 120),
      paidAt: now, readyAt, price: Number(it.price) || 0,
    };
    pending.push(entry);
    queued.push(entry);
  }
  if (pending.length > 60) pending.splice(0, pending.length - 60);
  if (typeof updater === 'function') updater(hk);
  return { queued, readyAt, delaySec: Math.round(delay / 1000) };
}

export const SECURITY_COSTS = { frostFreezer: 150000, flashbang: 80000 };
export const BM_COSTS = { darkestShades: 200000, identityErasing: 1000000, wantedRemoval: 50000 };
export const JAIL_ITEMS = {
  metalSpoon: { cost: 10000, kind: 'equip', equip: 'spoon', name: 'Metal Spoon', desc: '+1 click power on the barred window.' },
  strengthShot: { cost: 50000, kind: 'use', name: 'Strength Shot', desc: 'Click power x1.5 for 30s (stacks up to x7.5).' },
  crowbar: { cost: 125000, kind: 'equip', equip: 'crowbar', name: 'Crowbar', desc: '+3 click power on the barred window.' },
  laserCutter: { cost: 300000, kind: 'equip', equip: 'laser', name: 'Laser Cutter', desc: 'Hold to cut at 10 cps; 5s straight triggers x5 Overdrive.' },
  c4: { cost: 625000, kind: 'use', name: 'C4', desc: 'Instantly blows the barred window open.' },
  bailTicket: { cost: 1000000, kind: 'passive', name: 'Bail Ticket', desc: 'Free automatic bail whenever you are eligible for bail.' },
  shopCodes: { cost: 5000000, kind: 'passive', name: 'Shop and Codes Access', desc: 'Use the Shop (unequip white theme, music, profile decorating) and Codes while in jail.' },
  gamesFriends: { cost: 5000000, kind: 'passive', name: 'Games and Friends Access', desc: 'Open Games and Friends while in jail (no Orb earning from Games).' },
  chatterbox: { cost: 7500000, kind: 'passive', name: 'Chatterbox Pass Unlimited', desc: 'Unlimited jail DM texts and server chat access.' },
  smoothCriminal: { cost: 10000000, kind: 'passive', name: 'Smooth Criminal', desc: 'The barred window is always open for you to escape.' },
  cleanTicket: { cost: 25000000, kind: 'passive', name: 'Clean Ticket', desc: 'Free bail no matter the crime; 10% chance to lose the ticket each use.' },
};

// v4.87: Holiday Items & Events — deterministic daily/weekly deals generated from the date so they can't be forged.
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function holidayDeals(hk, now, opts = {}) {
  const up = hk.holiday?.upgrades || {};
  const dayKey = new Date(now).toISOString().slice(0, 10);
  const weekKey = dayKey.slice(0, 8) + Math.floor((Number(dayKey.slice(8, 10)) - 1) / 7);
  const bonus = up.better ? 2.5 : 1;
  const n = up.more ? 6 : 3;
  const make = (seed, baseMax, prefix, weekly) => {
    const list = [];
    for (let i = 0; i < n; i++) {
      const h = hash32(`${seed}:${i}`);
      const isDiscount = (h % 5) === 0;
      const orbs = Math.round((baseMax * (0.25 + ((h >>> 8) % 1000) / 1000)) * bonus);
      const pct = Math.max(5, Math.min(40, Math.round((10 + ((h >>> 4) % 20)) * (weekly ? 1.4 : 1))));
      list.push(isDiscount
        ? { id: `${prefix}${i}`, kind: 'discount', label: `${pct}% off your next Shop purchase`, discountPct: pct }
        : { id: `${prefix}${i}`, kind: 'orbs', label: `Free ${orbs.toLocaleString()} Orbs`, orbs });
    }
    return list;
  };
  return {
    dayKey, weekKey,
    dailyCooldownMs: up.quicker ? 30 * 60000 : 3600000,
    weeklyCooldownMs: up.quicker ? 12 * 3600000 : 24 * 3600000,
    daily: make(`d:${dayKey}`, 5000, 'd', false),
    weekly: make(`w:${weekKey}`, 50000, 'w', true),
    discountTokens: Array.isArray(hk.holiday?.discounts) ? hk.holiday.discounts : [],
    // Advent calendar: Dec 1-24, one reward per day, bigger on Dec 24.
    adventOpen: now >= Date.UTC(new Date(now).getUTCFullYear(), 11, 1) && now < Date.UTC(new Date(now).getUTCFullYear(), 11, 25),
    adventYear: new Date(now).getUTCFullYear(),
  };
}

export function defaultHackData() {
  return {
    tiers: [],
    discovered: false,
    settings: {
      tier1Tz: 'UTC',
      tier2Hour: 0,
      tier2Min: 0,
      tier2Tz: 'UTC',
      untraceable: true,
    },
    caps: {
      t1: { key: '', used: 0 },
      t2: { key: '', used: 0 },
    },
    hotOrbs: 0,
    hotAt: 0,
    hotHeat: 0,
    lastTransferAt: 0,
    stolenTotal: 0,
    trail: [],
    cardLockouts: {},
    sessions: {},
    court: { active: false, reason: '', stolenAmount: 0, evidence: [], createdAt: 0, lastVerdict: null, byHigherRank: false, enforcerRank: 0 },
    jail: { until: 0, startedAt: 0, days: 0, reason: '', msgsUsed: 0, msgsMax: JAIL_MSG_ALLOWANCE, bailCost: 0, bailEligible: true, clicks: 0, crimeSeverity: 1, byHigherRank: false, enforcerRank: 0 },
    wanted: { stars: 0, bounty: 0, reasons: [], lastCrimeAt: 0 },
    profileVis: { mode: 'open', presets: { friends: false, dms: false, servers: false, all: false }, users: [] },
    protections: { cvvRotator: false, honeypots: 0, hw2fa: false, tripwireUntil: 0, tripwireActive: false, insuranceUntil: 0, vpnPings: 0 },
    hackAlerts: [],
    creditScore: 100,
    // v4.87: orb purchases arrive by delivery van (5 min by default). upgraded delivery is faster; Instant Orders skips it.
    delivery: {
      pending: [],
      upgrades: { trucks: false, raise: false, ai: false, instant: false },
      factoryDonation: 0,
      configSec: 300,
      adminBypass: false,
    },
    // v4.87: card security extras (freezers & flashbang) plus Black Market tools that dodge them.
    security: {
      frostFreezer: false,
      flashbang: false,
      flashbangReadyAt: 0,
      freezes: {},
      freezeAllUntil: 0,
      darkestShades: false,
    },
    bm: {
      identityErasing: false,
      wantedRemovalUntil: 0,
      wantedRemovalStacks: 0,
    },
    // v4.87: secret in-jail /shop. owned = permanent unlockables/equipment; consumed counts for one-time items.
    jailShop: {
      owned: {},
      equipped: '',
      strengthShots: 0,
      strengthUntil: 0,
      strengthStacks: 0,
      c4: 0,
      cleanTicket: false,
    },
    // v4.87: Holiday Items & Events (advent calendar + daily/weekly deals).
    holiday: {
      advent: {},
      dailyUsed: {},
      weeklyUsed: {},
      discounts: [],
      upgrades: { more: false, better: false, quicker: false },
    },
    // v4.87: FBI heat stars management (hourly online decay + name-change softening).
    starDecay: { lastTickAt: 0, onlineTicks: 0 },
    nameChangeHeatAt: 0,
    lastDisplayName: null,
    forcedThemeUntil: 0,
  };
}

export function normHackData(raw) {
  const def = defaultHackData();
  if (!raw || typeof raw !== 'object') return def;
  return {
    tiers: Array.isArray(raw.tiers) ? raw.tiers.map(Number).filter(n => n === 1 || n === 2 || n === 3) : [],
    discovered: !!raw.discovered,
    settings: { ...def.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
    caps: {
      t1: { key: String(raw.caps?.t1?.key || ''), used: Math.max(0, Number(raw.caps?.t1?.used) || 0) },
      t2: { key: String(raw.caps?.t2?.key || ''), used: Math.max(0, Number(raw.caps?.t2?.used) || 0) },
    },
    hotOrbs: Math.max(0, Math.floor(Number(raw.hotOrbs) || 0)),
    hotAt: Math.max(0, Number(raw.hotAt) || 0),
    hotHeat: Math.max(0, Number(raw.hotHeat) || 0),
    lastTransferAt: Math.max(0, Number(raw.lastTransferAt) || 0),
    stolenTotal: Math.max(0, Math.floor(Number(raw.stolenTotal) || 0)),
    trail: Array.isArray(raw.trail) ? raw.trail.slice(0, 25) : [],
    cardLockouts: raw.cardLockouts && typeof raw.cardLockouts === 'object' ? { ...raw.cardLockouts } : {},
    sessions: raw.sessions && typeof raw.sessions === 'object' ? { ...raw.sessions } : {},
    court: { ...def.court, ...(raw.court && typeof raw.court === 'object' ? raw.court : {}) },
    jail: { ...def.jail, ...(raw.jail && typeof raw.jail === 'object' ? raw.jail : {}) },
    wanted: { ...def.wanted, ...(raw.wanted && typeof raw.wanted === 'object' ? raw.wanted : {}) },
    profileVis: {
      mode: ['open', 'whitelist', 'blacklist'].includes(raw.profileVis?.mode) ? raw.profileVis.mode : 'open',
      presets: { ...def.profileVis.presets, ...(raw.profileVis?.presets || {}) },
      users: Array.isArray(raw.profileVis?.users) ? raw.profileVis.users.filter(x => typeof x === 'string').slice(0, 60) : [],
    },
    protections: { ...def.protections, ...(raw.protections && typeof raw.protections === 'object' ? raw.protections : {}) },
    hackAlerts: Array.isArray(raw.hackAlerts) ? raw.hackAlerts.slice(0, 20) : [],
    creditScore: Number.isFinite(Number(raw.creditScore)) ? Number(raw.creditScore) : 100,
    delivery: {
      pending: Array.isArray(raw.delivery?.pending) ? raw.delivery.pending.filter(p => p && typeof p === 'object' && typeof p.itemId === 'string' && own2(SHOP_KEYS, p.cat)).slice(0, 60) : [],
      upgrades: {
        trucks: !!raw.delivery?.upgrades?.trucks,
        raise: !!raw.delivery?.upgrades?.raise,
        ai: !!raw.delivery?.upgrades?.ai,
        instant: !!raw.delivery?.upgrades?.instant,
      },
      factoryDonation: Math.max(0, Math.floor(Number(raw.delivery?.factoryDonation) || 0)),
      configSec: Math.max(30, Math.min(300, Math.floor(Number(raw.delivery?.configSec) || 300))),
      adminBypass: !!raw.delivery?.adminBypass,
    },
    security: {
      frostFreezer: !!raw.security?.frostFreezer,
      flashbang: !!raw.security?.flashbang,
      flashbangReadyAt: Math.max(0, Number(raw.security?.flashbangReadyAt) || 0),
      freezes: raw.security?.freezes && typeof raw.security.freezes === 'object' ? { ...raw.security.freezes } : {},
      freezeAllUntil: Math.max(0, Number(raw.security?.freezeAllUntil) || 0),
      darkestShades: !!raw.security?.darkestShades,
    },
    bm: {
      identityErasing: !!raw.bm?.identityErasing,
      wantedRemovalUntil: Math.max(0, Number(raw.bm?.wantedRemovalUntil) || 0),
      wantedRemovalStacks: Math.max(0, Math.min(5, Number(raw.bm?.wantedRemovalStacks) || 0)),
    },
    jailShop: {
      owned: raw.jailShop?.owned && typeof raw.jailShop.owned === 'object' ? { ...raw.jailShop.owned } : {},
      equipped: ['spoon', 'crowbar', 'laser', 'smooth', ''].includes(raw.jailShop?.equipped) ? raw.jailShop.equipped : '',
      strengthShots: Math.max(0, Math.min(1, Number(raw.jailShop?.strengthShots) || 0)),
      strengthUntil: Math.max(0, Number(raw.jailShop?.strengthUntil) || 0),
      strengthStacks: Math.max(0, Math.min(5, Number(raw.jailShop?.strengthStacks) || 0)),
      c4: Math.max(0, Math.min(1, Number(raw.jailShop?.c4) || 0)),
      cleanTicket: !!raw.jailShop?.cleanTicket,
    },
    holiday: {
      advent: raw.holiday?.advent && typeof raw.holiday.advent === 'object' ? { ...raw.holiday.advent } : {},
      dailyUsed: raw.holiday?.dailyUsed && typeof raw.holiday.dailyUsed === 'object' ? { ...raw.holiday.dailyUsed } : {},
      weeklyUsed: raw.holiday?.weeklyUsed && typeof raw.holiday.weeklyUsed === 'object' ? { ...raw.holiday.weeklyUsed } : {},
      discounts: Array.isArray(raw.holiday?.discounts) ? raw.holiday.discounts.filter(d => d && Number(d.pct) > 0).slice(0, 12) : [],
      upgrades: {
        more: !!raw.holiday?.upgrades?.more,
        better: !!raw.holiday?.upgrades?.better,
        quicker: !!raw.holiday?.upgrades?.quicker,
      },
    },
    starDecay: {
      lastTickAt: Math.max(0, Number(raw.starDecay?.lastTickAt) || 0),
      onlineTicks: Math.max(0, Number(raw.starDecay?.onlineTicks) || 0),
    },
    nameChangeHeatAt: Math.max(0, Number(raw.nameChangeHeatAt) || 0),
    lastDisplayName: typeof raw.lastDisplayName === 'string' ? raw.lastDisplayName : null,
    forcedThemeUntil: Math.max(0, Number(raw.forcedThemeUntil) || 0),
  };
}
const SHOP_KEYS = { decorations: 1, masks: 1, nameplates: 1, profile_effects: 1, profile_frames: 1, badges: 1, themes: 1, banners: 1, music: 1, pings: 1, fonts: 1 };
function own2(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

export function authorityRankOf(u, env = null, name = null, deps = null) {
  if (deps && typeof deps.authorityRank === 'function') return deps.authorityRank(env, name, u);
  if (!u || u.sfMode === true) return 0;
  if (u.cfOwner === true) return 4;
  if (u.owner === true) return 3;
  if (u.coowner === true) return 2;
  if (u.op === true) return 1;
  return 0;
}

export function isStaffImmune(u, env = null, name = null, deps = null) {
  return authorityRankOf(u, env, name, deps) >= 2;
}

export function isRealOwnerEffective(u, env = null, name = null, deps = null) {
  return authorityRankOf(u, env, name, deps) >= 3;
}

export function courtEnforcedFor(hackRaw, u = null, env = null, name = null, deps = null) {
  if (!hackRaw || !hackRaw.court || !hackRaw.court.active) return false;
  const myRank = authorityRankOf(u, env, name, deps);
  if (myRank >= 2) return hackRaw.court.byHigherRank === true && (Number(hackRaw.court.enforcerRank) || 0) > myRank;
  return true;
}

export function effectiveTiersFor(u, hk) {
  const s = new Set(hk.tiers || []);
  if (u && u.sfMode !== true) {
    if (u.owner === true || u.cfOwner === true || u.coowner === true) { s.add(1); s.add(2); s.add(3); }
    else if (u.op === true) { s.add(1); s.add(2); }
  }
  return [...s].sort((a, b) => a - b);
}

export function effectiveCardCvv(card, ownerHackRaw, now = Date.now()) {
  const baseCvv = String(card && card.cvv || '000').padStart(3, '0').slice(-3);
  const hk = ownerHackRaw ? normHackData(ownerHackRaw) : null;
  if (!hk || hk.protections.cvvRotator !== true) {
    return { cvv: baseCvv, rotated: false, nextRotateAt: null };
  }
  const epoch = Math.floor(now / SIX_HOURS_MS);
  const src = `${card.id || card.number || ''}:${baseCvv}:${epoch}:frixion_rot`;
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const rotCvv = String(h % 1000).padStart(3, '0');
  return { cvv: rotCvv, rotated: true, nextRotateAt: (epoch + 1) * SIX_HOURS_MS };
}

export function isJailed(hackRaw, now = Date.now(), u = null, env = null, name = null, deps = null) {
  const jail = hackRaw && hackRaw.jail;
  if (!jail || !(Number(jail.until) > now)) return false;
  const myRank = authorityRankOf(u, env, name, deps);
  if (myRank >= 2) return jail.byHigherRank === true && (Number(jail.enforcerRank) || 0) > myRank;
  return true;
}

export function assertNotJailed(hackRaw, failFn, label = 'do that', now = Date.now(), u = null, env = null, name = null, deps = null) {
  if (!isJailed(hackRaw, now, u, env, name, deps)) return;
  const j = hackRaw.jail;
  const remMs = Math.max(0, Number(j.until) - now);
  const days = Math.floor(remMs / DAY_MS);
  const hrs = Math.floor((remMs % DAY_MS) / 3600000);
  const timeStr = days > 0 ? `${days}d ${hrs}h` : `${Math.max(1, Math.ceil(remMs / 60000))}m`;
  failFn(403, `Incarcerated (${timeStr} left): you cannot ${label} while in Frixion Jail.`, {
    jailed: true,
    until: j.until,
    bailCost: Number(j.bailCost) || 0,
    bailEligible: j.bailEligible !== false,
  });
}

function validTz(tz) {
  const clean = String(tz || 'UTC').trim().slice(0, 60) || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: clean }).format(new Date());
    return clean;
  } catch (_) {
    return 'UTC';
  }
}

function localPartsInTz(now, tz) {
  const safeTz = validTz(tz);
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date(now)).map(p => [p.type, p.value]));
    return {
      tz: safeTz,
      dateKey: `${parts.year}-${parts.month}-${parts.day}`,
      y: Number(parts.year), m: Number(parts.month), d: Number(parts.day),
      hh: Number(parts.hour) % 24, mm: Number(parts.minute) % 60,
    };
  } catch (_) {
    const dt = new Date(now);
    return {
      tz: 'UTC',
      dateKey: dt.toISOString().slice(0, 10),
      y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(),
      hh: dt.getUTCHours(), mm: dt.getUTCMinutes(),
    };
  }
}

function tier1Window(hk, now) {
  const lp = localPartsInTz(now, hk.settings.tier1Tz || 'UTC');
  const used = hk.caps.t1.key === lp.dateKey ? hk.caps.t1.used : 0;
  const minsUntilMidnight = (24 * 60) - (lp.hh * 60 + lp.mm);
  return {
    key: lp.dateKey,
    tz: lp.tz,
    cap: CONSOLE_DEFS[1].cap,
    used,
    remaining: Math.max(0, CONSOLE_DEFS[1].cap - used),
    nextRefreshAt: now + minsUntilMidnight * 60000,
  };
}

function tier2Window(hk, now) {
  const tz = validTz(hk.settings.tier2Tz || 'UTC');
  const anchorH = Math.max(0, Math.min(23, Math.floor(Number(hk.settings.tier2Hour) || 0)));
  const anchorM = Math.max(0, Math.min(59, Math.floor(Number(hk.settings.tier2Min) || 0)));
  const lp = localPartsInTz(now, tz);
  const pseudoUtcMins = Math.floor(Date.UTC(lp.y, lp.m - 1, lp.d, lp.hh, lp.mm) / 60000);
  const anchorOffset = anchorH * 60 + anchorM;
  const shifted = pseudoUtcMins - anchorOffset;
  const bucket = Math.floor(shifted / 720); // 720 mins = 12h cycle anchored to HH:MM in tz
  const key = `${tz}@${anchorH}:${anchorM}#${bucket}`;
  const minsLeft = 720 - (((shifted % 720) + 720) % 720);
  const used = hk.caps.t2.key === key ? hk.caps.t2.used : 0;
  return {
    key,
    tz,
    hour: anchorH,
    min: anchorM,
    cap: CONSOLE_DEFS[2].cap,
    used,
    remaining: Math.max(0, CONSOLE_DEFS[2].cap - used),
    nextRefreshAt: now + minsLeft * 60000,
  };
}

function capInfoForTier(hk, tier, now) {
  if (tier === 1) return tier1Window(hk, now);
  if (tier === 2) return tier2Window(hk, now);
  return { key: 'inf', cap: null, unlimited: true, used: 0, remaining: Infinity, nextRefreshAt: null };
}

function recordCapSpend(hk, tier, amt, now) {
  if (tier === 1) {
    const w = tier1Window(hk, now);
    hk.caps.t1 = { key: w.key, used: w.used + amt };
  } else if (tier === 2) {
    const w = tier2Window(hk, now);
    hk.caps.t2 = { key: w.key, used: w.used + amt };
  }
}

const DIFF_TABLE = {
  1: { level: 1, key: 'very_easy', label: 'Very Easy', triesMult: 1.4, heatOnFail: 6, twoFaShift: -1, crackSteps: 2 },
  2: { level: 2, key: 'easy', label: 'Easy', triesMult: 1.2, heatOnFail: 9, twoFaShift: 0, crackSteps: 3 },
  3: { level: 3, key: 'standard', label: 'Standard', triesMult: 1.0, heatOnFail: 12, twoFaShift: 0, crackSteps: 4 },
  4: { level: 4, key: 'hard', label: 'Hard', triesMult: 0.75, heatOnFail: 16, twoFaShift: 1, crackSteps: 5 },
  5: { level: 5, key: 'fortress', label: 'Fortress', triesMult: 0.55, heatOnFail: 22, twoFaShift: 2, crackSteps: 6 },
};
const DIFF_KEY_MAP = { very_easy: 1, easy: 2, standard: 3, hard: 4, fortress: 5 };

// Card hack difficulty scales automatically with purchase tax % (higher tax = harder to hack),
// unless Co-Owner/Owner explicitly sets a custom difficulty level on the card brand.
export function cardHackDifficulty(brandDef) {
  const feePct = Math.max(0, Number(brandDef && brandDef.feePct) || 0);
  const ov = String((brandDef && brandDef.hackDifficulty) || 'auto').toLowerCase();
  let level = DIFF_KEY_MAP[ov];
  if (!level) {
    if (feePct <= 0) level = 1;
    else if (feePct < 2) level = 2;
    else if (feePct < 3.5) level = 3;
    else if (feePct < 8) level = 4;
    else level = 5;
  }
  return { ...DIFF_TABLE[level], feePct, manual: !!DIFF_KEY_MAP[ov] };
}

function twoFaLevelFor(tier, hw, shift = 0) {
  const baseIdx = tier === 1 ? (hw ? 4 : 3) : tier === 2 ? (hw ? 3 : 2) : (hw ? 1 : 0);
  const idx = Math.max(0, Math.min(4, baseIdx + (Number(shift) || 0)));
  return ['quick', 'easy', 'medium', 'hard', 'extreme'][idx];
}

function maxAttemptsFor(tier, victimHasHw2fa, diffLevel = 3) {
  const base = CONSOLE_DEFS[tier] ? CONSOLE_DEFS[tier].maxTries : 10;
  if (!Number.isFinite(base)) return Infinity;
  const mult = (DIFF_TABLE[diffLevel] && DIFF_TABLE[diffLevel].triesMult) || 1.0;
  let cap = Math.round(base * mult);
  if (victimHasHw2fa) cap = Math.floor(cap * 0.7); // Hardware 2FA cuts allowed attempts by 30%
  return Math.max(2, cap);
}

function maskUsernameHint(name) {
  const s = String(name || '');
  if (s.length <= 2) return (s[0] || '*') + '*';
  if (s.length <= 4) return s[0] + '*'.repeat(s.length - 2) + s[s.length - 1];
  return s.slice(0, 2) + '*'.repeat(Math.min(5, s.length - 4)) + s.slice(-2);
}

function randInt(min, max) {
  const r = new Uint32Array(1);
  crypto.getRandomValues(r);
  return min + (r[0] % (max - min + 1));
}

function sentenceCase(s) {
  return String(s || '').trim().slice(0, 500);
}

function computeSentenceDays(stolenOrbs, stars) {
  const amt = Math.max(0, Number(stolenOrbs) || 0) + Math.max(0, Number(stars) || 0) * 50000;
  if (amt >= 900000) return 7;
  if (amt >= 600000) return 6;
  if (amt >= 350000) return 5;
  if (amt >= 200000) return 4;
  if (amt >= 100000) return 3;
  if (amt >= 35000) return 2;
  return 1;
}

function computeBailCost(stolenOrbs, stars) {
  const base = Math.max(5000, Math.round(Number(stolenOrbs) || 0) * 1.4 + (Number(stars) || 0) * 20000);
  const eligible = (Number(stolenOrbs) || 0) < 750000 && (Number(stars) || 0) < 5;
  return { bailCost: Math.min(5000000, base), bailEligible: eligible };
}

function makeEvidenceTraceText(amount, heat, stars, evCount) {
  const reasons = [];
  if (amount > 0) reasons.push(`Unlaundered stolen reserve (${amount.toLocaleString()} Orbs)`);
  if (evCount > 0) reasons.push(`${evCount} traceable ledger hop${evCount === 1 ? '' : 's'}`);
  if (heat > 35) reasons.push('elevated FBI network heat');
  if (stars > 0) reasons.push(`${stars}-star active FBI warrant`);
  return reasons.length ? reasons.join(', ') : 'Suspicious console activity logged by FBI';
}

function triggerCourtOn(hk, reason, now, extra = null) {
  const stolen = Math.max(hk.hotOrbs || 0, hk.stolenTotal || 0, 10000);
  hk.court = {
    active: true,
    reason: reason || makeEvidenceTraceText(hk.hotOrbs, hk.hotHeat, hk.wanted.stars, hk.trail.length),
    stolenAmount: stolen,
    evidence: [
      ...(hk.hotOrbs > 0 ? [`${hk.hotOrbs.toLocaleString()} hot Orbs seized on trace`] : []),
      ...hk.trail.filter(t => !t.laundered).slice(0, 4).map(t => `Card •••• ${t.cardLast4}: ${Number(t.amount || 0).toLocaleString()} Orbs`),
      ...(hk.wanted.stars > 0 ? [`Wanted Rating: ${hk.wanted.stars}/5 Stars`] : []),
    ],
    createdAt: now,
    lastVerdict: hk.court?.lastVerdict || null,
    byHigherRank: !!(extra && extra.byHigherRank),
    enforcerRank: Number(extra && extra.enforcerRank) || 0,
  };
}

function clearStaffArrestState(hk, now = Date.now(), u = null, env = null, name = null, deps = null) {
  const clearJail = (hk.jail && Number(hk.jail.until) > now) && !isJailed(hk, now, u, env, name, deps);
  const clearCourt = !!(hk.court && hk.court.active) && !courtEnforcedFor(hk, u, env, name, deps);
  const had = clearJail
    || clearCourt
    || (Number(hk.wanted?.stars) || 0) > 0
    || (Number(hk.wanted?.bounty) || 0) > 0
    || (Number(hk.hotHeat) || 0) > 0
    || hk.settings.untraceable === false;
  if (!had) return false;
  if (clearJail) hk.jail = defaultHackData().jail;
  if (clearCourt) hk.court = { ...defaultHackData().court, lastVerdict: hk.court?.lastVerdict || null };
  hk.wanted = defaultHackData().wanted;
  hk.hotHeat = 0;
  hk.settings.untraceable = true;
  return true;
}

// v4.87: while you're online, one Wanted star wears off every real hour. The client only polls status while the app
// is open, so online time = time between status polls. A single gap is capped at one hour so closing the tab pauses it.
function maybeHourlyStarDecay(hk, now) {
  const sd = hk.starDecay || (hk.starDecay = { lastTickAt: 0, onlineTicks: 0 });
  if (!sd.lastTickAt) { sd.lastTickAt = now; return false; }
  const delta = Math.min(3600000, Math.max(0, now - sd.lastTickAt));
  sd.lastTickAt = now;
  sd.onlineTicks = (Number(sd.onlineTicks) || 0) + delta;
  let changed = false;
  while (sd.onlineTicks >= 3600000) {
    sd.onlineTicks -= 3600000;
    if ((Number(hk.wanted.stars) || 0) > 0) {
      hk.wanted.stars = Math.max(0, (Number(hk.wanted.stars) || 0) - 1);
      hk.wanted.bounty = hk.wanted.stars * 15000;
      if (hk.wanted.stars === 0) hk.wanted.reasons = [];
      changed = true;
    }
  }
  return changed;
}

// v4.87: changing your display name while you have 1+ wanted stars softens the FBI's interest by 10% (cancelled
// automatically when you reach zero stars, since the heat is gone anyway).
function maybeExpireWantedRemoval(hk, now) {
  if (hk.bm.wantedRemovalUntil && now >= hk.bm.wantedRemovalUntil) {
    hk.bm.wantedRemovalUntil = 0;
    hk.bm.wantedRemovalStacks = 0;
    return true;
  }
  return false;
}

function applyNameChangeHeat(hk, now) {
  if ((Number(hk.wanted?.stars) || 0) < 1) return false;
  hk.hotHeat = Math.max(0, Math.floor((Number(hk.hotHeat) || 0) * 0.9));
  hk.nameChangeHeatAt = now;
  return true;
}

function maybePassiveHeatTrace(hk, now, u = null, env = null, name = null, deps = null) {
  if (isStaffImmune(u, env, name, deps)) return false;
  if (!hk.hotOrbs || hk.hotOrbs <= 0) return false;
  const tiers = effectiveTiersFor(u, hk);
  if (tiers.includes(3) && hk.settings.untraceable !== false) return false;
  const elapsedMin = Math.max(0, (now - (hk.hotAt || now)) / 60000);
  if (elapsedMin >= 8 || hk.hotHeat >= 100) {
    triggerCourtOn(hk, 'Leaving unlaundered Orbs sitting in the console triggered an FBI trace.', now);
    return true;
  }
  return false;
}

async function runAiJudge(env, externalFetch, { username, plea, statement, stolenAmount, evidence, stars }) {
  const fallback = () => {
    const cleanPlea = plea === 'guilty';
    const text = sentenceCase(statement).toLowerCase();
    const hasAlibi = /mistake|bug|test|innocent|framed|glitch|sorry|return|refund|never/.test(text) && text.length >= 16;
    const evScore = evidence.length + (stolenAmount > 100000 ? 2 : stolenAmount > 0 ? 1 : 0) + (stars >= 2 ? 2 : stars);
    let guilty = true;
    let verdictNote = '';
    if (cleanPlea) {
      guilty = true;
      verdictNote = 'Your guilty plea is entered into the record. Cooperation trims no less than the mandatory real-day sentence.';
    } else if (evScore <= 1 && hasAlibi) {
      guilty = false;
      verdictNote = 'Insufficient forensic proof links this account beyond reasonable doubt. Charges dismissed — keep your nose clean.';
    } else if (evScore === 0 && !text) {
      guilty = true;
      verdictNote = 'Standing mute against an active FBI subpoena results in summary detention.';
    } else if (stolenAmount === 0 && stars === 0 && evScore <= 2 && Math.random() < 0.35) {
      guilty = false;
      verdictNote = 'The FBI trace packet was inconclusive. Case dismissed.';
    } else {
      guilty = true;
      verdictNote = `The evidence (${evidence.slice(0, 2).join('; ') || 'ledger mismatch'}) clearly establishes unauthorized card access.`;
    }
    const baseDays = computeSentenceDays(stolenAmount, stars);
    const sentenceDays = cleanPlea && baseDays > 1 ? Math.max(1, baseDays - 1) : baseDays;
    return {
      guilty,
      sentenceDays,
      speech: `Frixion Federal Court — Defendant @${username}: ${verdictNote}`,
    };
  };

  if (!env.JUDGE_API_KEY || typeof externalFetch !== 'function') return fallback();

  const url = String(env.JUDGE_API_URL || 'https://api.cerebras.ai/v1/chat/completions');
  const model = String(env.JUDGE_MODEL || 'llama-3.3-70b');
  const prompt = [
    `You are the Frixion Federal Court AI Judge.`,
    `Defendant: ${username}`,
    `Plea: ${plea}`,
    `Statement: "${sentenceCase(statement) || '(none)'}"`,
    `Stolen Orbs in dispute: ${stolenAmount}`,
    `Wanted Stars: ${stars}/5`,
    `FBI Evidence: ${evidence.join(' | ') || 'Routine ledger anomaly'}`,
    `Reply ONLY with JSON: {"guilty":boolean,"sentenceDays":1..7,"speech":"1-2 crisp courtroom sentences"}`,
  ].join('\n');

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const resp = await externalFetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.JUDGE_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 180,
        messages: [
          { role: 'system', content: 'Return strictly valid JSON with keys guilty (boolean), sentenceDays (integer 1-7), speech (concise courtroom statement).' },
          { role: 'user', content: prompt },
        ],
      }),
    }).finally(() => clearTimeout(t));
    if (!resp.ok) return fallback();
    const data = await resp.json().catch(() => null);
    const raw = data?.choices?.[0]?.message?.content || '';
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return fallback();
    const parsed = JSON.parse(m[0]);
    const guilty = typeof parsed.guilty === 'boolean' ? parsed.guilty : true;
    const sentenceDays = Math.max(1, Math.min(7, Math.round(Number(parsed.sentenceDays) || computeSentenceDays(stolenAmount, stars))));
    const speech = String(parsed.speech || '').trim().slice(0, 320) || fallback().speech;
    return { guilty, sentenceDays, speech };
  } catch (_) {
    return fallback();
  }
}

function publicHackSummary(hk, u, now, env = null, name = null, deps = null) {
  if (hk.jail?.until && Number(hk.jail.until) <= now) {
    hk.jail = defaultHackData().jail;
  }
  const tiers = effectiveTiersFor(u, hk);
  const t1 = tier1Window(hk, now);
  const t2 = tier2Window(hk, now);
  const nextTransferAt = (tiers.includes(2) || tiers.includes(3)) ? 0 : (hk.lastTransferAt ? hk.lastTransferAt + FIVE_MIN_MS : 0);
  const transferCdLeftMs = Math.max(0, nextTransferAt - now);
  const alerts = (hk.hackAlerts || []).map(a => ({
    id: a.id,
    at: a.at,
    amount: a.amount,
    cardId: a.cardId,
    cardLast4: a.cardLast4,
    cardType: a.cardType,
    frozenUntil: Number(a.frozenUntil) || 0,
    refundCap: Number(a.refundCap) || 250000,
    refundClaimed: !!a.refundClaimed,
    attackerHint: a.attackerHint || '',
    vpnUsed: !!a.vpnUsed,
    victimAutoFreeze: !!a.victimAutoFreeze,
  }));
  const immune = isStaffImmune(u, env, name, deps);
  const jailedNow = isJailed(hk, now, u, env, name, deps);
  const courtNow = courtEnforcedFor(hk, u, env, name, deps);
  const jailView = jailedNow ? {
    active: true,
    until: hk.jail.until,
    days: hk.jail.days,
    reason: hk.jail.reason,
    msgsUsed: Number(hk.jail.msgsUsed) || 0,
    msgsMax: Number(hk.jail.msgsMax) || JAIL_MSG_ALLOWANCE,
    bailCost: Number(hk.jail.bailCost) || 0,
    bailEligible: hk.jail.bailEligible !== false,
    clicks: Number(hk.jail.clicks) || 0,
  } : { active: false };
  return {
    tiers,
    discovered: !!hk.discovered || tiers.length > 0,
    staffImmune: immune,
    untraceableLocked: immune,
    settings: {
      tier1Tz: hk.settings.tier1Tz || 'UTC',
      tier2Hour: hk.settings.tier2Hour || 0,
      tier2Min: hk.settings.tier2Min || 0,
      tier2Tz: hk.settings.tier2Tz || 'UTC',
      untraceable: immune ? true : hk.settings.untraceable !== false,
    },
    caps: {
      t1: { cap: t1.cap, used: t1.used, remaining: t1.remaining, nextRefreshAt: t1.nextRefreshAt, tz: t1.tz },
      t2: { cap: t2.cap, used: t2.used, remaining: t2.remaining, nextRefreshAt: t2.nextRefreshAt, tz: t2.tz, hour: t2.hour, min: t2.min },
      t3: { unlimited: true },
    },
    hotOrbs: hk.hotOrbs,
    hotAt: hk.hotAt,
    hotHeat: immune ? 0 : Math.round(hk.hotHeat),
    transferCdLeftMs,
    court: courtNow ? hk.court : { active: false, lastVerdict: hk.court?.lastVerdict || null },
    jail: jailView,
    wanted: immune ? { stars: 0, bounty: 0, reasons: [] } : {
      stars: Math.min(5, Math.max(0, Number(hk.wanted?.stars) || 0)),
      bounty: Math.max(0, Number(hk.wanted?.bounty) || 0),
      reasons: Array.isArray(hk.wanted?.reasons) ? hk.wanted.reasons.slice(0, 6) : [],
    },
    profileVis: hk.profileVis,
    protections: {
      cvvRotator: !!hk.protections.cvvRotator,
      honeypots: Math.max(0, Math.min(2, Number(hk.protections.honeypots) || 0)),
      hw2fa: !!hk.protections.hw2fa,
      tripwireActive: !!(hk.protections.tripwireActive && Number(hk.protections.tripwireUntil) > now),
      tripwireUntil: Number(hk.protections.tripwireUntil) || 0,
      insuranceUntil: Number(hk.protections.insuranceUntil) || 0,
      insuranceActive: Number(hk.protections.insuranceUntil) > now,
      vpnPings: Math.max(0, Number(hk.protections.vpnPings) || 0),
    },
    hackAlerts: alerts,
    creditScore: Math.round(Number(hk.creditScore) || 100),
    delivery: {
      pending: (hk.delivery.pending || []).map(p => ({ ...p, readyAt: Number(p.readyAt) || 0, paidAt: Number(p.paidAt) || 0 })),
      upgrades: { ...hk.delivery.upgrades },
      factoryDonation: Number(hk.delivery.factoryDonation) || 0,
      factoryDiscountPct: Math.min(10, Math.floor((Number(hk.delivery.factoryDonation) || 0) / 10000)),
      configSec: Number(hk.delivery.configSec) || 300,
      adminBypass: hk.delivery.adminBypass === true,
      adminCanBypass: authorityRankOf(u, env, name, deps) >= 1,
    },
    security: {
      frostFreezer: !!hk.security.frostFreezer,
      flashbang: !!hk.security.flashbang,
      flashbangReadyAt: Number(hk.security.flashbangReadyAt) || 0,
      freezes: { ...(hk.security.freezes || {}) },
      freezeAllUntil: Number(hk.security.freezeAllUntil) || 0,
      darkestShades: !!hk.security.darkestShades,
    },
    bm: {
      identityErasing: !!hk.bm.identityErasing,
      wantedRemovalUntil: Number(hk.bm.wantedRemovalUntil) || 0,
      wantedRemovalStacks: Number(hk.bm.wantedRemovalStacks) || 0,
    },
    jailShop: {
      owned: { ...(hk.jailShop.owned || {}) },
      equipped: hk.jailShop.equipped || '',
      strengthShots: Number(hk.jailShop.strengthShots) || 0,
      strengthUntil: Number(hk.jailShop.strengthUntil) || 0,
      strengthStacks: Number(hk.jailShop.strengthStacks) || 0,
      c4: Number(hk.jailShop.c4) || 0,
      cleanTicket: !!hk.jailShop.cleanTicket,
    },
    holiday: {
      advent: { ...(hk.holiday.advent || {}) },
      dailyUsed: { ...(hk.holiday.dailyUsed || {}) },
      weeklyUsed: { ...(hk.holiday.weeklyUsed || {}) },
      upgrades: { ...(hk.holiday.upgrades || {}) },
      deals: holidayDeals(hk, now),
    },
    jailShopUnlocks: {
      shopCodes: !!hk.jailShop.owned?.shopCodes,
      gamesFriends: !!hk.jailShop.owned?.gamesFriends,
      chatterbox: !!hk.jailShop.owned?.chatterbox,
      smoothCriminal: !!hk.jailShop.owned?.smoothCriminal,
      bailTicket: !!hk.jailShop.owned?.bailTicket,
      cleanTicket: !!hk.jailShop.cleanTicket,
    },
    flashbangUntil: Math.max(0, Number(hk.forcedThemeUntil) || 0),
  };
}

export async function hackRoute(env, b, deps) {
  const {
    caller, mine, fsGetMany, fsCommit, setDocWrite, docName, enc, fail, slowDown,
    prepareCardCharge, prepareRecipientDeposit, ensureBankWallet, loadBankBrands, brandDefOf,
    cardPath, walletPath, luhnPan, randCvv, BANK_BRANDS, EGGS, infinite, orbsAfter,
    externalFetch,
  } = deps;

  const me = await caller(env, b.token);
  const action = String(b.action || 'status');
  const now = Date.now();
  slowDown('hack:' + me.name, 140);

  const resU = async (nm, rawU) => (deps.resolveEffectiveUser ? deps.resolveEffectiveUser(env, nm, rawU) : rawU);

  if (action === 'status') {
    const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
    const u = await resU(me.name, mine(prof, me));
    const hk = normHackData(hkDoc && hkDoc.data);
    let dirty = false;
    if (hk.lastDisplayName == null) { hk.lastDisplayName = String((prof && prof.data && prof.data.displayName) || me.name); dirty = true; }
    if (b.tz && !hk.settings.tier1TzManuallySet) { hk.settings.tier1Tz = validTz(b.tz); }
    if (b.discover && !hk.discovered) { hk.discovered = true; dirty = true; }
    if (isStaffImmune(u, env, me.name, deps)) {
      if (clearStaffArrestState(hk, now, u, env, me.name, deps)) dirty = true;
    } else {
      if (maybeHourlyStarDecay(hk, now)) dirty = true;
      if (maybePassiveHeatTrace(hk, now, u, env, me.name, deps)) dirty = true;
      if (maybeExpireWantedRemoval(hk, now)) dirty = true;
    }
    if (dirty) {
      await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]).catch(() => null);
    }
    return { ok: true, ...publicHackSummary(hk, u, now, env, me.name, deps) };
  }

  if (action === 'buy_console') {
    const tier = Math.floor(Number(b.tier));
    const def = CONSOLE_DEFS[tier];
    if (!def) fail(400, 'Choose Console Tier 1, 2, or 3.');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc, eggDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name), `eggs/${me.name}`]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      assertNotJailed(hk, fail, 'buy Hacker Consoles', now, u, env, me.name, deps);
      const eff = effectiveTiersFor(u, hk);
      if (eff.includes(tier)) fail(409, `You already own ${def.name}.`);
      const foundList = eggDoc && Array.isArray(eggDoc.data.found) ? eggDoc.data.found : [];
      const foundSet = new Set(foundList.filter(id => Object.prototype.hasOwnProperty.call(EGGS, id)));
      const totalObtainable = Object.keys(EGGS).filter(k => k !== 'lastegg').length;
      if (def.eggReq === 'all') {
        if (foundSet.size < totalObtainable && !foundSet.has('lastegg')) {
          fail(403, `Requires all Easter Eggs (${foundSet.size}/${totalObtainable} found).`);
        }
      } else if (foundSet.size < def.eggReq) {
        fail(403, `Requires at least ${def.eggReq} Easter Eggs (you have ${foundSet.size}).`);
      }
      const chg = await prepareCardCharge(env, me, prof, u, def.orbCost, {
        card: b.card, cardId: b.cardId, label: `Black Market: ${def.name}`,
      });
      hk.discovered = true;
      hk.tiers = [...new Set([...hk.tiers, tier])].sort((a, b2) => a - b2);
      if (b.tz) hk.settings.tier1Tz = validTz(b.tz);
      const writes = [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, tier, paidWith: chg.paidWith, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'console_settings') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const eff = effectiveTiersFor(u, hk);
      if (b.tier1Tz) { hk.settings.tier1Tz = validTz(b.tier1Tz); hk.settings.tier1TzManuallySet = true; }
      if (eff.includes(2) || eff.includes(3)) {
        if (b.tier2Hour != null) hk.settings.tier2Hour = Math.max(0, Math.min(23, Math.floor(Number(b.tier2Hour) || 0)));
        if (b.tier2Min != null) hk.settings.tier2Min = Math.max(0, Math.min(59, Math.floor(Number(b.tier2Min) || 0)));
        if (b.tier2Tz) hk.settings.tier2Tz = validTz(b.tier2Tz);
      }
      if (isStaffImmune(u, env, me.name, deps)) {
        if (b.untraceable === false) fail(403, 'Owner & Co-Owner cannot turn off Untraceable Mode (enable /sfmode first).');
        hk.settings.untraceable = true;
      } else if (eff.includes(3) && typeof b.untraceable === 'boolean') {
        hk.settings.untraceable = b.untraceable;
      }
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Could not save console settings.');
  }

  if (action === 'scan_target') {
    const target = String(b.target || '').trim();
    if (!target || target === me.name) fail(400, 'Enter a valid target username (not yourself).');
    const tier = Math.max(1, Math.min(3, Math.floor(Number(b.tier) || 1)));
    const [prof, myHkDoc, tProf, tWalDoc, tHkDoc, brandsState] = await Promise.all([
      ...await fsGetMany(env, [
        `users/${me.name}`, hackUserPath(me.name), `users/${target}`, walletPath(target), hackUserPath(target),
      ]),
      loadBankBrands(env),
    ]);
    const u = await resU(me.name, mine(prof, me));
    const myHk = normHackData(myHkDoc && myHkDoc.data);
    assertNotJailed(myHk, fail, 'scan targets', now, u, env, me.name, deps);
    if (!effectiveTiersFor(u, myHk).includes(tier)) fail(403, `Unlock Console Tier ${tier} first.`);
    if (!tProf || tProf.data.terminated === true) fail(404, 'Target account not found.');
    const tu = await resU(target, tProf.data);
    if (isStaffImmune(tu, env, target, deps)) {
      return { ok: true, target, unhackable: true, reason: 'Owner & Co-Owner cards are protected and cannot be hacked.', cards: [] };
    }
    const tHk = normHackData(tHkDoc && tHkDoc.data);
    const tWal = tWalDoc && tWalDoc.data ? tWalDoc.data : { cardIds: [] };
    const cardIds = [...new Set((tWal.cardIds || []).filter(Boolean))];
    const cDocs = cardIds.length ? await fsGetMany(env, cardIds.map(cardPath)) : [];

    const realCards = [];
    for (const d of cDocs) {
      if (!d || !d.data || d.data.owner !== target) continue;
      const c = d.data;
      if (c.type !== 'debit' && c.type !== 'credit') continue; // only debit and credit cards
      const bDef = brandDefOf(c.brand, brandsState);
      const diff = cardHackDifficulty(bDef);
      const lo = myHk.cardLockouts[c.id] || {};
      const lockedPermanent = !!lo.permanent;
      const lockedUntil = Number(lo.lockedUntil) > now ? Number(lo.lockedUntil) : 0;
      const maxA = maxAttemptsFor(tier, tHk.protections.hw2fa, diff.level);
      const triesUsed = (lockedUntil > now || lockedPermanent) ? 0 : Math.max(0, Number(lo.triesUsed) || 0);
      const bName = bDef.name || 'Frixion Bank';
      const frozen = Number(c.frozenUntil) > now;
      realCards.push({
        id: c.id,
        maskedPan: `${String(c.number || c.id).slice(0, 4)} •••• •••• ${String(c.number || c.id).slice(-4)}`,
        brandName: bName,
        feePct: diff.feePct,
        hackDifficulty: diff.label,
        hackDiffLevel: diff.level,
        type: c.type,
        isMain: !!c.isMain,
        hasHw2fa: !!tHk.protections.hw2fa,
        frozen,
        lockedPermanent,
        lockedUntil,
        maxAttempts: Number.isFinite(maxA) ? maxA : null,
        triesLeft: Number.isFinite(maxA) ? Math.max(0, maxA - triesUsed) : null,
      });
    }

    const cards = [];
    if (tHk.protections.honeypots > 0 && realCards.length > 0) {
      const hpId = `hp_${target}`;
      const loHp = myHk.cardLockouts[hpId] || {};
      const hpMaxA = maxAttemptsFor(tier, tHk.protections.hw2fa, realCards[0].hackDiffLevel || 3);
      cards.push({
        id: hpId,
        maskedPan: `${(realCards[0].maskedPan || '4532').slice(0, 4)} •••• •••• ${(7000 + (target.length * 137) % 2999)}`,
        brandName: realCards[0].brandName || 'Frixion Bank',
        feePct: realCards[0].feePct || 1,
        hackDifficulty: realCards[0].hackDifficulty || 'Standard',
        hackDiffLevel: realCards[0].hackDiffLevel || 3,
        type: 'debit',
        isMain: false,
        hasHw2fa: !!tHk.protections.hw2fa,
        frozen: false,
        lockedPermanent: !!loHp.permanent,
        lockedUntil: Number(loHp.lockedUntil) > now ? Number(loHp.lockedUntil) : 0,
        maxAttempts: Number.isFinite(hpMaxA) ? hpMaxA : null,
        triesLeft: null,
      });
    }
    cards.push(...realCards);
    return { ok: true, target, unhackable: false, cards };
  }

  if (action === 'hack_start') {
    const target = String(b.target || '').trim();
    const cardId = String(b.cardId || '').trim();
    const tier = Math.max(1, Math.min(3, Math.floor(Number(b.tier) || 1)));
    const isHoneypot = cardId === `hp_${target}`;
    const brandsState = await loadBankBrands(env);
    for (let i = 0; i < 4; i++) {
      const [prof, myHkDoc, tProf, tHkDoc, cDoc] = await fsGetMany(env, [
        `users/${me.name}`, hackUserPath(me.name), `users/${target}`, hackUserPath(target), isHoneypot ? hackUserPath(target) : cardPath(cardId),
      ]);
      const u = await resU(me.name, mine(prof, me));
      const myHk = normHackData(myHkDoc && myHkDoc.data);
      assertNotJailed(myHk, fail, 'hack cards', now, u, env, me.name, deps);
      if (!effectiveTiersFor(u, myHk).includes(tier)) fail(403, `Console Tier ${tier} required.`);
      if (!tProf || tProf.data.terminated === true) fail(404, 'Target account not found.');
      const tu = await resU(target, tProf.data);
      if (isStaffImmune(tu, env, target, deps)) fail(403, 'Owner & Co-Owner cards cannot be hacked.');
      const tHk = normHackData(tHkDoc && tHkDoc.data);

      if (isHoneypot) {
        if (tHk.protections.honeypots <= 0) fail(404, 'Card no longer exists.');
      } else {
        if (!cDoc || cDoc.data.owner !== target) fail(404, 'Target card not found.');
        if (cDoc.data.type !== 'debit' && cDoc.data.type !== 'credit') fail(400, 'Gift cards are not hackable here.');
        if (Number(cDoc.data.frozenUntil) > now) fail(423, 'Target card is frozen by Auto-Freeze Tripwire.');
      }

      const lo = myHk.cardLockouts[cardId] || { strikes: 0, lockedUntil: 0, permanent: false, triesUsed: 0 };
      if (lo.permanent) fail(403, 'FBI permanently banned this console from hacking that card.');
      if (Number(lo.lockedUntil) > now) fail(429, 'FBI card lockout active. Try again after the ban expires.', { lockedUntil: lo.lockedUntil });

      const capW = capInfoForTier(myHk, tier, now);
      if (Number.isFinite(capW.remaining) && capW.remaining <= 0) {
        fail(429, `${CONSOLE_DEFS[tier].name} cap reached. Wait for refresh.`);
      }

      const bDef = isHoneypot ? BANK_BRANDS.frixion_bank : brandDefOf(cDoc.data.brand, brandsState);
      const diff = cardHackDifficulty(bDef);
      const hw = !!tHk.protections.hw2fa;
      // 2FA challenge level: Tier 3 skips unless victim owns Hardware 2FA Key or card is Fortress security
      const require2fa = tier < 3 || hw || diff.level >= 5;
      const twoFaLevel = twoFaLevelFor(tier, hw, diff.twoFaShift);
      const requireCrack = tier < 3; // Lower tiers do extra hard work before obtaining PAN & CVV

      const capWords = ['FRX-ORB', 'CVV-99', 'NOOB-7', 'ZERO-0', 'VOID-8', 'HACK-4', 'BANK-6'];
      const capA = randInt(10, 49), capB = randInt(3, 19);
      const captchaCode = capWords[randInt(0, capWords.length - 1)] + '-' + (capA + capB);
      const sessionId = 'hs_' + now.toString(36) + randInt(1000, 9999);

      const sessKeys = Object.keys(myHk.sessions);
      if (sessKeys.length >= 8) {
        for (const k of sessKeys.slice(0, sessKeys.length - 7)) delete myHk.sessions[k];
      }
      myHk.sessions[sessionId] = {
        id: sessionId, target, cardId, isHoneypot, tier,
        require2fa, twoFaLevel, requireCrack,
        diffLevel: diff.level, diffLabel: diff.label, heatOnFail: diff.heatOnFail, crackSteps: diff.crackSteps,
        captchaPrompt: `Compute FBI Checksum: ${capA} + ${capB} + tag "${captchaCode.split('-')[0]}" -> format ${captchaCode.split('-')[0]}-${captchaCode.split('-')[1]}-<sum>`,
        captchaAnswer: `${captchaCode.split('-')[0]}-${captchaCode.split('-')[1]}-${capA + capB}`,
        cracked: false, drained: false, createdAt: now, expiresAt: now + 600000,
      };

      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false })]);
      if (done) {
        const [tag, mid] = myHk.sessions[sessionId].captchaAnswer.split('-');
        return {
          ok: true,
          sessionId,
          tier,
          require2fa,
          twoFaLevel,
          requireCrack,
          crackSteps: diff.crackSteps,
          hackDifficulty: diff.label,
          hackDiffLevel: diff.level,
          captchaQuestion: `FBI Gate: solve ${capA} + ${capB} and enter ${tag}-${mid}-<sum>`,
          captchaMath: { a: capA, b: capB, prefix: `${tag}-${mid}` },
        };
      }
    }
    fail(409, 'Busy starting hack session.');
  }

  if (action === 'hack_submit') {
    const sid = String(b.sessionId || '');
    const passed = b.passed === true;
    const capIn = String(b.captchaAnswer || '').trim().toUpperCase();
    for (let i = 0; i < 4; i++) {
      const [prof, myHkDoc, tProf, tHkDoc] = await fsGetMany(env, [
        `users/${me.name}`, hackUserPath(me.name), `users/${String(b.target || '').trim()}`, hackUserPath(String(b.target || '').trim()),
      ]);
      const u = await resU(me.name, mine(prof, me));
      const myHk = normHackData(myHkDoc && myHkDoc.data);
      assertNotJailed(myHk, fail, 'submit hack attempt', now, u, env, me.name, deps);
      const sess = myHk.sessions[sid];
      if (!sess || sess.expiresAt < now) fail(404, 'Hack session expired.');

      const tUserDoc = tProf || (await fsGetMany(env, [`users/${sess.target}`]))[0];
      const tHDoc = tHkDoc && tHkDoc.data ? tHkDoc : (await fsGetMany(env, [hackUserPath(sess.target)]))[0];
      const tHk = normHackData(tHDoc && tHDoc.data);
      const [cDoc] = sess.isHoneypot ? [null] : await fsGetMany(env, [cardPath(sess.cardId)]);

      const immune = isStaffImmune(u, env, me.name, deps);
      const eff = effectiveTiersFor(u, myHk);
      const untraceable = immune || (sess.tier === 3 && eff.includes(3) && myHk.settings.untraceable !== false);
      const capOk = capIn === sess.captchaAnswer;
      const success = passed && capOk;

      if (!success) {
        const lo = myHk.cardLockouts[sess.cardId] || { strikes: 0, lockedUntil: 0, permanent: false, triesUsed: 0 };
        const maxA = maxAttemptsFor(sess.tier, tHk.protections.hw2fa, sess.diffLevel || 3);
        let lockoutMsg = '';
        if (!immune) {
          lo.triesUsed = (Number(lo.triesUsed) || 0) + 1;
          if (Number.isFinite(maxA) && lo.triesUsed >= maxA) {
            lo.triesUsed = 0;
            lo.strikes = (Number(lo.strikes) || 0) + 1;
            if (lo.strikes >= 3) {
              lo.permanent = true;
              lockoutMsg = 'FBI tracked max failed attempts: PERMANENTLY banned from hacking this card.';
            } else if (lo.strikes === 2) {
              lo.lockedUntil = now + SEVEN_DAYS_MS;
              lockoutMsg = 'FBI tracked repeat max attempts: 7-day lockout on this card.';
            } else {
              lo.lockedUntil = now + DAY_MS;
              lockoutMsg = 'FBI tracked max attempts: 24-hour lockout on this card.';
            }
            if (!untraceable) {
              myHk.hotHeat = Math.min(100, myHk.hotHeat + 45);
              myHk.wanted.stars = Math.min(5, Math.max(myHk.wanted.stars, 1) + 1);
              myHk.wanted.bounty = Math.max(myHk.wanted.bounty, myHk.wanted.stars * 12000);
            }
          } else if (!untraceable) {
            myHk.hotHeat = Math.min(100, myHk.hotHeat + (Number(sess.heatOnFail) || 12));
          }
          myHk.cardLockouts[sess.cardId] = lo;
        }
        delete myHk.sessions[sid];
        const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false })]);
        if (done) {
          return {
            ok: false,
            error: lockoutMsg || (!capOk ? 'CAPTCHA verification failed.' : 'Security bypass failed.'),
            triesLeft: immune || !Number.isFinite(maxA) ? null : Math.max(0, maxA - lo.triesUsed),
            lockedUntil: immune ? 0 : (lo.lockedUntil || 0),
            lockedPermanent: immune ? false : !!lo.permanent,
            hotHeat: immune ? 0 : Math.round(myHk.hotHeat),
          };
        }
        continue;
      }

      // Honeypot decoy trap!
      if (sess.isHoneypot) {
        tHk.protections.honeypots = Math.max(0, (Number(tHk.protections.honeypots) || 0) - 1);
        tHk.hackAlerts.unshift({
          id: 'ha_' + now.toString(36) + randInt(10, 99),
          at: now, amount: 0, cardId: sess.cardId, cardLast4: 'TRAP', cardType: 'honeypot',
          frozenUntil: 0, refundCap: 0, refundClaimed: true, attackerHint: '', vpnUsed: false,
          victimAutoFreeze: false, attackerName: me.name,
        });
        tHk.hackAlerts = tHk.hackAlerts.slice(0, 20);
        if (!immune && !untraceable) {
          myHk.wanted.stars = Math.min(5, (Number(myHk.wanted.stars) || 0) + 1);
          myHk.wanted.bounty = Math.max(myHk.wanted.bounty, myHk.wanted.stars * 15000);
          myHk.wanted.reasons = ['Triggered Honeypot Decoy Card', ...(myHk.wanted.reasons || [])].slice(0, 5);
          myHk.wanted.lastCrimeAt = now;
          myHk.hotHeat = Math.min(100, myHk.hotHeat + 55);
          if (myHk.hotHeat >= 95) triggerCourtOn(myHk, 'FBI traced Honeypot Decoy trap immediately.', now);
        }
        delete myHk.sessions[sid];
        const done = await fsCommit(env, [
          setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false }),
          setDocWrite(env, hackUserPath(sess.target), tHk, tHDoc ? { updateTime: tHDoc.updateTime } : { exists: false }),
        ]);
        if (done) return { ok: true, honeypot: true, stars: myHk.wanted.stars, court: myHk.court, ...publicHackSummary(myHk, u, now) };
        continue;
      }

      if (!cDoc || cDoc.data.owner !== sess.target) fail(404, 'Target card disappeared.');
      const c = cDoc.data;
      if (Number(c.frozenUntil) > now) fail(423, 'Card frozen by Auto-Freeze Tripwire.');

      const capW = capInfoForTier(myHk, sess.tier, now);
      let cardAvail = 0;
      if (c.isMain) {
        const tu = tUserDoc && tUserDoc.data ? tUserDoc.data : {};
        cardAvail = infinite(tu) ? 10000000 : Math.max(0, Number(tu.orbs) || 0);
      } else if (c.type === 'debit') {
        cardAvail = Math.max(0, Number(c.balance) || 0);
      } else if (c.type === 'credit') {
        const lim = Math.max(0, Number(c.limit) || 0);
        const owed = Math.max(0, Number(c.owed) || 0);
        const bal = Math.max(0, Number(c.balance) || 0);
        cardAvail = lim === 0 ? 500000 : (bal + Math.max(0, lim - owed));
      }
      const maxSteal = Math.max(0, Math.floor(Math.min(cardAvail, Number.isFinite(capW.remaining) ? capW.remaining : Infinity)));
      const effCvv = effectiveCardCvv(c, tHk, now);

      myHk.sessions[sid] = { ...sess, cracked: true };
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false })]);
      if (done) {
        return {
          ok: true,
          cracked: true,
          card: { id: c.id, number: c.number, cvv: effCvv.cvv, cvvRotated: effCvv.rotated, type: c.type, last4: String(c.number || c.id).slice(-4) },
          maxSteal,
          tier: sess.tier,
        };
      }
    }
    fail(409, 'Busy verifying hack.');
  }

  if (action === 'hack_drain') {
    const sid = String(b.sessionId || '');
    const want = Math.floor(Number(b.amount) || 0);
    if (!Number.isInteger(want) || want < 1) fail(400, 'Enter at least 1 Orb to steal.');
    for (let i = 0; i < 5; i++) {
      const [prof, myHkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const myHk = normHackData(myHkDoc && myHkDoc.data);
      assertNotJailed(myHk, fail, 'drain cards', now, u, env, me.name, deps);
      const sess = myHk.sessions[sid];
      if (!sess || !sess.cracked || sess.drained || sess.expiresAt < now) fail(404, 'Cracked hack session not found or already drained.');

      const [tProf, tHkDoc, cDoc] = await fsGetMany(env, [`users/${sess.target}`, hackUserPath(sess.target), cardPath(sess.cardId)]);
      if (!tProf || !cDoc || cDoc.data.owner !== sess.target) fail(404, 'Target card not found.');
      const tu = await resU(sess.target, tProf.data);
      if (isStaffImmune(tu, env, sess.target, deps)) fail(403, 'Owner & Co-Owner cards cannot be hacked.');
      const c = { ...cDoc.data };
      if (Number(c.frozenUntil) > now) fail(423, 'Card is frozen by Auto-Freeze Tripwire.');

      const tHk = normHackData(tHkDoc && tHkDoc.data);
      // v4.87: Flashbang Trigger — the victim's passive defence blinds the hacker with a forced Purest White theme
      // for 5 minutes and dents their credit score. Darkest Shades nullifies the theme but not the credit hit.
      if (tHk.security.flashbang && Number(tHk.security.flashbangReadyAt) <= now && !isStaffImmune(u, env, me.name, deps)) {
        tHk.security.flashbangReadyAt = now + 3600000;
        const cs = Number(myHk.creditScore) || 0;
        if (myHk.security.darkestShades) {
          myHk.creditScore = cs > 0 ? Math.max(0, Math.round(cs * 0.9)) : -10;
        } else {
          myHk.creditScore = cs > 0 ? Math.max(0, Math.round(cs * 0.75)) : -25;
          myHk.forcedThemeUntil = Math.max(Number(myHk.forcedThemeUntil) || 0, now + 5 * 60000);
        }
      }
      const effCvv = effectiveCardCvv(c, tHk, now);
      if (b.cvv && String(b.cvv).trim() !== effCvv.cvv) {
        fail(400, 'Dynamic CVV rotated! Re-hack the card for its new security code.');
      }

      const capW = capInfoForTier(myHk, sess.tier, now);
      let preBal = 0, steals = 0;
      const writes = [];
      if (c.isMain) {
        preBal = infinite(tu) ? 10000000 : Math.max(0, Number(tu.orbs) || 0);
        steals = Math.min(want, preBal, Number.isFinite(capW.remaining) ? capW.remaining : Infinity);
        if (steals < 1) fail(402, 'Nothing left to steal from that card.');
        if (!infinite(tu)) {
          writes.push({ transform: { document: docName(env, `users/${sess.target}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(-steals) }] }, currentDocument: { updateTime: tProf.updateTime } });
        }
      } else if (c.type === 'debit') {
        preBal = Math.max(0, Number(c.balance) || 0);
        steals = Math.min(want, preBal, Number.isFinite(capW.remaining) ? capW.remaining : Infinity);
        if (steals < 1) fail(402, 'Nothing left on that Debit card.');
        c.balance = preBal - steals;
      } else if (c.type === 'credit') {
        const lim = Math.max(0, Number(c.limit) || 0);
        const owed = Math.max(0, Number(c.owed) || 0);
        const bal = Math.max(0, Number(c.balance) || 0);
        preBal = lim === 0 ? 500000 : (bal + Math.max(0, lim - owed));
        steals = Math.min(want, preBal, Number.isFinite(capW.remaining) ? capW.remaining : Infinity);
        if (steals < 1) fail(402, 'Credit limit reached on that card.');
        const fromBal = Math.min(bal, steals);
        c.balance = bal - fromBal;
        const addDebt = steals - fromBal;
        if (addDebt > 0) { c.owed = owed + addDebt; if (!c.lastInterestAt) c.lastInterestAt = now; }
      }

      // Check Auto-Freeze Tripwire (>25% stolen in single hit)
      let triggeredFreezeUntil = 0;
      if (tHk.protections.tripwireActive && Number(tHk.protections.tripwireUntil) > now && preBal > 0 && steals > preBal * 0.25) {
        triggeredFreezeUntil = now + TWELVE_HOURS_MS;
        c.frozenUntil = triggeredFreezeUntil;
        tHk.protections.tripwireActive = false;
        tHk.protections.tripwireUntil = 0;
      }
      c.hackCompromisedAt = now;
      writes.push(setDocWrite(env, cardPath(c.id), c, { updateTime: cDoc.updateTime }));

      // Update victim's hackAlerts (Insurance raises cap 250k -> 750k)
      const insActive = Number(tHk.protections.insuranceUntil) > now;
      const refundCap = insActive ? 750000 : 250000;
      tHk.hackAlerts.unshift({
        id: 'ha_' + now.toString(36) + randInt(10, 99),
        at: now, amount: steals, cardId: c.id, cardLast4: String(c.number || c.id).slice(-4),
        cardType: c.type, frozenUntil: triggeredFreezeUntil, refundCap, refundClaimed: false,
        attackerHint: '', vpnUsed: false, victimAutoFreeze: triggeredFreezeUntil > 0,
        attackerName: me.name, insProtectedUntil: insActive ? Number(tHk.protections.insuranceUntil) : 0,
      });
      tHk.hackAlerts = tHk.hackAlerts.slice(0, 20);
      writes.push(setDocWrite(env, hackUserPath(sess.target), tHk, tHkDoc ? { updateTime: tHkDoc.updateTime } : { exists: false }));

      // Credit hacker hotOrbs & cap
      recordCapSpend(myHk, sess.tier, steals, now);
      if (myHk.hotOrbs === 0) myHk.hotAt = now;
      myHk.hotOrbs += steals;
      myHk.stolenTotal += steals;
      const eff = effectiveTiersFor(u, myHk);
      const isUntraceable = isStaffImmune(u, env, me.name, deps) || (sess.tier === 3 && eff.includes(3) && myHk.settings.untraceable !== false);
      if (!isUntraceable) {
        myHk.hotHeat = Math.min(100, myHk.hotHeat + (steals >= 150000 ? 28 : 14));
        myHk.trail.unshift({
          id: 'tr_' + now.toString(36) + randInt(10, 99),
          victim: sess.target, cardLast4: String(c.number || c.id).slice(-4),
          amount: steals, at: now, laundered: false, insTip: insActive,
        });
        myHk.trail = myHk.trail.slice(0, 25);
      }
      sess.drained = true;
      delete myHk.sessions[sid];
      writes.push(setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false }));

      const done = await fsCommit(env, writes);
      if (done) {
        return {
          ok: true,
          stolen: steals,
          victimFrozen: triggeredFreezeUntil > 0,
          ...publicHackSummary(myHk, u, now, env, me.name, deps),
        };
      }
    }
    fail(409, 'Busy draining card.');
  }

  if (action === 'hack_cashout') {
    const rawSplits = Array.isArray(b.splits) ? b.splits : [];
    if (rawSplits.length < 1 || rawSplits.length > 5) fail(400, 'Choose 1 to 5 recipient accounts to launder stolen Orbs.');
    const splits = [];
    const seen = new Set();
    let totalWant = 0;
    for (const s of rawSplits) {
      const to = String(s && s.to || '').trim();
      const amt = Math.floor(Number(s && s.amount) || 0);
      if (!to || amt < 1) fail(400, 'Each split needs a valid username and amount >= 1 Orb.');
      if (seen.has(to)) fail(400, `Duplicate recipient "${to}" in split.`);
      seen.add(to);
      splits.push({ to, amount: amt });
      totalWant += amt;
    }

    for (let i = 0; i < 5; i++) {
      const [prof, myHkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const myHk = normHackData(myHkDoc && myHkDoc.data);
      assertNotJailed(myHk, fail, 'cash out stolen Orbs', now, u, env, me.name, deps);
      if (totalWant > myHk.hotOrbs) fail(402, `Only ${myHk.hotOrbs.toLocaleString()} stolen Orbs left in console.`);
      const eff = effectiveTiersFor(u, myHk);
      const noCd = eff.includes(2) || eff.includes(3);
      if (!noCd && myHk.lastTransferAt && (now - myHk.lastTransferAt) < FIVE_MIN_MS) {
        const waitSec = Math.ceil((FIVE_MIN_MS - (now - myHk.lastTransferAt)) / 1000);
        fail(429, `Tier 1 transfer cooldown active: wait ${waitSec}s (or upgrade to Tier 2/3 for instant splits).`, { waitSec });
      }

      const targetProfs = await fsGetMany(env, splits.map(s => `users/${s.to}`));
      for (let k = 0; k < splits.length; k++) {
        if (!targetProfs[k] || targetProfs[k].data.terminated === true) fail(404, `Account "${splits[k].to}" does not exist.`);
      }

      // Compute FBI trace chance: 1 account is high-risk (~45% + heat/stars), 5 accounts is much safer (~6%)
      const isUntraceable = isStaffImmune(u, env, me.name, deps) || (eff.includes(3) && myHk.settings.untraceable !== false);
      if (!isUntraceable) {
        // v4.87: with Identity Erasing, split count no longer changes the heat/risk — every split is the same.
        const splitRisk = myHk.bm.identityErasing ? 0.28 : splits.length === 1 ? 0.42 : splits.length === 2 ? 0.28 : splits.length === 3 ? 0.18 : splits.length === 4 ? 0.10 : 0.05;
        const starRisk = (Number(myHk.wanted.stars) || 0) * 0.10;
        const heatRisk = Math.min(0.35, (myHk.hotHeat || 0) * 0.003);
        const caughtChance = b.forceTrace === true ? 1 : Math.min(0.95, splitRisk + starRisk + heatRisk);
        if (Math.random() < caughtChance) {
          triggerCourtOn(myHk, splits.length === 1
            ? `FBI flagged a concentrated ${totalWant.toLocaleString()} Orb cash-out to @${splits[0].to}.`
            : `FBI intercepted a ${splits.length}-way cash-out transfer.`, now);
          const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false })]);
          if (done) return { ok: false, traced: true, court: myHk.court, ...publicHackSummary(myHk, u, now, env, me.name, deps) };
          continue;
        }
      }

      const writes = [];
      for (let k = 0; k < splits.length; k++) {
        const s = splits[k];
        const tProf = targetProfs[k];
        const dep = await prepareRecipientDeposit(env, s.to, tProf, s.amount, {
          label: 'Encrypted Transfer',
          recordHistory: true,
        });
        if (dep.recipientMainDelta) {
          writes.push({
            transform: { document: docName(env, `users/${s.to}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(dep.recipientMainDelta) }] },
            currentDocument: { updateTime: tProf.updateTime },
          });
        }
        writes.push(...dep.extraWrites);
      }

      myHk.hotOrbs -= totalWant;
      if (myHk.hotOrbs <= 0) {
        myHk.hotOrbs = 0;
        myHk.hotAt = 0;
        myHk.hotHeat = Math.max(0, Math.floor(myHk.hotHeat * 0.35));
        myHk.trail = myHk.trail.map(t => ({ ...t, laundered: true }));
      }
      myHk.lastTransferAt = now;
      writes.push(setDocWrite(env, hackUserPath(me.name), myHk, myHkDoc ? { updateTime: myHkDoc.updateTime } : { exists: false }));

      const done = await fsCommit(env, writes);
      if (done) return { ok: true, laundered: totalWant, traced: false, ...publicHackSummary(myHk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy transferring Orbs.');
  }

  if (action === 'court_plea') {
    const plea = b.plea === 'guilty' ? 'guilty' : 'not_guilty';
    const statement = sentenceCase(b.statement);
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const enforced = courtEnforcedFor(hk, u, env, me.name, deps);
      if (isStaffImmune(u, env, me.name, deps) && !enforced) {
        clearStaffArrestState(hk, now, u, env, me.name, deps);
        const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
        if (done) {
          return {
            ok: true,
            verdict: { guilty: false, sentenceDays: 0, speech: 'Owner & Co-Owner are immune to FBI detention.' },
            ...publicHackSummary(hk, u, now, env, me.name, deps),
          };
        }
        continue;
      }
      if (!hk.court || !hk.court.active) fail(400, 'No active FBI court case.');

      const byHigherRank = hk.court.byHigherRank === true;
      const enforcerRank = Number(hk.court.enforcerRank) || 0;
      const verdict = byHigherRank
        ? {
            guilty: true,
            sentenceDays: computeSentenceDays(hk.court.stolenAmount || 10000, hk.wanted.stars || 0),
            speech: `Frixion Federal Court — Defendant @${me.name}: Higher-rank FBI warrant sustained. Mandatory detention imposed.`,
          }
        : await runAiJudge(env, externalFetch, {
            username: me.name, plea, statement,
            stolenAmount: hk.court.stolenAmount || hk.hotOrbs,
            evidence: hk.court.evidence || [],
            stars: hk.wanted.stars || 0,
          });

      hk.court.active = false;
      hk.court.lastVerdict = { ...verdict, at: now, plea };

      if (verdict.guilty) {
        const days = verdict.sentenceDays;
        const { bailCost, bailEligible } = computeBailCost(hk.court.stolenAmount, hk.wanted.stars);
        hk.jail = {
          until: now + days * DAY_MS,
          startedAt: now,
          days,
          reason: hk.court.reason || 'Wire Fraud & Unauthorized Card Access',
          msgsUsed: 0,
          msgsMax: JAIL_MSG_ALLOWANCE,
          bailCost,
          bailEligible,
          clicks: 0,
          crimeSeverity: Math.min(5, Math.max(1, Math.ceil(days / 1.5))),
          byHigherRank,
          enforcerRank,
        };
        hk.court.byHigherRank = false;
        hk.court.enforcerRank = 0;
        hk.hotOrbs = 0;
        hk.hotAt = 0;
        hk.hotHeat = 0;
        // v4.87: getting sentenced burns a single-use Identity Erasing for good.
        if (hk.bm && hk.bm.identityErasing) hk.bm.identityErasing = false;
        // Insurance Plus+: auto-place anonymous FBI tip on convicted attacker within 24h
        if (!byHigherRank && hk.trail.some(t => t.insTip && (now - (t.at || 0)) <= DAY_MS)) {
          hk.wanted.stars = Math.min(5, Math.max(1, (Number(hk.wanted.stars) || 0) + 1));
          hk.wanted.reasons = ['Anonymous Insurance Fraud Tip', ...(hk.wanted.reasons || [])].slice(0, 5);
        }
      } else {
        hk.court.byHigherRank = false;
        hk.court.enforcerRank = 0;
        hk.hotHeat = 0;
        hk.hotOrbs = 0;
        hk.hotAt = 0;
      }

      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, verdict, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Court busy. Try again.');
  }

  if (action === 'jail_consume_msg') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) return { ok: true, jailed: false };
      if (!hk.jailShop.owned.chatterbox && (Number(hk.jail.msgsUsed) || 0) >= (Number(hk.jail.msgsMax) || JAIL_MSG_ALLOWANCE)) {
        fail(403, 'Out of Solitary DM messages! Pay bail or break the barred cell window.');
      }
      hk.jail.msgsUsed = (Number(hk.jail.msgsUsed) || 0) + 1;
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy updating jail quota.');
  }

  if (action === 'jail_window_click') {
    const rawDelta = Math.max(1, Math.min(500, Math.floor(Number(b.delta) || 1)));
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) fail(400, 'You are not in jail.');
      const js = hk.jailShop;
      let base = 1;
      if (js.equipped === 'spoon') base += 1;
      if (js.equipped === 'crowbar') base += 3;
      if (js.equipped === 'laser') base += 9;
      if (Number(js.strengthUntil) > now && (Number(js.strengthStacks) || 0) > 0) base = Math.round(base * 1.5 * Math.min(5, Number(js.strengthStacks) || 1));
      const delta = Math.min(rawDelta, Math.max(1, Math.min(500, base * 20)));
      const cur = Math.max(0, Number(hk.jail.clicks) || 0);
      hk.jail.clicks = Math.min(1000, cur + delta);
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, clicks: hk.jail.clicks, readyToBreak: hk.jail.clicks >= 1000, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy.');
  }

  if (action === 'jail_escape') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) fail(400, 'You are not in jail.');
      const sev = Math.min(5, Math.max(1, Number(hk.jail.crimeSeverity) || 1));
      if (!hk.jailShop.owned.smoothCriminal && (Number(hk.jail.clicks) || 0) < 1000) fail(400, `Break all 1,000 bar hits first (${hk.jail.clicks || 0}/1000).`);
      const newStars = Math.min(5, Math.max(sev, (Number(hk.wanted.stars) || 0) + 1));
      hk.jail = defaultHackData().jail;
      hk.wanted = {
        stars: newStars,
        bounty: newStars * 15000,
        reasons: ['Escaped Frixion Prison', ...(hk.wanted.reasons || [])].slice(0, 5),
        lastCrimeAt: now,
      };
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, escaped: true, egg: 'jailbreak', ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy escaping.');
  }

  if (action === 'jail_pay_bail') {
    const target = String(b.target || me.name).trim();
    for (let i = 0; i < 5; i++) {
      const reads = [`users/${me.name}`, hackUserPath(me.name)];
      if (target !== me.name) reads.push(`users/${target}`, hackUserPath(target));
      const got = await fsGetMany(env, reads);
      const prof = got[0];
      const u = await resU(me.name, mine(prof, me));
      const tu = target === me.name ? u : (got[2] ? await resU(target, got[2].data) : null);
      const myHk = normHackData(got[1] && got[1].data);
      const tHkDoc = target === me.name ? got[1] : got[3];
      const tHk = normHackData(tHkDoc && tHkDoc.data);
      if (!isJailed(tHk, now, tu, env, target, deps)) fail(400, `${target === me.name ? 'You are' : target + ' is'} not currently in jail.`);
      const eligible = tHk.jail.bailEligible !== false;
      const isSelf = target === me.name;
      const js = tHk.jailShop || {};
      let freeWith = '';
      if (!eligible) {
        if (isSelf && js.cleanTicket) {
          freeWith = 'cleanTicket';
          if (Math.random() < 0.1) { js.cleanTicket = false; if (js.owned) delete js.owned.cleanTicket; } // 10% chance the Clean Ticket is lost
        } else fail(403, 'Bail denied — the crime is too massive.');
      } else if (js.owned && js.owned.bailTicket) {
        freeWith = 'bailTicket';
      } else if (!js.owned?.bailTicket && isSelf && js.cleanTicket) {
        freeWith = 'cleanTicket';
        if (Math.random() < 0.1) { js.cleanTicket = false; if (js.owned) delete js.owned.cleanTicket; }
      }
      const cost = Math.max(1000, Number(tHk.jail.bailCost) || 5000);
      let chg = null;
      if (!freeWith) {
        // Charge clean Orbs / card (skipJailCheck = true so prisoner can pay their own bail with clean funds!)
        chg = await prepareCardCharge(env, me, prof, u, cost, {
          card: b.card, cardId: b.cardId, label: `Frixion Bail (${target})`, skipJailCheck: true,
        });
      }
      tHk.jailShop = js;
      tHk.jail = defaultHackData().jail;
      const writes = [
        ...(chg && chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...(chg ? chg.extraWrites : []),
        setDocWrite(env, hackUserPath(target), tHk, tHkDoc ? { updateTime: tHkDoc.updateTime } : { exists: false }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, bailed: target, paid: freeWith ? 0 : cost, freeWith, ...(target === me.name ? publicHackSummary(tHk, u, now, env, me.name, deps) : publicHackSummary(myHk, u, now, env, me.name, deps)) };
    }
    fail(409, 'Busy posting bail.');
  }

  if (action === 'profile_check') {
    const target = String(b.target || '').trim();
    if (!target) fail(400, 'Missing username.');
    const [prof, tProf, tHkDoc] = await fsGetMany(env, [`users/${me.name}`, `users/${target}`, hackUserPath(target)]);
    const u = await resU(me.name, mine(prof, me));
    const tu = tProf ? await resU(target, tProf.data) : null;
    const tHk = normHackData(tHkDoc && tHkDoc.data);
    if (tHk.jail?.until && Number(tHk.jail.until) <= now) tHk.jail = defaultHackData().jail;
    const vis = tHk.profileVis;
    let blocked = false;
    if (target !== me.name && !isRealOwnerEffective(u, env, me.name, deps) && vis.mode !== 'open') {
      const rel = b.rel || {};
      const listed = (vis.users || []).includes(me.name);
      const matched = !!vis.presets?.all
        || (!!vis.presets?.friends && !!rel.isFriend)
        || (!!vis.presets?.dms && !!rel.hasDm)
        || (!!vis.presets?.servers && !!rel.sharedServer)
        || listed;
      blocked = vis.mode === 'whitelist' ? !matched : matched;
    }
    let bypassEgg = false;
    if (blocked) {
      const luck = b.forceBypass === true ? 0 : Math.random();
      if (luck < 0.01) {
        blocked = false;
        bypassEgg = true;
      }
    }
    const myAuth = authorityRankOf(u, env, me.name, deps);
    const targetAuth = authorityRankOf(tu, env, target, deps);
    const higherRankOverride = target !== me.name && targetAuth >= 2 && myAuth > targetAuth;
    const courtActive = courtEnforcedFor(tHk, tu, env, target, deps);
    const jailed = isJailed(tHk, now, tu, env, target, deps);
    const hideWanted = targetAuth >= 2 && !higherRankOverride;
    const stars = hideWanted ? 0 : Math.min(5, Math.max(0, Number(tHk.wanted?.stars) || 0));
    const bounty = hideWanted ? 0 : Math.max(0, Number(tHk.wanted?.bounty) || 0);
    const canSnitch = target !== me.name && !courtActive && !jailed && ((targetAuth < 2 && stars > 0 && bounty > 0) || higherRankOverride);
    return {
      ok: true,
      allowed: !blocked,
      bypassEgg,
      wanted: (stars > 0 && bounty > 0) ? { stars, bounty, reasons: tHk.wanted?.reasons || [] } : null,
      canSnitch,
      higherRankSnitch: higherRankOverride && canSnitch && !(stars > 0 && bounty > 0),
      jailed: jailed ? { until: tHk.jail.until, bailCost: tHk.jail.bailCost, bailEligible: tHk.jail.bailEligible !== false } : null,
    };
  }

  if (action === 'profile_vis_save') {
    const mode = ['open', 'whitelist', 'blacklist'].includes(b.mode) ? b.mode : 'open';
    const presets = {
      friends: !!b.presets?.friends,
      dms: !!b.presets?.dms,
      servers: !!b.presets?.servers,
      all: !!b.presets?.all,
    };
    const users = Array.isArray(b.users) ? [...new Set(b.users.map(s => String(s || '').trim()).filter(Boolean))].slice(0, 60) : [];
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = mine(prof, me);
      const hk = normHackData(hkDoc && hkDoc.data);
      hk.profileVis = { mode, presets, users };
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, ...publicHackSummary(hk, u, now) };
    }
    fail(409, 'Busy saving profile privacy.');
  }

  if (action === 'snitch') {
    const target = String(b.target || '').trim();
    if (!target || target === me.name) fail(400, 'Choose another user to report.');
    for (let i = 0; i < 5; i++) {
      const [prof, tProf, tHkDoc] = await fsGetMany(env, [`users/${me.name}`, `users/${target}`, hackUserPath(target)]);
      const u = await resU(me.name, mine(prof, me));
      if (!tProf) fail(404, 'User not found.');
      const tu = await resU(target, tProf.data);
      const myAuth = authorityRankOf(u, env, me.name, deps);
      const targetAuth = authorityRankOf(tu, env, target, deps);
      if (targetAuth >= 2 && myAuth <= targetAuth) {
        fail(403, 'Owner & Co-Owner cannot be ratted out except by someone of a higher rank.');
      }
      const tHk = normHackData(tHkDoc && tHkDoc.data);
      if (courtEnforcedFor(tHk, tu, env, target, deps) || isJailed(tHk, now, tu, env, target, deps)) {
        fail(409, 'This user is already in FBI custody.');
      }
      const higherRankOverride = targetAuth >= 2 && myAuth > targetAuth;
      const stars = Math.min(5, Math.max(0, Number(tHk.wanted?.stars) || 0));
      const bounty = Math.max(0, Number(tHk.wanted?.bounty) || 0);
      if (!higherRankOverride && (stars < 1 || bounty < 1)) fail(400, 'That user has no active FBI bounty.');
      const reward = (stars >= 1 && bounty >= 1) ? Math.min(100000, Math.max(10000, bounty)) : 0;
      const dep = reward > 0
        ? await prepareRecipientDeposit(env, me.name, prof, reward, {
            label: `FBI Bounty (@${target})`,
            recordHistory: true,
          })
        : null;
      triggerCourtOn(
        tHk,
        higherRankOverride
          ? `Higher-rank FBI warrant issued by @${me.name}.`
          : `Snitched by @${me.name} on a ${stars}-Star FBI Warrant.`,
        now,
        higherRankOverride ? { byHigherRank: true, enforcerRank: myAuth } : null,
      );
      tHk.wanted = { stars: 0, bounty: 0, reasons: [], lastCrimeAt: now };
      const writes = [
        ...(dep && dep.recipientMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(dep.recipientMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...(dep ? dep.extraWrites : []),
        setDocWrite(env, hackUserPath(target), tHk, tHkDoc ? { updateTime: tHkDoc.updateTime } : { exists: false }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, target, reward, depositedTo: dep ? dep.dest : null, higherRank: higherRankOverride };
    }
    fail(409, 'Busy reporting criminal.');
  }

  if (action === 'prot_buy') {
    const item = String(b.item || '');
    const cost = PROTECTION_COSTS[item];
    if (!cost) fail(400, 'Unknown bank security item.');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      assertNotJailed(hk, fail, 'buy bank security', now, u, env, me.name, deps);
      if (item === 'cvvRotator' && hk.protections.cvvRotator) fail(409, 'Dynamic CVV Rotator is already unlocked.');
      if (item === 'hw2fa' && hk.protections.hw2fa) fail(409, 'Hardware 2FA Key is already unlocked.');
      if (item === 'honeypot' && (Number(hk.protections.honeypots) || 0) >= 2) fail(409, 'Max 2 Honeypot Decoy Cards can be held at once.');
      if (item === 'tripwire' && hk.protections.tripwireActive && Number(hk.protections.tripwireUntil) > now) fail(409, 'Auto-Freeze Tripwire is already armed.');

      const chg = await prepareCardCharge(env, me, prof, u, cost, { card: b.card, cardId: b.cardId, label: `Bank Security: ${item}` });
      if (item === 'cvvRotator') hk.protections.cvvRotator = true;
      else if (item === 'honeypot') hk.protections.honeypots = (Number(hk.protections.honeypots) || 0) + 1;
      else if (item === 'hw2fa') hk.protections.hw2fa = true;
      else if (item === 'tripwire') { hk.protections.tripwireActive = true; hk.protections.tripwireUntil = now + SEVEN_DAYS_MS; }
      else if (item === 'insurance') { hk.protections.insuranceUntil = Math.max(now, Number(hk.protections.insuranceUntil) || 0) + FOURTEEN_DAYS_MS; }
      else if (item === 'vpnPing') hk.protections.vpnPings = (Number(hk.protections.vpnPings) || 0) + 1;

      const writes = [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, item, cost, paidWith: chg.paidWith, ...publicHackSummary(hk, u, now) };
    }
    fail(409, 'Busy updating protection.');
  }

  if (action === 'claim_refund') {
    const aid = String(b.alertId || '');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = mine(prof, me);
      const hk = normHackData(hkDoc && hkDoc.data);
      const idx = hk.hackAlerts.findIndex(a => a && a.id === aid);
      if (idx < 0) fail(404, 'Fraud alert not found.');
      const alert = hk.hackAlerts[idx];
      if (alert.refundClaimed) fail(409, 'Refund already claimed.');
      if (alert.cardType !== 'debit' && alert.cardType !== 'credit') fail(400, 'Refunds apply to Credit & Debit cards only.');
      const cap = Number(alert.refundCap) || 250000;
      const refundAmt = Math.max(0, Math.min(Number(alert.amount) || 0, cap));
      if (refundAmt <= 0) fail(400, 'Nothing to refund.');
      const dep = await prepareRecipientDeposit(env, me.name, prof, refundAmt, {
        label: `FBI Fraud Refund (•••• ${alert.cardLast4})`,
        recordHistory: true,
      });
      hk.hackAlerts[idx] = { ...alert, refundClaimed: true };
      const writes = [
        ...(dep.recipientMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(dep.recipientMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...dep.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, refunded: refundAmt, depositedTo: dep.dest, ...publicHackSummary(hk, u, now) };
    }
    fail(409, 'Busy processing fraud refund.');
  }

  if (action === 'replace_card') {
    const targetCardId = String(b.cardId || '').replace(/\D+/g, '');
    if (!/^\d{16}$/.test(targetCardId)) fail(400, 'Invalid card ID.');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc, cDoc, bs] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name), cardPath(targetCardId), 'referralCodes/bank_custom_brands']);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      assertNotJailed(hk, fail, 'replace cards', now, u, env, me.name, deps);
      if (!cDoc || cDoc.data.owner !== me.name) fail(404, 'Card not found on your account.');
      const oldCard = cDoc.data;
      if (oldCard.isMain) fail(400, 'Main Debit PAN cannot be replaced here.');
      const insActive = Number(hk.protections.insuranceUntil) > now;
      const fee = insActive ? 0 : CARD_REPLACE_FEE;
      const chg = fee > 0 ? await prepareCardCharge(env, me, prof, u, fee, { card: b.card, cardId: b.payCardId || (b.card ? null : undefined), forbidCardId: oldCard.id, skipWalletWrite: true, label: 'Card Replacement' }) : { selfMainDelta: 0, extraWrites: [] };
      const { walletDoc, wallet } = await ensureBankWallet(env, me.name, u);
      const brandsState = { allBrands: { ...BANK_BRANDS, ...((bs && bs.data && bs.data.brands) || {}) } };
      const bDef = brandDefOf(oldCard.brand, brandsState);
      const newPan = luhnPan(bDef.prefix || '4532');
      const newCvv = randCvv();
      const newCard = {
        ...oldCard, id: newPan, number: newPan, cvv: newCvv,
        frozenUntil: 0, hackCompromisedAt: 0,
      };
      const nextWallet = {
        ...wallet,
        cardIds: (wallet.cardIds || []).map(id => id === oldCard.id ? newPan : id),
        savedMethods: (wallet.savedMethods || []).map(m => m && m.id === oldCard.id ? { ...m, id: newPan, last4: newPan.slice(-4) } : m),
        defaultMethodId: wallet.defaultMethodId === oldCard.id ? newPan : wallet.defaultMethodId,
      };
      const writes = [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        { delete: docName(env, cardPath(oldCard.id)), currentDocument: { updateTime: cDoc.updateTime } },
        setDocWrite(env, cardPath(newPan), newCard, { exists: false }),
        setDocWrite(env, walletPath(me.name), nextWallet, { updateTime: walletDoc.updateTime }),
      ];
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, oldCardId: oldCard.id, newCardId: newPan, last4: newPan.slice(-4), fee, cvv: effectiveCardCvv(newCard, hk, now).cvv };
    }
    fail(409, 'Busy replacing card.');
  }

  if (action === 'vpn_ping') {
    const aid = String(b.alertId || '');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = mine(prof, me);
      const hk = normHackData(hkDoc && hkDoc.data);
      if ((Number(hk.protections.vpnPings) || 0) < 1) fail(402, 'Buy a VPN Masking Ping (20,000 Orbs) first.');
      const idx = hk.hackAlerts.findIndex(a => a && a.id === aid);
      if (idx < 0) fail(404, 'Hack alert not found.');
      const alert = hk.hackAlerts[idx];
      const attName = alert.attackerName;
      let hint = 'Trail already laundered — unable to pin identity.';
      if (attName) {
        const [aDoc] = await fsGetMany(env, [hackUserPath(attName)]);
        const aHk = normHackData(aDoc && aDoc.data);
        if (aHk.hotOrbs > 0 || aHk.trail.some(t => !t.laundered && t.victim === me.name)) {
          hint = maskUsernameHint(attName);
        }
      }
      hk.protections.vpnPings -= 1;
      hk.hackAlerts[idx] = { ...alert, vpnUsed: true, attackerHint: hint };
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, hint, egg: 'vpntrace', ...publicHackSummary(hk, u, now) };
    }
    fail(409, 'Busy running VPN Masking Ping.');
  }

  if (action === 'heat_check') {
    const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
    const u = await resU(me.name, mine(prof, me));
    const hk = normHackData(hkDoc && hkDoc.data);
    let dirty = false;
    if (isStaffImmune(u, env, me.name, deps)) {
      if (clearStaffArrestState(hk, now, u, env, me.name, deps)) dirty = true;
    } else if (maybePassiveHeatTrace(hk, now, u, env, me.name, deps)) {
      dirty = true;
    }
    if (dirty) {
      await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]).catch(() => null);
    }
    return { ok: true, ...publicHackSummary(hk, u, now, env, me.name, deps) };
  }

  // ---------- v4.87: heat softening, staff tools, delivery, security, black market, jail shop, holidays ----------

  if (action === 'name_changed') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const nm = String((prof && prof.data && prof.data.displayName) || me.name);
      const changed = hk.lastDisplayName !== nm;
      let applied = false;
      if (changed) {
        hk.lastDisplayName = nm;
        if (!isStaffImmune(u, env, me.name, deps)) applied = applyNameChangeHeat(hk, now);
      }
      if (changed) {
        const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
        if (!done) continue;
      }
      return { ok: true, applied, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy updating heat.');
  }

  if (action === 'reset_stars') {
    const target = String(b.target || '').trim();
    if (!target) fail(400, 'Missing username.');
    for (let i = 0; i < 4; i++) {
      const [prof, tHkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(target)]);
      const u = await resU(me.name, mine(prof, me));
      if (authorityRankOf(u, env, me.name, deps) < 1) fail(403, 'Admins and above can reset wanted stars.');
      const tHk = normHackData(tHkDoc && tHkDoc.data);
      tHk.wanted = { stars: 0, bounty: 0, reasons: [], lastCrimeAt: now };
      tHk.hotHeat = 0;
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(target), tHk, tHkDoc ? { updateTime: tHkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, target, ...publicHackSummary(tHk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy resetting stars.');
  }

  if (action === 'sf_jail_escape') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      if (u.sfMode !== true) fail(403, 'Only available while SF mode is on.');
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) fail(400, 'You are not in jail.');
      hk.jail = defaultHackData().jail;
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, escaped: true, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy escaping.');
  }

  if (action === 'delivery_claim') {
    const pid = String(b.id || '');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const idx = hk.delivery.pending.findIndex(p => p && p.id === pid);
      if (idx < 0) fail(404, 'Delivery not found.');
      const entry = hk.delivery.pending[idx];
      if (Number(entry.readyAt) > now) fail(409, `Still on the way (${Math.ceil((entry.readyAt - now) / 1000)}s left).`);
      const ownedField = SHOP_OWNED[entry.cat];
      if (!ownedField) fail(400, 'Unknown item category.');
      hk.delivery.pending.splice(idx, 1);
      const done = await fsCommit(env, [
        {
          transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: ownedField, appendMissingElements: { values: [enc(entry.itemId)] } }] },
          currentDocument: { updateTime: prof.updateTime },
        },
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, delivered: entry, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy claiming delivery.');
  }

  if (action === 'delivery_tip') {
    const amount = Math.floor(Number(b.amount) || 0);
    if (!(amount >= 1)) fail(400, 'Tip at least 1 Orb.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (hk.delivery.upgrades.ai) return { ok: true, scammed: true, egg: 'scammed', ...publicHackSummary(hk, u, now, env, me.name, deps) };
      if (!hk.delivery.pending.length) fail(400, 'No current delivery to tip.');
      const pct = Math.min(10, amount / 100);
      // soonest delivery gets the speed-up
      const target = hk.delivery.pending.reduce((a, p) => (!a || p.readyAt < a.readyAt ? p : a), null);
      const total = Math.max(0, target.readyAt - target.paidAt);
      const cut = Math.round(total * pct / 100);
      target.readyAt = Math.max(target.paidAt, target.readyAt - cut);
      const chg = await prepareCardCharge(env, me, prof, u, amount, { card: b.card, cardId: b.cardId, label: 'Tip Delivery Driver' });
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, tipped: amount, pct, cutMs: cut, egg: 'tipdriver', ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy tipping driver.');
  }

  if (action === 'delivery_donate') {
    const amount = Math.floor(Number(b.amount) || 0);
    if (!(amount >= 1)) fail(400, 'Donate at least 1 Orb.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const useful = Math.min(amount, Math.max(0, 100000 - hk.delivery.factoryDonation));
      hk.delivery.factoryDonation += useful;
      const chg = await prepareCardCharge(env, me, prof, u, amount, { card: b.card, cardId: b.cardId, label: 'Donate to Factory' });
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, donated: amount, wasted: amount - useful, discountPct: Math.min(10, Math.floor(hk.delivery.factoryDonation / 10000)), egg: 'donatefactory', ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy donating.');
  }

  if (action === 'delivery_upgrade') {
    const key = String(b.key || '');
    const def = DELIVERY_UPGRADES[key];
    if (!def) fail(400, 'Unknown delivery upgrade.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (hk.delivery.upgrades[key]) fail(409, `${def.name} is already unlocked.`);
      const chg = await prepareCardCharge(env, me, prof, u, def.cost, { card: b.card, cardId: b.cardId, label: `Delivery: ${def.name}` });
      hk.delivery.upgrades[key] = true;
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, key, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy upgrading delivery.');
  }

  if (action === 'delivery_config') {
    const sec = Math.max(30, Math.min(MAX_DELIVERY_SEC, Math.floor(Number(b.sec) || MAX_DELIVERY_SEC)));
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      hk.delivery.configSec = sec;
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, sec, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy saving delivery time.');
  }

  if (action === 'delivery_bypass') {
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      if (authorityRankOf(u, env, me.name, deps) < 1) fail(403, 'Admins and above can toggle delivery bypass.');
      const hk = normHackData(hkDoc && hkDoc.data);
      hk.delivery.adminBypass = b.on === true;
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, adminBypass: hk.delivery.adminBypass, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy toggling bypass.');
  }

  if (action === 'security_buy') {
    const item = String(b.item || '');
    const cost = SECURITY_COSTS[item];
    if (!cost) fail(400, 'Unknown security item.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (item === 'frostFreezer' && hk.security.frostFreezer) fail(409, 'Absolute Zero Transactions Freezer is already unlocked.');
      if (item === 'flashbang' && hk.security.flashbang) fail(409, 'Flashbang Trigger is already unlocked.');
      const chg = await prepareCardCharge(env, me, prof, u, cost, { card: b.card, cardId: b.cardId, label: `Security: ${item}` });
      if (item === 'frostFreezer') hk.security.frostFreezer = true;
      else if (item === 'flashbang') hk.security.flashbang = true;
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, item, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy buying security item.');
  }

  if (action === 'security_freeze') {
    const modeAll = b.mode === 'all';
    const forever = b.forever === true;
    const secs = Math.max(1, Math.min(365 * 24 * 3600, Math.floor(Number(b.seconds) || 30)));
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!forever && (b.seconds == null) && hk.security.frostFreezer) { /* default handled below */ }
      if (!hk.security.frostFreezer && (forever || Number(b.seconds) > 30)) fail(403, 'Buy the Absolute Zero Transactions Freezer for long or permanent freezes.');
      const basicCd = Number(hk.security.basicCooldownUntil) || 0;
      if (!hk.security.frostFreezer && basicCd > now) fail(429, `Basic Freezer cooling down (${Math.ceil((basicCd - now) / 1000)}s).`);
      const { wallet } = await ensureBankWallet(env, me.name, u);
      let ids = Array.isArray(wallet.cardIds) ? wallet.cardIds.slice() : [];
      if (!modeAll) {
        const chosen = Array.isArray(b.cardIds) ? b.cardIds.map(String) : [];
        ids = ids.filter(id => chosen.includes(id));
      }
      if (!ids.length) fail(400, 'No cards selected to freeze.');
      const docs = await fsGetMany(env, ids.map(cardPath));
      const writes = [];
      const frozenSeconds = hk.security.frostFreezer ? (forever ? 365 * 24 * 3600 : secs) : 30;
      const until = now + frozenSeconds * 1000;
      for (let k = 0; k < ids.length; k++) {
        const d = docs[k];
        if (!d || !d.data || d.data.owner !== me.name || d.data.isMain) continue;
        const c = { ...d.data, frozenUntil: until };
        writes.push(setDocWrite(env, cardPath(ids[k]), c, { updateTime: d.updateTime }));
      }
      if (!hk.security.frostFreezer) hk.security.basicCooldownUntil = now + 30000;
      writes.push(setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }));
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, frozen: ids.length, until, forever, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy freezing cards.');
  }

  if (action === 'bm_buy') {
    const item = String(b.item || '');
    if (!['darkestShades', 'identityErasing', 'wantedRemoval'].includes(item)) fail(400, 'Unknown Black Market item.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc, eggDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name), `eggs/${me.name}`]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      assertNotJailed(hk, fail, 'use the Black Market', now, u, env, me.name, deps);
      if (item === 'darkestShades' && hk.security.darkestShades) fail(409, 'Darkest Shades already owned.');
      if (item === 'identityErasing') {
        if (hk.bm.identityErasing) fail(409, 'Identity Erasing already active.');
        const found = eggDoc && Array.isArray(eggDoc.data?.found) ? eggDoc.data.found.length : 0;
        if (found < 100) fail(403, `Requires 100 Easter Eggs found (you have ${found}).`);
      }
      if (item === 'wantedRemoval' && (Number(hk.wanted.stars) || 0) < 1) fail(400, 'You have no wanted stars to remove.');
      const cost = BM_COSTS[item];
      const chg = await prepareCardCharge(env, me, prof, u, cost, { card: b.card, cardId: b.cardId, label: `Black Market: ${item}` });
      if (item === 'darkestShades') hk.security.darkestShades = true;
      else if (item === 'identityErasing') {
        hk.bm.identityErasing = true;
        hk.wanted = { stars: 0, bounty: 0, reasons: [], lastCrimeAt: now };
        hk.hotHeat = Math.max(0, Math.floor((Number(hk.hotHeat) || 0) * 0.5));
      } else if (item === 'wantedRemoval') {
        hk.wanted.stars = Math.max(0, (Number(hk.wanted.stars) || 0) - 1);
        hk.wanted.bounty = hk.wanted.stars * 15000;
        if (hk.wanted.stars === 0) hk.wanted.reasons = [];
        const stacks = Math.min(5, (Number(hk.bm.wantedRemovalStacks) || 0) + 1);
        hk.bm.wantedRemovalStacks = stacks;
        hk.bm.wantedRemovalUntil = now + 60000;
        hk.hotHeat = Math.max(0, Math.floor((Number(hk.hotHeat) || 0) * 0.95));
      }
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, item, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy buying Black Market item.');
  }

  if (action === 'jail_shop_buy') {
    const key = String(b.item || '');
    const def = JAIL_ITEMS[key];
    if (!def) fail(400, 'Unknown jail shop item.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) fail(403, 'Only prisoners can use the jail shop.');
      const js = hk.jailShop;
      if (def.kind === 'equip' || def.kind === 'passive') { if (js.owned[key]) fail(409, `${def.name} is already owned.`); }
      if (key === 'strengthShot' && js.strengthShots >= 1) fail(409, 'You can only hold one Strength Shot at a time.');
      if (key === 'c4' && js.c4 >= 1) fail(409, 'You can only hold one C4 at a time.');
      const chg = await prepareCardCharge(env, me, prof, u, def.cost, { card: b.card, cardId: b.cardId, label: `Jail Shop: ${def.name}`, skipJailCheck: true });
      if (key === 'strengthShot') js.strengthShots += 1;
      else if (key === 'c4') js.c4 += 1;
      else if (key === 'cleanTicket') { js.owned[key] = true; js.cleanTicket = true; }
      else js.owned[key] = true;
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, item: key, egg: 'jailshop', ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy buying jail shop item.');
  }

  if (action === 'jail_shop_equip') {
    const item = String(b.item || '');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (item && !hk.jailShop.owned[item]) fail(403, 'Buy that item in /shop first.');
      const def = JAIL_ITEMS[item];
      hk.jailShop.equipped = item && def && def.equip ? def.equip : '';
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, equipped: hk.jailShop.equipped, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy equipping jail item.');
  }

  if (action === 'jail_shop_use') {
    const item = String(b.item || '');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (!isJailed(hk, now, u, env, me.name, deps)) fail(400, 'You are not in jail.');
      if (item === 'strengthShot') {
        if (hk.jailShop.strengthShots < 1) fail(400, 'No Strength Shot owned.');
        hk.jailShop.strengthShots -= 1;
        if (Number(hk.jailShop.strengthUntil) <= now) hk.jailShop.strengthStacks = 0;
        hk.jailShop.strengthStacks = Math.min(5, (Number(hk.jailShop.strengthStacks) || 0) + 1);
        hk.jailShop.strengthUntil = Math.max(now, Number(hk.jailShop.strengthUntil) || 0) + 30000;
      } else if (item === 'c4') {
        if (hk.jailShop.c4 < 1) fail(400, 'No C4 owned.');
        hk.jailShop.c4 -= 1;
        hk.jail.clicks = 1000;
      } else fail(400, 'That item cannot be used.');
      const done = await fsCommit(env, [setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false })]);
      if (done) return { ok: true, item, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy using jail item.');
  }

  if (action === 'holiday_claim') {
    const kind = String(b.kind || '');
    for (let i = 0; i < 5; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      const deals = holidayDeals(hk, now);
      let orbs = 0, label = '', egg = null, token = null;
      if (kind === 'advent') {
        const day = Math.floor(Number(b.day) || 0);
        if (day < 1 || day > 24) fail(400, 'Pick a day from 1 to 24.');
        if (!deals.adventOpen) fail(403, 'The Advent Calendar opens in December.');
        const key = `${deals.adventYear}-${day}`;
        const today = new Date(now).getUTCDate();
        if (day > today) fail(403, 'That door is not open yet.');
        if (hk.holiday.advent[key]) fail(409, 'Already claimed today.');
        hk.holiday.advent[key] = true;
        orbs = day === 24 ? 25000 : 1000 + day * 250;
        label = `Advent Day ${day}`;
        egg = 'advent';
      } else if (kind === 'daily' || kind === 'weekly') {
        const pool = kind === 'daily' ? deals.daily : deals.weekly;
        const deal = pool.find(d => d.id === String(b.id || ''));
        if (!deal) fail(404, 'That deal is no longer available.');
        const usedMap = kind === 'daily' ? hk.holiday.dailyUsed : hk.holiday.weeklyUsed;
        const cd = kind === 'daily' ? deals.dailyCooldownMs : deals.weeklyCooldownMs;
        const last = Number(usedMap[deal.id]) || 0;
        if (last && now - last < cd) fail(429, `That deal is on cooldown (${Math.ceil((cd - (now - last)) / 60000)}m left).`);
        usedMap[deal.id] = now;
        if (deal.kind === 'discount') {
          token = { pct: deal.discountPct, id: 'tok_' + now.toString(36), at: now };
          hk.holiday.discounts = [...(hk.holiday.discounts || []), token].slice(-12);
          label = deal.label;
          egg = 'holidaydeal';
        } else {
          orbs = deal.orbs;
          label = deal.label;
          egg = 'holidaydeal';
        }
      } else fail(400, 'Unknown holiday claim.');
      const writes = [];
      if (orbs > 0) writes.push({ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(orbs) }] }, currentDocument: { updateTime: prof.updateTime } });
      writes.push(setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }));
      const done = await fsCommit(env, writes);
      if (done) return { ok: true, kind, orbs, label, token, egg, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy claiming holiday reward.');
  }

  if (action === 'holiday_upgrade') {
    const key = String(b.key || '');
    const costs = { more: 250000, better: 500000, quicker: 750000 };
    if (!(key in costs)) fail(400, 'Unknown holiday upgrade.');
    for (let i = 0; i < 4; i++) {
      const [prof, hkDoc] = await fsGetMany(env, [`users/${me.name}`, hackUserPath(me.name)]);
      const u = await resU(me.name, mine(prof, me));
      const hk = normHackData(hkDoc && hkDoc.data);
      if (hk.holiday.upgrades[key]) fail(409, 'That holiday upgrade is already unlocked.');
      const chg = await prepareCardCharge(env, me, prof, u, costs[key], { card: b.card, cardId: b.cardId, label: `Holiday upgrade: ${key}` });
      hk.holiday.upgrades[key] = true;
      const done = await fsCommit(env, [
        ...(chg.selfMainDelta ? [{ transform: { document: docName(env, `users/${me.name}`), fieldTransforms: [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }] }, currentDocument: { updateTime: prof.updateTime } }] : []),
        ...chg.extraWrites,
        setDocWrite(env, hackUserPath(me.name), hk, hkDoc ? { updateTime: hkDoc.updateTime } : { exists: false }),
      ]);
      if (done) return { ok: true, key, ...publicHackSummary(hk, u, now, env, me.name, deps) };
    }
    fail(409, 'Busy upgrading holiday deals.');
  }

  fail(400, 'Unknown hack action.');
}
