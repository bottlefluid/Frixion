// ============================================================
// FRIXION HACKER CONSOLES, FBI, COURT, JAIL, WANTED, PROFILE VISIBILITY (#116)
// & BANK SECURITY UPGRADES (#117)
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
const fmt = n => (Number(n) === Infinity ? '∞' : typeof fmtOrbs === 'function' ? fmtOrbs(Number(n) || 0) : (Number(n) || 0).toLocaleString());

const FBI_ICON_SVG = `<svg class="fbi-seal-svg" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
  <path d="M24 3L7 10v13c0 11.2 7.2 19.6 17 22 9.8-2.4 17-10.8 17-22V10L24 3z" fill="#172554" stroke="#f59e0b" stroke-width="2.4"/>
  <path d="M24 7.5L11 13v9.8c0 8.5 5.4 15.1 13 17.2 7.6-2.1 13-8.7 13-17.2V13L24 7.5z" fill="#1e3a8a" stroke="#fbbf24" stroke-width="1"/>
  <circle cx="24" cy="18" r="5" fill="#fbbf24" opacity=".92"/>
  <path d="M16 30h16l-2 4H18l-2-4z" fill="#fbbf24"/>
  <text x="24" y="20.2" text-anchor="middle" font-size="6.4" font-weight="800" fill="#172554" font-family="sans-serif">FBI</text>
</svg>`;
window.FBI_ICON_SVG = FBI_ICON_SVG;

const CONSOLE_META = {
  1: { tier: 1, name: 'Greedy Noobz Hacks', cost: 50000, eggs: '25 Easter Eggs', cap: '125,000 / day', tries: '10 per card', cd: '5m cashout CD', cls: 'hack-skin-t1' },
  2: { tier: 2, name: 'Card Overrider Plus+', cost: 100000, eggs: '50 Easter Eggs', cap: '500,000 / 12h', tries: '25 per card', cd: 'No cashout CD', cls: 'hack-skin-t2' },
  3: { tier: 3, name: 'OV3RC0NTROL Console', cost: 1000000, eggs: 'All Easter Eggs', cap: 'No cap', tries: 'Unlimited', cd: 'Untraceable + Instant', cls: 'hack-skin-t3' },
};

const PROT_ITEMS = [
  { key: 'cvvRotator', name: 'Dynamic CVV Rotator', tag: 'PASSIVE · PERMANENT', cost: 35000, desc: 'Automatically scrambles your cards\' 3-digit CVVs every 6 hours so leaked details expire.' },
  { key: 'honeypot', name: 'Honeypot Decoy Card', tag: 'TRAP · MAX 2 HELD', cost: 15000, desc: 'Plants a fake Ghost Card in front of your real cards. Cracking it pays 0 Orbs and alerts FBI (+1 Wanted Star).' },
  { key: 'hw2fa', name: 'Hardware 2FA Key', tag: 'PASSIVE · PERMANENT', cost: 75000, desc: 'Upgrades 2FA security on your cards (even forces Tier 3 to play a quick check) and cuts max attempts by 30%.' },
  { key: 'tripwire', name: 'Auto-Freeze Tripwire', tag: '7 DAYS OR 1 TRIGGER', cost: 10000, desc: 'If one hit drains over 25% of your card balance, freezes the card for 12 hours and sends a 1-click Replace alert.' },
  { key: 'insurance', name: 'FBI Fraud Insurance Plus+', tag: '14-DAY PASS', cost: 25000, desc: 'Raises Bank refund limit from 250K to 750K Orbs, waives card replacement fees, and auto-tips FBI if caught within 24h.' },
  { key: 'vpnPing', name: 'VPN Masking Ping', tag: 'SINGLE-USE INTEL', cost: 20000, desc: 'After a hack, pings the attacker\'s unlaundered trail to reveal a blurred username hint (e.g. K***r99) to snitch.' },
];

const st = {
  data: null,
  loading: false,
  winOpen: false,
  tab: 'market',     // 'market' | 'console' | 'launder' | 'privacy'
  activeTier: 1,
  scanResult: null,
  session: null,     // { ...from server, twoFaOk, crackOk, crackedCard, maxSteal, honeypot }
  pollTimer: null,
  clickQueue: 0,
  clickFlushTimer: null,
  escapeBusy: false,
};

async function hackCall(action, body = {}) {
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) { return 'UTC'; } })();
  if (typeof orbsCall === 'function') {
    return await orbsCall('hack', { action, tz, ...body });
  }
  const u = typeof auth !== 'undefined' && auth.currentUser;
  if (!u) throw new Error('Sign in first.');
  const token = await u.getIdToken();
  const base = typeof ADMIN_API === 'string' ? ADMIN_API : '/api/admin';
  const r = await fetch(`${base}/hack`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token, action, tz, ...body }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.error || `Request failed (${r.status})`);
    err.status = r.status;
    Object.assign(err, j);
    throw err;
  }
  return j;
}

async function hackPayCall(action, body, meta) {
  if (typeof window.bankWithPayment === 'function') {
    const label = (meta && meta.title) ? meta.title : 'Payment';
    const amt = Number(meta && meta.amount) || 0;
    return await window.bankWithPayment(label, amt, extra => hackCall(action, { ...body, ...extra }));
  }
  return await hackCall(action, body);
}

function fmtLeft(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ${min % 60}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

// ---------- JAIL ENFORCEMENT & BARRED WINDOW ----------
window.isJailedClient = function () {
  return !!(st.data && st.data.jail && st.data.jail.active && Number(st.data.jail.until) > Date.now());
};

window.jailShopOwns = function (id) {
  return !!(st.data && st.data.jailShop && st.data.jailShop.owned && st.data.jailShop.owned[id]);
};

window.jailGuardNav = function (featureLabel = 'use that') {
  if (!window.isJailedClient()) return true;
  const lbl = String(featureLabel).toLowerCase();
  if ((lbl.includes('shop') || lbl.includes('codes')) && window.jailShopOwns('shopCodes')) return true;
  if (lbl.includes('games') && window.jailShopOwns('gamesFriends')) return true;
  if (lbl.includes('server') && window.jailShopOwns('chatterbox')) return true;
  const j = st.data.jail;
  const left = fmtLeft(Number(j.until) - Date.now());
  if (typeof toast === 'function') {
    toast(`Locked in Solitary (${left} left): cannot ${featureLabel}. Chat in DMs, pay bail, or break the window.`, 'error');
  }
  return false;
};

let flashWhiteApplied = false;
function applyForcedWhite() {
  document.body.classList.remove('theme-ash', 'theme-onyx');
  document.body.classList.add('theme-light');
  document.body.dataset.theme = 'light';
  document.documentElement.style.colorScheme = 'light';
  if (typeof applyShopTheme === 'function') applyShopTheme(null);
  document.body.classList.remove('shop-theme-active');
}
function restoreOwnTheme() {
  if (typeof myProfile !== 'undefined' && myProfile && typeof applyTheme === 'function') {
    applyTheme(myProfile.theme || 'dark');
    if (typeof applyShopTheme === 'function') applyShopTheme(myProfile.equippedTheme || null);
    if (typeof renderSelfPanel === 'function') renderSelfPanel();
  }
}
function syncFlashbangUi() {
  const until = Number(st.data && st.data.flashbangUntil) || 0;
  const active = until > Date.now() && !window.isJailedClient();
  document.body.classList.toggle('is-flashbang', active);
  if (active) {
    applyForcedWhite();
    flashWhiteApplied = true;
  } else if (flashWhiteApplied) {
    flashWhiteApplied = false;
    if (!window.isJailedClient()) restoreOwnTheme();
  }
}
function syncJailUiState() {
  const jailed = window.isJailedClient();
  const wasJailed = document.body.classList.contains('is-jailed');
  document.body.classList.toggle('is-jailed', jailed);

  if (jailed) {
    // Force white theme (solitary confinement) unless Shop and Codes Access is owned
    if (!window.jailShopOwns('shopCodes')) applyForcedWhite();
    renderJailBanner();
    renderJailWindowInChat();
    if (typeof renderSelfPanel === 'function') renderSelfPanel();
    if (!wasJailed && typeof goHomePage === 'function') {
      const cv = $('chat-view');
      const inServer = typeof currentServerId !== 'undefined' && !!currentServerId;
      if (inServer || !cv || cv.classList.contains('hidden')) goHomePage('friends');
    }
  } else if (wasJailed) {
    removeJailBanner();
    removeJailWindow();
    restoreOwnTheme();
  }

  if (st.data && st.data.court && st.data.court.active) {
    openCourtModal();
  }
}

function removeJailBanner() {
  const b = $('fbi-jail-bar');
  if (b) b.remove();
}

function viewerAdminPlus() {
  if (typeof myProfile === 'undefined' || !myProfile) return false;
  if (typeof sfMode !== 'undefined' && sfMode) return false;
  return typeof platformRank === 'function' && platformRank(myProfile) >= 1;
}
function viewerSfModeJailedEscape() {
  if (typeof myProfile === 'undefined' || !myProfile) return false;
  if (!(myProfile.sfMode === true || (typeof sfMode !== 'undefined' && sfMode))) return false;
  return typeof platformRank === 'function' && platformRank(myProfile) >= 1;
}

function renderJailBanner() {
  let bar = $('fbi-jail-bar');
  const main = $('app') || document.body;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'fbi-jail-bar';
    bar.className = 'jail-bar';
    document.body.appendChild(bar);
  }
  const j = st.data.jail;
  const left = fmtLeft(Number(j.until) - Date.now());
  const remMsgs = Math.max(0, (Number(j.msgsMax) || 15) - (Number(j.msgsUsed) || 0));
  bar.innerHTML = `<span class="jail-bar-txt"><b>SOLITARY CONFINEMENT</b> · ${e(left)} left · <b>${remMsgs}/${j.msgsMax || 15}</b> DM texts remaining</span>`
    + (viewerSfModeJailedEscape() ? `<button type="button" class="btn-accent-inline slim" id="jail-bar-sfescape">Escape Free (sfmode)</button>` : '')
    + (j.bailEligible
      ? `<button type="button" class="btn-secondary slim" id="jail-bar-bail">Pay Bail (${fmt(j.bailCost)})</button>`
      : `<span class="jail-nobail">No Bail Eligible</span>`);
  const bailBtn = $('jail-bar-bail');
  if (bailBtn) {
    bailBtn.onclick = () => payBailFlow(typeof myUid !== 'undefined' ? myUid : '', j.bailCost);
  }
  const sfBtn = $('jail-bar-sfescape');
  if (sfBtn) {
    sfBtn.onclick = async () => {
      sfBtn.disabled = true;
      try {
        const res = await hackCall('sf_jail_escape');
        applyHackState(res);
        if (typeof toast === 'function') toast('Escaped jail for free — no wanted stars (sfmode).', 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Escape failed.', 'error');
        sfBtn.disabled = false;
      }
    };
  }
  void main;
}

function removeJailWindow() {
  const w = $('jail-window-box');
  if (w) w.remove();
}

function cellWindowSvg(clicks) {
  const brokenAll = clicks >= 1000;
  const s3 = clicks >= 750;
  const s2 = clicks >= 500;
  const s1 = clicks >= 250;
  const stageLabel = brokenAll
    ? 'ALL BARS BROKEN! Click once more to ESCAPE!'
    : `Barred Cell Window (${clicks}/1,000 hits${s3 ? ' · Nearly broken' : s2 ? ' · Heavy damage' : s1 ? ' · Cracked' : ''})`;
  const crackSvg = s1 ? '<path d="M18 14l9 14-6 18M92 18l-10 16 8 15" stroke="#dc2626" stroke-width="1.6" fill="none" opacity=".75"/>' : '';
  const bars = [26, 44, 62, 80, 98].map((x, idx) => {
    if (brokenAll) {
      return `<rect x="${x - 2}" y="8" width="4" height="9" fill="#64748b" rx="1"/><rect x="${x - 2}" y="79" width="4" height="9" fill="#64748b" rx="1"/>`;
    }
    if (s3 && idx % 2 === 1) {
      return `<rect x="${x - 2}" y="8" width="4" height="16" fill="#475569" rx="1"/><rect x="${x - 2}" y="72" width="4" height="16" fill="#475569" rx="1"/>`;
    }
    if (s2 && (idx === 1 || idx === 3)) {
      return `<path d="M${x} 8 Q${x + (idx === 1 ? -7 : 7)} 48 ${x} 88" stroke="#475569" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    if (s1 && idx === 2) {
      return `<path d="M${x} 8 L${x + 3} 48 L${x} 88" stroke="#475569" stroke-width="4" fill="none"/>`;
    }
    return `<rect x="${x - 2}" y="8" width="4" height="80" fill="#334155" rx="1"/>`;
  }).join('');

  return `<svg viewBox="0 0 124 96" width="124" height="96" aria-hidden="true">
    <rect x="2" y="2" width="120" height="92" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="3"/>
    <rect x="8" y="8" width="108" height="80" rx="3" fill="${brokenAll ? '#bae6fd' : '#cbd5e1'}"/>
    ${crackSvg}
    ${bars}
  </svg><div class="jw-label">${e(stageLabel)}</div>`;
}

function jailClickPower() {
  const js = (st.data && st.data.jailShop) || {};
  let base = 1;
  if (js.equipped === 'spoon') base += 1;
  if (js.equipped === 'crowbar') base += 3;
  if (js.equipped === 'laser') base += 9; // ~10 cps, click-equivalent
  if (Number(js.strengthUntil) > Date.now() && (Number(js.strengthStacks) || 0) > 0) {
    base = Math.round(base * 1.5 * Math.min(5, Number(js.strengthStacks) || 1));
  }
  return Math.max(1, Math.min(500, base));
}
function renderJailWindowInChat() {
  if (!window.isJailedClient()) { removeJailWindow(); return; }
  const chatView = $('chat-view');
  const inDm = typeof currentView !== 'undefined' && (currentView === 'dm' || currentView === 'groupdm');
  if (!chatView || chatView.classList.contains('hidden') || !inDm) {
    removeJailWindow();
    return;
  }
  let box = $('jail-window-box');
  if (!box) {
    box = document.createElement('button');
    box.type = 'button';
    box.id = 'jail-window-box';
    box.className = 'jail-window-box';
    chatView.appendChild(box);
  }
  const clicks = Math.min(1000, Number(st.data.jail.clicks) || 0);
  box.innerHTML = cellWindowSvg(clicks);
  box.onclick = async () => {
    if (!window.isJailedClient() || st.escapeBusy) return;
    const cur = Math.min(1000, Number(st.data.jail.clicks) || 0);
    if (cur >= 1000) {
      st.escapeBusy = true;
      try {
        // Flush any pending queue first, then escape
        if (st.clickQueue > 0) {
          const q = st.clickQueue; st.clickQueue = 0;
          await hackCall('jail_window_click', { delta: q });
        }
        const res = await hackCall('jail_escape');
        applyHackState(res);
        if (typeof eggFind === 'function') eggFind('jailbreak');
        const charged = st.data && st.data.wanted && st.data.wanted.stars > 0;
        if (typeof toast === 'function') toast(charged ? 'ESCAPED PRISON! You are now Wanted by the FBI.' : 'ESCAPED PRISON!', 'error');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Escape failed.', 'error');
      } finally {
        st.escapeBusy = false;
      }
      return;
    }
    const power = jailClickPower();
    st.data.jail.clicks = Math.min(1000, cur + power);
    st.clickQueue += power;
    box.innerHTML = cellWindowSvg(st.data.jail.clicks);
    if (st.clickQueue >= 15 || st.data.jail.clicks >= 1000) {
      flushJailClicks();
    } else if (!st.clickFlushTimer) {
      st.clickFlushTimer = setTimeout(flushJailClicks, 350);
    }
  };
}

async function flushJailClicks() {
  if (st.clickFlushTimer) { clearTimeout(st.clickFlushTimer); st.clickFlushTimer = null; }
  const q = st.clickQueue;
  if (!q) return;
  st.clickQueue = 0;
  try {
    const res = await hackCall('jail_window_click', { delta: q });
    if (st.data && st.data.jail && res.clicks != null) {
      st.data.jail.clicks = Math.max(Number(st.data.jail.clicks) || 0, Number(res.clicks) || 0);
      if ($('jail-window-box')) $('jail-window-box').innerHTML = cellWindowSvg(st.data.jail.clicks);
    }
  } catch (_) {}
}

window.hackRenderChatHooks = function () {
  if (window.isJailedClient()) renderJailWindowInChat();
  else removeJailWindow();
};

window.hackBeforeSendDm = async function () {
  if (!window.isJailedClient()) return true;
  if (typeof currentView !== 'undefined' && currentView !== 'dm') {
    if (typeof toast === 'function') toast('While in Jail, you can only send DMs.', 'error');
    return false;
  }
  const j = st.data.jail;
  if ((Number(j.msgsUsed) || 0) >= (Number(j.msgsMax) || 15)) {
    if (typeof toast === 'function') toast('You ran out of jail DM texts! Pay bail or break out.', 'error');
    return false;
  }
  const res = await hackCall('jail_consume_msg');
  applyHackState(res);
  return true;
};

// ---------- FBI COURT MODAL ----------
function openCourtModal() {
  let modal = $('fbi-court-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'fbi-court-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `<div class="modal court-card">
      <div class="court-head">${FBI_ICON_SVG}<div><h2>Frixion Federal Court</h2><div class="court-sub">Frixion Bureau of Investigation Prosecution</div></div></div>
      <div id="court-body"></div>
    </div>`;
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');
  renderCourtBody();
}

function closeCourtModal() {
  const m = $('fbi-court-modal');
  if (m) m.classList.add('hidden');
}

function renderCourtBody() {
  const box = $('court-body');
  if (!box || !st.data) return;
  const c = st.data.court || {};
  if (!c.active) {
    closeCourtModal();
    return;
  }
  const evHtml = (c.evidence || []).length
    ? c.evidence.map(x => `<li>${e(x)}</li>`).join('')
    : `<li>${e(c.reason || 'Suspicious activity flagged by FBI')}</li>`;
  box.innerHTML = `
    <div class="court-charge">
      <div class="cc-lbl">FEDERAL INDICTMENT</div>
      <div class="cc-reason">${e(c.reason || 'Unauthorized Frixion Card Access & Wire Fraud')}</div>
      <div class="cc-amt">Estimated Loss: <b>${fmt(c.stolenAmount || 0)} Orbs</b></div>
      <ul class="cc-ev">${evHtml}</ul>
    </div>
    <div class="field">
      <label class="fld-label">Your Plea</label>
      <div class="court-plea-row">
        <button type="button" class="btn-secondary slim on" data-plea="not_guilty">Not Guilty</button>
        <button type="button" class="btn-secondary slim" data-plea="guilty">Guilty</button>
      </div>
    </div>
    <div class="field">
      <label class="fld-label" for="court-stmt">Statement to the AI Judge</label>
      <textarea id="court-stmt" class="fld-input" rows="3" maxlength="450" placeholder="Explain your defense or plead your case..."></textarea>
    </div>
    <button type="button" class="btn-accent-inline" id="court-submit-btn" style="margin-top:8px;">Face the AI Judge</button>
    <div id="court-verdict-box" class="hidden"></div>
  `;
  let plea = 'not_guilty';
  box.querySelectorAll('[data-plea]').forEach(btn => {
    btn.onclick = () => {
      plea = btn.dataset.plea;
      box.querySelectorAll('[data-plea]').forEach(b => b.classList.toggle('on', b === btn));
    };
  });
  $('court-submit-btn').onclick = async () => {
    const btn = $('court-submit-btn');
    btn.disabled = true;
    btn.textContent = 'AI Judge Deliberating…';
    try {
      const statement = ($('court-stmt').value || '').trim();
      const res = await hackCall('court_plea', { plea, statement });
      const v = res.verdict || {};
      const vb = $('court-verdict-box');
      vb.classList.remove('hidden');
      vb.innerHTML = `<div class="court-verdict ${v.guilty ? 'is-guilty' : 'is-free'}">
        <div class="cv-title">${v.guilty ? `GUILTY — ${v.sentenceDays} Real Day${v.sentenceDays === 1 ? '' : 's'} in Jail` : 'NOT GUILTY — Charges Dismissed'}</div>
        <div class="cv-speech">${e(v.speech || '')}</div>
        <button type="button" class="btn-secondary slim" id="court-ack-btn">Acknowledge Ruling</button>
      </div>`;
      $('court-submit-btn').classList.add('hidden');
      $('court-ack-btn').onclick = () => {
        applyHackState(res);
        closeCourtModal();
      };
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Court error.', 'error');
      btn.disabled = false;
      btn.textContent = 'Face the AI Judge';
    }
  };
}

// ---------- FLOATING RESIZABLE BLACK MARKET & HACKER CONSOLES WINDOW ----------
function ensureHackWindow() {
  let w = $('hack-win');
  if (w) return w;
  w = document.createElement('div');
  w.id = 'hack-win';
  w.className = 'hack-win hidden hack-skin-market';
  w.innerHTML = `
    <div class="hack-titlebar" id="hack-drag-handle">
      <div class="hack-title-left">${FBI_ICON_SVG}<span id="hack-win-title">Secret Black Market</span></div>
      <div class="hack-title-right">
        <button type="button" class="hack-win-btn" id="hack-min-btn" title="Minimize">—</button>
        <button type="button" class="hack-win-btn" id="hack-close-btn" title="Close">✕</button>
      </div>
    </div>
    <div class="hack-nav" id="hack-nav-tabs"></div>
    <div class="hack-body" id="hack-win-body"></div>
  `;
  document.body.appendChild(w);

  $('hack-close-btn').onclick = () => { st.winOpen = false; w.classList.add('hidden'); };
  $('hack-min-btn').onclick = () => { w.classList.toggle('is-minimized'); };

  // Draggable window (clamped in viewport, works mouse + touch)
  const handle = $('hack-drag-handle');
  let drag = null;
  const onMove = ev => {
    if (!drag) return;
    const pt = ev.touches ? ev.touches[0] : ev;
    const x = Math.max(8, Math.min(window.innerWidth - 180, drag.left + (pt.clientX - drag.x)));
    const y = Math.max(8, Math.min(window.innerHeight - 60, drag.top + (pt.clientY - drag.y)));
    w.style.left = x + 'px';
    w.style.top = y + 'px';
    w.style.right = 'auto';
    w.style.bottom = 'auto';
  };
  const onUp = () => { drag = null; window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onUp); };
  const startDrag = ev => {
    if (ev.target.closest('button')) return;
    const pt = ev.touches ? ev.touches[0] : ev;
    const r = w.getBoundingClientRect();
    drag = { x: pt.clientX, y: pt.clientY, left: r.left, top: r.top };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
  };
  handle.addEventListener('mousedown', startDrag);
  handle.addEventListener('touchstart', startDrag, { passive: true });
  return w;
}

window.openBlackMarketWindow = async function () {
  const w = ensureHackWindow();
  st.winOpen = true;
  w.classList.remove('hidden', 'is-minimized');
  await refreshHackStatus({ discover: true });
  if (typeof eggFind === 'function') eggFind('blackmarket');
  if (typeof renderQuickOpen === 'function') renderQuickOpen();
  renderHackWindow();
};

function renderHackWindow() {
  const w = ensureHackWindow();
  const d = st.data || {};
  const tiers = Array.isArray(d.tiers) ? d.tiers : [];
  if (tiers.length && !tiers.includes(st.activeTier)) st.activeTier = tiers[tiers.length - 1];
  const skinCls = st.tab === 'console' && tiers.includes(st.activeTier)
    ? CONSOLE_META[st.activeTier].cls
    : 'hack-skin-market';
  w.className = `hack-win${st.winOpen ? '' : ' hidden'}${w.classList.contains('is-minimized') ? ' is-minimized' : ''} ${skinCls}`;

  const titleMap = {
    market: 'Secret Black Market',
    console: tiers.includes(st.activeTier) ? CONSOLE_META[st.activeTier].name : 'Console',
    launder: 'Vault & Cashout',
    privacy: 'Profile Visibility',
  };
  if ($('hack-win-title')) $('hack-win-title').textContent = titleMap[st.tab] || 'Black Market';

  const nav = $('hack-nav-tabs');
  nav.innerHTML = [
    ['market', 'Black Market'],
    ...(tiers.length ? [['console', 'Console'], ['launder', `Stash (${fmt(d.hotOrbs || 0)})`]] : []),
    ['privacy', 'Profile Privacy'],
  ].map(([k, lbl]) => `<button type="button" class="hack-tab-btn${st.tab === k ? ' on' : ''}" data-htab="${k}">${e(lbl)}</button>`).join('');
  nav.querySelectorAll('[data-htab]').forEach(b => { b.onclick = () => { st.tab = b.dataset.htab; renderHackWindow(); }; });

  const body = $('hack-win-body');
  if (!body) return;
  if (st.tab === 'market') renderBlackMarketBody(body);
  else if (st.tab === 'console') renderConsoleBody(body);
  else if (st.tab === 'launder') renderLaunderBody(body);
  else renderProfileVisBody(body, true);
}

function renderBlackMarketBody(body) {
  const d = st.data || {};
  const tiers = d.tiers || [];
  const eggCount = typeof eggFoundSet !== 'undefined' ? eggFoundSet.size : 0;
  body.innerHTML = `
    <div class="bm-intro">
      ${FBI_ICON_SVG}
      <div>
        <div class="bm-title">Encrypted Hardware Shop</div>
        <div class="bm-sub">Found Eggs: <b>${eggCount}</b> · Wanted: <b>${d.wanted?.stars || 0}/5 ★</b> · Beware the FBI.</div>
      </div>
    </div>
    <div class="bm-grid">
      ${[1, 2, 3].map(t => {
        const m = CONSOLE_META[t];
        const owned = tiers.includes(t);
        return `<div class="bm-card ${m.cls}">
          <div class="bm-tier-row"><span class="bm-tier-badge">TIER ${t}</span><span class="bm-cost">${fmt(m.cost)} Orbs + ${e(m.eggs)}</span></div>
          <div class="bm-name">${e(m.name)}</div>
          <ul class="bm-specs">
            <li>Cap: ${e(m.cap)}</li>
            <li>Attempts: ${e(m.tries)}</li>
            <li>Transfer: ${e(m.cd)}</li>
          </ul>
          <div class="bm-act">${owned
            ? `<button type="button" class="btn-secondary slim" data-open-tier="${t}">Open Tier ${t}</button>`
            : `<button type="button" class="btn-accent-inline slim" data-buy-tier="${t}">Unlock (${fmt(m.cost)})</button>`
          }</div>
        </div>`;
      }).join('')}
    </div>
    <div class="bm-extras">
      <div class="bm-title" style="margin-top:14px">Extra Tools</div>
      <div class="bm-grid">
        ${(() => {
          const ownedShades = !!d.security?.darkestShades;
          const ownedIdent = !!d.bm?.identityErasing;
          const stars = Number(d.wanted?.stars) || 0;
          const items = [
            { id: 'wantedRemoval', name: 'Wanted Removal', price: 50000, desc: 'Removes 1 wanted star (5% FBI heat reduction). Can be stacked.', can: stars > 0, owned: false, btn: 'Remove a Star' },
            { id: 'darkestShades', name: 'Darkest Shades', price: 200000, desc: 'Permanent: blocks FBI heat gain from clicking the barred window while jailed.', can: !ownedShades, owned: ownedShades, btn: 'Buy Shades' },
            { id: 'identityErasing', name: 'Identity Erasing', price: 1000000, desc: 'Permanent (needs 100 eggs): wipes all wanted stars on purchase and halves the risk of being caught on cashout.', can: !ownedIdent, owned: ownedIdent, btn: 'Erase Identity' },
          ];
          return items.map(it => `<div class="bm-card">
            <div class="bm-tier-row"><span class="bm-tier-badge">${e(it.name)}</span><span class="bm-cost">${fmt(it.price)} Orbs</span></div>
            <div class="bm-name">${e(it.name)}</div>
            <div class="bm-sub">${e(it.desc)}</div>
            <div class="bm-act">${it.owned ? '<span class="htc-lock">OWNED</span>' : `<button type="button" class="btn-accent-inline slim" data-bm-extra="${e(it.id)}"${it.can ? '' : ' disabled'}>${e(it.btn)}</button>`}</div>
          </div>`).join('');
        })()}
      </div>
    </div>
  `;
  body.querySelectorAll('[data-open-tier]').forEach(b => {
    b.onclick = () => { st.activeTier = Number(b.dataset.openTier); st.tab = 'console'; st.session = null; renderHackWindow(); };
  });
  body.querySelectorAll('[data-buy-tier]').forEach(b => {
    b.onclick = async () => {
      const t = Number(b.dataset.buyTier);
      b.disabled = true;
      try {
        const res = await hackPayCall('buy_console', { tier: t }, { title: `Unlock ${CONSOLE_META[t].name}`, amount: CONSOLE_META[t].cost });
        applyHackState(res);
        st.activeTier = t;
        st.tab = 'console';
        renderHackWindow();
        if (typeof toast === 'function') toast(`${CONSOLE_META[t].name} unlocked!`, 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Could not unlock console.', 'error');
        b.disabled = false;
      }
    };
  });
  const BM_EXTRA = { wantedRemoval: ['Wanted Removal', 50000], darkestShades: ['Darkest Shades', 200000], identityErasing: ['Identity Erasing', 1000000] };
  body.querySelectorAll('[data-bm-extra]').forEach(b => {
    b.onclick = async () => {
      const item = b.dataset.bmExtra;
      const meta = BM_EXTRA[item] || [item, 0];
      b.disabled = true;
      try {
        const res = await hackPayCall('bm_buy', { item }, { title: `Black Market: ${meta[0]}`, amount: meta[1] });
        applyHackState(res);
        if (item === 'wantedRemoval') { if (typeof eggFind === 'function') eggFind('wantedremoval'); }
        if (item === 'darkestShades') { if (typeof eggFind === 'function') eggFind('darkest'); }
        if (item === 'identityErasing') { if (typeof eggFind === 'function') eggFind('identity'); }
        if (typeof toast === 'function') toast(`${meta[0]} acquired!`, 'success');
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
        b.disabled = false;
      }
    };
  });
}

function renderConsoleBody(body) {
  const d = st.data || {};
  const tiers = d.tiers || [];
  if (!tiers.length) { st.tab = 'market'; renderBlackMarketBody(body); return; }
  const t = st.activeTier;
  const meta = CONSOLE_META[t];
  const capObj = t === 1 ? d.caps?.t1 : t === 2 ? d.caps?.t2 : { unlimited: true };
  const capText = capObj?.unlimited ? '∞ Unlimited' : `${fmt(capObj?.remaining || 0)} / ${fmt(capObj?.cap || 0)} left (resets ${fmtLeft((capObj?.nextRefreshAt || Date.now()) - Date.now())})`;

  body.innerHTML = `
    <div class="hc-top-bar">
      <div class="hc-tier-pills">
        ${tiers.map(n => `<button type="button" class="hc-pill${n === t ? ' on' : ''}" data-pick-tier="${n}">T${n}</button>`).join('')}
      </div>
      <div class="hc-cap-info">${e(meta.name)} · <b>${e(capText)}</b></div>
    </div>
    ${t === 2 ? `<div class="hc-settings-row">
      <label>Refresh Time:</label>
      <input type="number" id="hc-t2-hh" min="0" max="23" value="${Number(d.settings?.tier2Hour) || 0}" class="fld-input hc-num">:
      <input type="number" id="hc-t2-mm" min="0" max="59" value="${Number(d.settings?.tier2Min) || 0}" class="fld-input hc-num">
      <input type="text" id="hc-t2-tz" value="${e(d.settings?.tier2Tz || 'UTC')}" placeholder="America/New_York" class="fld-input hc-tz">
      <button type="button" class="btn-secondary slim" id="hc-save-cfg">Save</button>
    </div>` : ''}
    ${t === 3 ? `<div class="hc-settings-row">
      <label class="toggle-switch"><input type="checkbox" id="hc-t3-untrace"${(d.untraceableLocked || d.settings?.untraceable !== false) ? ' checked' : ''}${d.untraceableLocked ? ' disabled' : ''}><span class="toggle-slider"></span></label>
      <span>Untraceable Mode <small>${d.untraceableLocked ? '(Locked ON for Owner &amp; Co-Owner — use /sfmode to turn off)' : '(turn OFF to encounter FBI Court &amp; Prison Easter Eggs)'}</small></span>
    </div>` : ''}
    <div class="hc-scan-row">
      <input type="text" id="hc-target-inp" class="fld-input" placeholder="Target username..." value="${e(st.scanResult?.target || '')}">
      <button type="button" class="btn-accent-inline slim" id="hc-scan-btn">Scan Cards</button>
    </div>
    <div id="hc-stage-area"></div>
  `;

  body.querySelectorAll('[data-pick-tier]').forEach(b => {
    b.onclick = () => { st.activeTier = Number(b.dataset.pickTier); st.session = null; st.scanResult = null; renderHackWindow(); };
  });
  if ($('hc-save-cfg')) {
    $('hc-save-cfg').onclick = async () => {
      try {
        const res = await hackCall('console_settings', {
          tier2Hour: Number($('hc-t2-hh').value) || 0,
          tier2Min: Number($('hc-t2-mm').value) || 0,
          tier2Tz: ($('hc-t2-tz').value || 'UTC').trim(),
        });
        applyHackState(res);
        renderHackWindow();
        if (typeof toast === 'function') toast('Refresh schedule updated.', 'success');
      } catch (err) { if (typeof toast === 'function') toast(err.message, 'error'); }
    };
  }
  if ($('hc-t3-untrace') && !d.untraceableLocked) {
    $('hc-t3-untrace').onchange = async () => {
      try {
        const res = await hackCall('console_settings', { untraceable: $('hc-t3-untrace').checked });
        applyHackState(res);
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Cannot change Untraceable Mode.', 'error');
        renderHackWindow();
      }
    };
  }
  $('hc-scan-btn').onclick = async () => {
    const target = ($('hc-target-inp').value || '').trim();
    if (!target) return;
    $('hc-scan-btn').disabled = true;
    try {
      st.session = null;
      st.scanResult = await hackCall('scan_target', { target, tier: t });
      renderHackStage();
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Scan failed.', 'error');
    } finally {
      if ($('hc-scan-btn')) $('hc-scan-btn').disabled = false;
    }
  };
  renderHackStage();
}

function renderHackStage() {
  const area = $('hc-stage-area');
  if (!area) return;

  if (st.session) {
    renderSessionChallenge(area);
    return;
  }
  if (!st.scanResult) {
    area.innerHTML = '<div class="hc-empty">Enter a username to scan Debit and Credit cards.</div>';
    return;
  }
  if (st.scanResult.unhackable) {
    area.innerHTML = `<div class="hc-protected">${FBI_ICON_SVG}<span>${e(st.scanResult.reason || 'Cards protected.')}</span></div>`;
    return;
  }
  const cards = st.scanResult.cards || [];
  if (!cards.length) {
    area.innerHTML = `<div class="hc-empty">No hackable Debit or Credit cards found on @${e(st.scanResult.target)}.</div>`;
    return;
  }
  area.innerHTML = `<div class="hc-card-list">${cards.map(c => {
    const locked = c.lockedPermanent ? 'PERMANENT FBI BAN' : c.lockedUntil > Date.now() ? `Locked (${fmtLeft(c.lockedUntil - Date.now())})` : c.frozen ? 'Frozen (Tripwire)' : '';
    const diffLvl = Math.max(1, Math.min(5, Number(c.hackDiffLevel) || 3));
    const diffPill = c.hackDifficulty ? `<span class="htc-diff d-${diffLvl}">${e(c.hackDifficulty)}</span>` : '';
    const taxStr = c.feePct != null ? ` · ${c.feePct}% tax` : '';
    return `<div class="hc-target-card">
      <div>
        <div class="htc-pan">${e(c.maskedPan)} <span class="htc-type">${e(c.type.toUpperCase())}${c.hasHw2fa ? ' · HW-2FA' : ''}</span>${diffPill}</div>
        <div class="htc-sub">${e(c.brandName)}${e(taxStr)}${c.triesLeft != null ? ` · ${c.triesLeft}/${c.maxAttempts} tries left` : ' · ∞ tries'}</div>
      </div>
      ${locked
        ? `<span class="htc-lock">${e(locked)}</span>`
        : `<button type="button" class="btn-accent-inline slim" data-hack-card="${e(c.id)}">Breach</button>`
      }
    </div>`;
  }).join('')}</div>`;
  area.querySelectorAll('[data-hack-card]').forEach(btn => {
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const res = await hackCall('hack_start', { target: st.scanResult.target, cardId: btn.dataset.hackCard, tier: st.activeTier });
        st.session = { ...res, target: st.scanResult.target, cardId: btn.dataset.hackCard, twoFaOk: !res.require2fa, crackOk: !res.requireCrack };
        renderHackStage();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Cannot breach card.', 'error');
        btn.disabled = false;
      }
    };
  });
}

function renderSessionChallenge(area) {
  const s = st.session;
  if (s.crackedCard) {
    area.innerHTML = `<div class="hc-cracked-box">
      <div class="hcc-title">ACCESS GRANTED — CARD DATA EXTRACTED</div>
      <div class="hcc-pan">PAN: <b>${e(s.crackedCard.number)}</b> · CVV: <b>${e(s.crackedCard.cvv)}</b>${s.crackedCard.cvvRotated ? ' (Dynamic)' : ''}</div>
      <div class="hcc-sub">Max stealable now: <b>${fmt(s.maxSteal)} Orbs</b></div>
      <div class="hc-scan-row">
        <input type="number" id="hc-drain-amt" class="fld-input" min="1" max="${Math.max(1, s.maxSteal)}" value="${Math.min(Math.max(1, s.maxSteal), 25000)}">
        <button type="button" class="btn-danger slim" id="hc-drain-btn">Steal Orbs</button>
      </div>
    </div>`;
    $('hc-drain-btn').onclick = async () => {
      const amt = Math.floor(Number($('hc-drain-amt').value) || 0);
      if (!(amt >= 1)) return;
      $('hc-drain-btn').disabled = true;
      try {
        const res = await hackCall('hack_drain', { sessionId: s.sessionId, amount: amt, cvv: s.crackedCard.cvv });
        applyHackState(res);
        st.session = null;
        if (typeof toast === 'function') toast(`Stole ${fmt(res.stolen)} Orbs into your console stash!`, 'success');
        st.tab = 'launder';
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Drain failed.', 'error');
        if ($('hc-drain-btn')) $('hc-drain-btn').disabled = false;
      }
    };
    return;
  }

  // Step A: Interactive 2FA Minigame
  if (!s.twoFaOk) {
    const pinsNeeded = s.twoFaLevel === 'extreme' ? 4 : s.twoFaLevel === 'hard' ? 3 : s.twoFaLevel === 'medium' ? 2 : 1;
    area.innerHTML = `<div class="hc-step-box">
      <div class="hcs-title">STAGE 1: 2FA LOCK BYPASS (${e(String(s.twoFaLevel || 'hard').toUpperCase())})</div>
      <p class="hcs-sub">Click "Lock Pin" when the signal bar enters the highlighted target window (${pinsNeeded} pin${pinsNeeded === 1 ? '' : 's'}).</p>
      <div class="hc-bar-track"><div class="hc-bar-zone" id="hc-2fa-zone"></div><div class="hc-bar-needle" id="hc-2fa-needle"></div></div>
      <div class="hc-2fa-foot"><span id="hc-2fa-prog">Pins locked: 0 / ${pinsNeeded}</span><button type="button" class="btn-accent-inline slim" id="hc-2fa-hit">Lock Pin</button></div>
    </div>`;
    let pos = 10, dir = 1, lockedCount = 0;
    const speed = s.twoFaLevel === 'extreme' ? 4.4 : s.twoFaLevel === 'hard' ? 3.5 : s.twoFaLevel === 'medium' ? 2.6 : 2.1;
    const zoneW = s.twoFaLevel === 'extreme' ? 20 : s.twoFaLevel === 'hard' ? 24 : 34;
    let zoneLeft = 36;
    const syncZone = () => {
      const z = $('hc-2fa-zone');
      if (z) { z.style.left = zoneLeft + '%'; z.style.width = zoneW + '%'; }
    };
    syncZone();
    const tmr = setInterval(() => {
      if (!$('hc-2fa-needle') || !st.session) { clearInterval(tmr); return; }
      pos += dir * speed;
      if (pos >= 96) { pos = 96; dir = -1; }
      if (pos <= 4) { pos = 4; dir = 1; }
      $('hc-2fa-needle').style.left = pos + '%';
    }, 20);
    $('hc-2fa-hit').onclick = async () => {
      if (pos >= zoneLeft && pos <= zoneLeft + zoneW) {
        lockedCount++;
        if (lockedCount >= pinsNeeded) {
          clearInterval(tmr);
          s.twoFaOk = true;
          renderHackStage();
          return;
        }
        zoneLeft = 12 + Math.floor(Math.random() * (76 - zoneW));
        syncZone();
        $('hc-2fa-prog').textContent = `Pins locked: ${lockedCount} / ${pinsNeeded}`;
      } else {
        clearInterval(tmr);
        try {
          const r = await hackCall('hack_submit', { sessionId: s.sessionId, target: s.target, passed: false, captchaAnswer: '' });
          if (typeof toast === 'function') toast(r.error || '2FA bypass missed!', 'error');
        } catch (_) {}
        st.session = null;
        await refreshHackStatus();
        renderHackStage();
      }
    };
    return;
  }

  const crackNeed = Math.max(2, Math.min(6, Number(s.crackSteps) || 3));
  // Step B: Hard Work Cracker (Lower Tiers 1 & 2) + FBI CAPTCHA
  area.innerHTML = `<div class="hc-step-box">
    ${s.requireCrack ? `
      <div class="hcs-title">STAGE 2: LOWER-TIER PAN/CVV KEY DECRYPTION (${e(String(s.hackDifficulty || 'Standard').toUpperCase())})</div>
      <p class="hcs-sub">Tier ${s.tier} requires decoding all ${crackNeed} cipher bytes below before the FBI CAPTCHA unlocks card details.</p>
      <div class="hc-crack-grid" id="hc-crack-grid"></div>
    ` : ''}
    <div class="hcs-title">${s.requireCrack ? 'STAGE 3' : 'STAGE 2'}: ${FBI_ICON_SVG} FBI CAPTCHA CHECK</div>
    <div class="hcs-captcha-q">${e(s.captchaQuestion)}</div>
    <div class="hc-scan-row">
      <input type="text" id="hc-cap-in" class="fld-input" placeholder="Enter exact solved token...">
      <button type="button" class="btn-accent-inline slim" id="hc-cap-submit">Extract Card Info</button>
    </div>
  </div>`;

  if (s.requireCrack && !s.crackOk) {
    const grid = $('hc-crack-grid');
    const glyphs = ['0xA7', '0x3F', '0xC9', '0x1B', '0x7E', '0xD4'];
    const decoded = Array.from({ length: crackNeed }, () => false);
    const targetSeq = [1, 2, 0, 3, 5, 4];
    grid.innerHTML = Array.from({ length: crackNeed }, (_, idx) => `
      <button type="button" class="btn-secondary slim hc-byte-btn" data-byte="${idx}">Byte #${idx + 1}: Locked (${glyphs[targetSeq[idx % targetSeq.length]]})</button>
    `).join('');
    grid.querySelectorAll('[data-byte]').forEach(b => {
      b.onclick = () => {
        const i = Number(b.dataset.byte);
        decoded[i] = true;
        b.classList.add('on');
        b.textContent = `Byte #${i + 1}: Decoded`;
        if (decoded.every(Boolean)) s.crackOk = true;
      };
    });
  } else {
    s.crackOk = true;
  }

  $('hc-cap-submit').onclick = async () => {
    if (!s.crackOk) { if (typeof toast === 'function') toast(`Decode all ${crackNeed} cipher bytes first!`, 'error'); return; }
    const ans = ($('hc-cap-in').value || '').trim();
    $('hc-cap-submit').disabled = true;
    try {
      const res = await hackCall('hack_submit', { sessionId: s.sessionId, target: s.target, passed: true, captchaAnswer: ans });
      if (res.honeypot) {
        st.session = null;
        applyHackState(res);
        if (typeof toast === 'function') toast('TRAP! That was a Honeypot Decoy Card — 0 Orbs & +1 Wanted Star!', 'error');
        renderHackWindow();
        return;
      }
      if (!res.ok) {
        st.session = null;
        if (typeof toast === 'function') toast(res.error || 'Breach rejected by FBI.', 'error');
        await refreshHackStatus();
        renderHackStage();
        return;
      }
      s.crackedCard = res.card;
      s.maxSteal = res.maxSteal;
      renderHackStage();
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Verification failed.', 'error');
      if ($('hc-cap-submit')) $('hc-cap-submit').disabled = false;
    }
  };
}

function renderLaunderBody(body) {
  const d = st.data || {};
  const cdMs = Number(d.transferCdLeftMs) || 0;
  body.innerHTML = `
    <div class="hc-stash-head">
      <div><div class="hc-lbl">UNLAUNDERED CONSOLE STASH</div><div class="hc-big">${fmt(d.hotOrbs || 0)} Orbs</div></div>
      <div><div class="hc-lbl">FBI HEAT</div><div class="hc-big">${Number(d.hotHeat) || 0}%</div></div>
    </div>
    <p class="hcs-sub">Split up to <b>5 accounts</b> to lower FBI trace risk. Leaving Orbs in your console builds heat quickly.</p>
    ${cdMs > 0 ? `<div class="hc-protected">Tier 1 Cooldown: Wait ${e(fmtLeft(cdMs))} before transferring (Tier 2 &amp; 3 have 0 cooldown).</div>` : ''}
    <div id="hc-splits-wrap"></div>
    <div class="hc-splits-btns">
      <button type="button" class="btn-secondary slim" id="hc-add-split">+ Add Account (max 5)</button>
      <button type="button" class="btn-accent-inline slim" id="hc-cashout-btn"${!(d.hotOrbs > 0) || cdMs > 0 ? ' disabled' : ''}>Launder &amp; Transfer</button>
    </div>
    <div class="hc-heat-tools">
      <div class="hc-lbl">FBI HEAT REDUCTION PRODUCTS</div>
      <div class="hc-splits-btns">
        <button type="button" class="btn-secondary slim" id="hc-buy-wanted"${(Number(d.wanted?.stars) || 0) < 1 ? ' disabled' : ''}>Wanted Removal — −1 ★ (50,000 Orbs)</button>
        <button type="button" class="btn-secondary slim" id="hc-buy-identity"${d.bm?.identityErasing ? ' disabled' : ''}>${d.bm?.identityErasing ? 'Identity Erased' : 'Identity Erasing (1,000,000 Orbs)'}</button>
      </div>
      ${(Number(d.bm?.wantedRemovalStacks) || 0) > 0 ? `<div class="hcs-sub">Wanted Removal stacks active: <b>${Math.min(5, Number(d.bm.wantedRemovalStacks))}</b> (extra −5% heat each while active)</div>` : ''}
    </div>
  `;
  const splits = [{ to: typeof myUid !== 'undefined' ? myUid : '', amount: d.hotOrbs || 0 }];
  const drawSplits = () => {
    const wrap = $('hc-splits-wrap');
    if (!wrap) return;
    wrap.innerHTML = splits.map((s, idx) => `<div class="hc-split-row">
      <input type="text" class="fld-input" data-sp-to="${idx}" placeholder="Username" value="${e(s.to)}">
      <input type="number" class="fld-input" data-sp-amt="${idx}" min="1" value="${Math.max(1, Number(s.amount) || 0)}">
      ${splits.length > 1 ? `<button type="button" class="btn-secondary slim" data-sp-del="${idx}">✕</button>` : ''}
    </div>`).join('');
    wrap.querySelectorAll('[data-sp-to]').forEach(el => { el.oninput = () => { splits[Number(el.dataset.spTo)].to = el.value.trim(); }; });
    wrap.querySelectorAll('[data-sp-amt]').forEach(el => { el.oninput = () => { splits[Number(el.dataset.spAmt)].amount = Math.floor(Number(el.value) || 0); }; });
    wrap.querySelectorAll('[data-sp-del]').forEach(b => { b.onclick = () => { splits.splice(Number(b.dataset.spDel), 1); drawSplits(); }; });
  };
  drawSplits();

  $('hc-add-split').onclick = () => {
    if (splits.length >= 5) return;
    const total = Number(d.hotOrbs) || 0;
    const nextN = splits.length + 1;
    const each = Math.max(1, Math.floor(total / nextN));
    splits.forEach(s => { s.amount = each; });
    splits.push({ to: '', amount: Math.max(1, total - each * (nextN - 1)) });
    drawSplits();
  };
  $('hc-cashout-btn').onclick = async () => {
    $('hc-cashout-btn').disabled = true;
    try {
      const res = await hackCall('hack_cashout', { splits });
      applyHackState(res);
      if (res.traced) {
        if (typeof toast === 'function') toast('FBI TRACED THE TRANSFER! Facing Federal Court.', 'error');
        renderHackWindow();
        return;
      }
      if (typeof toast === 'function') toast(`Laundered ${fmt(res.laundered)} Orbs cleanly!`, 'success');
      if (typeof window.bankRefresh === 'function') window.bankRefresh();
      renderHackWindow();
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Transfer failed.', 'error');
      renderHackWindow();
    }
  };
  if ($('hc-buy-wanted')) {
    $('hc-buy-wanted').onclick = async () => {
      $('hc-buy-wanted').disabled = true;
      try {
        const res = await hackPayCall('bm_buy', { item: 'wantedRemoval' }, { title: 'Black Market: Wanted Removal', amount: 50000 });
        applyHackState(res);
        if (typeof eggFind === 'function') eggFind('wantedremoval');
        if (typeof toast === 'function') toast('Wanted star removed!', 'success');
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
        const b = $('hc-buy-wanted'); if (b) b.disabled = false;
      }
    };
  }
  if ($('hc-buy-identity')) {
    $('hc-buy-identity').onclick = async () => {
      $('hc-buy-identity').disabled = true;
      try {
        const res = await hackPayCall('bm_buy', { item: 'identityErasing' }, { title: 'Black Market: Identity Erasing', amount: 1000000 });
        applyHackState(res);
        if (typeof eggFind === 'function') eggFind('identity');
        if (typeof toast === 'function') toast('Identity erased — wanted stars cleared!', 'success');
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
        const b = $('hc-buy-identity'); if (b) b.disabled = false;
      }
    };
  }
}

// ---------- PROFILE VISIBILITY SETTINGS (#pane-privacy + Console) ----------
function renderProfileVisBody(container, compact = false) {
  const pv = (st.data && st.data.profileVis) || { mode: 'open', presets: {}, users: [] };
  const p = pv.presets || {};
  const suf = compact ? 'w' : 's';
  container.innerHTML = `<div class="pvis-box">
    <div class="pvis-head">${compact ? '' : '<h3>Profile Visibility (Whitelist / Blacklist)</h3>'}
      <p class="setting-desc">Control who can open your profile modal (note: blocked users still have a 1% lucky bypass chance).</p>
    </div>
    <div class="pvis-modes">
      ${[['open', 'Everyone (Open)'], ['whitelist', 'Whitelist Only'], ['blacklist', 'Blacklist Selected']].map(([m, l]) =>
        `<button type="button" class="btn-secondary slim${pv.mode === m ? ' on' : ''}" data-pv-mode="${m}">${l}</button>`
      ).join('')}
    </div>
    <div class="pvis-presets${pv.mode === 'open' ? ' hidden' : ''}" id="pvis-presets-${suf}">
      <label class="pvis-chk"><input type="checkbox" data-pv-pre="friends"${p.friends ? ' checked' : ''}> Friends</label>
      <label class="pvis-chk"><input type="checkbox" data-pv-pre="dms"${p.dms ? ' checked' : ''}> DMs</label>
      <label class="pvis-chk"><input type="checkbox" data-pv-pre="servers"${p.servers ? ' checked' : ''}> Servers</label>
      <label class="pvis-chk"><input type="checkbox" data-pv-pre="all"${p.all ? ' checked' : ''}> All</label>
    </div>
    <div class="field${pv.mode === 'open' ? ' hidden' : ''}" id="pvis-users-wrap-${suf}">
      <label class="fld-label" for="pvis-users-${suf}">Manual Usernames (comma-separated)</label>
      <input type="text" id="pvis-users-${suf}" class="fld-input" value="${e((pv.users || []).join(', '))}" placeholder="e.g. Air, Nova">
    </div>
    <button type="button" class="btn-accent-inline slim" id="pvis-save-${suf}">Save Profile Privacy</button>
  </div>`;

  let mode = pv.mode || 'open';
  container.querySelectorAll('[data-pv-mode]').forEach(btn => {
    btn.onclick = () => {
      mode = btn.dataset.pvMode;
      container.querySelectorAll('[data-pv-mode]').forEach(b => b.classList.toggle('on', b === btn));
      const hide = mode === 'open';
      $(`pvis-presets-${suf}`)?.classList.toggle('hidden', hide);
      $(`pvis-users-wrap-${suf}`)?.classList.toggle('hidden', hide);
    };
  });
  $(`pvis-save-${suf}`).onclick = async () => {
    const presets = {};
    container.querySelectorAll('[data-pv-pre]').forEach(c => { presets[c.dataset.pvPre] = c.checked; });
    const users = ($(`pvis-users-${suf}`)?.value || '').split(',').map(x => x.trim()).filter(Boolean);
    const res = await hackCall('profile_vis_save', { mode, presets, users });
    applyHackState(res);
    if (typeof toast === 'function') toast('Profile visibility updated!', 'success');
  };
}

window.renderPrivacyVisSection = function () {
  const el = $('privacy-vis-section');
  if (el) renderProfileVisBody(el, false);
};

// ---------- BANK SECURITY TAB (#117) ----------
window.renderBankSecurityTab = function (body) {
  if (!body) return;
  if (!st.data && !st.loading) {
    body.innerHTML = '<div class="bank-empty">Loading security systems…</div>';
    refreshHackStatus().then(() => {
      const b = $('bank-tab-body');
      if (b) window.renderBankSecurityTab(b);
    });
    return;
  }
  const d = st.data || {};
  const pr = d.protections || {};
  const alerts = d.hackAlerts || [];

  const alertsHtml = alerts.length ? alerts.map(a => `
    <div class="bsec-alert">
      <div class="bsec-a-main">
        <div class="bsec-a-title">${FBI_ICON_SVG}<span>${a.cardType === 'honeypot' ? 'Honeypot Trap Triggered!' : `Unauthorized Breach on •••• ${e(a.cardLast4)} (-${fmt(a.amount)} Orbs)`}</span></div>
        <div class="bsec-a-meta">${new Date(a.at).toLocaleString()} · Refund cap: ${fmt(a.refundCap)} Orbs${a.frozenUntil > Date.now() ? ` · <b>Auto-Frozen (${fmtLeft(a.frozenUntil - Date.now())})</b>` : ''}</div>
        ${a.attackerHint ? `<div class="bsec-a-hint">VPN Trace Result: <b>${e(a.attackerHint)}</b></div>` : ''}
      </div>
      <div class="bsec-a-acts">
        ${!a.refundClaimed && (a.cardType === 'debit' || a.cardType === 'credit') && a.amount > 0
          ? `<button type="button" class="btn-accent-inline slim" data-claim-ref="${e(a.id)}">Claim Refund (max ${fmt(a.refundCap)})</button>` : ''}
        ${a.cardType !== 'honeypot' && a.cardId
          ? `<button type="button" class="btn-secondary slim" data-rep-card="${e(a.cardId)}">Issue New Card${pr.insuranceActive ? ' (Free)' : ' (2.5k)'}</button>` : ''}
        ${a.cardType !== 'honeypot' && pr.vpnPings > 0 && !a.vpnUsed
          ? `<button type="button" class="btn-secondary slim" data-vpn-ping="${e(a.id)}">Run VPN Ping (${pr.vpnPings} left)</button>` : ''}
      </div>
    </div>
  `).join('') : '<div class="bank-empty">No recent unauthorized card activity detected.</div>';

  body.innerHTML = `
    <div class="bsec-wrap">
      <div class="bank-sec-title" style="margin-top:0;">Fraud &amp; Breach Alerts</div>
      <div class="bsec-alerts">${alertsHtml}</div>

      <div class="bank-sec-title">Card &amp; FBI Protection Upgrades</div>
      <div class="bsec-grid">
        ${PROT_ITEMS.map(it => {
          let owned = false, statusLine = `${fmt(it.cost)} Orbs`;
          if (it.key === 'cvvRotator' && pr.cvvRotator) { owned = true; statusLine = 'Active (rotates every 6h)'; }
          if (it.key === 'hw2fa' && pr.hw2fa) { owned = true; statusLine = 'Active (+1 2FA tier, -30% tries)'; }
          if (it.key === 'honeypot') { statusLine = `${fmt(it.cost)} Orbs · Held: ${pr.honeypots || 0}/2`; owned = (pr.honeypots || 0) >= 2; }
          if (it.key === 'tripwire' && pr.tripwireActive) { owned = true; statusLine = `Armed (${fmtLeft(pr.tripwireUntil - Date.now())} left)`; }
          if (it.key === 'insurance' && pr.insuranceActive) { statusLine = `Active (${fmtLeft(pr.insuranceUntil - Date.now())} left)`; }
          if (it.key === 'vpnPing') { statusLine = `${fmt(it.cost)} Orbs · Held: ${pr.vpnPings || 0}`; }
          return `<div class="bsec-card${owned ? ' is-owned' : ''}">
            <div class="bsec-c-head"><span class="bsec-c-name">${e(it.name)}</span><span class="bsec-c-tag">${e(it.tag)}</span></div>
            <div class="bsec-c-desc">${e(it.desc)}</div>
            <div class="bsec-c-foot">
              <span class="bsec-c-stat">${e(statusLine)}</span>
              <button type="button" class="btn-accent-inline slim" data-buy-prot="${it.key}"${owned ? ' disabled' : ''}>${owned ? 'Active' : `Buy (${fmt(it.cost)})`}</button>
            </div>
          </div>`;
        }).join('')}
      </div>

      <div class="bank-sec-title">Freezers &amp; Flashbang <small style="font-weight:400;opacity:.7">· Credit Score: <b>${Number(d.creditScore ?? 750)}</b>/1000</small></div>
      <div class="bsec-grid">
        <div class="bsec-card${d.security?.frostFreezer ? ' is-owned' : ''}">
          <div class="bsec-c-head"><span class="bsec-c-name">Absolute Zero Transactions Freezer</span><span class="bsec-c-tag">150,000 Orbs</span></div>
          <div class="bsec-c-desc">Permanent: freeze any of your cards for a custom 30s–365d duration or permanently. Basic Freezer only freezes 30s with a 30s cooldown.</div>
          <div class="bsec-c-foot">
            <span class="bsec-c-stat">${d.security?.frostFreezer ? 'Owned (custom durations unlocked)' : 'Not owned (30s basic only)'}</span>
            <button type="button" class="btn-accent-inline slim" data-buy-sec="frostFreezer"${d.security?.frostFreezer ? ' disabled' : ''}>${d.security?.frostFreezer ? 'Owned' : 'Buy (150,000)'}</button>
          </div>
        </div>
        <div class="bsec-card${d.security?.flashbang ? ' is-owned' : ''}">
          <div class="bsec-c-head"><span class="bsec-c-name">Flashbang Trigger</span><span class="bsec-c-tag">80,000 Orbs</span></div>
          <div class="bsec-c-desc">Permanent: if a hacker tries to drain one of your cards, the world whites out for 5 minutes and they get caught in the blast.</div>
          <div class="bsec-c-foot">
            <span class="bsec-c-stat">${d.security?.flashbang ? 'Armed' : 'Not armed'}</span>
            <button type="button" class="btn-accent-inline slim" data-buy-sec="flashbang"${d.security?.flashbang ? ' disabled' : ''}>${d.security?.flashbang ? 'Armed' : 'Buy (80,000)'}</button>
          </div>
        </div>
      </div>
      <div class="bsec-freeze-box">
        <div class="bank-sec-title" style="margin-top:10px">Freeze Cards</div>
        <div class="bsec-freeze-cards">
          ${(() => {
            const cards = (typeof window.bankGetCards === 'function' ? window.bankGetCards() : []).filter(c => c && c.id && !c.isMain);
            if (!cards.length) return '<div class="bank-empty">No non-main cards to freeze.</div>';
            return cards.map(c => `<label class="bsec-freeze-card"><input type="checkbox" data-freeze-card="${e(c.id)}"> ${e(c.brandName || 'Card')} •••• ${e(String(c.last4 || c.number || '').slice(-4))}${Number(c.frozenUntil) > Date.now() ? ` <b>(frozen ${fmtLeft(Number(c.frozenUntil) - Date.now())})</b>` : ''}</label>`).join('');
          })()}
        </div>
        <div class="bsec-freeze-row">
          <label class="bsec-freeze-card"><input type="checkbox" id="bsec-freeze-all"> All cards</label>
          ${d.security?.frostFreezer ? `<input type="number" id="bsec-freeze-secs" class="fld-input" min="30" max="31536000" value="60" style="width:110px" title="Seconds"> <span>sec</span>
          <label class="bsec-freeze-card"><input type="checkbox" id="bsec-freeze-forever"> Forever</label>` : `<span class="bsec-c-stat">Basic Freezer: 30s freeze</span>`}
          <button type="button" class="btn-accent-inline slim" id="bsec-freeze-go">Freeze</button>
        </div>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-buy-prot]').forEach(btn => {
    btn.onclick = async () => {
      const item = btn.dataset.buyProt;
      const meta = PROT_ITEMS.find(x => x.key === item);
      btn.disabled = true;
      try {
        const res = await hackPayCall('prot_buy', { item }, { title: meta.name, amount: meta.cost });
        applyHackState(res);
        window.renderBankSecurityTab(body);
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        if (typeof toast === 'function') toast(`Activated ${meta.name}!`, 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
        btn.disabled = false;
      }
    };
  });
  body.querySelectorAll('[data-claim-ref]').forEach(btn => {
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const res = await hackCall('claim_refund', { alertId: btn.dataset.claimRef });
        applyHackState(res);
        window.renderBankSecurityTab(body);
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        if (typeof toast === 'function') toast(`Refunded ${fmt(res.refunded)} Orbs!`, 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message, 'error');
        btn.disabled = false;
      }
    };
  });
  body.querySelectorAll('[data-rep-card]').forEach(btn => {
    btn.onclick = () => window.hackReplaceCard(btn.dataset.repCard);
  });
  body.querySelectorAll('[data-vpn-ping]').forEach(btn => {
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const res = await hackCall('vpn_ping', { alertId: btn.dataset.vpnPing });
        applyHackState(res);
        if (typeof eggFind === 'function' && res.egg) eggFind(res.egg);
        window.renderBankSecurityTab(body);
        if (typeof toast === 'function') toast(`VPN Trace: ${res.hint}`, 'info');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message, 'error');
        btn.disabled = false;
      }
    };
  });
  const SEC_META = { frostFreezer: ['Absolute Zero Transactions Freezer', 150000], flashbang: ['Flashbang Trigger', 80000] };
  body.querySelectorAll('[data-buy-sec]').forEach(btn => {
    btn.onclick = async () => {
      const item = btn.dataset.buySec;
      const meta = SEC_META[item] || [item, 0];
      btn.disabled = true;
      try {
        const res = await hackPayCall('security_buy', { item }, { title: `Security: ${meta[0]}`, amount: meta[1] });
        applyHackState(res);
        if (item === 'flashbang' && typeof eggFind === 'function') eggFind('flashbang');
        window.renderBankSecurityTab(body);
        if (typeof toast === 'function') toast(`${meta[0]} acquired!`, 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
        btn.disabled = false;
      }
    };
  });
  if ($('bsec-freeze-go')) {
    $('bsec-freeze-go').onclick = async () => {
      const all = $('bsec-freeze-all')?.checked;
      const ids = [];
      body.querySelectorAll('[data-freeze-card]').forEach(c => { if (c.checked) ids.push(c.dataset.freezeCard); });
      if (!all && !ids.length) { if (typeof toast === 'function') toast('Select at least one card to freeze.', 'error'); return; }
      const forever = !!$('bsec-freeze-forever')?.checked;
      const seconds = forever ? 0 : Math.max(30, Math.floor(Number($('bsec-freeze-secs')?.value) || 30));
      $('bsec-freeze-go').disabled = true;
      try {
        const res = await hackCall('security_freeze', { mode: all ? 'all' : undefined, cardIds: ids, seconds, forever });
        applyHackState(res);
        if (typeof eggFind === 'function') eggFind('freezer');
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        window.renderBankSecurityTab(body);
        if (typeof toast === 'function') toast(`Froze ${res.frozen} card(s)!`, 'success');
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Freeze failed.', 'error');
        const go = $('bsec-freeze-go'); if (go) go.disabled = false;
      }
    };
  }
};

window.hackReplaceCard = async function (cardId) {
  try {
    const fee = st.data?.protections?.insuranceActive ? 0 : 2500;
    const res = fee > 0
      ? await hackPayCall('replace_card', { cardId }, { title: 'Issue Replacement Card', amount: fee })
      : await hackCall('replace_card', { cardId });
    if (typeof toast === 'function') toast(`Issued replacement card •••• ${res.last4}!`, 'success');
    await refreshHackStatus();
    if (typeof window.bankRefresh === 'function') await window.bankRefresh();
    if ($('bank-tab-body') && document.querySelector('.bank-tab.on[data-btab="security"]')) {
      window.renderBankSecurityTab($('bank-tab-body'));
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Could not replace card.', 'error');
  }
};

// ---------- PROFILE MODAL VISIBILITY + SNITCH + BAIL HOOKS ----------
async function payBailFlow(target, bailCost) {
  try {
    const res = await hackPayCall('jail_pay_bail', { target }, { title: `Pay Bail (${target})`, amount: bailCost });
    applyHackState(res);
    if (typeof window.bankRefresh === 'function') window.bankRefresh();
    if (typeof toast === 'function') toast(`Bail paid for @${target}!`, 'success');
    const pm = $('profile-modal');
    if (pm && !pm.classList.contains('hidden') && pm.dataset.user === target && typeof openProfileModal === 'function') {
      openProfileModal(target);
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Could not pay bail.', 'error');
  }
}

window.hackCheckProfileOpen = async function (username) {
  try {
    const friends = (typeof myProfile !== 'undefined' && myProfile && Array.isArray(myProfile.friends)) ? myProfile.friends : [];
    const dms = Array.isArray(window.__myDMs) ? window.__myDMs : [];
    const srvs = Array.isArray(window.__myServers) ? window.__myServers : [];
    const rel = {
      isFriend: friends.includes(username),
      hasDm: dms.some(d => Array.isArray(d.participants) && d.participants.includes(username)),
      sharedServer: srvs.some(s => Array.isArray(s.members) && s.members.includes(username)),
    };
    const res = await hackCall('profile_check', { target: username, rel });
    if (!res.allowed) {
      if (typeof toast === 'function') toast(`@${username}'s profile is hidden by their privacy filter.`, 'error');
      return { allowed: false };
    }
    if (res.bypassEgg && typeof eggFind === 'function') eggFind('peekaboo');
    return res;
  } catch (_) {
    return { allowed: true };
  }
};

window.hackDecorateProfileModal = function (username, info) {
  const wrap = $('profile-fbi-area') || (() => {
    const acts = $('profile-actions');
    if (!acts) return null;
    const d = document.createElement('div');
    d.id = 'profile-fbi-area';
    d.className = 'profile-fbi-area';
    acts.parentNode.insertBefore(d, acts.nextSibling);
    return d;
  })();
  if (!wrap) return;
  const w = info && info.wanted && Number(info.wanted.stars) > 0 ? info.wanted : null;
  const j = info && info.jailed && info.jailed.active !== false && Number(info.jailed.until) > Date.now() ? info.jailed : null;
  const snitchOnly = !w && !!(info && info.canSnitch);
  if (!w && !j && !snitchOnly) {
    wrap.innerHTML = '';
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  wrap.innerHTML = `
    ${w ? `<div class="pfbi-row">
      <div class="pfbi-badge">${FBI_ICON_SVG}<span>WANTED: ${'★'.repeat(w.stars)}${'☆'.repeat(5 - w.stars)} (${fmt(w.bounty)} Orbs bounty)</span></div>
      ${viewerAdminPlus() ? `<button type="button" class="btn-secondary slim" id="pfbi-reset-stars-btn">Reset Stars</button>` : ''}
      ${info.canSnitch ? `<button type="button" class="btn-danger slim" id="pfbi-snitch-btn">Rat Out to FBI</button>` : ''}
    </div>` : ''}
    ${snitchOnly ? `<div class="pfbi-row">
      <div class="pfbi-badge">${FBI_ICON_SVG}<span>Higher-Rank FBI Authority</span></div>
      <button type="button" class="btn-danger slim" id="pfbi-snitch-btn">Rat Out to FBI</button>
    </div>` : ''}
    ${j ? `<div class="pfbi-row">
      <div class="pfbi-badge"><span>IN JAIL (${fmtLeft(Number(j.until) - Date.now())} left)</span></div>
      ${j.bailEligible && username !== (typeof myUid !== 'undefined' ? myUid : '') ? `<button type="button" class="btn-accent-inline slim" id="pfbi-bail-btn">Pay Bail (${fmt(j.bailCost)})</button>` : (!j.bailEligible ? '<span class="jail-nobail">No Bail</span>' : '')}
    </div>` : ''}
  `;
  if ($('pfbi-snitch-btn')) {
    $('pfbi-snitch-btn').onclick = async () => {
      const btn = $('pfbi-snitch-btn');
      btn.disabled = true;
      try {
        const res = await hackCall('snitch', { target: username });
        btn.remove();
        if (typeof toast === 'function') {
          toast(res.reward > 0
            ? `Reported @${username} to the FBI! Rewarded +${fmt(res.reward)} Orbs.`
            : `Issued higher-rank FBI warrant against @${username}.`, 'success');
        }
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        if (typeof openProfileModal === 'function') openProfileModal(username);
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Snitch failed.', 'error');
        if ($('pfbi-snitch-btn')) $('pfbi-snitch-btn').disabled = false;
      }
    };
  }
  if ($('pfbi-bail-btn')) {
    $('pfbi-bail-btn').onclick = () => payBailFlow(username, j.bailCost);
  }
  if ($('pfbi-reset-stars-btn')) {
    $('pfbi-reset-stars-btn').onclick = async () => {
      const btn = $('pfbi-reset-stars-btn');
      btn.disabled = true;
      try {
        const res = await hackCall('reset_stars', { target: username });
        if (typeof toast === 'function') toast('Wanted stars reset to 0.', 'success');
        if (username === (typeof myUid !== 'undefined' ? myUid : '')) {
          if (typeof window.hackApplyState === 'function') window.hackApplyState(res);
        } else {
          await refreshHackStatus();
        }
        if (typeof openProfileModal === 'function') openProfileModal(username);
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Could not reset stars.', 'error');
        btn.disabled = false;
      }
    };
  }
};

// ---------- STATE SYNC ----------
function applyHackState(res) {
  if (!res || typeof res !== 'object') return;
  if (!st.data) st.data = {};
  const keys = ['tiers', 'discovered', 'staffImmune', 'untraceableLocked', 'settings', 'caps', 'hotOrbs', 'hotAt', 'hotHeat', 'transferCdLeftMs', 'court', 'jail', 'wanted', 'profileVis', 'protections', 'hackAlerts', 'creditScore', 'delivery', 'security', 'bm', 'jailShop', 'holiday', 'jailShopUnlocks', 'flashbangUntil'];
  keys.forEach(k => { if (res[k] !== undefined) st.data[k] = res[k]; });
  window.hackDiscoveredBlackMarket = !!(st.data.discovered || (st.data.tiers && st.data.tiers.length));
  syncJailUiState();
  syncFlashbangUi();
}

async function refreshHackStatus(opts = {}) {
  if (st.loading) return st.data;
  st.loading = true;
  try {
    const res = await hackCall('status', opts.discover ? { discover: true } : {});
    applyHackState(res);
    return st.data;
  } catch (_) {
    return st.data;
  } finally {
    st.loading = false;
  }
}
window.refreshHackStatus = refreshHackStatus;
window.hackState = () => st.data;
window.hackCall = hackCall;
window.hackPayCall = hackPayCall;
window.hackApplyState = applyHackState;
window.hackRenderWindow = renderHackWindow;
window.hackRenderJailShop = openJailShop;

// ---------- JAIL /shop (secret grey market) ----------
const JAIL_SHOP_LIST = [
  ['metalSpoon', 'Metal Spoon', 10000, 'equip', '+1 click power on the barred window.'],
  ['strengthShot', 'Strength Shot', 50000, 'use', 'Click power x1.5 for 30s (stacks up to x7.5).'],
  ['crowbar', 'Crowbar', 125000, 'equip', '+3 click power on the barred window.'],
  ['laserCutter', 'Laser Cutter', 300000, 'equip', 'Hold to cut at 10 cps; 5s straight triggers x5 Overdrive.'],
  ['c4', 'C4', 625000, 'use', 'Instantly blows the barred window open.'],
  ['bailTicket', 'Bail Ticket', 1000000, 'passive', 'Free automatic bail whenever you are eligible for bail.'],
  ['shopCodes', 'Shop and Codes Access', 5000000, 'passive', 'Use the Shop (unequip white theme, music, profile decorating) and Codes while in jail.'],
  ['gamesFriends', 'Games and Friends Access', 5000000, 'passive', 'Open Games and Friends while in jail (no Orb earning from Games).'],
  ['chatterbox', 'Chatterbox Pass Unlimited', 7500000, 'passive', 'Unlimited jail DM texts and server chat access.'],
  ['smoothCriminal', 'Smooth Criminal', 10000000, 'passive', 'The barred window is always open for you to escape.'],
  ['cleanTicket', 'Clean Ticket', 25000000, 'passive', 'Free bail no matter the crime; 10% chance to lose the ticket each use.'],
];
function jailShopModalHtml() {
  const d = st.data || {};
  const js = d.jailShop || {};
  const owned = js.owned || {};
  const ticks = js.equipped === 'spoon' || js.equipped === 'crowbar' || js.equipped === 'laser' ? js.equipped : '';
  return `${JAIL_SHOP_LIST.map(([id, name, cost, kind, desc]) => {
    const isOwned = !!owned[id] || (id === 'strengthShot' ? js.strengthShots > 0 : id === 'c4' ? js.c4 > 0 : id === 'cleanTicket' ? !!js.cleanTicket : false);
    const canUse = (id === 'strengthShot' && js.strengthShots > 0) || (id === 'c4' && js.c4 > 0);
    const equipKey = id === 'metalSpoon' ? 'spoon' : id === 'crowbar' ? 'crowbar' : id === 'laserCutter' ? 'laser' : '';
    let btn = '';
    if (kind === 'equip' && owned[id]) {
      btn = equipKey === ticks
        ? `<button type="button" class="btn-secondary slim" data-jshop-unequip="1">Unequip</button>`
        : `<button type="button" class="btn-accent-inline slim" data-jshop-equip="${id}">Equip</button>`;
    } else if (canUse) {
      btn = `<button type="button" class="btn-accent-inline slim" data-jshop-use="${id}">Use</button>`;
    } else if (!isOwned || kind === 'use') {
      btn = `<button type="button" class="btn-accent-inline slim" data-jshop-buy="${id}">Buy (${fmt(cost)})</button>`;
    } else {
      btn = '<span class="htc-lock">OWNED</span>';
    }
    return `<div class="bm-card">
      <div class="bm-tier-row"><span class="bm-tier-badge">${e(name)}</span><span class="bm-cost">${fmt(cost)} Orbs</span></div>
      <div class="bm-name">${e(name)}</div>
      <div class="bm-sub">${e(desc)}</div>
      ${id === 'strengthShot' && js.strengthStacks > 0 ? `<div class="bm-sub">Stacks: ${js.strengthStacks}${Number(js.strengthUntil) > Date.now() ? ` (${fmtLeft(Number(js.strengthUntil) - Date.now())} left)` : ''}</div>` : ''}
      <div class="bm-act">${btn}</div>
    </div>`;
  }).join('')}`;
}
function openJailShop() {
  let ov = $('jail-shop-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'jail-shop-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.72);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
    document.body.appendChild(ov);
    ov.addEventListener('click', ev => { if (ev.target === ov) ov.remove(); });
  }
  const draw = () => {
    const cur = ov;
    if (!cur) return;
    cur.innerHTML = `<div style="background:#fff;color:#0f172a;border-radius:14px;max-width:760px;width:100%;max-height:86vh;overflow:auto;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.45);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
        <div><div style="font-weight:800;font-size:18px;">Jail Shop</div><div style="font-size:12px;opacity:.7">Your secret hookup behind bars. Orbs only.</div></div>
        <button type="button" id="jail-shop-close" class="btn-secondary slim">✕</button>
      </div>
      <div class="bm-grid">${jailShopModalHtml()}</div>
    </div>`;
    $('jail-shop-close').onclick = () => cur.remove();
    cur.querySelectorAll('[data-jshop-buy]').forEach(b => {
      b.onclick = async () => {
        const id = b.dataset.jshopBuy;
        const meta = JAIL_SHOP_LIST.find(x => x[0] === id);
        b.disabled = true;
        try {
          const res = await hackPayCall('jail_shop_buy', { item: id }, { title: `Jail Shop: ${meta[1]}`, amount: meta[2] });
          applyHackState(res);
          if (res.egg && typeof eggFind === 'function') eggFind(res.egg);
          if (typeof toast === 'function') toast(`${meta[1]} purchased!`, 'success');
          draw();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
          b.disabled = false;
        }
      };
    });
    cur.querySelectorAll('[data-jshop-equip]').forEach(b => {
      b.onclick = async () => {
        const id = b.dataset.jshopEquip;
        b.disabled = true;
        try {
          const res = await hackCall('jail_shop_equip', { item: id });
          applyHackState(res);
          if (typeof toast === 'function') toast('Equipped!', 'success');
          if ($('jail-window-box')) renderJailWindowInChat();
          draw();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Equip failed.', 'error');
          b.disabled = false;
        }
      };
    });
    cur.querySelectorAll('[data-jshop-unequip]').forEach(b => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          const res = await hackCall('jail_shop_equip', { item: '' });
          applyHackState(res);
          if ($('jail-window-box')) renderJailWindowInChat();
          draw();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Unequip failed.', 'error');
          b.disabled = false;
        }
      };
    });
    cur.querySelectorAll('[data-jshop-use]').forEach(b => {
      b.onclick = async () => {
        const id = b.dataset.jshopUse;
        b.disabled = true;
        try {
          const res = await hackCall('jail_shop_use', { item: id });
          applyHackState(res);
          if (typeof toast === 'function') toast(id === 'c4' ? 'BOOM! The window is blown open — click it to escape!' : 'Strength Shot active!', 'success');
          if ($('jail-window-box')) renderJailWindowInChat();
          draw();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Use failed.', 'error');
          b.disabled = false;
        }
      };
    });
  };
  draw();
}

// "/shop" typed in any text box while jailed opens the Jail Shop instead of sending a message.
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (!window.isJailedClient()) return;
  const t = ev.target;
  if (!t) return;
  let val = '';
  if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') val = t.value || '';
  else if (t.isContentEditable) val = t.textContent || '';
  else return;
  if (val.trim().toLowerCase() !== '/shop') return;
  ev.preventDefault();
  ev.stopPropagation();
  if (t.isContentEditable) t.textContent = ''; else t.value = '';
  openJailShop();
}, true);

window.hackInitForUser = function () {
  if (st.pollTimer) clearInterval(st.pollTimer);
  st.data = null;
  st.session = null;
  st.scanResult = null;
  st.winOpen = false;
  if ($('hack-win')) $('hack-win').classList.add('hidden');
  removeJailBanner();
  removeJailWindow();
  setTimeout(() => { refreshHackStatus(); }, 1800);
  st.pollTimer = setInterval(() => {
    if (typeof myUid !== 'undefined' && myUid) refreshHackStatus();
  }, 45000);
};
})();
