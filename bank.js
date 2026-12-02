// ============================================================
// FRIXION BANK — REALISTIC CARDS, PAYMENT METHODS & BRICKING (v4.80)
// Self-contained UI & checkout wrapper for /api/admin/bank.
// Exposes openBank, bankSyncOnLogin, bankResetOnLogout, bankProfileChanged,
// renderPaymentSettings, bankWithPayment, bankHandleApiError, isAccountBricked,
// bankGuardAction on window for script.js and casino.js.
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const fmt = n => (Number(n) === Infinity ? '∞' : typeof fmtOrbs === 'function' ? fmtOrbs(Number(n) || 0) : Math.floor(Number(n) || 0).toLocaleString());
const fmtExact = n => (Number(n) === Infinity ? '∞ Orbs' : `${Math.floor(Number(n) || 0).toLocaleString()} Orbs`);
const cleanDigits = s => String(s || '').replace(/\D+/g, '').slice(0, 16);
const cleanCvv = s => String(s || '').replace(/\D+/g, '').slice(0, 3);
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

const BANK_BRANDS = {
  frixion_bank: {
    id: 'frixion_bank', name: 'Frixion Bank', cls: 'brand-frixion-bank', tagline: 'OFFICIAL RESERVE MEMBER', network: 'FRX RESERVE', prefix: '4532',
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="19" cy="15" r="11" fill="#5865f2"/><circle cx="29" cy="15" r="11" fill="#eb459e" opacity=".88"/><path d="M24 6.2a11 11 0 0 1 0 17.6 11 11 0 0 1 0-17.6Z" fill="#a855f7"/></svg>`,
  },
  vanilla_gift: {
    id: 'vanilla_gift', name: 'Vanilla Gift', cls: 'brand-vanilla-gift', tagline: 'PREPAID GIFT', network: 'VANILLA', prefix: '4097',
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><rect x="4" y="4" width="40" height="22" rx="5" fill="#1f1b16"/><path d="M4 15h40M20 4v22" stroke="#d4af37" stroke-width="2.6"/><circle cx="20" cy="15" r="4.5" fill="#f7e7b4" stroke="#d4af37" stroke-width="1.5"/></svg>`,
  },
  master_bait: {
    id: 'master_bait', name: 'Master Bait', cls: 'brand-master-bait', tagline: 'WORLDWIDE PREMIER', network: 'MASTERBAIT', prefix: '5419',
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="18" cy="15" r="11.5" fill="#eb001b"/><circle cx="30" cy="15" r="11.5" fill="#f79e1b" opacity=".9"/><path d="M24 5.5a11.5 11.5 0 0 1 0 19 11.5 11.5 0 0 1 0-19Z" fill="#ff5f00"/></svg>`,
  },
  equinox: {
    id: 'equinox', name: 'Equinox', cls: 'brand-equinox', tagline: 'EQUILIBRIUM INCARNATE', network: 'BLACK / WHITE', prefix: '4888',
    chip: CHIP_WHITE_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><circle cx="24" cy="15" r="11.5" fill="#ffffff" stroke="#000000" stroke-width="2"/><circle cx="24" cy="15" r="7.5" fill="#000000"/><circle cx="24" cy="15" r="3" fill="#ffffff"/></svg>`,
  },
  bank_of_goonity: {
    id: 'bank_of_goonity', name: 'Bank of Goonity', cls: 'brand-goonity', tagline: 'CHARTERED TREASURY', network: 'GOONITY', prefix: '4217',
    chip: CHIP_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><path d="M24 3l16 6v8c0 6-6.8 9.6-16 11C14.8 26.6 8 23 8 17V9l16-6Z" fill="#8b1e3f" stroke="#f0c75e" stroke-width="1.8"/><path d="M16 14h16M18 14v7M24 14v7M30 14v7" stroke="#f0c75e" stroke-width="1.8"/></svg>`,
  },
  orb_express: {
    id: 'orb_express', name: 'Orb Express', cls: 'brand-orb-express', tagline: 'PLATINUM NETWORK', network: 'ORBEX', prefix: '3782',
    chip: CHIP_WHITE_SVG,
    emblem: `<svg viewBox="0 0 48 30" class="bc-emblem" aria-hidden="true"><polygon points="24,2 44,15 24,28 4,15" fill="#0d9488" stroke="#ccfbf1" stroke-width="1.6"/><circle cx="24" cy="15" r="5" fill="#ffffff"/></svg>`,
  },
};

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
  revealed: new Set(),
  flipped: new Set(),
  openDrawer: null,   // { cardId, mode: 'topup'|'withdraw'|'pay'|'transfer' }
  draftType: 'gift',
  draftBrand: 'frixion_bank',
};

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
      <span>Too many payments were declined. Shop purchases, games, Casino bets, earning Orbs, and DMs are locked until you add a valid funded payment method (70%–90% recovery drain applies).</span>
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
  toast(`Account bricked: you cannot ${label} until you add a valid payment method in Settings > Payment Methods.`, 'error');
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

async function loadBankSummary(quiet = false) {
  if (!myUid) return null;
  state.loading = true;
  try {
    const r = await bankCall('summary');
    state.loaded = true;
    state.cards = Array.isArray(r.cards) ? r.cards : [];
    state.savedMethods = Array.isArray(r.savedMethods) ? r.savedMethods : [];
    state.defaultMethodId = r.defaultMethodId || null;
    state.bricked = !!r.bricked;
    state.brickedAt = r.brickedAt || null;
    state.declines = Number(r.declines) || 0;
    state.creditLimitMax = Number(r.creditLimitMax) || 10000;
    state.history = Array.isArray(r.history) ? r.history : [];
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
  if (bv && !bv.classList.contains('hidden')) renderBankView();
  const pp = $('pane-payments');
  if (pp && !pp.classList.contains('hidden')) renderPaymentSettingsContent();
  if (typeof renderSelfPanel === 'function') renderSelfPanel();
}

function bankSyncOnLogin() {
  state.loaded = false;
  syncBrickedBanner();
  setTimeout(() => { if (myUid) loadBankSummary(true); }, 350);
}

function bankResetOnLogout() {
  state.loaded = false;
  state.cards = [];
  state.savedMethods = [];
  state.defaultMethodId = null;
  state.bricked = false;
  state.brickedAt = null;
  state.declines = 0;
  state.history = [];
  state.revealed.clear();
  state.flipped.clear();
  state.openDrawer = null;
  syncBrickedBanner();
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
  if (tab) state.tab = tab;
  if (!state.loaded && !state.loading) loadBankSummary(true);
  renderBankView();
}

// ---------- Realistic 3D Flippable Card Component ----------
function cardVisualHTML(c, opts = {}) {
  const b = BANK_BRANDS[c.brand] || BANK_BRANDS.frixion_bank;
  const rev = !!opts.revealed;
  const flip = !!opts.flipped;
  const numStr = rev ? fullPan(c.number || '') : maskPan(c.number || '');
  const bin4 = cleanDigits(c.number || '').slice(0, 4) || b.prefix;
  const cvvStr = (opts.showCvvWhenFlipped && flip) || rev ? (c.cvv || '•••') : '•••';
  const balLine = c.type === 'credit'
    ? `Avail ${fmt(c.avail)} · Owed ${fmt(c.owed)}`
    : `${fmt(c.avail)} Orbs`;
  return `<div class="bank-card-scene${opts.compact ? ' is-compact' : ''}">
    <div class="bank-card ${b.cls}${flip ? ' is-flipped' : ''}" data-card-face="${e(c.id || 'preview')}">
      <div class="bc-face bc-front">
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
          <div class="bc-live-bal">${e(balLine)}</div>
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
      </div>
      <div class="bc-face bc-back">
        <div class="bc-fineprint">ISSUED BY ${e(b.name.toUpperCase())} · ELECTRONIC USE ONLY · AUTHORIZED BY 16-DIGIT NUMBER AND CVV</div>
        <div class="bc-magstripe"></div>
        <div class="bc-sig-row">
          <div class="bc-sig-strip"><span>AUTHORIZED SIGNATURE · VOID IF ALTERED</span></div>
          <div class="bc-cvv-box"><span>CVV</span><b>${e(cvvStr)}</b></div>
        </div>
        <div class="bc-legal">
          <div>${c.type === 'credit' ? 'Credit subject to +5% compounded daily interest per real-life day on unpaid balances.' : c.type === 'gift' ? 'Redeemable once in Frixion Bank or usable directly at any checkout with number + CVV.' : 'Connected to Frixion Clearing House. Anyone with number and security code may charge this card.'}</div>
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
  if (c.type !== 'credit') return '';
  if (!(c.owed > 0)) return '<span class="bc-int-ok">0% owed · +5%/day interest applies when carrying a balance</span>';
  const msLeft = c.nextInterestAt ? Math.max(0, c.nextInterestAt - Date.now()) : 0;
  const hrs = Math.floor(msLeft / 3600000);
  const mins = Math.floor((msLeft % 3600000) / 60000);
  const nextDaily = Math.ceil(c.owed * 0.05);
  return `<span class="bc-int-warn">Owed: <b>${fmtExact(c.owed)}</b> / ${fmtExact(c.limit)} · +5%/day (+${fmtExact(nextDaily)} in ${hrs}h ${mins}m)</span>`;
}

function renderCardDrawerHTML(c) {
  if (!state.openDrawer || state.openDrawer.cardId !== c.id) return '';
  const mode = state.openDrawer.mode;
  if (mode === 'topup') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Load Funds onto ${e(c.brandName)} •••• ${e(c.number.slice(-4))}</div>
      <div class="bc-drawer-row">
        <input type="number" id="bcd-amount" class="fld-input" min="1" placeholder="Amount in Orbs (e.g. 1000)">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Load</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  if (mode === 'withdraw') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Move Orbs back to Main Frixion Bank Debit Card</div>
      <div class="bc-drawer-row">
        <input type="number" id="bcd-amount" class="fld-input" min="1" max="${Math.floor(Number(c.balance) || 0)}" value="${Math.floor(Number(c.balance) || 0)}" placeholder="Amount">
        <button type="button" class="btn-accent-inline" id="bcd-submit">Move to Main</button>
        <button type="button" class="btn-secondary slim" id="bcd-close">Cancel</button>
      </div>
    </div>`;
  }
  if (mode === 'pay') {
    return `<div class="bc-drawer" data-drawer="${e(c.id)}">
      <div class="bc-drawer-title">Pay Credit Balance (Owed: ${fmtExact(c.owed)})</div>
      <div class="bc-drawer-row">
        <input type="number" id="bcd-amount" class="fld-input" min="1" max="${Math.ceil(Number(c.owed) || 0)}" value="${Math.ceil(Number(c.owed) || 0)}" placeholder="Amount">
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

function wireCardDrawer(c) {
  const box = document.querySelector(`.bc-drawer[data-drawer="${c.id}"]`);
  if (!box) return;
  const mode = state.openDrawer && state.openDrawer.mode;
  $('bcd-close').onclick = () => { state.openDrawer = null; renderBankView(); };
  if (mode === 'topup') {
    $('bcd-submit').onclick = async () => {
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
    };
  } else if (mode === 'withdraw') {
    $('bcd-submit').onclick = async () => {
      const amount = parseInt($('bcd-amount').value, 10);
      if (!Number.isInteger(amount) || amount < 1) { toast('Enter a valid amount.'); return; }
      try {
        await bankCall('withdraw', { targetCardId: c.id, amount });
        toast(`Moved ${fmtExact(amount)} back to your Main Debit Card.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Withdrawal failed.', 'error'); }
    };
  } else if (mode === 'pay') {
    const runPay = async amtVal => {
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
    };
    $('bcd-submit').onclick = () => runPay($('bcd-amount').value);
    if ($('bcd-payfull')) $('bcd-payfull').onclick = () => runPay('full');
  } else if (mode === 'transfer') {
    $('bcd-submit').onclick = async () => {
      const to = ($('bcd-to').value || '').trim();
      if (!to) { toast('Enter a username.'); return; }
      try {
        await bankCall('transfer', { targetCardId: c.id, to });
        toast(`Transferred card •••• ${c.number.slice(-4)} to ${to}.`);
        state.openDrawer = null;
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Transfer failed.', 'error'); }
    };
  }
}

function cardPanelHTML(c) {
  const rev = state.revealed.has(c.id);
  const flip = state.flipped.has(c.id);
  const isDefault = state.defaultMethodId === c.id;
  const sub = c.isMain
    ? 'Your original Orbs balance. Undeletable primary debit card.'
    : c.type === 'credit'
      ? renderInterestNote(c)
      : c.type === 'gift'
        ? `Gift balance: <b>${fmtExact(c.balance)}</b>`
        : `Debit balance: <b>${fmtExact(c.balance)}</b>`;
  return `<div class="bank-card-item${c.isMain ? ' is-main-item' : ''}" data-card-item="${e(c.id)}">
    ${cardVisualHTML(c, { revealed: rev, flipped: flip, showCvvWhenFlipped: true })}
    <div class="bci-meta">
      <div class="bci-sub">${sub}</div>
      <div class="bci-badges">
        ${isDefault ? '<span class="bci-badge is-def">Default Auto-Pay</span>' : ''}
        ${c.isMain ? '<span class="bci-badge is-lock">Undeletable</span>' : ''}
      </div>
    </div>
    <div class="bci-actions">
      <button type="button" class="btn-secondary slim" data-bc-flip="${e(c.id)}">${flip ? 'Front' : 'Flip'}</button>
      <button type="button" class="btn-secondary slim" data-bc-rev="${e(c.id)}">${rev ? 'Hide' : 'Reveal'}</button>
      <button type="button" class="btn-secondary slim" data-bc-copy="${e(c.id)}">Copy Info</button>
      ${isDefault ? '' : `<button type="button" class="btn-secondary slim" data-bc-def="${e(c.id)}">Set Auto-Pay</button>`}
      ${!c.isMain && c.type === 'debit' ? `<button type="button" class="btn-secondary slim" data-bc-mode="topup" data-bc-id="${e(c.id)}">Load Orbs</button>` : ''}
      ${!c.isMain && (c.type === 'debit' || c.type === 'gift') && c.balance > 0 ? `<button type="button" class="btn-secondary slim" data-bc-mode="withdraw" data-bc-id="${e(c.id)}">To Main</button>` : ''}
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
  const brickNotice = isAccountBricked()
    ? `<div class="bank-alert-danger"><b>Account Bricked (${state.declines} declined payments)</b> — Go to the <b>Payment Methods</b> tab or <b>Settings &gt; Payment Methods</b> and add a valid funded card (70%–90% balance recovery applies) to restore your account.</div>`
    : state.declines > 0
      ? `<div class="bank-alert-warn">Declined payment strikes: <b>${state.declines}</b> (accounts get bricked at 30–40+ declined charges until a valid payment method is added).</div>`
      : '';
  wrap.innerHTML = `${brickNotice}
    ${main ? `<div class="bank-sec-title">Main Frixion Bank Account (Primary Orbs Balance)</div><div class="bank-main-wrap">${cardPanelHTML(main)}</div>` : '<div class="bank-empty">Loading your Frixion Bank account…</div>'}
    <div class="bank-sec-title">Issued Debit, Credit &amp; Gift Cards (${others.length})</div>
    ${others.length ? `<div class="bank-cards-grid">${others.map(cardPanelHTML).join('')}</div>`
      : '<div class="bank-empty">No extra cards yet. Switch to <b>Create Card</b> to mint a Gift Card, Debit Card, or Credit Card from any of the 6 brands.</div>'}`;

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
      try { await navigator.clipboard.writeText(txt); toast('Copied card number & CVV!'); }
      catch (err) { toast(`Number: ${fullPan(c.number)} · CVV: ${c.cvv}`); }
    };
  });
  wrap.querySelectorAll('[data-bc-def]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.bcDef;
      try {
        await bankCall('add_method', { cardId: id, setDefault: true });
        toast('Updated default Auto-Pay card.');
        await loadBankSummary(true);
      } catch (err) { toast(err.message || 'Could not set Auto-Pay.', 'error'); }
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
      const runDel = async () => {
        try {
          const r = await bankCall('delete', { targetCardId: c.id });
          toast(r.refunded ? `Deleted card and returned ${fmtExact(r.refunded)} to Main.` : 'Card deleted.');
          await loadBankSummary(true);
        } catch (err) { toast(err.message || 'Could not delete card.', 'error'); }
      };
      if (typeof confirmAction === 'function') {
        confirmAction({ title: 'Delete Card', body: `Close ${c.brandName} •••• ${c.number.slice(-4)}? Any leftover Debit/Gift balance returns to your Main Debit Card.`, confirmLabel: 'Delete Card', danger: true, onConfirm: runDel });
      } else runDel();
    };
  });
  if (state.openDrawer) {
    const active = state.cards.find(x => x.id === state.openDrawer.cardId);
    if (active) wireCardDrawer(active);
  }
}

function renderBankCreateTab(wrap) {
  const b = BANK_BRANDS[state.draftBrand] || BANK_BRANDS.frixion_bank;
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
    limit: t === 'credit' ? 10000 : 0,
    owed: 0,
    avail: t === 'credit' ? 10000 : 2500,
  };
  const brandBtns = Object.values(BANK_BRANDS).map(br =>
    `<button type="button" class="bank-brand-pick${br.id === state.draftBrand ? ' on' : ''}" data-pick-brand="${e(br.id)}">${br.emblem}<span>${e(br.name)}</span></button>`
  ).join('');
  wrap.innerHTML = `<div class="bank-create-grid">
    <div class="bank-create-preview">
      <div class="bank-sec-title">Live Card Preview</div>
      ${cardVisualHTML(previewCard, { revealed: true, flipped: state.flipped.has('draft_preview'), showCvvWhenFlipped: true })}
      <div class="bcp-actions">
        <button type="button" class="btn-secondary slim" id="bc-draft-flip">${state.flipped.has('draft_preview') ? 'Show Front' : 'Flip Back (Preview CVV)'}</button>
      </div>
      <div class="bank-note-box">
        ${t === 'gift' ? 'Gift cards are prepaid cards you can copy & share, transfer, spend directly with card number + CVV, or redeem back into Orbs.' : t === 'credit' ? 'Credit cards let you spend up to your credit limit. Any unpaid balance grows <b>+5% per real-life day</b> until paid off.' : 'Debit cards hold a separate Orb balance funded from your Main Debit Card or another payment method.'}
      </div>
    </div>
    <div class="bank-create-form">
      <div class="bank-sec-title">1. Card Type</div>
      <div class="bank-type-pills">
        <button type="button" class="bank-type-pill${t === 'gift' ? ' on' : ''}" data-pick-type="gift">Gift Card</button>
        <button type="button" class="bank-type-pill${t === 'debit' ? ' on' : ''}" data-pick-type="debit">Debit Card</button>
        <button type="button" class="bank-type-pill${t === 'credit' ? ' on' : ''}" data-pick-type="credit">Credit Card</button>
      </div>
      <div class="bank-sec-title">2. Brand (6 Official Issuers)</div>
      <div class="bank-brand-grid">${brandBtns}</div>
      ${t === 'credit'
        ? `<div class="field"><label for="bc-create-limit">Credit Limit (500 to ${state.creditLimitMax.toLocaleString()} Orbs)</label><input type="number" id="bc-create-limit" min="500" max="${state.creditLimitMax}" value="${Math.min(5000, state.creditLimitMax)}"></div>`
        : `<div class="field"><label for="bc-create-amount">${t === 'gift' ? 'Gift Amount (min 10 Orbs)' : 'Opening Deposit (0+ Orbs)'}</label><input type="number" id="bc-create-amount" min="${t === 'gift' ? 10 : 0}" value="${t === 'gift' ? 500 : 1000}"></div>`}
      <div class="field"><label for="bc-create-note">Label / Memo (optional)</label><input type="text" id="bc-create-note" maxlength="60" placeholder="${t === 'gift' ? 'e.g. Birthday Gift' : 'e.g. Shopping Card'}"></div>
      <button type="button" class="btn-accent-inline" id="bc-issue-btn">Issue ${e(b.name)} ${t === 'gift' ? 'Gift Card' : t === 'credit' ? 'Credit Card' : 'Debit Card'}</button>
    </div>
  </div>`;

  wrap.querySelectorAll('[data-pick-type]').forEach(el => { el.onclick = () => { state.draftType = el.dataset.pickType; renderBankView(); }; });
  wrap.querySelectorAll('[data-pick-brand]').forEach(el => { el.onclick = () => { state.draftBrand = el.dataset.pickBrand; renderBankView(); }; });
  $('bc-draft-flip').onclick = () => {
    if (state.flipped.has('draft_preview')) state.flipped.delete('draft_preview'); else state.flipped.add('draft_preview');
    if (typeof eggFindOnce === 'function') eggFindOnce('plastic');
    renderBankView();
  };
  $('bc-issue-btn').onclick = async () => {
    if (!bankGuardAction('issue cards')) return;
    const note = ($('bc-create-note').value || '').trim();
    const payload = { type: state.draftType, brand: state.draftBrand, note };
    let chargeAmt = 0;
    if (state.draftType === 'credit') {
      payload.limit = parseInt($('bc-create-limit').value, 10);
    } else {
      payload.amount = parseInt($('bc-create-amount').value, 10) || 0;
      chargeAmt = payload.amount;
    }
    const btn = $('bc-issue-btn');
    btn.disabled = true;
    try {
      const res = chargeAmt > 0
        ? await bankWithPayment(`Issue ${b.name} ${state.draftType}`, chargeAmt, pay => bankCall('create', { ...payload, ...pay }))
        : await bankCall('create', payload);
      if (state.draftType === 'gift' && typeof eggFindOnce === 'function') eggFindOnce('giftcard');
      toast(`Issued ${b.name} •••• ${res.card.number.slice(-4)}!`);
      state.tab = 'cards';
      state.revealed.add(res.card.id);
      await loadBankSummary(true);
    } catch (err) {
      if (!err.cancelled) toast(err.message || 'Could not create card.', 'error');
    } finally { btn.disabled = false; }
  };
}

function renderBankRedeemTab(wrap) {
  wrap.innerHTML = `<div class="bank-redeem-box">
    <div class="bank-sec-title">Redeem a Frixion Gift Card</div>
    <p class="bank-subcopy">Enter the 16-digit Gift Card number and 3-digit CVV security code (from any of the 6 brands) to deposit its balance directly onto your Main Frixion Bank Debit Card.</p>
    <div class="field"><label for="bgc-number">16-Digit Card Number</label><input type="text" id="bgc-number" maxlength="19" placeholder="4097 0000 0000 0000" autocomplete="off"></div>
    <div class="field"><label for="bgc-cvv">3-Digit Security Code (CVV)</label><input type="text" id="bgc-cvv" maxlength="3" placeholder="123" autocomplete="off"></div>
    <button type="button" class="btn-accent-inline" id="bgc-redeem-btn">Redeem Gift Card</button>
    <div class="auth-error" id="bgc-error"></div>
  </div>`;
  const numIn = $('bgc-number');
  numIn.addEventListener('input', () => { numIn.value = formatPanInput(numIn.value); });
  $('bgc-redeem-btn').onclick = async () => {
    if (!bankGuardAction('redeem gift cards')) return;
    const number = cleanDigits(numIn.value), cvv = cleanCvv($('bgc-cvv').value), errEl = $('bgc-error');
    errEl.textContent = '';
    try {
      const res = await bankCall('redeem_gift', { number, cvv });
      toast(`Redeemed ${fmtExact(res.redeemed)} from ${res.brandName}!`);
      numIn.value = ''; $('bgc-cvv').value = '';
      await loadBankSummary(true);
    } catch (err) {
      errEl.textContent = err.message || 'Could not redeem gift card.';
    }
  };
}

function renderPaymentsSharedHTML(idPrefix) {
  const def = state.savedMethods.find(m => m.id === state.defaultMethodId);
  const brickBox = isAccountBricked()
    ? `<div class="bank-alert-danger"><b>ACCOUNT BRICKED</b> — Your account is locked after ${state.declines} declined charges. Add a valid funded card below to unlock your account. Frixion will drain <b>70%–90%</b> of that card's available Orbs as recovery.</div>`
    : `<div class="bank-alert-neutral">Auto-Pay status: ${def ? `<b>ON</b> — charging <b>${e(def.brandName)} •••• ${e(def.last4)}</b> (${fmt(def.avail)} avail) automatically without retyping.` : '<b>OFF</b> — Frixion will ask for a card number and CVV whenever you buy or bet.'} ${state.declines ? `· Declines on record: <b>${state.declines}</b>` : ''}</div>`;
  const rows = state.savedMethods.length
    ? state.savedMethods.map(m => {
      const isDef = m.id === state.defaultMethodId;
      return `<div class="pm-row${isDef ? ' is-def' : ''}">
        <div class="pm-info">
          <div class="pm-title">${e(m.brandName)} •••• ${e(m.last4)} <span class="bci-badge">${cardTypeLabel(m)}</span>${isDef ? '<span class="bci-badge is-def">Default Auto-Pay</span>' : ''}</div>
          <div class="pm-sub">Holder: ${e(m.holderName)} · Exp ${e(m.exp)} · Available: ${fmt(m.avail)} Orbs</div>
        </div>
        <div class="pm-btns">
          ${isDef ? `<button type="button" class="btn-secondary slim" data-pm-clear="${e(idPrefix)}">Turn Off Auto-Pay</button>`
            : `<button type="button" class="btn-accent-inline slim" data-pm-def="${e(m.id)}">Use for Auto-Pay</button>`}
          ${m.isMain && m.own ? '' : `<button type="button" class="btn-danger slim" data-pm-rm="${e(m.id)}">Remove</button>`}
        </div>
      </div>`;
    }).join('')
    : '<div class="bank-empty">No saved payment methods.</div>';
  return `${brickBox}
    <div class="bank-sec-title">Saved Payment Methods</div>
    <div class="pm-list">${rows}</div>
    <div class="pm-add-box">
      <div class="bank-sec-title">${isAccountBricked() ? 'Unlock Account — Add Funded Card (Drains 70%–90%)' : 'Add Any Card as Payment Method'}</div>
      <p class="bank-subcopy">Enter any valid 16-digit Frixion Bank, Vanilla Gift, Master Bait, Equinox, Bank of Goonity, or Orb Express card + CVV (even someone else's card if you have the details).</p>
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
      errEl.textContent = '';
      addBtn.disabled = true;
      try {
        const res = await bankCall('add_method', { number, cvv, setDefault: true });
        numEl.value = ''; $(`${idPrefix}-cvv`).value = '';
        if (res.unbricked) {
          state.bricked = false;
          if (typeof myProfile !== 'undefined' && myProfile) myProfile.bankBricked = false;
          syncBrickedBanner();
          toast(`Account unlocked! Frixion drained ${fmtExact(res.drained)} (${res.drainPct}%) from ${res.brandName} •••• ${res.last4}.`);
        } else {
          toast(`Added ${res.brandName} •••• ${res.last4} as Auto-Pay!`);
        }
        await loadBankSummary(true);
      } catch (err) {
        errEl.textContent = err.message || 'Card declined.';
      } finally { addBtn.disabled = false; }
    };
  }
}

function renderBankPaymentsTab(wrap) {
  const histHTML = state.history.length
    ? state.history.map(h => `<div class="bh-row${h.ok === false ? ' is-dec' : ''}">
        <div class="bh-title">${e(h.title)}</div>
        <div class="bh-right">
          ${h.amount ? `<span class="bh-amt ${h.amount > 0 ? 'pos' : 'neg'}">${h.amount > 0 ? '+' : ''}${fmt(h.amount)}</span>` : '<span class="bh-amt neg">DECLINED</span>'}
          <span class="bh-time">${new Date(h.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
        </div>
      </div>`).join('')
    : '<div class="bank-empty">No recent bank activity yet.</div>';
  wrap.innerHTML = renderPaymentsSharedHTML('bp') + `<div class="bank-sec-title" style="margin-top:18px;">Recent Bank Activity</div><div class="bh-list">${histHTML}</div>`;
  wirePaymentsShared(wrap, 'bp');
}

function renderBankView() {
  const root = $('bank-root');
  if (!root) return;
  const inf = typeof hasInfiniteOrbs === 'function' && hasInfiniteOrbs(myProfile);
  const bal = myProfile ? (inf ? Infinity : Math.max(0, Number(myProfile.orbs) || 0)) : 0;
  root.innerHTML = `<div class="bank-wrap">
    <div class="bank-hero">
      <div class="bank-hero-left">
        <div class="bank-kicker">Frixion Clearing House</div>
        <h2>Frixion Bank</h2>
        <div class="bank-hero-sub">Official Debit Cards, +5%/day Credit Cards &amp; 6-Brand Gift Cards</div>
      </div>
      <div class="bank-hero-right">
        <span class="orb-chip bank-orb-chip"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="9" fill="currentColor"/><circle cx="9" cy="9" r="2.6" fill="#fff" opacity=".55"/></svg><span id="bank-main-bal">${fmt(bal)}</span></span>
      </div>
    </div>
    <div class="bank-tabs">
      <button type="button" class="bank-tab${state.tab === 'cards' ? ' on' : ''}" data-btab="cards">My Cards</button>
      <button type="button" class="bank-tab${state.tab === 'create' ? ' on' : ''}" data-btab="create">Create Card</button>
      <button type="button" class="bank-tab${state.tab === 'redeem' ? ' on' : ''}" data-btab="redeem">Redeem Gift Card</button>
      <button type="button" class="bank-tab${state.tab === 'payments' ? ' on' : ''}" data-btab="payments">Payment Methods</button>
    </div>
    <div id="bank-tab-body"></div>
  </div>`;
  root.querySelectorAll('[data-btab]').forEach(b => {
    b.onclick = () => { state.tab = b.dataset.btab; renderBankView(); };
  });
  const body = $('bank-tab-body');
  if (state.tab === 'cards') renderBankCardsTab(body);
  else if (state.tab === 'create') renderBankCreateTab(body);
  else if (state.tab === 'redeem') renderBankRedeemTab(body);
  else renderBankPaymentsTab(body);
}

function renderPaymentSettingsContent() {
  const root = $('payment-settings-root');
  if (!root) return;
  root.innerHTML = renderPaymentsSharedHTML('ps') + `<div class="ps-foot"><button type="button" class="btn-secondary slim" id="ps-open-bank">Open Frixion Bank →</button></div>`;
  wirePaymentsShared(root, 'ps');
  const ob = $('ps-open-bank');
  if (ob) ob.onclick = () => {
    if (typeof closeModal === 'function') closeModal('settings-modal');
    if (typeof goHomePage === 'function') goHomePage('bank');
  };
}

function renderPaymentSettings() {
  if (!state.loaded && !state.loading) loadBankSummary(true);
  renderPaymentSettingsContent();
}

// ---------- Manual Checkout Prompt (when Auto-Pay default is OFF) ----------
function openCardCheckoutModal(label, amount, callFn) {
  return new Promise((resolve, reject) => {
    const modal = $('card-pay-modal');
    if (!modal) { reject(new Error('No payment method on file.')); return; }
    $('cpay-title').textContent = label || 'Pay with Card';
    $('cpay-sub').textContent = amount > 0
      ? `Total: ${fmtExact(amount)}. Select a saved card or enter any 16-digit card number and 3-digit CVV.`
      : 'Select a saved card or enter a card to authorize.';
    $('cpay-num').value = '';
    $('cpay-cvv').value = '';
    $('cpay-save').checked = true;
    $('cpay-err').textContent = '';

    const qp = $('cpay-quick');
    if (qp) {
      qp.innerHTML = state.savedMethods.length
        ? `<div class="cpay-qlabel">Saved cards</div>` + state.savedMethods.map(m =>
            `<button type="button" class="btn-secondary slim" data-cpay-id="${e(m.id)}">${e(m.brandName)} •••• ${e(m.last4)} (${fmt(m.avail)})</button>`
          ).join('')
        : '';
      qp.querySelectorAll('[data-cpay-id]').forEach(b => {
        b.onclick = async () => {
          $('cpay-err').textContent = '';
          b.disabled = true;
          try {
            const res = await callFn({ cardId: b.dataset.cpayId });
            cleanup();
            resolve(res);
          } catch (err) {
            b.disabled = false;
            $('cpay-err').textContent = err.message || 'Card declined.';
            if (err.bricked && !realOwnerClient()) { cleanup(); reject(err); }
          }
        };
      });
    }

    const numEl = $('cpay-num');
    numEl.oninput = () => { numEl.value = formatPanInput(numEl.value); };
    const closeBtn = modal.querySelector('[data-close="card-pay-modal"]');
    const cancelBtn = $('cpay-cancel');
    const submitBtn = $('cpay-submit');
    const cleanup = () => {
      modal.classList.add('hidden');
      if (closeBtn) closeBtn.onclick = null;
      if (cancelBtn) cancelBtn.onclick = null;
      if (submitBtn) submitBtn.onclick = null;
    };
    const cancel = () => { cleanup(); reject(Object.assign(new Error('Payment cancelled.'), { cancelled: true })); };
    if (closeBtn) closeBtn.onclick = cancel;
    if (cancelBtn) cancelBtn.onclick = cancel;
    submitBtn.onclick = async () => {
      const number = cleanDigits(numEl.value), cvv = cleanCvv($('cpay-cvv').value);
      $('cpay-err').textContent = '';
      submitBtn.disabled = true;
      try {
        const res = await callFn({ card: { number, cvv } });
        if ($('cpay-save').checked && /^\d{16}$/.test(number) && /^\d{3}$/.test(cvv)) {
          bankCall('add_method', { number, cvv, setDefault: true }).then(() => loadBankSummary(true)).catch(() => {});
        }
        cleanup();
        resolve(res);
      } catch (err) {
        submitBtn.disabled = false;
        $('cpay-err').textContent = err.message || 'Card declined.';
        if (err.bricked && !realOwnerClient()) { cleanup(); reject(err); }
      }
    };
    modal.classList.remove('hidden');
  });
}

async function bankWithPayment(label, amount, callFn) {
  if (!bankGuardAction(label ? label.toLowerCase() : 'pay')) {
    throw Object.assign(new Error('Account bricked.'), { bricked: true, cancelled: true });
  }
  try {
    return await callFn({});
  } catch (err) {
    if (err && err.needCard) {
      if (!state.loaded) await loadBankSummary(true);
      return await openCardCheckoutModal(label, amount, callFn);
    }
    throw err;
  }
}

window.openBank = openBank;
window.bankSyncOnLogin = bankSyncOnLogin;
window.bankResetOnLogout = bankResetOnLogout;
window.bankProfileChanged = bankProfileChanged;
window.renderPaymentSettings = renderPaymentSettings;
window.bankWithPayment = bankWithPayment;
window.bankHandleApiError = bankHandleApiError;
window.isAccountBricked = isAccountBricked;
window.bankGuardAction = bankGuardAction;
})();
