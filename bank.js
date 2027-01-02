// ============================================================
// FRIXION BANK — REALISTIC CARDS, PAYMENT METHODS & BRICKING (v4.80)
// Self-contained UI & checkout wrapper for /api/admin/bank.
// Exposes openBank, bankSyncOnLogin, bankResetOnLogout, bankProfileChanged,
// renderPaymentSettings, bankWithPayment, bankHandleApiError, isAccountBricked,
// bankGuardAction on window for script.js and casino.js.
// #128: frozen cards (frozenUntil) show as Frozen (until when, or forever) on the card,
// in My Cards and Payment Methods, and can't be picked to pay; bankGetCards,
// bankPatchCards and friends are for cardsec.js (Bank > Security).
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const fmt = n => (Number(n) === Infinity ? '∞' : typeof fmtOrbs === 'function' ? fmtOrbs(Number(n) || 0) : Math.floor(Number(n) || 0).toLocaleString());
const fmtExact = n => (Number(n) === Infinity ? '∞ Orbs' : `${Math.floor(Number(n) || 0).toLocaleString()} Orbs`);
const cleanDigits = s => String(s || '').replace(/\D+/g, '').slice(0, 16);
const cleanCvv = s => String(s || '').replace(/\D+/g, '').slice(0, 3);
const cardProblem = (number, cvv) => (number.length !== 16 ? 'Enter the 16-digit card number.' : cvv.length !== 3 ? 'Enter the 3-digit CVV.' : '');   // (an unfinished card isn't sent: it would count as a declined payment)
const formatPanInput = v => cleanDigits(v).replace(/(\d{4})(?=\d)/g, '$1 ');
const maskPan = pan => {
  const d = cleanDigits(pan);
  return d.length === 16 ? `${d.slice(0, 4)} •••• •••• ${d.slice(-4)}` : d;
};
const fullPan = pan => {
  const d = cleanDigits(pan);
  return d.length === 16 ? `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8, 12)} ${d.slice(12, 16)}` : d;
};
const cardTypeLabel = c => (c && c.isMain ? 'MAIN DEBIT' : c && c.type === 'credit' ? 'CREDIT' : c && c.type === 'gift' ? 'GIFT CARD' : 'DEBIT');

// Frozen cards (#128). frozenUntil: 0 or missing = not frozen, -1 = frozen until its owner unfreezes it, else the time
// (ms) it thaws. Auto-Freeze Tripwire freezes a card for 12 hours from the hit that set compromisedAt; any other freeze
// is the owner's own (Absolute Zero Transactions Freezer, in Security). A frozen card can't pay for anything; the server
// checks that, this only shows it.
const TRIPWIRE_FREEZE_MS = 12 * 60 * 60 * 1000;
function isCardFrozen(c, now = Date.now()) {
  const f = Number(c && c.frozenUntil) || 0;
  return f === -1 || f > now;
}
function frozenByTripwire(c) {
  const f = Number(c && c.frozenUntil) || 0, at = Number(c && c.compromisedAt) || 0;
  return f > 0 && at > 0 && f === at + TRIPWIRE_FREEZE_MS;
}
function fmtWhen(ms) {
  const d = new Date(Number(ms) || 0);
  const opts = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleString([], clockOpts(opts));
}
function frozenText(c, now = Date.now()) {
  if (!isCardFrozen(c, now)) return '';
  const f = Number(c.frozenUntil);
  return f === -1 ? 'Frozen forever' : `Frozen until ${fmtWhen(f)}`;
}

const CHIP_SVG = `<svg class="bc-chip" viewBox="0 0 46 34" aria-hidden="true">
  <defs><linearGradient id="chipGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f7df94"/><stop offset="48%" stop-color="#d4a644"/><stop offset="100%" stop-color="#9e741f"/></linearGradient></defs>
  <rect x="1" y="1" width="44" height="32" rx="6" fill="url(#chipGold)" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
  <path d="M1 12h14v10H1M45 12H31v10h14M15 1v32M31 1v32M15 17h16" fill="none" stroke="rgba(45,28,0,.45)" stroke-width="1.2"/>
</svg>`;

const CHIP_WHITE_SVG = `<svg class="bc-chip" viewBox="0 0 46 34" aria-hidden="true">
  <defs><linearGradient id="chipSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#d4d4d8"/><stop offset="100%" stop-color="#71717a"/></linearGradient></defs>
  <rect x="1" y="1" width="44" height="32" rx="6" fill="url(#chipSilver)" stroke="rgba(0,0,0,.4)" stroke-width="1"/>
  <path d="M1 12h14v10H1M45 12H31v10h14M15 1v32M31 1v32M15 17h16" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="1.2"/>
</svg>`;

const NFC_SVG = `<svg class="bc-nfc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <path d="M6.5 14.5a4.5 4.5 0 0 0 0-5"/><path d="M10 16.8a8 8 0 0 0 0-9.6"/><path d="M13.5 19a11.5 11.5 0 0 0 0-14"/>
</svg>`;

const safeCardBgUrl = u => {
  const s = String(u || '').trim();
  if (/^https:\/\/[^\s"'<>()]+$/i.test(s) && !s.includes('..')) return s;
  if (/^blob:/i.test(s)) return s;
  return '';
};
const escCssUrl = u => u.replace(/'/g, '%27');

const BANK_BRANDS = {
  frixion_bank: {
    id: 'frixion_bank', name: 'Frixion Bank', cls: 'brand-frixion-bank', tagline: 'OFFICIAL RESERVE MEMBER', network: 'FRX RESERVE', prefix: '4532', feePct: 1, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="19" cy="15" r="11" fill="#5865f2"/><circle cx="29" cy="15" r="11" fill="#eb459e" opacity=".88"/><path d="M24 6.2a11 11 0 0 1 0 17.6 11 11 0 0 1 0-17.6Z" fill="#a855f7"/></svg>`,
  },
  vanilla_gift: {
    id: 'vanilla_gift', name: 'Vanilla Gift', cls: 'brand-vanilla-gift', tagline: 'PREPAID GIFT', network: 'VANILLA', prefix: '4097', feePct: 3, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><rect x="4" y="4" width="40" height="22" rx="5" fill="#1f1b16"/><path d="M4 15h40M20 4v22" stroke="#d4af37" stroke-width="2.6"/><circle cx="20" cy="15" r="4.5" fill="#f7e7b4" stroke="#d4af37" stroke-width="1.5"/></svg>`,
  },
  master_bait: {
    id: 'master_bait', name: 'Master Bait', cls: 'brand-master-bait', tagline: 'WORLDWIDE PREMIER', network: 'MASTERBAIT', prefix: '5419', feePct: 2.5, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="18" cy="15" r="11.5" fill="#eb001b"/><circle cx="30" cy="15" r="11.5" fill="#f79e1b" opacity=".9"/><path d="M24 5.5a11.5 11.5 0 0 1 0 19 11.5 11.5 0 0 1 0-19Z" fill="#ff5f00"/></svg>`,
  },
  equinox: {
    id: 'equinox', name: 'Equinox', cls: 'brand-equinox', tagline: 'EQUILIBRIUM INCARNATE', network: 'BLACK / WHITE', prefix: '4888', feePct: 4, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_WHITE_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="24" cy="15" r="11.5" fill="#ffffff" stroke="#000000" stroke-width="2"/><circle cx="24" cy="15" r="7.5" fill="#000000"/><circle cx="24" cy="15" r="3" fill="#ffffff"/></svg>`,
  },
  bank_of_goonity: {
    id: 'bank_of_goonity', name: 'Bank of Goonity', cls: 'brand-goonity', tagline: 'CHARTERED TREASURY', network: 'GOONITY', prefix: '4217', feePct: 2, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><path d="M24 3l16 6v8c0 6-6.8 9.6-16 11C14.8 26.6 8 23 8 17V9l16-6Z" fill="#8b1e3f" stroke="#f0c75e" stroke-width="1.8"/><path d="M16 14h16M18 14v7M24 14v7M30 14v7" stroke="#f0c75e" stroke-width="1.8"/></svg>`,
  },
  orb_express: {
    id: 'orb_express', name: 'Orb Express', cls: 'brand-orb-express', tagline: 'PLATINUM NETWORK', network: 'ORBEX', prefix: '3782', feePct: 3.5, createFeePct: 0, createFeeFlat: 0, builtin: true,
    chip: CHIP_WHITE_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><polygon points="24,2 44,15 24,28 4,15" fill="#0d9488" stroke="#ccfbf1" stroke-width="1.6"/><circle cx="24" cy="15" r="5" fill="#ffffff"/></svg>`,
  },
};

const GUBBY_SCALE = 10000000000000000n;
const GUBBY_PER_SEC_UNITS = 306113n;
const GUBBY_CAP_UNITS = 9000000n * GUBBY_SCALE;
const toUnits = v => {
  if (typeof v === 'bigint') return v >= 0n ? v : 0n;
  const s = String(v == null ? '0' : v).trim();
  return /^\d+$/.test(s) ? BigInt(s) : 0n;
};
function fmtGubby(v) {
  const u = toUnits(v);
  const whole = (u / GUBBY_SCALE).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = u % GUBBY_SCALE;
  if (frac === 0n) return whole;
  return `${whole}.${frac.toString().padStart(16, '0').replace(/0+$/, '')}`;
}
function hexRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
  if (!m) return `rgba(24,24,27,${alpha})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${alpha})`;
}
function brandEmblemHTML(b, fallbackEmblem = '') {
  const iconSrc = safeCardBgUrl(b && b.iconUrl);
  if (iconSrc) return `<img class="bc-emblem bc-emblem-img" src="${e(iconSrc)}" alt="">`;
  if (fallbackEmblem) return fallbackEmblem;
  const col = (b && b.bgColor) || '#52525b';
  const isGrad = b && b.bgType === 'gradient' && b.bgColor2;
  if (isGrad) {
    return `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><rect x="6" y="4" width="36" height="22" rx="4" fill="${e(col)}" stroke="rgba(255,255,255,.45)" stroke-width="1.4"/><rect x="22" y="4" width="20" height="22" rx="4" fill="${e(b.bgColor2)}" opacity=".72"/></svg>`;
  }
  return `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><rect x="6" y="4" width="36" height="22" rx="4" fill="${e(col)}" stroke="rgba(255,255,255,.45)" stroke-width="1.4"/></svg>`;
}

const state = {
  loaded: false,
  loading: false,
  tab: 'cards',
  cards: [],
  savedMethods: [],
  defaultMethodId: null,
  bricked: false,
  brickedAt: null,
  declines: 0,
  creditLimitMax: 10000,
  history: [],
  brandsList: Object.values(BANK_BRANDS),
  brandsMap: { ...BANK_BRANDS },
  revealed: new Set(),
  flipped: new Set(),
  openDrawer: null,   // { cardId, mode: 'topup'|'withdraw'|'pay'|'transfer'|'gubby' }
  draftType: 'gift',
  draftBrand: 'frixion_bank',
  draft: {},          // what's typed on Create Card: amount, limit, note
  gubby: {
    loaded: false,
    loading: false,
    balanceUnits: '0',
    userMinedUnits: '0',
    capUnits: GUBBY_CAP_UNITS.toString(),
    minedUnits: '0',
    availableUnits: GUBBY_CAP_UNITS.toString(),
    history: [],
  },
};

function syncBrandsFromList(list) {
  if (!Array.isArray(list) || !list.length) return;
  const nextMap = {};
  for (const [k, def] of Object.entries(BANK_BRANDS)) nextMap[k] = { ...def };
  for (const raw of list) {
    if (!raw || !raw.id) continue;
    const base = BANK_BRANDS[raw.id];
    if (base) {
      const customBg = raw.bgType && raw.bgType !== 'default';
      const darkText = customBg && String(raw.textColor || '').toLowerCase() === '#111827';
      nextMap[raw.id] = {
        ...base,
        name: raw.name || base.name,
        tagline: raw.tagline || base.tagline,
        network: raw.network || base.network,
        bgType: raw.bgType || 'default',
        bgColor: raw.bgColor || '',
        bgColor2: raw.bgColor2 || '',
        bgAngle: raw.bgAngle ?? 135,
        bgImage: raw.bgImage || '',
        textColor: raw.textColor || '#ffffff',
        iconUrl: raw.iconUrl || '',
        feePct: Number(raw.feePct) >= 0 ? Number(raw.feePct) : base.feePct,
        createFeePct: Number(raw.createFeePct) >= 0 ? Number(raw.createFeePct) : 0,
        createFeeFlat: Number(raw.createFeeFlat) >= 0 ? Number(raw.createFeeFlat) : 0,
        hackDifficulty: raw.hackDifficulty || 'auto',
        hackDiffLevel: raw.hackDiffLevel || base.hackDiffLevel,
        hackDiffLabel: raw.hackDiffLabel || base.hackDiffLabel,
        cls: base.cls + (darkText ? ' is-dark-text' : ''),
        chip: customBg ? (darkText ? CHIP_SVG : CHIP_WHITE_SVG) : base.chip,
        emblem: brandEmblemHTML(raw, base.emblem),
        archived: false,
      };
    } else {
      const darkText = String(raw.textColor || '').toLowerCase() === '#111827';
      nextMap[raw.id] = {
        ...raw,
        cls: 'brand-custom' + (darkText ? ' is-dark-text' : ''),
        chip: darkText ? CHIP_SVG : CHIP_WHITE_SVG,
        emblem: brandEmblemHTML(raw),
        builtin: false,
      };
    }
  }
  state.brandsMap = nextMap;
  state.brandsList = Object.values(nextMap).filter(b => !b.archived);
  if (!state.brandsMap[state.draftBrand] || state.brandsMap[state.draftBrand].archived) state.draftBrand = 'frixion_bank';
}
function getBrand(id, overrideBrand = null) {
  if (overrideBrand && typeof overrideBrand === 'object') {
    const base = overrideBrand.builtin && BANK_BRANDS[overrideBrand.id] ? BANK_BRANDS[overrideBrand.id] : null;
    const darkText = String(overrideBrand.textColor || '').toLowerCase() === '#111827';
    const customBg = !base || (overrideBrand.bgType && overrideBrand.bgType !== 'default');
    return {
      tagline: 'CUSTOM CARD', network: 'FRX CUSTOM', prefix: '4500', feePct: 0, createFeePct: 0, createFeeFlat: 0,
      ...(base || {}),
      ...overrideBrand,
      cls: (base ? base.cls : 'brand-custom') + (darkText ? ' is-dark-text' : ''),
      chip: customBg ? (darkText ? CHIP_SVG : CHIP_WHITE_SVG) : base.chip,
      emblem: brandEmblemHTML(overrideBrand, base ? base.emblem : ''),
    };
  }
  return state.brandsMap[id] || BANK_BRANDS[id] || BANK_BRANDS.frixion_bank;
}
function brandFaceStyle(b) {
  if (!b) return '';
  if (b.builtin && (!b.bgType || b.bgType === 'default')) return '';
  const txt = String(b.textColor || '').toLowerCase() === '#111827' ? '#111827' : '#ffffff';
  if (b.bgType === 'image') {
    const url = safeCardBgUrl(b.bgImage);
    if (url) {
      const tintTop = b.bgColor ? hexRgba(b.bgColor, 0.36) : (txt === '#ffffff' ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.32)');
      const tintBot = b.bgColor ? hexRgba(b.bgColor, 0.52) : (txt === '#ffffff' ? 'rgba(0,0,0,.48)' : 'rgba(255,255,255,.42)');
      return `background-color:${e(b.bgColor || '#18181b')};background-image:linear-gradient(155deg,${tintTop},${tintBot}),url('${e(escCssUrl(url))}');background-size:cover;background-position:center;color:${txt};`;
    }
  }
  if (b.bgType === 'gradient') {
    const ang = Math.max(0, Math.min(360, Number.isFinite(Number(b.bgAngle ?? 135)) ? Number(b.bgAngle ?? 135) : 135));
    const c1 = b.bgColor || '#1e293b', c2 = b.bgColor2 || '#0f172a';
    return `background:linear-gradient(${ang}deg, ${e(c1)}, ${e(c2)});color:${txt};`;
  }
  return `background:${e(b.bgColor || '#18181b')};color:${txt};`;
}

function realOwnerClient() {
  return !!(typeof myProfile !== 'undefined' && myProfile && myProfile.owner === true);
}

function isAccountBricked() {
  if (realOwnerClient()) return false;
  return !!(state.bricked || (typeof myProfile !== 'undefined' && myProfile && myProfile.bankBricked === true));
}

function syncBrickedBanner() {
  const bar = $('bank-bricked-bar');
  if (!bar) return;
  const bricked = isAccountBricked();
  bar.classList.toggle('hidden', !bricked);
  document.body.classList.toggle('is-bank-bricked', bricked);
  if (!bricked) { bar.innerHTML = ''; return; }
  bar.innerHTML = `<div class="bbb-copy">
      <b>ACCOUNT BRICKED</b>
      <span>Add a valid payment method to unlock your account.</span>
    </div>
    <button type="button" class="bbb-fix-btn" id="bbb-fix-btn">Update Payment Method</button>`;
  const fix = $('bbb-fix-btn');
  if (fix) fix.onclick = openPaymentMethodSettings;
}

function openPaymentMethodSettings() {
  if (typeof openSettings === 'function') openSettings();
  const nav = document.querySelector('#settings-nav .nav-item[data-pane="pane-payments"]');
  if (nav) nav.click();
}

function bankGuardAction(label = 'do that') {
  if (!isAccountBricked()) return true;
  syncBrickedBanner();
  toast(`Account bricked. Add a payment method to ${label}.`, 'error');
  openPaymentMethodSettings();
  return false;
}

function bankHandleApiError(err) {
  if (!err || typeof err !== 'object') return;
  if (err.declined && typeof eggFindOnce === 'function') eggFindOnce('bankrupt');
  if (err.bricked && !realOwnerClient()) {
    state.bricked = true;
    if (typeof myProfile !== 'undefined' && myProfile) myProfile.bankBricked = true;
    syncBrickedBanner();
    refreshBankUi();
  }
}

async function bankCall(action, payload = {}) {
  const r = await orbsCall('bank', { action, ...payload });
  if (r && r.orbs != null && typeof myProfile !== 'undefined' && myProfile) myProfile.orbs = r.orbs;
  return r;
}

async function loadBankSummary(quiet = false, withSub = false) {
  if (!myUid) return null;
  state.loading = true;
  try {
    const r = await bankCall('summary', withSub ? { sub: true } : {});
    state.loaded = true;
    state.cards = Array.isArray(r.cards) ? r.cards : [];
    state.savedMethods = Array.isArray(r.savedMethods) ? r.savedMethods : [];
    state.defaultMethodId = r.defaultMethodId || null;
    state.bricked = !!r.bricked;
    state.brickedAt = r.brickedAt || null;
    state.declines = Number(r.declines) || 0;
    state.creditLimitMax = Number(r.creditLimitMax) || 10000;
    state.history = Array.isArray(r.history) ? r.history : [];
    if (Array.isArray(r.brands)) syncBrandsFromList(r.brands);
    syncBrickedBanner();
    refreshBankUi();
    return r;
  } catch (err) {
    if (!quiet) toast(err.message || 'Could not load Frixion Bank.', 'error');
    return null;
  } finally {
    state.loading = false;
  }
}

function refreshBankUi() {
  const bv = $('bank-view');
  if (bv && !bv.classList.contains('hidden')) {
    if (state.tab === 'gubby' && mineHoldActive) updateGubbyStatsInPlace();
    else renderBankView();
  }
  const pp = $('pane-payments');
  if (pp && !pp.classList.contains('hidden')) renderPaymentSettingsContent();
  if (typeof renderSelfPanel === 'function') renderSelfPanel();
}

function bankSyncOnLogin() {
  state.loaded = false;
  syncBrickedBanner();
  setTimeout(() => {
    if (myUid) {
      const uid = myUid;   // (both in one request: the cards, and the subscription, which renews itself here when it's due)
      loadBankSummary(true, true).then(r => { if (myUid === uid && typeof window.subSyncOnLogin === 'function') window.subSyncOnLogin(false, r && r.sub); });
    }
  }, 350);
}

function bankResetOnLogout() {
  stopMiningHold(true);
  state.loaded = false;
  state.cards = [];
  state.savedMethods = [];
  state.defaultMethodId = null;
  state.bricked = false;
  state.brickedAt = null;
  state.declines = 0;
  state.history = [];
  state.brandsList = Object.values(BANK_BRANDS);
  state.brandsMap = { ...BANK_BRANDS };
  state.gubby = { loaded: false, loading: false, balanceUnits: '0', userMinedUnits: '0', capUnits: GUBBY_CAP_UNITS.toString(), minedUnits: '0', availableUnits: GUBBY_CAP_UNITS.toString(), history: [] };
  state.revealed.clear();
  state.flipped.clear();
  state.openDrawer = null;
  state.draft = {};
  if (checkout) checkout.cancel();
  ['bank-root', 'payment-settings-root'].forEach(id => { if ($(id)) $(id).innerHTML = ''; });   // (nothing typed here is kept for the next person)
  syncBrickedBanner();
}

// A redraw keeps what's typed in the Bank's own boxes and what stands under them, and the cursor where it was. `drawer`: the boxes under a card
// only when the same one is still open.
function keepTyped(root, draw) {
  const own = el => /^(bc|bp-|ps-)/.test(el.id), drawer = JSON.stringify(state.openDrawer), act = document.activeElement;
  const typed = [...root.querySelectorAll('input[id]')].filter(el => own(el) && (el.value !== el.defaultValue || el === act))
    .map(el => ({ id: el.id, v: el.value, same: el.value === el.defaultValue, on: el === act, at: el.type === 'text' ? el.selectionStart : null }));
  const was = root.dataset.drawer, said = [...root.querySelectorAll('[id$="-err"]')].filter(el => own(el) && el.textContent).map(el => [el.id, el.textContent]);
  draw();
  root.dataset.drawer = drawer;
  said.forEach(([id, text]) => { const el = $(id); if (el && root.contains(el) && !el.textContent && (!id.startsWith('bcd-') || was === drawer)) el.textContent = text; });   // (why a card was declined stays too)
  typed.forEach(x => {
    const el = $(x.id);
    if (!el || !root.contains(el) || (x.id.startsWith('bcd-') && was !== drawer)) return;
    const v = x.same ? el.value : x.v;
    if (x.on) { try { el.focus({ preventScroll: true }); } catch (_) {} el.value = ''; }   // (emptied first, so the cursor ends up after the text)
    el.value = v;
    if (x.on && x.at != null) { try { el.setSelectionRange(x.at, x.at); } catch (_) {} }
  });
}

function bankProfileChanged() {
  syncBrickedBanner();
  if (state.loaded && state.cards.length && myProfile) {
    const main = state.cards.find(c => c.isMain);
    if (main) {
      const inf = typeof hasInfiniteOrbs === 'function' && hasInfiniteOrbs(myProfile);
      const liveBal = inf ? Infinity : Math.max(0, Number(myProfile.orbs) || 0);
      if (main.balance !== liveBal) {
        main.balance = liveBal;
        main.avail = liveBal;
        refreshBankUi();
      }
    }
  }
}

function openBank(tab) {
  if (tab && tab !== 'redeem') state.tab = tab;
  if (state.tab === 'redeem') state.tab = 'cards';
  if (!state.loading) loadBankSummary(true);
  if (state.tab === 'gubby' && !state.gubby.loading) loadGubbySummary(true);
  renderBankView();
}

// ---------- Realistic 3D Flippable Card Component ----------
function cardVisualHTML(c, opts = {}) {
  const b = getBrand(c.brand, opts.brandOverride);
  const rev = !!opts.revealed;
  const flip = !!opts.flipped;
  const numStr = rev ? fullPan(c.number || '') : maskPan(c.number || '');
  const bin4 = cleanDigits(c.number || '').slice(0, 4) || b.prefix;
  const cvvStr = (opts.showCvvWhenFlipped && flip) || rev ? (c.cvv || '•••') : '•••';
  const gUnits = toUnits(c.gubbyUnits);
  const gLine = gUnits > 0n ? `<div class="bc-live-gubby">${e(gubbySay(gUnits))}</div>` : '';
  const fStyle = brandFaceStyle(b);
  const frost = isCardFrozen(c)
    ? `<div class="bc-frost" aria-hidden="true"><span>FROZEN</span></div>`
    : '';
  const balLine = c.isMain
    ? (c.unlimited ? '∞ Orbs' : `${fmt(c.avail)} Orbs`)
    : c.type === 'credit'
      ? (!c.limit
        ? (c.owed > 0 ? `No Limit · Owed ${fmt(c.owed)}` : c.balance > 0 ? `No Limit · +${fmt(c.balance)}` : 'No Limit')
        : `Avail ${fmt(c.avail)}${c.owed > 0 ? ` · Owed ${fmt(c.owed)}` : ''}`)
      : `${fmt(c.avail)} Orbs`;
  return `<div class="bank-card-scene${opts.compact ? ' is-compact' : ''}">
    <div class="bank-card ${e(b.cls)}${flip ? ' is-flipped' : ''}" data-card-face="${e(c.id || 'preview')}">
      <div class="bc-face bc-front"${fStyle ? ` style="${fStyle}"` : ''}>
        <div class="bc-gloss" aria-hidden="true"></div>
        <div class="bc-front-top">
          <div class="bc-brand-wrap">
            <span class="bc-brand-name">${e(b.name)}</span>
            <span class="bc-brand-sub">${e(c.isMain ? 'PRIMARY RESERVE DEBIT' : b.tagline)}</span>
          </div>
          <div class="bc-top-right">
            <span class="bc-type-pill">${cardTypeLabel(c)}</span>
            ${NFC_SVG}
          </div>
        </div>
        <div class="bc-mid">
          ${b.chip}
          <div class="bc-bal-col">
            <div class="bc-live-bal">${e(balLine)}</div>
            ${gLine}
          </div>
        </div>
        <div class="bc-pan-block">
          <div class="bc-pan">${e(numStr)}</div>
          <div class="bc-pan-meta">
            <span class="bc-bin">${e(bin4)}</span>
            <span class="bc-valid"><small>VALID<br>THRU</small> ▸ <b>${e(c.exp || '12/31')}</b></span>
          </div>
        </div>
        <div class="bc-front-bot">
          <div class="bc-holder">${e(String(c.holderName || 'FRIXION MEMBER').toUpperCase())}</div>
          <div class="bc-network-wrap">${b.emblem}<span class="bc-network">${e(b.network)}</span></div>
        </div>
        ${frost}
      </div>
      <div class="bc-face bc-back"${fStyle ? ` style="${fStyle}"` : ''}>
        <div class="bc-fineprint">ISSUED BY ${e(b.name.toUpperCase())} · ELECTRONIC USE ONLY · AUTHORIZED BY 16-DIGIT NUMBER AND CVV</div>
        <div class="bc-magstripe"></div>
        <div class="bc-sig-row">
          <div class="bc-sig-strip"><span>AUTHORIZED SIGNATURE · VOID IF ALTERED</span></div>
          <div class="bc-cvv-box"><span>CVV</span><b>${e(cvvStr)}</b></div>
        </div>
        <div class="bc-legal">
          <div>${c.type === 'credit' ? '+5% daily interest applies to unpaid balances.' : c.type === 'gift' ? 'Prepaid gift card. Usable at checkout with card number and CVV.' : 'Frixion debit card. Usable at checkout with card number and CVV.'}</div>
          <div>${c.note ? 'Note: ' + e(c.note) : e(b.name) + ' · ' + e(b.network)}</div>
        </div>
        <div class="bc-back-bot">
          <span class="bc-type-pill">${cardTypeLabel(c)}</span>
          ${b.emblem}
        </div>
      </div>
    </div>
  </div>`;
}

function renderInterestNote(c) {
  if (c.type !== 'credit' || !(c.owed > 0)) return '';
  return `<span class="bc-int-warn">Owed: <b>${fmtExact(c.owed)}</b>${c.limit > 0 ? ` / ${fmtExact(c.limit)}` : ''} · +5%/day</span>`;
}

function renderCardDrawerHTML(c) {
  if (!state.openDrawer || state.openDrawer.cardId !== c.id) return '';
  const mode = state.openDrawer.mode;
  if (mode === 'topup') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Load Funds onto ${e(c.brandName)} •••• ${e(c.number.slice(-4))}</div>
      <div class="bc-drawer-row">
        <input type="number" inputmode="numeric" id="bcd-amount" class="fld-input" min="1" placeholder="Amount in Orbs (e.g. 1000)">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Load</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  if (mode === 'withdraw') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Move Orbs back to Main Frixion Bank Debit Card</div>
      <div class="bc-drawer-row">
        <input type="number" inputmode="numeric" id="bcd-amount" class="fld-input" min="1" max="${Math.floor(Number(c.balance) || 0)}" value="${Math.floor(Number(c.balance) || 0)}" placeholder="Amount">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Move to Main</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  if (mode === 'pay') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Pay Credit Balance (Owed: ${fmtExact(c.owed)})</div>
      <div class="bc-drawer-row">
        <input type="number" inputmode="numeric" id="bcd-amount" class="fld-input" min="1" max="${Math.ceil(Number(c.owed) || 0)}" value="${Math.ceil(Number(c.owed) || 0)}" placeholder="Amount">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Pay</button>
        <button type="button" class="btn-secondary slim" id="bcd-payfull">Pay Full</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  if (mode === 'transfer') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Transfer Card Ownership to Another User</div>
      <div class="bc-drawer-row">
        <input type="text" id="bcd-to" class="fld-input" maxlength="40" placeholder="Exact Frixion username">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Transfer</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  return '';
}

// One payment at a time: a second click does nothing until the first one is answered, also on a button drawn meanwhile.
let moneyBusy = false;
async function once(fn) {
  if (moneyBusy) return;
  const show = () => ['bcd-submit', 'bcd-payfull', 'bc-issue-btn'].forEach(id => { const b = $(id); if (b) b.disabled = moneyBusy; });
  moneyBusy = true; show();
  try { await fn(); } finally { moneyBusy = false; show(); }
}

function wireCardDrawer(c) {
  const box = document.querySelector(`.bc-drawer[data-drawer="${c.id}"]`);
  if (!box) return;
  const mode = state.openDrawer && state.openDrawer.mode;
  $('bcd-close').onclick = () => { state.openDrawer = null; renderBankView(); };
  ['bcd-submit', 'bcd-payfull'].forEach(id => { if ($(id)) $(id).disabled = moneyBusy; });
  if (mode === 'topup') {
    $('bcd-submit').onclick = () => once(async () => {
      const amount = parseInt($('bcd-amount').value, 10);
      if (!Number.isInteger(amount) || amount < 1) { toast('Enter a whole Orb amount of at least 1.'); return; }
      try {
        await bankWithPayment(`Top Up ${c.brandName}`, amount, pay => bankCall('topup', { targetCardId: c.id, amount, ...pay }));
        toast(`Loaded ${fmtExact(amount)} onto •••• ${c.number.slice(-4)}.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) {
        if (!err.cancelled) toast(err.message || 'Top-up failed.', 'error');
      }
    });
  } else if (mode === 'withdraw') {
    $('bcd-submit').onclick = () => once(async () => {
      const amount = parseInt($('bcd-amount').value, 10);
      if (!Number.isInteger(amount) || amount < 1) { toast('Enter a valid amount.'); return; }
      try {
        await bankCall('withdraw', { targetCardId: c.id, amount });
        toast(`Moved ${fmtExact(amount)} back to your Main Debit Card.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Withdrawal failed.', 'error'); }
    });
  } else if (mode === 'pay') {
    const runPay = amtVal => once(async () => {
      const numAmt = amtVal === 'full' ? Math.ceil(Number(c.owed) || 0) : parseInt(amtVal, 10);
      if (!Number.isInteger(numAmt) || numAmt < 1) { toast('Enter a valid payment amount.'); return; }
      try {
        const res = await bankWithPayment(`Credit Bill (${c.brandName})`, numAmt, pay => bankCall('pay_credit', { targetCardId: c.id, amount: amtVal === 'full' ? 'full' : numAmt, ...pay }));
        toast(`Paid ${fmtExact(res.paid)}. Remaining owed: ${fmtExact(res.owed)}.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) {
        if (!err.cancelled) toast(err.message || 'Payment failed.', 'error');
      }
    });
    $('bcd-submit').onclick = () => runPay($('bcd-amount').value);
    if ($('bcd-payfull')) $('bcd-payfull').onclick = () => runPay('full');
  } else if (mode === 'transfer') {
    $('bcd-submit').onclick = () => once(async () => {
      const to = ($('bcd-to').value || '').trim();
      if (!to) { toast('Enter a username.'); return; }
      try {
        await bankCall('transfer', { targetCardId: c.id, to });
        toast(`Transferred card •••• ${c.number.slice(-4)} to ${to}.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Transfer failed.', 'error'); }
    });
  }
}

function cardPanelHTML(c) {
  const rev = state.revealed.has(c.id);
  const flip = state.flipped.has(c.id);
  const isDefault = state.defaultMethodId === c.id;
  const sub = c.type === 'credit' && c.owed > 0 ? renderInterestNote(c) : '';
  const br = getBrand(c.brand);
  const feePct = Number(c.feePct != null ? c.feePct : br.feePct) || 0;
  const gUnits = toUnits(c.gubbyUnits);
  const frozen = isCardFrozen(c);
  const trip = frozen && frozenByTripwire(c);   // (Auto-Freeze Tripwire; anything else is the owner's own freeze, #128)
  const dynCvv = Boolean(c.cvvRotated || c.dynamicCvv);
  return `<div class="bank-card-item${c.isMain ? ' is-main-item' : ''}${frozen ? (trip ? ' is-frozen-item' : ' is-iced-item') : ''}" data-card-item="${e(c.id)}">
    ${cardVisualHTML(c, { revealed: rev, flipped: flip, showCvvWhenFlipped: true })}
    <div class="bci-meta">
      <div class="bci-sub">${sub}${sub && gUnits > 0n ? ' · ' : ''}${gUnits > 0n ? `<span>${e(gubbySay(gUnits))}</span>` : ''}</div>
      <div class="bci-badges">
        ${frozen ? `<span class="bci-badge ${trip ? 'is-frozen' : 'is-iced'}" title="${e(frozenText(c))}">Frozen</span>` : ''}
        ${dynCvv ? '<span class="bci-badge is-sec">Dynamic CVV</span>' : ''}
        ${feePct > 0 ? `<span class="bci-badge">${e(feePct)}% tax</span>` : ''}
        ${isDefault ? '<span class="bci-badge is-def">Payment Method</span>' : ''}
      </div>
    </div>
    ${frozen ? `<div class="bci-frozen-line${trip ? ' is-trip' : ''}"><b>${e(frozenText(c))}</b><span>${trip
      ? `Frozen by Auto-Freeze Tripwire after a large theft.${c.isMain ? '' : ' Issue a new card to replace it.'}`
      : "It can't pay, be hacked or be robbed until you unfreeze it in Security."}</span></div>` : ''}
    <div class="bci-actions">
      <button type="button" class="btn-secondary slim" data-bc-flip="${e(c.id)}">${flip ? 'Front' : 'Flip'}</button>
      <button type="button" class="btn-secondary slim" data-bc-rev="${e(c.id)}">${rev ? 'Hide' : 'Reveal'}</button>
      <button type="button" class="btn-secondary slim" data-bc-copy="${e(c.id)}">Copy Info</button>
      ${!c.isMain && (c.type === 'debit' || c.type === 'credit') ? `<button type="button" class="${trip ? 'btn-accent-inline' : 'btn-secondary'} slim" data-bc-replace="${e(c.id)}">${trip ? 'Replace Frozen Card' : 'Replace Card'}</button>` : ''}
      ${isDefault ? '' : `<button type="button" class="btn-secondary slim" data-bc-def="${e(c.id)}">Set Payment Method</button>`}
      ${!c.isMain && c.type === 'debit' ? `<button type="button" class="btn-secondary slim" data-bc-mode="topup" data-bc-id="${e(c.id)}">Load Orbs</button>` : ''}
      ${!c.isMain && c.type === 'debit' && c.balance > 0 ? `<button type="button" class="btn-secondary slim" data-bc-mode="withdraw" data-bc-id="${e(c.id)}">To Main</button>` : ''}
      ${c.type === 'credit' && c.owed > 0 ? `<button type="button" class="btn-accent-inline slim" data-bc-mode="pay" data-bc-id="${e(c.id)}">Pay Bill</button>` : ''}
      ${c.isMain ? '' : `<button type="button" class="btn-secondary slim" data-bc-mode="transfer" data-bc-id="${e(c.id)}">Transfer</button>`}
      ${c.isMain ? '' : `<button type="button" class="btn-danger slim" data-bc-del="${e(c.id)}">Delete</button>`}
    </div>
    ${renderCardDrawerHTML(c)}
  </div>`;
}

function renderBankCardsTab(wrap) {
  const main = state.cards.find(c => c.isMain);
  const others = state.cards.filter(c => !c.isMain);
  const frozenCards = state.cards.filter(c => isCardFrozen(c));
  const tripFrozen = frozenCards.some(frozenByTripwire);
  const ownFrozen = frozenCards.filter(c => !frozenByTripwire(c)).length;   // frozen by their owner (#128)
  const brickNotice = isAccountBricked()
    ? '<div class="bank-alert-danger"><b>Account Bricked</b>: Add a valid payment method to unlock.</div>'
    : '';
  const freezeNotice = (tripFrozen
    ? '<div class="bank-alert-danger"><b>Card Frozen</b>: Auto-Freeze Tripwire detected a large theft. Issue a new card to replace it.</div>'
    : '')
    + (ownFrozen
      ? `<div class="bank-alert-neutral bank-alert-iced"><span><b>${ownFrozen === 1 ? '1 card is frozen' : `${ownFrozen} cards are frozen`}</b>. Frozen cards can't pay, be hacked or be robbed.</span><button type="button" class="btn-secondary slim" data-bank-goto="security">Manage</button></div>`
      : '');
  wrap.innerHTML = `${brickNotice}${freezeNotice}
    ${main ? `<div class="bank-sec-title">Main Card</div><div class="bank-main-wrap">${cardPanelHTML(main)}</div>` : '<div class="bank-empty">Loading…</div>'}
    <div class="bank-sec-title">Cards (${others.length})</div>
    ${others.length ? `<div class="bank-cards-grid">${others.map(cardPanelHTML).join('')}</div>`
      : '<div class="bank-empty">No other cards yet.</div>'}`;

  wrap.querySelectorAll('[data-bc-flip]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.bcFlip;
      if (state.flipped.has(id)) state.flipped.delete(id); else state.flipped.add(id);
      if (typeof eggFindOnce === 'function') eggFindOnce('plastic');
      renderBankView();
    };
  });
  wrap.querySelectorAll('[data-bc-rev]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.bcRev;
      if (state.revealed.has(id)) state.revealed.delete(id); else state.revealed.add(id);
      renderBankView();
    };
  });
  wrap.querySelectorAll('[data-bc-copy]').forEach(btn => {
    btn.onclick = async () => {
      const c = state.cards.find(x => x.id === btn.dataset.bcCopy);
      if (!c) return;
      const txt = `${c.brandName} (${cardTypeLabel(c)})\nNumber: ${fullPan(c.number)}\nExp: ${c.exp}\nCVV: ${c.cvv}`;
      try { await navigator.clipboard.writeText(txt); toast('Copied card number and CVV.'); }
      catch (err) { toast(`Number: ${fullPan(c.number)} · CVV: ${c.cvv}`); }
    };
  });
  wrap.querySelectorAll('[data-bc-def]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.bcDef;
      try {
        await bankCall('add_method', { cardId: id, setDefault: true });
        toast('Updated payment method.');
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Could not update payment method.', 'error'); }
    };
  });
  wrap.querySelectorAll('[data-bc-mode]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.bcId, mode = btn.dataset.bcMode;
      state.openDrawer = (state.openDrawer && state.openDrawer.cardId === id && state.openDrawer.mode === mode) ? null : { cardId: id, mode };
      renderBankView();
    };
  });
  wrap.querySelectorAll('[data-bc-del]').forEach(btn => {
    btn.onclick = () => {
      const c = state.cards.find(x => x.id === btn.dataset.bcDel);
      if (!c) return;
      // Orbs on a credit card can only be spent (2026-12-20): closing one with Orbs on it loses them, so the server
      // wants forfeit: true, sent only after this warning showed them.
      const creditLeft = c.type === 'credit' ? Math.max(0, Number(c.balance) || 0) : 0;
      const runDel = async () => {
        try {
          const r = await bankCall('delete', { targetCardId: c.id, forfeit: creditLeft > 0 });
          toast(r.refunded ? `Deleted card and returned ${fmtExact(r.refunded)} to Main.` : r.forfeited ? `Card deleted. ${fmtExact(r.forfeited)} credit Orbs were lost.` : 'Card deleted.');
          await loadBankSummary(true);
        } catch (err) { toast(err.message || 'Could not delete card.', 'error'); if (err && err.needForfeit) loadBankSummary(true); }
      };
      if (typeof confirmAction === 'function') {
        const body = creditLeft > 0
          ? `Close ${c.brandName} •••• ${c.number.slice(-4)}? It still has ${fmtExact(creditLeft)} on it. Orbs on a credit card can only be spent, so closing it loses them.`
          : `Close ${c.brandName} •••• ${c.number.slice(-4)}? Any leftover Debit/Gift balance returns to your Main Debit Card.`;
        confirmAction({ title: 'Delete Card', body, confirmLabel: 'Delete Card', danger: true, onConfirm: runDel });
      } else runDel();
    };
  });
  wrap.querySelectorAll('[data-bc-replace]').forEach(btn => {
    btn.onclick = () => {
      if (typeof window.hackReplaceCard === 'function') window.hackReplaceCard(btn.dataset.bcReplace);
    };
  });
  wrap.querySelectorAll('[data-bank-goto]').forEach(btn => {
    btn.onclick = () => {
      state.tab = btn.dataset.bankGoto;
      if (state.tab === 'security' && typeof window.refreshHackStatus === 'function') window.refreshHackStatus();
      renderBankView();
    };
  });
  if (state.openDrawer) {
    const active = state.cards.find(x => x.id === state.openDrawer.cardId);
    if (active) wireCardDrawer(active);
  }
}

function renderBankCreateTab(wrap) {
  const b = getBrand(state.draftBrand);
  const t = state.draftType;
  const previewCard = {
    id: 'draft_preview',
    number: `${b.prefix}842910473829`,
    cvv: '742',
    exp: '12/31',
    brand: b.id,
    brandName: b.name,
    type: t,
    isMain: false,
    holderName: (typeof displayNameOf === 'function' && myProfile) ? displayNameOf(myProfile) : (myUid || 'MEMBER'),
    balance: t === 'credit' ? 0 : 2500,
    limit: 0,
    owed: 0,
    avail: t === 'credit' ? null : 2500,
  };
  const brandBtns = state.brandsList.map(br => {
    const diffTxt = br.hackDiffLabel ? ` · ${br.hackDiffLabel}` : '';
    return `<button type="button" class="bank-brand-pick${br.id === state.draftBrand ? ' on' : ''}" data-pick-brand="${e(br.id)}">${br.emblem}<span class="bbp-txt"><span>${e(br.name)}</span><small class="bbp-fee">${br.feePct > 0 ? `${e(br.feePct)}% tax` : 'No tax'}${br.createFeePct > 0 || br.createFeeFlat > 0 ? ` · Fee` : ''}${e(diffTxt)}</small></span></button>`;
  }).join('');
  const createFeeNotes = [];
  if (b.feePct > 0) createFeeNotes.push(`Purchase tax: ${b.feePct}%`);
  if (b.createFeePct > 0) createFeeNotes.push(`Issue fee: ${b.createFeePct}% of deposit`);
  if (b.createFeeFlat > 0) createFeeNotes.push(`Flat issue fee: ${fmtExact(b.createFeeFlat)}`);
  if (b.hackDiffLabel) createFeeNotes.push(`Security: ${b.hackDiffLabel}`);
  wrap.innerHTML = `<div class="bank-create-grid">
    <div class="bank-create-preview">
      ${cardVisualHTML(previewCard, { revealed: true, flipped: state.flipped.has('draft_preview'), showCvvWhenFlipped: true })}
      <div class="bcp-actions">
        <button type="button" class="btn-secondary slim" id="bc-draft-flip">Flip</button>
      </div>
      ${createFeeNotes.length ? `<div class="bank-note-box">${e(createFeeNotes.join(' · '))}</div>` : ''}
      ${t === 'credit' ? '<div class="bank-note-box">+5% daily interest on unpaid balance.</div>' : ''}
    </div>
    <div class="bank-create-form">
      <div class="bank-sec-title">Card Type</div>
      <div class="bank-type-pills">
        <button type="button" class="bank-type-pill${t === 'gift' ? ' on' : ''}" data-pick-type="gift">Gift Card</button>
        <button type="button" class="bank-type-pill${t === 'debit' ? ' on' : ''}" data-pick-type="debit">Debit Card</button>
        <button type="button" class="bank-type-pill${t === 'credit' ? ' on' : ''}" data-pick-type="credit">Credit Card</button>
      </div>
      <div class="bank-sec-title">Brand</div>
      <div class="bank-brand-grid">${brandBtns}</div>
      ${t === 'credit'
        ? `<div class="field"><label for="bc-create-limit">Spending Limit (optional)</label><input type="number" inputmode="numeric" id="bc-create-limit" min="1" value="${e(state.draft.limit || '')}" placeholder="No limit (leave blank)"></div>`
        : `<div class="field"><label for="bc-create-amount">${t === 'gift' ? 'Gift Amount (min 10 Orbs)' : 'Opening Deposit (0+ Orbs)'}</label><input type="number" inputmode="numeric" id="bc-create-amount" min="${t === 'gift' ? 10 : 0}" value="${e(state.draft.amount != null ? state.draft.amount : t === 'gift' ? 500 : 1000)}"></div>`}
      <div class="field"><label for="bc-create-note">Label / Memo (optional)</label><input type="text" id="bc-create-note" maxlength="60" value="${e(state.draft.note || '')}" placeholder="${t === 'gift' ? 'e.g. Birthday Gift' : 'e.g. Shopping Card'}"></div>
      <button type="button" class="btn-accent-inline" id="bc-issue-btn">Issue ${e(b.name)} ${t === 'gift' ? 'Gift Card' : t === 'credit' ? 'Credit Card' : 'Debit Card'}</button>
    </div>
  </div>`;

  ['amount', 'limit', 'note'].forEach(k => { const el = $('bc-create-' + k); if (el) el.oninput = () => { state.draft[k] = el.value; }; });
  wrap.querySelectorAll('[data-pick-type]').forEach(el => { el.onclick = () => { state.draftType = el.dataset.pickType; renderBankView(); }; });
  wrap.querySelectorAll('[data-pick-brand]').forEach(el => { el.onclick = () => { state.draftBrand = el.dataset.pickBrand; renderBankView(); }; });
  $('bc-draft-flip').onclick = () => {
    if (state.flipped.has('draft_preview')) state.flipped.delete('draft_preview'); else state.flipped.add('draft_preview');
    if (typeof eggFindOnce === 'function') eggFindOnce('plastic');
    renderBankView();
  };
  const issue = $('bc-issue-btn');
  issue.disabled = moneyBusy;
  issue.onclick = () => once(async () => {
    if (!bankGuardAction('issue cards')) return;
    const note = ($('bc-create-note').value || '').trim();
    const payload = { type: state.draftType, brand: state.draftBrand, note };
    let baseAmt = 0;
    if (state.draftType === 'credit') {
      const rawLim = ($('bc-create-limit').value || '').trim();
      payload.limit = rawLim ? parseInt(rawLim, 10) : 0;
    } else {
      payload.amount = parseInt($('bc-create-amount').value, 10) || 0;
      baseAmt = payload.amount;
    }
    const cPctFee = state.draftType !== 'credit' && baseAmt > 0 && b.createFeePct > 0 ? Math.ceil(baseAmt * b.createFeePct / 100) : 0;
    const chargeAmt = baseAmt + cPctFee + (Number(b.createFeeFlat) || 0);
    try {
      const res = chargeAmt > 0
        ? await bankWithPayment(`Issue ${b.name} ${state.draftType}`, chargeAmt, pay => bankCall('create', { ...payload, ...pay }))
        : await bankCall('create', payload);
      if (state.draftType === 'gift' && typeof eggFindOnce === 'function') eggFindOnce('giftcard');
      toast(`Issued ${b.name} •••• ${res.card.number.slice(-4)}!` + (res.createFee > 0 ? ` (Card fee: ${fmtExact(res.createFee)})` : ''));
      state.tab = 'cards';
      state.draft = {};
      state.revealed.add(res.card.id);
      await loadBankSummary(true);
    } catch (err) {
      if (!err.cancelled) toast(err.message || 'Could not create card.', 'error');
    }
  });
}

function availMethodText(m) {
  return m && m.noLimit ? 'No limit' : m && m.unlimited ? '∞ Orbs' : `${fmt(m ? m.avail : 0)} Orbs`;
}

// A saved payment method's freeze (#128): its own frozenUntil when the bank route sends one, else the matching card of
// yours (a saved method's id is its card's id).
function methodFreezeSource(m) {
  if (!m) return null;
  if (m.frozenUntil != null) return m;
  return state.cards.find(c => c.id === m.id) || null;
}
const methodFrozen = (m, now = Date.now()) => isCardFrozen(methodFreezeSource(m), now);
const methodFrozenText = m => frozenText(methodFreezeSource(m) || {});
// The default payment method when it's frozen: paying with it would only be declined (#128).
function frozenDefaultMethod() {
  if (!state.loaded || !state.defaultMethodId) return null;
  const m = state.savedMethods.find(x => x.id === state.defaultMethodId) || state.cards.find(x => x.id === state.defaultMethodId);
  if (!m || !methodFrozen(m)) return null;
  return { id: m.id, last4: m.last4 || String(m.number || m.id || '').slice(-4) };
}

function renderPaymentsSharedHTML(idPrefix) {
  const def = state.savedMethods.find(m => m.id === state.defaultMethodId);
  const defFrozen = !!def && methodFrozen(def);
  const brickBox = isAccountBricked()
    ? '<div class="bank-alert-danger"><b>ACCOUNT BRICKED</b>: Add a funded card to unlock (70%–90% drain applies).</div>'
    : `<div class="bank-alert-neutral">${def ? `Payment method: <b>${e(def.brandName)} •••• ${e(def.last4)}</b> (${availMethodText(def)})${defFrozen ? ` · <span class="bci-badge is-iced">Frozen</span> It can't pay until it's unfrozen, so you'll be asked for another card.` : ''}` : 'No payment method set.'}</div>`;
  const rows = state.savedMethods.length
    ? state.savedMethods.map(m => {
      const isDef = m.id === state.defaultMethodId;
      const fz = methodFrozen(m);
      return `<div class="pm-row${isDef ? ' is-def' : ''}${fz ? ' is-frozen' : ''}">
        <div class="pm-info">
          <div class="pm-title">${e(m.brandName)} •••• ${e(m.last4)} <span class="bci-badge">${cardTypeLabel(m)}</span>${isDef ? '<span class="bci-badge is-def">Default</span>' : ''}${fz ? '<span class="bci-badge is-iced">Frozen</span>' : ''}</div>
          <div class="pm-sub">${e(m.holderName)} · Exp ${e(m.exp)} · ${availMethodText(m)}${fz ? ` · ${e(methodFrozenText(m))}` : ''}</div>
        </div>
        <div class="pm-btns">
          ${isDef ? `<button type="button" class="btn-secondary slim" data-pm-clear="${e(idPrefix)}">Turn Off</button>`
            : `<button type="button" class="btn-accent-inline slim" data-pm-def="${e(m.id)}">Set Default</button>`}
          <button type="button" class="btn-danger slim" data-pm-rm="${e(m.id)}">Remove</button>
        </div>
      </div>`;
    }).join('')
    : '<div class="bank-empty">No saved payment methods.</div>';
  return `${brickBox}
    <div class="bank-sec-title">Saved Payment Methods</div>
    <div class="pm-list">${rows}</div>
    <div class="pm-add-box">
      <div class="bank-sec-title">${isAccountBricked() ? 'Unlock Account' : 'Add Payment Method'}</div>
      <div class="pm-add-row">
        <input type="text" id="${idPrefix}-num" class="fld-input" maxlength="19" placeholder="16-digit card number" autocomplete="off">
        <input type="text" id="${idPrefix}-cvv" class="fld-input pm-cvv" maxlength="3" placeholder="CVV" autocomplete="off">
        <button type="button" class="btn-accent-inline" id="${idPrefix}-add-btn">${isAccountBricked() ? 'Submit & Unlock' : 'Add Card'}</button>
      </div>
      <div class="auth-error" id="${idPrefix}-err"></div>
    </div>`;
}

function wirePaymentsShared(root, idPrefix) {
  const numEl = $(`${idPrefix}-num`);
  if (numEl) numEl.addEventListener('input', () => { numEl.value = formatPanInput(numEl.value); });
  root.querySelectorAll('[data-pm-def]').forEach(b => {
    b.onclick = async () => {
      try {
        await bankCall('set_default_method', { cardId: b.dataset.pmDef });
        toast('Auto-Pay updated.');
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Could not update.', 'error'); }
    };
  });
  root.querySelectorAll('[data-pm-clear]').forEach(b => {
    b.onclick = async () => {
      try {
        await bankCall('set_default_method', { cardId: null });
        toast('Auto-Pay turned off. Purchases will prompt for card details.');
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Could not update.', 'error'); }
    };
  });
  root.querySelectorAll('[data-pm-rm]').forEach(b => {
    b.onclick = async () => {
      try {
        await bankCall('remove_method', { cardId: b.dataset.pmRm });
        toast('Removed payment method.');
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Could not remove.', 'error'); }
    };
  });
  const addBtn = $(`${idPrefix}-add-btn`);
  if (addBtn) {
    addBtn.onclick = async () => {
      const number = cleanDigits(numEl.value), cvv = cleanCvv($(`${idPrefix}-cvv`).value), errEl = $(`${idPrefix}-err`);
      errEl.textContent = cardProblem(number, cvv);
      if (errEl.textContent) return;
      addBtn.disabled = true;
      try {
        const res = await bankCall('add_method', { number, cvv, setDefault: true });
        ['num', 'cvv'].forEach(k => { const el = $(`${idPrefix}-${k}`); if (el) el.value = ''; });   // (looked up again: the page may have been redrawn meanwhile)
        if (res.unbricked) {
          state.bricked = false;
          if (typeof myProfile !== 'undefined' && myProfile) myProfile.bankBricked = false;
          syncBrickedBanner();
          toast(`Account unlocked. Frixion drained ${fmtExact(res.drained)} (${res.drainPct}%) from ${res.brandName} •••• ${res.last4}.`);
        } else {
          toast(`Added ${res.brandName} •••• ${res.last4} as Auto-Pay.`);
        }
        await loadBankSummary(true);
      } catch (err) {
        ($(`${idPrefix}-err`) || errEl).textContent = err.message || 'Card declined.';
      } finally { addBtn.disabled = false; }
    };
  }
}

function applyGubbyPayload(r) {
  if (!r || typeof r !== 'object') return;
  if (r.balanceUnits != null) state.gubby.balanceUnits = String(r.balanceUnits);
  if (r.userMinedUnits != null) state.gubby.userMinedUnits = String(r.userMinedUnits);
  if (r.capUnits != null) state.gubby.capUnits = String(r.capUnits);
  if (r.minedUnits != null) state.gubby.minedUnits = String(r.minedUnits);
  if (r.availableUnits != null) state.gubby.availableUnits = String(r.availableUnits);
  if (Array.isArray(r.history)) state.gubby.history = r.history;
  if (Array.isArray(r.cards)) state.cards = r.cards;
  // (paid in the Shop: it came off the Main Card)
  else if (r.mainCardLast4 && r.balanceUnits != null) { const mc = state.cards.find(c => c.isMain); if (mc) mc.gubbyUnits = String(r.balanceUnits); }
  state.gubby.loaded = true;
}

async function loadGubbySummary(quiet = false) {
  if (!myUid) return null;
  state.gubby.loading = true;
  try {
    const r = await bankCall('gubby_summary');
    applyGubbyPayload(r);
    if (!mineHoldActive && state.tab === 'gubby') renderBankView();
    else updateGubbyStatsInPlace();
    return r;
  } catch (err) {
    if (!quiet) toast(err.message || 'Could not load GubbyCoin.', 'error');
    return null;
  } finally {
    state.gubby.loading = false;
  }
}

let mineHoldActive = false;
let mineHoldStartMs = 0;
let mineCreditedSec = 0;
let mineFlushedSec = 0;
let mineHoldFrom = 0;
let mineTickTimer = 0;
let mineInFlight = false;
let mineRetryAt = 0;   // after a failed one: no other before this
let minePointerId = null;

function gubbyDisplayedUnits() {
  const extraSec = mineHoldActive || mineInFlight ? Math.max(0, mineCreditedSec - mineFlushedSec) : 0;
  return {
    myUnits: toUnits(state.gubby.balanceUnits) + BigInt(extraSec) * GUBBY_PER_SEC_UNITS,
    minedUnits: toUnits(state.gubby.minedUnits) + BigInt(extraSec) * GUBBY_PER_SEC_UNITS,
    capUnits: toUnits(state.gubby.capUnits || GUBBY_CAP_UNITS),
    get availUnits() { return this.capUnits > this.minedUnits ? this.capUnits - this.minedUnits : 0n; },
  };
}

// What you have stands here both ways, big as it's shown everywhere (dollars, or the exact amount) and small the other way,
// so the seconds somebody mines can be seen even while the dollars are rounded.
const gubbyTabTexts = d => ({
  big: gubbyText(d.myUnits), small: gubbyShownExact() ? gubbyUsdText(d.myUnits) : gubbyExactText(d.myUnits),
  mined: gubbyShownExact() ? `${fmtGubby(d.minedUnits)} / 9,000,000` : `${gubbyText(d.minedUnits)} of ${gubbyText(d.capUnits)}`,
});
const mineHint = () => `Hold MINE. Every second adds ${gubbyText(GUBBY_PER_SEC_UNITS)} to your Main Card.`;
function updateGubbyStatsInPlace() {
  const bv = $('bank-view');
  if (!bv || bv.classList.contains('hidden') || state.tab !== 'gubby') return;
  const d = gubbyDisplayedUnits();
  const availUnits = d.availUnits;
  const myBalEl = $('gubby-my-bal');
  const myUsdEl = $('gubby-my-usd');
  const glMinedEl = $('gubby-global-mined');
  const glAvailEl = $('gubby-global-avail');
  const capFillEl = $('gubby-cap-fill');
  const t = gubbyTabTexts(d);
  if (myBalEl) myBalEl.textContent = t.big;
  if (myUsdEl) myUsdEl.textContent = t.small;
  if (glMinedEl) glMinedEl.textContent = t.mined;
  if (glAvailEl) glAvailEl.textContent = gubbyText(availUnits);
  if (capFillEl) {
    const pct = d.capUnits > 0n ? Math.min(100, (Number(d.minedUnits / 1000000000000n) / Number(d.capUnits / 1000000000000n)) * 100) : 0;
    capFillEl.style.width = pct.toFixed(6) + '%';
  }
}

// Seconds held go to the server every 10 (the first ones after 4), and the rest the moment you let go. The number on
// screen counts every second by itself.
const mineDue = () => mineCreditedSec - mineFlushedSec >= (mineFlushedSec ? 10 : 4);
async function flushMining(force = false) {
  if (mineInFlight) return;
  const secToSend = Math.min(15, mineCreditedSec - mineFlushedSec);
  if (secToSend < 1 || (!force && (!mineDue() || Date.now() < mineRetryAt))) return;
  mineInFlight = true;
  let ok = false;
  try {
    const res = await bankCall('gubby_mine', { seconds: secToSend });
    mineFlushedSec += Number(res.secondsGranted || secToSend);
    ok = true; mineRetryAt = 0;
    applyGubbyPayload(res);
    const mc = state.cards.find(x => x.isMain);
    if (mc && res.balanceUnits != null) mc.gubbyUnits = String(res.balanceUnits);
    if (typeof eggFindOnce === 'function') eggFindOnce('gubbyminer');
    updateGubbyStatsInPlace();
  } catch (err) {
    mineRetryAt = Date.now() + (err && err.status === 429 ? 10000 : 5000);
    if (err && (err.status === 409 || err.status === 402 || err.status === 403)) {
      stopMiningHold(true);
      toast(err.message || 'Mining stopped.', 'error');
    } else if (force && err && err.status !== 429) {
      toast(err.message || 'Mining failed.', 'error');
    }
  } finally {
    mineInFlight = false;
    if (mineHoldActive) flushMining(false);
    else if (ok) flushMining(true);   // (let go while that one was on its way: the seconds since then)
  }
}

function stopMiningHold(skipFlush = false) {
  if (!mineHoldActive) return;
  mineHoldActive = false;
  if (mineTickTimer) { clearInterval(mineTickTimer); mineTickTimer = 0; }
  const btn = $('gubby-mine-btn');
  if (btn) {
    btn.classList.remove('holding');
    const prog = btn.querySelector('.gubby-mine-prog');
    if (prog) prog.style.width = '0%';
  }
  const stEl = $('gubby-mine-status');
  if (stEl) stEl.textContent = mineHint();
  if (!skipFlush && (mineCreditedSec - mineFlushedSec) >= 1) flushMining(true);
}

function startMiningHold(pointerId = null) {
  if (mineHoldActive) return;
  if (!bankGuardAction('mine GubbyCoin')) return;
  const d = gubbyDisplayedUnits();
  if (d.availUnits <= 0n) { toast('All 9,000,000 Gubbys have been mined.', 'error'); return; }
  mineHoldActive = true;
  minePointerId = pointerId;
  mineHoldStartMs = Date.now();
  if (!mineInFlight) mineCreditedSec = mineFlushedSec = 0;
  mineHoldFrom = mineCreditedSec;   // (the last hold's seconds are still on their way: this one counts on from there)
  const btn = $('gubby-mine-btn');
  if (btn) btn.classList.add('holding');
  const stEl = $('gubby-mine-status');
  if (stEl) stEl.textContent = 'Mining... Keep holding MINE.';
  mineTickTimer = setInterval(() => {
    if (!mineHoldActive) return;
    const elapsed = Date.now() - mineHoldStartMs;
    const wholeSec = mineHoldFrom + Math.floor(elapsed / 1000);
    const subPct = ((elapsed % 1000) / 10);
    const bNow = $('bank-view');
    if (!bNow || bNow.classList.contains('hidden') || state.tab !== 'gubby') { stopMiningHold(false); return; }
    const prog = btn && btn.querySelector('.gubby-mine-prog');
    if (prog) prog.style.width = subPct.toFixed(1) + '%';
    if (wholeSec > mineCreditedSec) {
      mineCreditedSec = wholeSec;
      updateGubbyStatsInPlace();
      flushMining(false);
    }
  }, 50);
}

function renderGubbyTab(wrap) {
  const d = gubbyDisplayedUnits();
  const availUnits = d.availUnits;
  const pct = d.capUnits > 0n ? Math.min(100, (Number(d.minedUnits / 1000000000000n) / Number(d.capUnits / 1000000000000n)) * 100) : 0;
  const mainCard = state.cards.find(c => c.isMain), t = gubbyTabTexts(d);
  const mainTag = mainCard ? `${e(mainCard.brandName)} •••• ${e(mainCard.number.slice(-4))}` : 'Main Card';

  wrap.innerHTML = `<div class="gubby-wrap">
    <div class="gubby-stats">
      <div class="gubby-stat">
        <div class="gubby-stat-lbl">1 Gubby</div>
        <div class="gubby-stat-val">$653,353.053</div>
      </div>
      <div class="gubby-stat">
        <div class="gubby-stat-lbl">Total Mined</div>
        <div class="gubby-stat-val" id="gubby-global-mined">${e(t.mined)}</div>
      </div>
      <div class="gubby-stat">
        <div class="gubby-stat-lbl">Available</div>
        <div class="gubby-stat-val" id="gubby-global-avail">${e(gubbyText(availUnits))}</div>
      </div>
    </div>
    <div class="gubby-cap-bar"><div class="gubby-cap-fill" id="gubby-cap-fill" style="width:${pct.toFixed(6)}%"></div></div>

    <div class="gubby-mine-card">
      <div class="gubby-bal-col">
        <div class="gubby-stat-lbl">Your GubbyCoin (${mainTag})</div>
        <div class="gubby-my-bal" id="gubby-my-bal">${e(t.big)}</div>
        <div class="gubby-my-usd" id="gubby-my-usd">${e(t.small)}</div>
        <div class="gubby-mine-meta" id="gubby-mine-status">${e(mineHint())}</div>
      </div>
      <div class="gubby-mine-actions">
        <button type="button" class="gubby-mine-btn" id="gubby-mine-btn">
          <span class="gubby-mine-prog"></span>
          <span class="gubby-mine-label">MINE</span>
        </button>
      </div>
    </div>
  </div>`;

  const mineBtn = $('gubby-mine-btn');
  if (mineBtn) {
    mineBtn.addEventListener('pointerdown', ev => {
      if (ev.button != null && ev.button !== 0) return;
      ev.preventDefault();
      try { mineBtn.setPointerCapture(ev.pointerId); } catch (_) {}
      startMiningHold(ev.pointerId);
    });
    const endPtr = () => stopMiningHold(false);
    mineBtn.addEventListener('pointerup', endPtr);
    mineBtn.addEventListener('pointercancel', endPtr);
    mineBtn.addEventListener('lostpointercapture', endPtr);
    mineBtn.addEventListener('keydown', ev => {
      if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) { ev.preventDefault(); startMiningHold(); }
    });
    mineBtn.addEventListener('keyup', ev => {
      if (ev.key === ' ' || ev.key === 'Enter') stopMiningHold(false);
    });
    mineBtn.addEventListener('contextmenu', ev => ev.preventDefault());
  }
}

// today's entries: the time; older ones with their date
const histTime = at => (new Date(at).toDateString() === new Date().toDateString() ? timeStr(at) : fmtWhen(at));
function renderBankPaymentsTab(wrap) {
  const histHTML = state.history.length
    ? state.history.map(h => `<div class="bh-row${h.ok === false ? ' is-dec' : ''}">
        <div class="bh-title">${e(h.title)}</div>
        <div class="bh-right">
          ${h.amount ? `<span class="bh-amt ${h.amount > 0 ? 'pos' : 'neg'}">${h.amount > 0 ? '+' : ''}${fmt(h.amount)}</span>` : h.ok === false ? '<span class="bh-amt neg">DECLINED</span>' : ''}
          <span class="bh-time">${e(histTime(h.at))}</span>
        </div>
      </div>`).join('')
    : '<div class="bank-empty">No recent bank activity.</div>';
  wrap.innerHTML = renderPaymentsSharedHTML('bp') + `<div class="bank-sec-title" style="margin-top:18px;">Recent Bank Activity</div><div class="bh-list">${histHTML}</div>`;
  wirePaymentsShared(wrap, 'bp');
}

function renderBankView() {
  const root = $('bank-root');
  if (root) keepTyped(root, () => drawBankView(root));
}
function drawBankView(root) {
  if (mineHoldActive && state.tab !== 'gubby') stopMiningHold(false);
  const inf = typeof hasInfiniteOrbs === 'function' && hasInfiniteOrbs(myProfile);
  const bal = myProfile ? (inf ? Infinity : Math.max(0, Number(myProfile.orbs) || 0)) : 0;
  root.innerHTML = `<div class="bank-wrap">
    <div class="bank-hero">
      <div class="bank-hero-left">
        <h2>Frixion Bank</h2>
      </div>
      <div class="bank-hero-right">
        <span class="orb-chip bank-orb-chip"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" fill-rule="evenodd" d="M2.82 17.3A10.6 10.6 0 0 1 19.88 4.91A11.81 11.81 0 0 0 2.82 17.3zM21.18 6.7A10.6 10.6 0 0 1 4.12 19.09A11.81 11.81 0 0 0 21.18 6.7zM6.1 12a5.9 5.9 0 1 0 11.8 0a5.9 5.9 0 1 0-11.8 0zM8.49 12.49A3.54 3.54 0 0 1 12.49 8.49A6.2 6.2 0 0 0 8.49 12.49z"/></svg><span id="bank-main-bal">${fmt(bal)}</span></span>
      </div>
    </div>
    <div class="bank-tabs">
      <button type="button" class="bank-tab${state.tab === 'cards' ? ' on' : ''}" data-btab="cards">My Cards</button>
      <button type="button" class="bank-tab${state.tab === 'create' ? ' on' : ''}" data-btab="create">Create Card</button>
      <button type="button" class="bank-tab${state.tab === 'payments' ? ' on' : ''}" data-btab="payments">Payment Methods</button>
      <button type="button" class="bank-tab${state.tab === 'gubby' ? ' on' : ''}" data-btab="gubby">GubbyCoin</button>
      <button type="button" class="bank-tab${state.tab === 'security' ? ' on' : ''}" data-btab="security">Security</button>
    </div>
    <div id="bank-tab-body"></div>
  </div>`;
  root.querySelectorAll('[data-btab]').forEach(b => {
    b.onclick = () => {
      state.tab = b.dataset.btab;
      if (state.tab === 'gubby' && !state.gubby.loading) loadGubbySummary(true);
      if (state.tab === 'security' && typeof window.refreshHackStatus === 'function') window.refreshHackStatus();
      renderBankView();
    };
  });
  const body = $('bank-tab-body');
  if (state.tab === 'create') renderBankCreateTab(body);
  else if (state.tab === 'payments') renderBankPaymentsTab(body);
  else if (state.tab === 'gubby') renderGubbyTab(body);
  else if (state.tab === 'security' && typeof window.renderBankSecurityTab === 'function') window.renderBankSecurityTab(body);
  else renderBankCardsTab(body);
}

function renderPaymentSettingsContent() {
  const root = $('payment-settings-root');
  if (!root) return;
  keepTyped(root, () => drawPaymentSettings(root));
}
function drawPaymentSettings(root) {
  root.innerHTML = renderPaymentsSharedHTML('ps') + `<div class="ps-foot"><button type="button" class="btn-secondary slim" id="ps-open-bank">Open Frixion Bank</button></div>`;
  wirePaymentsShared(root, 'ps');
  const ob = $('ps-open-bank');
  if (ob) ob.onclick = () => {
    if (typeof closeModal === 'function') closeModal('settings-modal');
    if (typeof goHomePage === 'function') goHomePage('bank');
  };
}

function renderPaymentSettings() {
  if (!state.loading) loadBankSummary(true);
  renderPaymentSettingsContent();
}

// ---------- Manual Checkout Prompt (when Auto-Pay default is OFF) ----------
// opts.noCredit: credit cards only buy things, so loading a card, Orb gifts and credit bills hide them (2026-12-20).
// It can close without its buttons (a click beside it, Back, Escape), and a second payment can open it again: both end
// the one before, so whoever waits for it always gets an answer.
let checkout = null;   // the open one: { cancel }
function openCardCheckoutModal(label, amount, callFn, opts = {}) {
  return new Promise((resolve, reject) => {
    const modal = $('card-pay-modal');
    if (!modal) { reject(new Error('No payment method on file.')); return; }
    if (checkout) checkout.cancel();
    const me = checkout = {};
    let paying = false;
    $('cpay-title').textContent = label || 'Pay with Card';
    $('cpay-sub').textContent = amount > 0 ? `Total: ${fmtExact(amount)}` : '';
    $('cpay-num').value = '';
    $('cpay-cvv').value = '';
    $('cpay-save').checked = false;
    $('cpay-err').textContent = opts.note || '';

    const qp = $('cpay-quick');
    const methods = state.savedMethods.filter(m => !(opts.noCredit && m.type === 'credit'));
    if (qp) {
      qp.innerHTML = methods.length
        ? `<div class="cpay-qlabel">Saved cards</div>` + methods.map(m => {
            // A frozen card can't pay (#128): it shows, but can't be picked.
            if (methodFrozen(m) && !opts.frozenOk) {
              return `<button type="button" class="btn-secondary slim cpay-frozen" disabled title="${e(methodFrozenText(m))}">${e(m.brandName)} •••• ${e(m.last4)} (Frozen)</button>`;
            }
            const feePct = Number(m.feePct != null ? m.feePct : getBrand(m.brand).feePct) || 0;
            const feeTag = feePct > 0 ? ` · ${feePct}% tax` : '';
            return `<button type="button" class="btn-secondary slim" data-cpay-id="${e(m.id)}">${e(m.brandName)} •••• ${e(m.last4)} (${m.noLimit ? 'No limit' : m.unlimited ? '∞' : fmt(m.avail)}${e(feeTag)})</button>`;
          }).join('')
        : '';
      qp.querySelectorAll('[data-cpay-id]').forEach(b => {
        b.onclick = () => pay({ cardId: b.dataset.cpayId });
      });
    }

    const numEl = $('cpay-num');
    numEl.oninput = () => { numEl.value = formatPanInput(numEl.value); };
    const closeBtn = modal.querySelector('[data-close="card-pay-modal"]');
    const cancelBtn = $('cpay-cancel');
    const submitBtn = $('cpay-submit');
    const lock = on => {
      paying = on;
      [cancelBtn, submitBtn, ...(qp ? qp.querySelectorAll('[data-cpay-id]') : [])].forEach(b => { if (b) b.disabled = on; });
    };
    lock(false);
    const watch = new MutationObserver(() => { if (modal.classList.contains('hidden')) cancel(); });
    const cleanup = () => {
      watch.disconnect();
      if (checkout !== me) return;   // (another payment has the window now)
      checkout = null;
      modal.classList.add('hidden');
      if (closeBtn) closeBtn.onclick = null;
      if (cancelBtn) cancelBtn.onclick = null;
      if (submitBtn) { submitBtn.disabled = false; submitBtn.onclick = null; }
    };
    // (not while a payment is on its way: its answer decides)
    const cancel = me.cancel = () => { if (paying) return; cleanup(); reject(Object.assign(new Error('Payment cancelled.'), { cancelled: true })); };
    const pay = async (how, then) => {
      if (paying || checkout !== me) return;
      $('cpay-err').textContent = '';
      lock(true);
      try {
        const res = await callFn(how);
        if (then) then();
        cleanup();
        resolve(res);
      } catch (err) {
        const gone = checkout !== me || modal.classList.contains('hidden');
        // (what it costs in GubbyCoin, or the whole Shop's price, went up: another card doesn't help, the page asks again)
        if (gone || (err.bricked && !realOwnerClient()) || (err.status === 409 && (err.gubby != null || err.count > 0))) { cleanup(); reject(err); return; }
        lock(false);
        $('cpay-err').textContent = err.message || 'Card declined.';
      }
    };
    if (closeBtn) closeBtn.onclick = cancel;
    if (cancelBtn) cancelBtn.onclick = cancel;
    submitBtn.onclick = () => {
      const number = cleanDigits(numEl.value), cvv = cleanCvv($('cpay-cvv').value), save = $('cpay-save').checked;
      $('cpay-err').textContent = cardProblem(number, cvv);
      if ($('cpay-err').textContent) return;
      pay({ card: { number, cvv } }, () => {
        if (save && /^\d{16}$/.test(number) && /^\d{3}$/.test(cvv)) {
          bankCall('add_method', { number, cvv, setDefault: true }).then(() => loadBankSummary(true)).catch(() => {});
        }
      });
    };
    openModal('card-pay-modal');
    watch.observe(modal, { attributes: true, attributeFilter: ['class'] });
  });
}

async function bankWithPayment(label, amount, callFn, opts = {}) {   // (opts.frozenOk: your own bail, the one thing your own frozen card can pay)
  if (!bankGuardAction(label ? label.toLowerCase() : 'pay')) {
    throw Object.assign(new Error('Account bricked.'), { bricked: true, cancelled: true });
  }
  // A frozen payment card would only be declined (and declines add up), so ask for another card straight away (#128).
  const frozenDef = Number(amount) > 0 && !opts.frozenOk ? frozenDefaultMethod() : null;
  if (frozenDef) {
    return await openCardCheckoutModal(label, amount, callFn, { note: `Your payment card •••• ${frozenDef.last4} is frozen. Pick another card.` });
  }
  try {
    return await callFn({});
  } catch (err) {
    if (err && err.needCard) {
      if (!state.loaded) await loadBankSummary(true);
      return await openCardCheckoutModal(label, amount, callFn, { ...opts, ...(err.noCredit ? { noCredit: true, note: err.message } : {}) });
    }
    throw err;
  }
}

window.openBank = openBank;
window.bankSyncOnLogin = bankSyncOnLogin;
window.bankResetOnLogout = bankResetOnLogout;
window.bankProfileChanged = bankProfileChanged;
window.bankRefresh = function bankRefresh() { if (state.loaded && !state.loading && myUid) loadBankSummary(true); };
window.bankBrandsSync = syncBrandsFromList;
window.bankGetBrands = () => Object.values(state.brandsMap);
window.bankCardVisualHTML = cardVisualHTML;
window.bankFmtGubby = fmtGubby;
// (Settings, Accessibility: how GubbyCoin is shown changed. Whoever is mining right now only gets the new numbers.)
window.bankRedraw = () => { const v = $('bank-view'); if (!v || v.classList.contains('hidden')) return; if (mineHoldActive || mineInFlight) updateGubbyStatsInPlace(); else renderBankView(); };
window.bankLoadGubbySummary = loadGubbySummary;
window.bankGetMainGubby = () => state.gubby.balanceUnits;
window.bankGubbyReady = () => state.gubby.loaded;
window.bankApplyGubbyPayload = applyGubbyPayload;
window.renderPaymentSettings = renderPaymentSettings;
window.bankWithPayment = bankWithPayment;
window.bankHandleApiError = bankHandleApiError;
// The tax your payment method adds to a purchase of n Orbs (the server's sum), 0 when none is set.
window.bankTaxOn = n => {
  const m = state.savedMethods.find(x => x.id === state.defaultMethodId), pct = m ? Number(m.feePct != null ? m.feePct : getBrand(m.brand).feePct) || 0 : 0;
  return pct > 0 && n > 0 ? Math.max(1, Math.ceil(n * pct / 100)) : 0;
};
window.isAccountBricked = isAccountBricked;
window.bankGuardAction = bankGuardAction;
// For cardsec.js (#128): your cards as the bank route last sent them, whether that has happened yet, a load if it hasn't,
// the freeze helpers, and a way to show a freeze the server just made before the next summary comes in.
window.bankGetCards = () => state.cards.slice();
window.bankIsLoaded = () => state.loaded;
// The Main Hall holds your cards in 3D: a card's name and its two colors there
const HELD_COLORS = { frixion_bank: ['#172554', '#5865f2'], vanilla_gift: ['#ece0c8', '#a1803c'], master_bait: ['#24293d', '#8d95b8'], equinox: ['#0a0a0a', '#f4f4f5'], bank_of_goonity: ['#64152c', '#f0c75e'], orb_express: ['#0d584b', '#99f6e4'] };
window.bankCardLook = c => {
  const b = getBrand(c.brand), hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d), own = b.builtin && (!b.bgType || b.bgType === 'default') ? HELD_COLORS[b.id] : null;
  return { name: b.name || 'Card', fee: Number(c.feePct != null ? c.feePct : b.feePct) || 0, colors: own || [hex(b.bgColor, '#18181b'), hex(b.bgType === 'gradient' ? b.bgColor2 : b.textColor, '#e5e7eb')] };
};
window.bankEnsureLoaded = () => (state.loaded || state.loading || !myUid ? Promise.resolve(state.loaded) : loadBankSummary(true).then(r => !!r));
window.bankCardFrozen = isCardFrozen;
window.bankFrozenText = frozenText;
window.bankFrozenByTripwire = frozenByTripwire;
// list: [{ id, frozenUntil }] (card_freeze's frozenCards). Returns how many of your cards changed.
window.bankPatchCards = function bankPatchCards(list) {
  let n = 0;
  (Array.isArray(list) ? list : []).forEach(p => {
    if (!p || p.id == null || p.frozenUntil == null) return;
    const f = Number(p.frozenUntil) || 0;
    state.cards.forEach(c => { if (c.id === p.id && (Number(c.frozenUntil) || 0) !== f) { c.frozenUntil = f; n++; } });
    state.savedMethods.forEach(m => { if (m.id === p.id && m.frozenUntil != null) m.frozenUntil = f; });
  });
  if (n) refreshBankUi();
  return n;
};
})();
