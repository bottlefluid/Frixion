// ============================================================
// FRIXION HACKER CONSOLES, FBI, COURT, JAIL, WANTED, PROFILE VISIBILITY (#116)
// & BANK SECURITY UPGRADES (#117)
// #128: Black Market goods (Darkest Shades, Identity Erasing, Wanted Removal), the heat reducers list, jail /shop
// hooks (window.FxJail: click power, Laser Cutter hold, Smooth Criminal, passes), the staff Escape button, the online
// heartbeat (a star off per hour online), Reset stars, the display-name disguise, Flashbang and auto-bail toasts, and
// window.FxCardSec in the Bank's Security tab. Every hack status update is put on window.fxHackSummary and sent as the
// document event 'fx-hack-summary' (detail = the summary).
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
  { key: 'honeypot', name: 'Honeypot Decoy Card', tag: 'TRAP · MAX 2 HELD', cost: 15000, desc: 'Plants a fake Ghost Card among your real cards. Cracking it pays 0 Orbs and alerts FBI (+1 Wanted Star).' },
  { key: 'hw2fa', name: 'Hardware 2FA Key', tag: 'PASSIVE · PERMANENT', cost: 75000, desc: 'Raises the 2FA level on your cards (Tier 3 hackers get a quick check too) and cuts max attempts by 30%.' },
  { key: 'tripwire', name: 'Auto-Freeze Tripwire', tag: '7 DAYS OR 1 TRIGGER', cost: 10000, desc: 'If one hit drains over 25% of your card balance, freezes the card for 12 hours and sends a 1-click Replace alert.' },
  { key: 'insurance', name: 'FBI Fraud Insurance Plus+', tag: '14-DAY PASS', cost: 25000, desc: 'Raises the refund limit from 250K to 750K Orbs (refunds are taken back from the hacker), waives card replacement fees, and auto-tips FBI if caught within 24h.' },
  { key: 'vpnPing', name: 'VPN Masking Ping', tag: 'SINGLE-USE INTEL', cost: 20000, desc: 'After a hack, shows a blurred username hint for the attacker (e.g. K***r99) if the Orbs aren\'t laundered yet.' },
];

const st = {
  data: null,
  loading: null,     // the status call that's on its way
  winOpen: false,
  tab: 'market',     // 'market' | 'console' | 'launder' | 'privacy'
  activeTier: 1,
  scanResult: null,
  session: null,     // the hack that's open: { ...the open stage from the server, target, cardId, t0, crackedCard, maxSteal }
  pollTimer: null,
  clickQueue: 0,          // window clicks not sent yet (each one is sent as delta 1; the server multiplies by click power)
  clickQueueOd: false,    // one batch shares one Overdrive flag
  clickQueueEst: 0,       // what those clicks should add, going by the click power shown
  clickInflightEst: 0,    // the same for batches on their way to the server
  clickChain: Promise.resolve(),   // batches go one at a time, so an escape can wait for the last one
  clickFlushTimer: null,
  jwTookOver: false,      // window.FxJail took the last press (Laser Cutter hold), so its click doesn't count again
  escapeBusy: false,
  onlineTimer: null,      // the online heartbeat's check (every minute; a tick goes out every 5 minutes)
  tickBusy: false,
  lastTickAt: 0,
  fbToastAt: 0,           // Flashbang toasts: once per flashbang
  fbSeenUntil: 0,         // the forced theme end already told about
};
const ONLINE_TICK_MS = 5 * 60 * 1000;   // the online heartbeat (#128): every 5 minutes while visible, with 1+ stars
const HOUR_MS = 3600000;
const BM_ITEMS = [
  { key: 'darkestShades', name: 'Darkest Shades', tag: 'PASSIVE', cost: 200000,
    specs: ["Blocks the white theme a Flashbang Trigger puts on you", 'You still lose 10% credit score (10 points at 0 or less)'] },
  { key: 'identityErase', name: 'Identity Erasing', tag: 'SINGLE USE', cost: 1000000, eggs: 100,
    specs: ['Drops you to 0 stars and cuts your FBI heat in half', 'Laundering into 1 to 5 accounts always gets the lowest heat', 'Lost when an AI Judge sentences you'] },
  { key: 'wantedRemoval', name: 'Wanted Removal', tag: 'USED AT ONCE', cost: 50000,
    specs: ['Removes 1 star', 'Heat builds 5% slower for 60s, stacking up to 25%'] },
];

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
    return await window.bankWithPayment(label, amt, extra => hackCall(action, { ...body, ...extra }), { frozenOk: !!(meta && meta.frozenOk) });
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

// An answer's egg (res.egg, or a list in res.eggs) is claimed the usual way.
function eggFrom(res) {
  if (!res || typeof eggFind !== 'function') return;
  const ids = [...(Array.isArray(res.eggs) ? res.eggs : []), res.egg].filter(x => typeof x === 'string' && x);
  [...new Set(ids)].forEach(id => eggFind(id));
}

// A Bail Ticket or Clean Ticket paid a bail the moment the sentence started (#128): answer autoBail 'bail' | 'clean',
// lostClean = the Clean Ticket broke on the way.
function autoBailText(res) {
  if (!res || !res.autoBail) return '';
  return (res.autoBail === 'clean' ? 'Your Clean Ticket got you out.' : 'Your Bail Ticket got you out.')
    + (res.lostClean ? ' It broke.' : '');
}

// ---- Flashbang Trigger (#128) ----
// Hacking a card that has one forces the white theme on you for 5 minutes (server-written users.forcedTheme = { id,
// until }) and takes credit score. hack_drain's answer says so in flashbang = { theme: { id, until } | null (Darkest
// Shades), shades, credit (the new score), lost (points taken) } (creditDelta works too); the users doc is checked as
// well. One toast per flashbang.
function noteFlashbang(fb, fromProfile = false) {
  const o = fb && typeof fb === 'object' ? fb : {};
  const theme = o.theme && typeof o.theme === 'object' ? o.theme : null;
  const now = Date.now();
  const until = Number(theme && theme.until) || 0;
  const shades = !!(o.shades || o.darkestShades || o.blocked) || (!theme && Object.prototype.hasOwnProperty.call(o, 'theme'));
  if (until > now) {
    if (until <= st.fbSeenUntil) return;   // (already told about this one)
    st.fbSeenUntil = until;
  } else {
    if (now - st.fbToastAt < 5000) return;
    if (!shades) st.fbSeenUntil = Math.max(st.fbSeenUntil, now + 6 * 60 * 1000);   // (its theme turns up on the users doc next)
  }
  st.fbToastAt = now;
  if (typeof toast !== 'function') return;
  const credit = o.credit === undefined || o.credit === null || o.credit === '' ? NaN : Number(o.credit);
  const drop = o.lost != null ? Number(o.lost) || 0 : -(Number(o.creditDelta) || 0);   // (lost: points taken; creditDelta: the change)
  const creditTxt = !Number.isFinite(credit) ? ''
    : drop > 0 ? ` Your credit score dropped ${Math.round(drop).toLocaleString()} to ${Math.round(credit).toLocaleString()}.`
    : ` Your credit score is now ${Math.round(credit).toLocaleString()}.`;
  if (fromProfile) toast(`You were hit by a Flashbang Trigger. White theme for ${fmtLeft(until - now)} more.`, 'error');
  else if (until > now) toast(`That card had a Flashbang Trigger. White theme for ${fmtLeft(until - now)}.${creditTxt}`, 'error');
  else if (shades) toast(`Your Darkest Shades blocked a Flashbang Trigger.${creditTxt || ' You still lost some credit score.'}`, 'error');
  else toast(`That card had a Flashbang Trigger.${creditTxt}`, 'error');
}
function checkForcedTheme() {
  const ft = typeof myProfile !== 'undefined' && myProfile ? myProfile.forcedTheme : null;
  const until = Number(ft && ft.until) || 0;
  if (until > Date.now() + 1000 && until > st.fbSeenUntil) noteFlashbang({ theme: ft }, true);
}

// ---- Heat reducers (#128): summary.heatMods = [{ id, name, pct, text, ... }] (frixion-fbi.js's heatMods(); pct = how
// much less heat each gain is, 0 for Identity Erasing) plus the disguise and Identity Erasing if they're missing ----
const HEAT_MOD_NOTES = [
  [/respect/i, 'From people buying gifts off your wishlist'],
  [/disguis/i, "Your new display name. Lasts until you're back to 0 stars"],
  [/removal/i, 'Each one wears off after 60s'],
  [/identit/i, 'Lowest heat when laundering into 1 to 5 accounts'],
];
function heatModRows(d) {
  const rows = [];
  const now = Date.now();
  (Array.isArray(d && d.heatMods) ? d.heatMods : []).forEach(m => {
    if (!m || typeof m !== 'object') return;
    let pct = Number(m.pct) || 0;
    if (pct > 0 && pct < 1) pct *= 100;   // (sent as a fraction)
    const id = String(m.id || '');
    const name = String(m.name || id || 'Heat reducer');
    const known = HEAT_MOD_NOTES.find(([re]) => re.test(id) || re.test(name));
    let note = known ? known[1] : String(m.text || m.note || m.desc || '');
    // Wanted Removal: how many are going and when the next one wears off
    const stacks = Number(m.stacks) || 0;
    const nextDrop = Number(m.nextDropAt) || 0;
    if (known && /removal/i.test(id + ' ' + name) && stacks > 0) {
      note = `${stacks} going${nextDrop > now ? `, the next wears off in ${fmtLeft(nextDrop - now)}` : ''}`;
    }
    rows.push({ id, name, pct: Math.max(0, Math.min(100, Math.round(pct * 10) / 10)), note });
  });
  const has = re => rows.some(r => re.test(r.id) || re.test(r.name));
  if (d && d.wanted && d.wanted.disguise && !has(/disguis/i)) rows.push({ id: 'disguise', name: 'New display name', pct: 10, note: HEAT_MOD_NOTES[1][1] });
  if (d && d.identityErased && !has(/identit/i)) rows.push({ id: 'identityErase', name: 'Identity Erasing', pct: 0, note: HEAT_MOD_NOTES[3][1] });
  return rows;
}
// For the Buffs window (script.js): what's cutting your heat right now, without Respected Status (it's listed there)
window.hackHeatRows = () => {
  const d = st.data || {}, now = Date.now();
  return heatModRows({ ...d, heatMods: (Array.isArray(d.heatMods) ? d.heatMods : []).filter(m => m && !/respect/i.test(String(m.id)) && !(Number(m.endsAt) > 0 && Number(m.endsAt) <= now)) });
};
function heatModsHtml(d) {
  const rows = heatModRows(d);
  // The ones that slow heat gains multiply together (Identity Erasing's halving was a one-off, so it's left out).
  const withPct = rows.filter(r => r.pct > 0 && !/identit/i.test(r.id + ' ' + r.name));
  const total = Math.round((1 - withPct.reduce((m, r) => m * (1 - r.pct / 100), 1)) * 1000) / 10;
  return `<div class="hc-heat-mods">
    <div class="hc-lbl">Heat reducers</div>
    ${rows.length ? `<ul class="hc-hm-list">${rows.map(r => `<li class="hc-hm-row">
      <span class="hc-hm-name">${e(r.name)}</span>
      <span class="hc-hm-note">${e(r.note)}</span>
      <span class="hc-hm-pct">${r.pct > 0 ? `-${e(String(r.pct))}% heat` : 'On'}</span>
    </li>`).join('')}</ul>
    ${withPct.length > 1 ? `<div class="hc-hm-total">In total, heat builds <b>${e(String(total))}%</b> slower.</div>` : ''}`
    : '<div class="hc-hm-empty">No active heat reducers. Respected Status, Wanted Removal, Identity Erasing and a new display name while wanted reduce heat.</div>'}
  </div>`;
}

// ---------- JAIL ENFORCEMENT & BARRED WINDOW ----------
window.isJailedClient = function () {
  return !!(st.data && st.data.jail && st.data.jail.active && Number(st.data.jail.until) > Date.now());
};

// Jail /shop passes (#128): summary.jailShop.passes = { shop, games, chat }. They're permanent, and only matter in jail.
window.jailPass = function (kind) {
  const p = st.data && st.data.jailShop && st.data.jailShop.passes;
  return !!(p && p[kind]);
};
// Jail puts you in the white theme unless you have Shop and Codes Access (script.js's theme code should ask this).
window.jailForcesWhite = function () { return window.isJailedClient() && !window.jailPass('shop'); };
// Which pass lifts a jailGuardNav() label: Shop and Codes Access (Shop, Codes, music, decorating), Games and Friends
// Access, Chatterbox Pass Unlimited (Servers and chat). Earning Orbs never opens up. Kept the same as
// functions/_lib/frixion-jail.js's jailPassForLabel() (plus profiles, which only the page asks about).
function jailPassForLabel(label) {
  const s = String(label || '').toLowerCase();
  if (!s || /\bearn/.test(s)) return '';
  if (/\b(shop|bundle|banners?|wish ?list|codes?|seasonal pass|music|decorat\w*|avatars?|profiles?|themes?|fonts?|deliver\w*|holiday|winter|factory|driver)\b/.test(s)) return 'shop';
  if (/\b(games?|friends?)\b/.test(s)) return 'games';
  if (/\b(servers?|chat|texts?|messages?)\b/.test(s)) return 'chat';
  return '';
}

window.jailGuardNav = function (featureLabel = 'use that') {
  if (!window.isJailedClient()) return true;
  const pass = jailPassForLabel(featureLabel);
  if (pass && window.jailPass(pass)) return true;
  const j = st.data.jail;
  const left = fmtLeft(Number(j.until) - Date.now());
  if (typeof toast === 'function') {
    toast(`Locked in Solitary (${left} left): cannot ${featureLabel}. Chat in DMs${j.bailEligible ? ', pay bail,' : ''} or break the window.`, 'error');
  }
  return false;
};

function restoreOwnThemes() {
  if (typeof myProfile !== 'undefined' && myProfile && typeof applyTheme === 'function') {
    applyTheme(myProfile.theme || 'dark');
    if (typeof applyShopTheme === 'function') applyShopTheme(myProfile.equippedTheme || null);
    if (typeof renderSelfPanel === 'function') renderSelfPanel();
  }
}

function syncJailUiState() {
  const jailed = window.isJailedClient();
  const wasJailed = document.body.classList.contains('is-jailed');
  const forceWhite = jailed && !window.jailPass('shop');
  const wasWhite = document.body.classList.contains('jail-white');
  document.body.classList.toggle('is-jailed', jailed);
  document.body.classList.toggle('jail-white', forceWhite);

  // (out right when the time is up, not with the next look at the server)
  clearTimeout(st.jailEndTimer);
  if (jailed) st.jailEndTimer = setTimeout(() => { syncJailUiState(); refreshHackStatus(); }, Math.min(Number(st.data.jail.until) - Date.now() + 300, 2e9));

  if (jailed) {
    if (forceWhite) {
      // Force white theme (solitary confinement)
      document.body.classList.remove('theme-ash', 'theme-onyx');
      document.body.classList.add('theme-light');
      document.body.dataset.theme = 'light';
      document.documentElement.style.colorScheme = 'light';
      if (typeof applyShopTheme === 'function') applyShopTheme(null);
      document.body.classList.remove('shop-theme-active');
    } else if (wasWhite) {
      restoreOwnThemes();   // Shop and Codes Access: the white comes off
    }
    renderJailBanner();
    renderJailWindowInChat();
    if (typeof renderSelfPanel === 'function') renderSelfPanel();
    if (!wasJailed && typeof goHomePage === 'function') {
      const cv = $('chat-view');
      const inServer = typeof currentServerId !== 'undefined' && !!currentServerId && !window.jailPass('chat');   // (Chatterbox Pass: servers are fine)
      if (inServer || !cv || cv.classList.contains('hidden')) goHomePage('friends');
    }
  } else if (wasJailed) {
    removeJailBanner();
    removeJailWindow();
    st.clickQueue = 0; st.clickQueueEst = 0; st.clickInflightEst = 0;
    if (st.clickFlushTimer) { clearTimeout(st.clickFlushTimer); st.clickFlushTimer = null; }
    restoreOwnThemes();
  }

  if (st.data && st.data.court && st.data.court.active) {
    openCourtModal();
  } else if ($('court-submit-btn') && !$('court-submit-btn').disabled) {
    closeCourtModal();   // (the case is over: answered in another tab. Not while its verdict is on the way or on screen)
  }
}

function removeJailBanner() {
  const b = $('fbi-jail-bar');
  if (b) b.remove();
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
  const textsHtml = window.jailPass('chat')
    ? '<b>Unlimited</b> texts'
    : `<b>${remMsgs}/${j.msgsMax || 15}</b> DM texts remaining`;
  bar.innerHTML = `<span class="jail-bar-txt"><b>SOLITARY CONFINEMENT</b> · ${e(left)} left · ${textsHtml}</span>`
    + (j.bailEligible
      ? `<button type="button" class="btn-secondary slim" id="jail-bar-bail">Pay Bail (${fmt(j.bailCost)})</button>`
      : `<span class="jail-nobail">Not eligible for bail</span>`)
    + (j.staffEscape ? '<button type="button" class="btn-accent-inline slim jail-staff-escape" id="jail-bar-escape">Escape</button>' : '');
  const bailBtn = $('jail-bar-bail');
  if (bailBtn) {
    bailBtn.onclick = () => payBailFlow(typeof myUid !== 'undefined' ? myUid : '', j.bailCost);
  }
  const escBtn = $('jail-bar-escape');
  if (escBtn) escBtn.onclick = () => staffEscapeFlow(escBtn);
  void main;
}

// Staff who land in jail get a free way out with no stars (#128). The server checks the real rank.
async function staffEscapeFlow(btn) {
  if (btn) btn.disabled = true;
  try {
    const res = await hackCall('staff_escape');
    applyHackState(res);
    eggFrom(res);
    if (typeof toast === 'function') toast("You're out. No stars added.", 'success');
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || "Could not get you out.", 'error');
    if (btn && btn.isConnected) btn.disabled = false;
  }
}

function removeJailWindow() {
  const w = $('jail-window-box');
  if (w) w.remove();
}

const JAIL_HITS = 1000000;   // (#155; as in functions/_lib/frixion-jail.js)
function cellWindowSvg(clicks, open = false) {
  if (open) clicks = JAIL_HITS;
  clicks = Math.floor(clicks);
  const brokenAll = clicks >= JAIL_HITS;
  const s3 = clicks >= JAIL_HITS * .75;
  const s2 = clicks >= JAIL_HITS * .5;
  const s1 = clicks >= JAIL_HITS * .25;
  const stageLabel = open
    ? "The window is open. Click to escape."
    : brokenAll
    ? 'All bars broken. Click once more to escape.'
    : `Barred Cell Window (${clicks.toLocaleString()}/${JAIL_HITS.toLocaleString()} hits${s3 ? ' · Nearly broken' : s2 ? ' · Heavy damage' : s1 ? ' · Cracked' : ''})`;
  // fine cracks that grow with every hit, long before the first bar gives way
  const grown = Math.round(100 * Math.min(1, clicks / (JAIL_HITS * .75)) ** .3), hair = brokenAll ? '' : ['M9 60l9 4 5 11 10 3 7 9', 'M115 30l-8 5-3 10-9 4-3 9', 'M52 9l3 8-6 7 4 9'].map(d => `<path d="${d}" pathLength="100" stroke-dasharray="${grown} 200" stroke="#94a3b8" stroke-width="1.1" fill="none" stroke-linejoin="round"/>`).join('');
  const crackSvg = hair + (s1 ? '<path d="M18 14l9 14-6 18M92 18l-10 16 8 15" stroke="#dc2626" stroke-width="1.6" fill="none" opacity=".75"/>' : '');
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

// ---- window.FxJail (jailshop.js, #128) ----
// FxJail.power() is the click power to show (a number, or { power, od }); FxJail.isWindowOpen() is Smooth Criminal;
// FxJail.handlePointerDown(ev, windowEl, sendClicks) returns true when it takes the press over (Laser Cutter hold) and
// then calls sendClicks(delta, od) itself (or sendClicks({ delta, od })). Without jailshop.js the summary's jailShop
// block is used.
function fxJail() { const f = window.FxJail; return f && typeof f === 'object' ? f : null; }
function jailPowerNow() {
  const f = fxJail();
  let p = NaN;
  if (f && typeof f.power === 'function') {
    try { const v = f.power(); p = Number(v && typeof v === 'object' ? v.power : v); } catch (_) {}
  }
  if (!(p > 0)) p = Number(st.data && st.data.jailShop && st.data.jailShop.power) || 1;
  return Math.max(1, p);
}
function fxJailOd() {
  const f = fxJail();
  if (!f) return false;
  try {
    if (typeof f.isOverdrive === 'function') return !!f.isOverdrive();
    if (typeof f.overdrive === 'function') return !!f.overdrive();
    if (typeof f.power === 'function') { const v = f.power(); return !!(v && typeof v === 'object' && v.od); }
  } catch (_) {}
  return false;
}
function jailWindowOpenNow() {
  const f = fxJail();
  if (f && typeof f.isWindowOpen === 'function') {
    try { if (f.isWindowOpen()) return true; } catch (_) {}
  }
  return !!(st.data && st.data.jailShop && st.data.jailShop.smooth);
}
const fmtPow = p => String(Math.round(p * 10) / 10);
// The count shown: the server's last word plus what was clicked since (by the click power shown).
function jailClicksShown() {
  const srv = Number(st.data && st.data.jail && st.data.jail.clicks) || 0;
  return Math.min(JAIL_HITS, srv + st.clickQueueEst + st.clickInflightEst);
}

function paintJailWindow() {
  const box = $('jail-window-box');
  if (!box || !st.data || !st.data.jail) return;
  const open = jailWindowOpenNow();
  let art = box.querySelector('.jw-art');
  if (!art) {
    art = document.createElement('span');
    art.className = 'jw-art';
    box.insertBefore(art, box.firstChild);
  }
  art.innerHTML = cellWindowSvg(jailClicksShown(), open)
    + (open ? '' : `<span class="jw-power">Click power x${e(fmtPow(jailPowerNow()))}</span>`);
  box.classList.toggle('is-open', open);
}

function renderJailWindowInChat() {
  if (!window.isJailedClient()) { removeJailWindow(); return; }
  const chatView = $('chat-view');
  const inDm = typeof currentView !== 'undefined' && (currentView === 'dm' || currentView === 'groupdm');   // DMs and group chats (#130)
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
    // Laser Cutter: window.FxJail takes the press over and sends its own clicks while it's held.
    box.addEventListener('pointerdown', ev => {
      st.jwTookOver = false;
      const f = fxJail();
      if (!f || typeof f.handlePointerDown !== 'function' || !window.isJailedClient() || st.escapeBusy) return;
      if (jailWindowOpenNow() || jailClicksShown() >= JAIL_HITS) return;   // that click is the escape
      try { st.jwTookOver = f.handlePointerDown(ev, box, sendJailClicks) === true; } catch (_) { st.jwTookOver = false; }
    });
    box.addEventListener('click', ev => {
      if (st.jwTookOver && ev.detail !== 0) { st.jwTookOver = false; return; }   // (a keyboard press has detail 0)
      st.jwTookOver = false;
      if (!window.isJailedClient() || st.escapeBusy) return;
      if (jailWindowOpenNow() || jailClicksShown() >= JAIL_HITS) { jailEscapeFlow(); return; }
      queueJailClicks(1, fxJailOd());
    });
  }
  paintJailWindow();
}

// The callback handed to FxJail.handlePointerDown: sendClicks(delta, od) or sendClicks({ delta, od }).
function sendJailClicks(delta, od) {
  if (delta && typeof delta === 'object') { od = delta.od; delta = delta.delta; }
  const n = Math.max(0, Math.floor(Number(delta) || 0));
  if (!n || !window.isJailedClient() || st.escapeBusy || !$('jail-window-box')) return;
  queueJailClicks(n, !!od);
}

function queueJailClicks(n, od) {
  if (!st.data || !st.data.jail) return;
  if (jailClicksShown() >= JAIL_HITS) return;   // all bars down: the next click is the escape
  od = !!od;
  if (st.clickQueue > 0 && st.clickQueueOd !== od) flushJailClicks();   // one batch, one Overdrive flag
  st.clickQueue += n;
  st.clickQueueOd = od;
  st.clickQueueEst += n * jailPowerNow();
  paintJailWindow();
  if (st.clickQueue >= 60 || jailClicksShown() >= JAIL_HITS) {
    flushJailClicks();
  } else if (!st.clickFlushTimer) {
    st.clickFlushTimer = setTimeout(flushJailClicks, 2500);
  }
}

// Sends the waiting clicks as one jail_window_click { delta, od } (batches go one at a time). Returns the chain.
function flushJailClicks() {
  if (st.clickFlushTimer) { clearTimeout(st.clickFlushTimer); st.clickFlushTimer = null; }
  const q = st.clickQueue;
  if (!q) return st.clickChain;
  const od = st.clickQueueOd;
  const est = st.clickQueueEst;
  st.clickQueue = 0;
  st.clickQueueEst = 0;
  st.clickInflightEst += est;
  st.clickChain = st.clickChain.then(async () => {
    try {
      const res = await hackCall('jail_window_click', od ? { delta: q, od: true } : { delta: q });
      if (st.data && st.data.jail && res && res.clicks != null) {
        st.data.jail.clicks = Math.max(Number(st.data.jail.clicks) || 0, Number(res.clicks) || 0);
      }
    } catch (_) {
    } finally {
      st.clickInflightEst = Math.max(0, st.clickInflightEst - est);
      paintJailWindow();
    }
  });
  return st.clickChain;
}

// Breaks out through the window: all the hits in (C4 puts them all in), or Smooth Criminal's open window.
async function jailEscapeFlow() {
  if (!window.isJailedClient() || st.escapeBusy) return null;
  st.escapeBusy = true;
  const open = jailWindowOpenNow();
  try {
    // Flush any pending queue first (and wait for batches already on their way), then escape
    if (!open) await flushJailClicks();
    const res = await hackCall('jail_escape');
    applyHackState(res);
    if (typeof eggFind === 'function') eggFind('jailbreak');
    if (typeof toast === 'function') {
      if (!open) toast('You escaped. You are now wanted by the FBI.', 'error');
      else toast(Number(res && res.wanted && res.wanted.stars) > 0 ? 'You escaped through the window. You are now wanted by the FBI.' : 'You escaped through the window.', 'error');
    }
    return res;
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Escape failed.', 'error');
    st.escapeBusy = false;
    await refreshHackStatus();   // (the count shown was off: get the real one)
    return null;
  } finally {
    st.escapeBusy = false;
  }
}
window.hackJailEscape = jailEscapeFlow;

// Jail /shop (#128): sending exactly "/shop" (any case) from any message box while jailed opens the jail shop instead.
// script.js asks this first in its send paths: true = it was handled (open the shop, clear the box, send nothing).
window.hackJailShopCommand = function (text) {
  if (!/^\s*\/shop\s*$/i.test(String(text == null ? '' : text)) || !window.isJailedClient()) return false;
  const f = fxJail();
  if (!f || typeof f.open !== 'function') return false;
  try { f.open(); } catch (_) { return false; }
  return true;
};

// /jail (#154): script.js shows the warning over the message box and calls this on Enter. The server does the rest.
window.hackSelfJail = async function () {
  if (st.selfJailBusy || window.isJailedClient()) return false;
  st.selfJailBusy = true;
  try {
    const res = await hackCall('jail_self');
    await cellDoor(() => applyHackState(res));
    eggFrom(res);
    return true;
  } catch (err) {
    if (typeof toast === 'function') toast((err && err.message) || 'Could not do that. Try again.', 'error');
    refreshHackStatus();
    return false;
  } finally {
    st.selfJailBusy = false;
  }
};

// The cell door slides shut over the page, then you're on the inside of it. Stands still = not shown at all.
function cellDoor(shut) {
  if (typeof fxStill === 'function' && fxStill()) { shut(); return Promise.resolve(); }
  const d = document.createElement('div');
  d.className = 'cell-door';
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<div class="cell-door-bars"><i></i><i></i></div>';
  document.body.appendChild(d);
  return new Promise(done => setTimeout(() => {
    try { shut(); } finally { d.classList.add('is-in'); setTimeout(() => d.remove(), 1400); done(); }
  }, 900));
}

window.hackRenderChatHooks = function () {
  if (window.isJailedClient()) renderJailWindowInChat();
  else removeJailWindow();
};

// view: what it goes to ('dm', 'groupdm' or 'gdm'; the main composer's is the open view). Everything but a Server is a DM here.
// throws: the caller shows the reason itself (otherwise it's shown here and the answer is false).
window.hackBeforeSendDm = async function (view = typeof currentView === 'undefined' ? 'dm' : currentView, throws = false) {
  const no = text => { if (throws) throw new Error(text); if (typeof toast === 'function') toast(text, 'error'); return false; };
  if (!window.isJailedClient()) return true;
  if (window.jailPass('chat')) return true;   // Chatterbox Pass Unlimited: no text limit (#128)
  if (!['dm', 'groupdm', 'gdm'].includes(view)) return no('While in Jail, you can only send DMs.');
  const j = st.data.jail;
  if ((Number(j.msgsUsed) || 0) >= (Number(j.msgsMax) || 15)) return no(`You're out of jail DMs. ${j.bailEligible ? 'Pay bail or break' : 'Break'} out.`);
  try { applyHackState(await hackCall('jail_consume_msg')); }
  catch (e) { return no((e && e.message) || 'Could not send that. Try again.'); }
  return true;
};

// ---------- FBI COURT MODAL ----------
// The judge's gavel: it lifts and comes down on its block, again and again while the judge reads, once for the verdict
const GAVEL_SVG = `<svg class="gavel" viewBox="0 0 48 40" width="42" height="35" aria-hidden="true"><path d="M25 34.500h20a2 2 0 0 0 0-4H25a2 2 0 0 0 0 4z" fill="#7a4a21"/><path d="M28 30.500h14l-1.500-3h-11z" fill="#9a6230"/><g class="gavel-arm"><path d="M4 21.500 30.500 13.200l.9 2.900L4.900 24.400a1.500 1.500 0 0 1-.9-2.900z" fill="#a86c35"/><path d="M29.200 5.400h9.600v19.200h-9.600z" transform="rotate(-17.400 34 15)" fill="#8a5527"/><path d="M28.200 4.200h11.600v3.400H28.200zM28.200 22.400h11.600v3.400H28.200z" transform="rotate(-17.400 34 15)" fill="#b87a3e"/><path d="M30.700 7.600h1.700v14.800h-1.700z" transform="rotate(-17.400 34 15)" fill="#a86c35"/></g></svg>`;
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
  // Every summary comes through here (every 45 seconds, and after most clicks): the same case isn't drawn again, or your
  // statement would be gone while you type it.
  const box = $('court-body');
  const key = 'c' + ((st.data && st.data.court && st.data.court.createdAt) || 0);
  if (!modal.classList.contains('hidden') && box.dataset.key === key) return;
  modal.classList.remove('hidden');
  box.dataset.key = key;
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
      <textarea id="court-stmt" class="fld-input" rows="3" maxlength="450" placeholder="Explain your defense"></textarea>
    </div>
    <button type="button" class="btn-accent-inline" id="court-submit-btn" style="margin-top:8px;">Face the AI Judge</button>
    <div id="court-wait" class="court-wait hidden" role="status">${GAVEL_SVG}<span>The AI Judge is reading your case...</span></div>
    <div id="court-verdict-box" class="hidden" aria-live="polite"></div>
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
    const wait = $('court-wait'), locked = on => { btn.disabled = on; $('court-stmt').disabled = on; box.querySelectorAll('[data-plea]').forEach(b => { b.disabled = on; }); btn.classList.toggle('hidden', on); wait.classList.toggle('hidden', !on); };
    locked(true);
    try {
      const statement = ($('court-stmt').value || '').trim();
      const res = await hackCall('court_plea', { plea, statement });
      const v = res.verdict || {};
      const vb = $('court-verdict-box');
      const bailNote = autoBailText(res);   // a Bail Ticket or Clean Ticket paid it at once (#128)
      if (bailNote) res.autoBailShown = true;
      vb.classList.remove('hidden');
      vb.innerHTML = `<div class="court-verdict ${v.guilty ? 'is-guilty' : 'is-free'}">
        <div class="cv-title">${GAVEL_SVG}${v.guilty ? `GUILTY: ${v.sentenceDays} Real Day${v.sentenceDays === 1 ? '' : 's'} in Jail` : 'NOT GUILTY: Charges Dismissed'}</div>
        <div class="cv-speech">${e(v.speech || '')}</div>
        ${bailNote ? `<div class="court-autobail">${e(bailNote)}</div>` : ''}
        <button type="button" class="btn-secondary slim" id="court-ack-btn">Acknowledge Ruling</button>
      </div>`;
      wait.classList.add('hidden');
      vb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      $('court-ack-btn').onclick = () => {
        applyHackState(res);
        closeCourtModal();
      };
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Court error.', 'error');
      locked(false);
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

// The Black Market's other goods (#128): Darkest Shades, Identity Erasing, Wanted Removal (bought with bm_buy).
function bmGoodsHtml(d, eggCount) {
  const stars = Number(d.wanted && d.wanted.stars) || 0;
  const removal = heatModRows(d).find(r => /removal/i.test(r.id + ' ' + r.name));
  return BM_ITEMS.map(it => {
    let act = '';
    let note = '';
    let owned = false;
    if (it.key === 'darkestShades' && d.darkestShades) {
      owned = true;
      act = '<button type="button" class="btn-secondary slim" disabled>Owned</button>';
    } else if (it.key === 'identityErase' && d.identityErased) {
      owned = true;
      act = '<button type="button" class="btn-secondary slim" disabled>Active</button>';
    } else if (it.key === 'wantedRemoval' && stars < 1) {
      act = '<button type="button" class="btn-secondary slim" disabled>No stars to remove</button>';
    } else {
      act = `<button type="button" class="btn-accent-inline slim" data-buy-bm="${it.key}">Buy (${fmt(it.cost)})</button>`;
    }
    if (it.eggs && !owned) {
      note = `<div class="bm-req${eggCount >= it.eggs ? ' is-met' : ''}">Needs ${fmt(it.eggs)} Easter Eggs (you have ${fmt(eggCount)})</div>`;
    }
    if (it.key === 'wantedRemoval' && removal && removal.pct > 0) {
      note = `<div class="bm-live">Active: heat builds ${e(String(removal.pct))}% slower</div>`;
    }
    return `<div class="bm-card bm-good${owned ? ' is-owned' : ''}">
      <div class="bm-tier-row"><span class="bm-tier-badge">${e(it.tag)}</span><span class="bm-cost">${fmt(it.cost)} Orbs${it.eggs ? ` + ${fmt(it.eggs)} Easter Eggs` : ''}</span></div>
      <div class="bm-name">${e(it.name)}</div>
      <ul class="bm-specs">${it.specs.map(s => `<li>${e(s)}</li>`).join('')}</ul>
      ${note}
      <div class="bm-act">${act}</div>
    </div>`;
  }).join('');
}

const BM_BOUGHT = {
  darkestShades: "Darkest Shades on. Flashbangs are blocked.",
  identityErase: 'Identity erased. Your stars are gone and your heat is halved.',
  wantedRemoval: '1 star removed. Heat builds 5% slower for the next 60s.',
};

function renderBlackMarketBody(body) {
  const d = st.data || {};
  const tiers = d.tiers || [];
  const eggCount = typeof eggFoundSet !== 'undefined' ? eggFoundSet.size : 0;
  const stars = Number(d.wanted && d.wanted.stars) || 0;
  // A star wears off per hour online (#128): wanted.nextStarMs is the online time left until the next one (or worked out
  // from wanted.onlineMs, the online time counted toward it).
  const w = d.wanted || {};
  const nextMs = Number(w.nextStarMs) > 0 ? Number(w.nextStarMs)
    : Number.isFinite(Number(w.onlineMs)) && w.onlineMs != null ? HOUR_MS - (Math.max(0, Number(w.onlineMs)) % HOUR_MS) : 0;
  const nextStarTxt = stars > 0 && nextMs > 0 ? ` · Next star off in ${e(fmtLeft(nextMs))} online` : '';
  body.innerHTML = `
    <div class="bm-intro">
      ${FBI_ICON_SVG}
      <div>
        <div class="bm-title">Encrypted Hardware Shop</div>
        <div class="bm-sub">Found Eggs: <b>${eggCount}</b> · Wanted: <b>${stars}/5 ★</b>${nextStarTxt}</div>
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
    <div class="bm-section-title">Other goods</div>
    <div class="bm-grid">${bmGoodsHtml(d, eggCount)}</div>
  `;
  body.querySelectorAll('[data-open-tier]').forEach(b => {
    b.onclick = () => { st.activeTier = Number(b.dataset.openTier); st.tab = 'console'; st.session = null; renderHackWindow(); };
  });
  body.querySelectorAll('[data-buy-bm]').forEach(b => {
    b.onclick = async () => {
      const it = BM_ITEMS.find(x => x.key === b.dataset.buyBm);
      if (!it) return;
      b.disabled = true;
      try {
        const res = await hackPayCall('bm_buy', { item: it.key }, { title: it.name, amount: it.cost });
        applyHackState(res);
        eggFrom(res);
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        renderHackWindow();
        if (typeof toast === 'function') toast(BM_BOUGHT[it.key] || `Bought ${it.name}.`, 'success');
      } catch (err) {
        if (!err.cancelled && typeof toast === 'function') toast(err.message || `Could not buy ${it.name}.`, 'error');
        if (b.isConnected) b.disabled = false;
      }
    };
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
        if (typeof toast === 'function') toast(`${CONSOLE_META[t].name} unlocked.`, 'success');
      } catch (err) {
        if (!err.cancelled && typeof toast === 'function') toast(err.message || 'Could not unlock console.', 'error');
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
      <input type="number" inputmode="numeric" id="hc-t2-hh" min="0" max="23" value="${Number(d.settings?.tier2Hour) || 0}" class="fld-input hc-num">:
      <input type="number" inputmode="numeric" id="hc-t2-mm" min="0" max="59" value="${Number(d.settings?.tier2Min) || 0}" class="fld-input hc-num">
      <input type="text" id="hc-t2-tz" value="${e(d.settings?.tier2Tz || 'UTC')}" placeholder="America/New_York" class="fld-input hc-tz">
      <button type="button" class="btn-secondary slim" id="hc-save-cfg">Save</button>
    </div>` : ''}
    ${t === 3 ? `<div class="hc-settings-row">
      <label class="toggle-switch"><input type="checkbox" id="hc-t3-untrace"${(d.untraceableLocked || d.settings?.untraceable !== false) ? ' checked' : ''}${d.untraceableLocked ? ' disabled' : ''}><span class="toggle-slider"></span></label>
      <span>Untraceable Mode <small>${d.untraceableLocked ? '(Locked ON for Owner &amp; Co-Owner. Use /sfmode to turn off)' : '(turn OFF to encounter FBI Court &amp; Prison Easter Eggs)'}</small></span>
    </div>` : ''}
    <div class="hc-scan-row">
      <input type="text" id="hc-target-inp" class="fld-input" placeholder="Target username" value="${e(st.scanResult?.target || '')}">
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
    let target = ($('hc-target-inp').value || '').trim();
    if (!target) return;
    $('hc-scan-btn').disabled = true;
    try {
      target = ((await findAccount(target)) || { name: target }).name;   // (in any capitals)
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
    area.innerHTML = '<div class="hc-empty">Enter a username to scan Debit cards.</div>';
    return;
  }
  if (st.scanResult.unhackable) {
    area.innerHTML = `<div class="hc-protected">${FBI_ICON_SVG}<span>${e(st.scanResult.reason || 'Cards protected.')}</span></div>`;
    return;
  }
  const cards = st.scanResult.cards || [];
  if (!cards.length) {
    area.innerHTML = `<div class="hc-empty">No hackable Debit cards found on @${e(st.scanResult.target)}.</div>`;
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
        const res = await hackCall('hack_start', { v: 2, target: st.scanResult.target, cardId: btn.dataset.hackCard, tier: st.activeTier });
        st.session = { ...res, target: st.scanResult.target, cardId: btn.dataset.hackCard };
        renderHackStage();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Cannot breach card.', 'error');
        btn.disabled = false;
      }
    };
  });
}

// A failed try's answer has the tries left or the lockout: onto that card in the list, which came from the scan.
function noteFailedTry(s, r) {
  const c = ((st.scanResult && st.scanResult.cards) || []).find(x => x.id === s.cardId);
  if (!c || !r) return;
  if (r.triesLeft !== undefined) c.triesLeft = r.triesLeft;
  if (r.lockedUntil !== undefined) c.lockedUntil = r.lockedUntil;
  if (r.lockedPermanent !== undefined) c.lockedPermanent = r.lockedPermanent;
}

function renderSessionChallenge(area) {
  const s = st.session;
  if (s.crackedCard) {
    area.innerHTML = `<div class="hc-cracked-box">
      <div class="hcc-title">ACCESS GRANTED — CARD DATA EXTRACTED</div>
      <div class="hcc-pan">PAN: <b>${e(s.crackedCard.number)}</b> · CVV: <b>${e(s.crackedCard.cvv)}</b>${s.crackedCard.cvvRotated ? ' (Dynamic)' : ''}</div>
      <div class="hcc-sub">Max stealable now: <b>${fmt(s.maxSteal)} Orbs</b></div>
      <div class="hc-scan-row">
        <input type="number" inputmode="numeric" id="hc-drain-amt" class="fld-input" min="1" max="${Math.max(1, s.maxSteal)}" value="${Math.min(Math.max(1, s.maxSteal), 25000)}">
        <button type="button" class="btn-danger slim" id="hc-drain-btn">Steal Orbs</button>
      </div>
    </div>`;
    $('hc-drain-btn').onclick = async () => {
      const amt = Math.floor(Number($('hc-drain-amt').value) || 0);
      if (!(amt >= 1)) return;
      $('hc-drain-btn').disabled = true;
      try {
        const res = await hackCall('hack_drain', { sessionId: s.sessionId, amount: amt, cvv: s.crackedCard.cvv });
        applyHackState(res);   // (a Flashbang in the answer is told there)
        setTimeout(checkForcedTheme, 3000);   // (or it shows up on the users doc)
        st.session = null;
        if (typeof toast === 'function') toast(`Stole ${fmt(res.stolen)} Orbs into your console stash.`, 'success');
        st.tab = 'launder';
        renderHackWindow();
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Drain failed.', 'error');
        if ($('hc-drain-btn')) $('hc-drain-btn').disabled = false;
      }
    };
    return;
  }

  area.onkeydown = ev => { if (ev.repeat && ev.target.closest('button')) ev.preventDefault(); };   // (a key held down is one press)
  if (s.stage === 'pin') renderPinStage(area, s);
  else if (s.stage === 'bytes') renderBytesStage(area, s);
  else renderCaptchaStage(area, s);
  area.scrollIntoView({ block: 'nearest' });   // (a phone's window is lower than the console)
}

// ---- The stages of a hack. The server opens each one, keeps what's right and judges every answer (frixion-hack.js's
// hack_step and hack_submit); the page shows the open one and sends what was pressed, with the step's number (n). ----

// Where the needle is `ms` after it started, and whether it was in the window (the same as in frixion-hack.js)
function needleAt(ms, speed) {
  const way = (6 + ms / 20 * speed) % 184;
  return 4 + (way > 92 ? 184 - way : way);
}
function pinHit(at, speed, zone, width) {
  const a = needleAt(Math.max(0, at - 40), speed), b = needleAt(at, speed);
  return Math.min(a, b) <= zone + width && Math.max(a, b) >= zone;
}

// Sends one answer; the stage's buttons are off until the server's is here. It didn't get through: the reason is shown
// and `again` runs, nothing is lost. Otherwise what comes next is on screen: the stage after it, the card, or the list.
async function sendStage(area, s, action, body, again) {
  if (s.busy) return;
  s.busy = true;
  const off = [...area.querySelectorAll('button:not(:disabled)')];
  off.forEach(b => { b.disabled = true; });
  const pressedAt = performance.now();
  let res;
  try { res = await hackCall(action, { sessionId: s.sessionId, n: s.n, ...body }); }
  catch (err) {
    s.busy = false;
    if (st.session !== s) return;
    if (typeof toast === 'function') toast(err.message || 'Verification failed.', 'error');
    if (err.status === 404) { st.session = null; renderHackStage(); return; }   // (it ran out, or the card is gone)
    off.forEach(b => { b.disabled = false; });
    if (again) again();
    return;
  }
  s.busy = false;
  if (st.session !== s) return;   // (another card or account by now)
  if (res.honeypot) {
    const before = Number(st.data && st.data.wanted && st.data.wanted.stars) || 0;
    st.session = null;
    applyHackState(res);
    if (typeof toast === 'function') toast(`That was a Honeypot Decoy Card. 0 Orbs${(Number(res.stars) || 0) > before ? ' and +1 Wanted Star' : ''}.`, 'error');
    renderHackWindow();
    return;
  }
  if (!res.ok) {
    s.busy = true;
    await new Promise(r => setTimeout(r, Math.max(0, 700 - (performance.now() - pressedAt))));   // (long enough to see where it went wrong)
    if (st.session !== s) return;
    st.session = null;
    noteFailedTry(s, res);
    if (typeof toast === 'function') toast(res.why || 'Breach rejected by FBI.', 'error');
    await refreshHackStatus();
    renderHackStage();
    return;
  }
  if (res.cracked) {
    applyHackState({ buffs: res.buffs });   // (Gear Enhancement)
    s.crackedCard = res.card;
    s.maxSteal = res.maxSteal;
    if (res.flashbang) noteFlashbang(res.flashbang);   // (#128: that card's owner had a Flashbang Trigger)
  } else {
    Object.assign(s, res);
    s.picked = [];
  }
  renderHackStage();
}
// The keyboard goes on where the new stage is, if it was in this window (or nowhere) before.
function focusStage(el) {
  const at = document.activeElement;
  if (el && (!at || at === document.body || at.closest('#hack-win'))) el.focus({ preventScroll: true });
}
// The server's picture and the button for another one. How wide it is stands at the start of the file: so nothing jumps
// when it's drawn.
const pictureWidth = url => { const head = atob(String(url).slice(22, 50)); return head.charCodeAt(18) * 256 + head.charCodeAt(19); };
const pictureHtml = (s, alt) => `<div class="hc-pic-row">
      <img class="hc-pic" src="${e(s.picture)}" width="${pictureWidth(s.picture)}" alt="${e(alt)}" draggable="false">
      <button type="button" class="btn-secondary slim" id="hc-new-pic"${s.newPictures > 0 ? '' : ' disabled'}>New picture (${Number(s.newPictures) || 0})</button>
    </div>`;
const wirePicture = (area, s) => { $('hc-new-pic').onclick = () => sendStage(area, s, 'hack_step', { step: 'picture' }).then(() => { if (st.session === s && s.newPictures === 0 && typeof eggFindOnce === 'function') eggFindOnce('fresheyes'); }); };

// Stage 1: the needle runs by the clock from the moment it's first shown; a press sends how long that was.
function renderPinStage(area, s) {
  area.innerHTML = `<div class="hc-step-box">
    <div class="hcs-title">STAGE 1: 2FA LOCK BYPASS (${e(String(s.twoFaLevel || 'hard').toUpperCase())})</div>
    <p class="hcs-sub">Click "Lock Pin" when the signal bar enters the highlighted target window (${s.pins} pin${s.pins === 1 ? '' : 's'}).</p>
    <div class="hc-bar-track"><div class="hc-bar-zone" id="hc-2fa-zone" style="left:${s.zone}%;width:${s.width}%"></div><div class="hc-bar-needle" id="hc-2fa-needle"></div></div>
    <div class="hc-2fa-foot"><span id="hc-2fa-prog">Pins locked: ${s.locked} / ${s.pins}</span><button type="button" class="btn-accent-inline slim" id="hc-2fa-hit">Lock Pin</button></div>
  </div>`;
  const needle = $('hc-2fa-needle'), zone = $('hc-2fa-zone'), btn = $('hc-2fa-hit');
  const shown = performance.now();
  if (!s.t0) s.t0 = shown;
  let at = 0, stopped = false, down = 0;   // at: the press that's on its way
  const draw = () => {
    if (!needle.isConnected || !st.winOpen) return;
    needle.style.left = needleAt(stopped ? at : performance.now() - s.t0, s.speed) + '%';
    if (!stopped) requestAnimationFrame(draw);
  };
  draw();
  const press = () => {
    if (s.busy || performance.now() - shown < 250) return;   // (sooner it's the second half of a double click)
    if (!at) {
      at = Math.round(performance.now() - s.t0);
      const hit = pinHit(at, s.speed, s.zone, s.width);
      zone.classList.add(hit ? 'is-hit' : 'is-miss');
      if (hit) $('hc-2fa-prog').textContent = `Pins locked: ${s.locked + 1} / ${s.pins}`;
      else { stopped = true; draw(); }   // (one miss, one try)
    }
    sendStage(area, s, 'hack_step', { step: 'pin', at }, () => { btn.textContent = 'Send again'; focusStage(btn); });   // (the same press again)
  };
  // Pressing down counts, so the needle is where you saw it. A click without one before it comes from the keyboard.
  btn.onpointerdown = ev => { if (ev.button === 0) { down = performance.now(); press(); } };
  btn.onclick = ev => { if (!down || (!ev.detail && performance.now() - down > 800)) press(); };
  focusStage(btn);
}

// Stage 2 (Tiers 1 and 2): the bytes in the order the picture shows. They're sent with the last one.
function renderBytesStage(area, s) {
  const picked = s.picked || (s.picked = []);
  area.innerHTML = `<div class="hc-step-box">
    <div class="hcs-title">STAGE ${s.require2fa ? 2 : 1}: LOWER-TIER PAN/CVV KEY DECRYPTION (${e(String(s.hackDifficulty || 'Standard').toUpperCase())})</div>
    <p class="hcs-sub">Press the bytes in the order shown.</p>
    ${pictureHtml(s, 'Picture with the order of the bytes')}
    <div class="hc-crack-grid${s.bytes.length > 4 ? ' is-many' : ''}">${s.bytes.map(b => `<button type="button" class="btn-secondary slim hc-byte-btn" data-byte="${e(b)}"></button>`).join('')}</div>
    <div class="hc-2fa-foot"><span id="hc-byte-prog"></span><button type="button" class="btn-secondary slim" id="hc-byte-clear">Clear</button></div>
  </div>`;
  wirePicture(area, s);
  const btns = [...area.querySelectorAll('[data-byte]')];
  const paint = () => {
    btns.forEach(b => {
      const no = picked.indexOf(b.dataset.byte) + 1;
      b.innerHTML = `${no ? `<span class="hc-byte-no">${no}</span>` : ''}${e(b.dataset.byte)}`;
      b.classList.toggle('on', !!no);
      b.disabled = !!no;
    });
    $('hc-byte-prog').textContent = `Bytes pressed: ${picked.length} / ${btns.length}`;
    $('hc-byte-clear').disabled = !picked.length;
    focusStage(btns.find(b => !b.disabled));
  };
  btns.forEach(b => {
    b.onclick = () => {
      if (s.busy) return;
      picked.push(b.dataset.byte);
      paint();
      if (picked.length === btns.length) sendStage(area, s, 'hack_step', { step: 'bytes', order: picked }, () => { picked.pop(); paint(); });   // (press the last one again)
    };
  });
  $('hc-byte-clear').onclick = () => { if (!s.busy) { picked.length = 0; paint(); } };
  paint();
}

// The last stage: the sum in the picture
function renderCaptchaStage(area, s) {
  area.innerHTML = `<div class="hc-step-box">
    <div class="hcs-title">STAGE ${1 + !!s.require2fa + !!s.requireCrack}: ${FBI_ICON_SVG} FBI CAPTCHA CHECK</div>
    <div class="hcs-captcha-q">FBI Gate: solve the sum and enter ${e(s.tag)}-&lt;sum&gt;</div>
    ${pictureHtml(s, 'Picture with a sum')}
    <div class="hc-scan-row">
      <input type="text" id="hc-cap-in" class="fld-input" placeholder="Enter exact solved token" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button type="button" class="btn-accent-inline slim" id="hc-cap-submit">Extract Card Info</button>
    </div>
  </div>`;
  wirePicture(area, s);
  const inp = $('hc-cap-in');
  const send = () => { const ans = inp.value.trim(); if (ans) sendStage(area, s, 'hack_submit', { captchaAnswer: ans }); else inp.focus(); };
  $('hc-cap-submit').onclick = send;
  inp.onkeydown = ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); send(); } };
  if (!document.body.classList.contains('is-mobile')) focusStage(inp);   // (a phone's keyboard would cover the picture)
}

function renderLaunderBody(body) {
  const d = st.data || {};
  const cdMs = Math.max(0, (st.cdUntil || 0) - Date.now());
  body.innerHTML = `
    <div class="hc-stash-head">
      <div><div class="hc-lbl">UNLAUNDERED CONSOLE STASH</div><div class="hc-big">${fmt(d.hotOrbs || 0)} Orbs</div></div>
      <div><div class="hc-lbl">FBI HEAT</div><div class="hc-big">${Number(d.hotHeat) || 0}%</div></div>
    </div>
    ${heatModsHtml(d)}
    <p class="hcs-sub">Split between up to <b>5 accounts</b> to lower FBI trace risk. Leaving Orbs in your console builds heat quickly.</p>
    ${cdMs > 0 ? `<div class="hc-protected">Tier 1 Cooldown: Wait <span id="hc-cd">${e(fmtLeft(cdMs))}</span> before transferring (Tier 2 &amp; 3 have no cooldown).</div>` : ''}
    <div id="hc-splits-wrap"></div>
    <div class="hc-splits-btns">
      <button type="button" class="btn-secondary slim" id="hc-add-split">+ Add Account (max 5)</button>
      <button type="button" class="btn-accent-inline slim" id="hc-cashout-btn"${!(d.hotOrbs > 0) || cdMs > 0 ? ' disabled' : ''}>Launder &amp; Transfer</button>
    </div>
  `;
  const splits = [{ to: typeof myUid !== 'undefined' ? myUid : '', amount: d.hotOrbs || 0 }];
  const drawSplits = () => {
    const wrap = $('hc-splits-wrap');
    if (!wrap) return;
    wrap.innerHTML = splits.map((s, idx) => `<div class="hc-split-row">
      <input type="text" class="fld-input" data-sp-to="${idx}" placeholder="Username" value="${e(s.to)}">
      <input type="number" inputmode="numeric" class="fld-input" data-sp-amt="${idx}" min="1" value="${Math.max(1, Number(s.amount) || 0)}">
      ${splits.length > 1 ? `<button type="button" class="btn-secondary slim" data-sp-del="${idx}">✕</button>` : ''}
    </div>`).join('');
    wrap.querySelectorAll('[data-sp-to]').forEach(el => { el.oninput = () => { splits[Number(el.dataset.spTo)].to = el.value.trim(); }; });
    wrap.querySelectorAll('[data-sp-amt]').forEach(el => { el.oninput = () => { splits[Number(el.dataset.spAmt)].amount = Math.floor(Number(el.value) || 0); }; });
    wrap.querySelectorAll('[data-sp-del]').forEach(b => { b.onclick = () => { splits.splice(Number(b.dataset.spDel), 1); drawSplits(); }; });
  };
  drawSplits();
  // the wait counts down, and the button is back when it's over
  clearInterval(st.cdTimer);
  if (cdMs > 0) st.cdTimer = setInterval(() => {
    const el = $('hc-cd'), left = st.cdUntil - Date.now();
    if (el && left > 0) { el.textContent = fmtLeft(left); return; }
    clearInterval(st.cdTimer);
    if (el) { el.closest('.hc-protected').remove(); $('hc-cashout-btn').disabled = !(d.hotOrbs > 0); }
  }, 1000);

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
        if (typeof toast === 'function') toast('The FBI traced the transfer. You\'re going to Federal Court.', 'error');
        renderHackWindow();
        return;
      }
      if (typeof toast === 'function') toast(`Laundered ${fmt(res.laundered)} Orbs.`, 'success');
      if (typeof window.bankRefresh === 'function') window.bankRefresh();
      renderHackWindow();
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Transfer failed.', 'error');
      if ($('hc-cashout-btn')) $('hc-cashout-btn').disabled = false;   // (the names and amounts stay as typed)
    }
  };
}

// ---------- PROFILE VISIBILITY SETTINGS (#pane-privacy + Console) ----------
function renderProfileVisBody(container, compact = false) {
  if (!st.data) {   // (not loaded yet: "Everyone" would be a guess, and saving it would open a hidden profile)
    container.innerHTML = '<div class="setting-desc pvis-wait">Loading…</div>';
    refreshHackStatus().then(() => {
      const w = container.querySelector('.pvis-wait');
      if (!w) return;
      if (st.data) { renderProfileVisBody(container, compact); return; }
      w.innerHTML = `Could not load your profile privacy. <button type="button" class="btn-secondary slim">Try Again</button>`;
      w.querySelector('button').onclick = () => renderProfileVisBody(container, compact);
    });
    return;
  }
  const pv = (st.data && st.data.profileVis) || { mode: 'open', presets: {}, users: [] };
  const p = pv.presets || {};
  const suf = compact ? 'w' : 's';
  container.innerHTML = `<div class="pvis-box">
    <div class="pvis-head">${compact ? '' : '<h3>Profile Visibility (Whitelist / Blacklist)</h3>'}
      <p class="setting-desc">Choose who can open your profile. Blocked users still have a 1% chance to get in.</p>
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
    const btn = $(`pvis-save-${suf}`);
    btn.disabled = true;
    try {
      const res = await hackCall('profile_vis_save', { mode, presets, users });
      applyHackState(res);
      if (typeof toast === 'function') toast('Profile visibility updated.', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || "Could not save your profile privacy.", 'error');
    } finally {
      btn.disabled = false;
    }
  };
}

window.renderPrivacyVisSection = function () {
  const el = $('privacy-vis-section');
  if (el) renderProfileVisBody(el, false);
};

// ---------- BANK SECURITY TAB (#117) ----------
window.renderBankSecurityTab = function (body) {
  if (!body) return;
  if (!st.data) {
    body.innerHTML = '<div class="bank-empty">Loading security systems…</div>';
    refreshHackStatus().then(() => {
      const b = $('bank-tab-body');
      if (!b || !document.querySelector('.bank-tab.on[data-btab="security"]')) return;   // (another tab is open by now)
      if (st.data) { window.renderBankSecurityTab(b); return; }
      b.innerHTML = '<div class="bank-empty">Couldn\'t load your card security. <button type="button" class="btn-secondary slim">Try Again</button></div>';
      b.querySelector('button').onclick = () => window.renderBankSecurityTab(b);
    });
    return;
  }
  const d = st.data || {};
  const pr = d.protections || {};
  const alerts = d.hackAlerts || [];

  const main = ((window.bankGetCards && window.bankGetCards()) || []).find(x => x.isMain);   // (the server never replaces that one)
  const alertsHtml = alerts.length ? alerts.map(a => `
    <div class="bsec-alert">
      <div class="bsec-a-main">
        <div class="bsec-a-title">${FBI_ICON_SVG}<span>${a.cardType === 'honeypot' ? 'Honeypot Trap Triggered' : `Unauthorized Breach on •••• ${e(a.cardLast4)} (-${fmt(a.amount)} Orbs)`}</span></div>
        <div class="bsec-a-meta">${new Date(a.at).toLocaleString([], clockOpts())} · Refund cap: ${fmt(a.refundCap)} Orbs${a.frozenUntil > Date.now() ? ` · <b>Auto-Frozen (${fmtLeft(a.frozenUntil - Date.now())})</b>` : ''}</div>
        ${a.attackerHint ? `<div class="bsec-a-hint">VPN Trace Result: <b>${e(a.attackerHint)}</b></div>` : ''}
      </div>
      <div class="bsec-a-acts">
        ${!a.refundClaimed && (a.cardType === 'debit' || a.cardType === 'credit') && a.amount > 0
          ? `<button type="button" class="btn-accent-inline slim" data-claim-ref="${e(a.id)}">Claim Refund (max ${fmt(a.refundCap)})</button>` : ''}
        ${a.cardType !== 'honeypot' && a.cardId && !(main && main.id === a.cardId)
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
      <div class="bsec-fxcardsec" id="bsec-fxcardsec"></div>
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
        if (typeof toast === 'function') toast(`Activated ${meta.name}.`, 'success');
      } catch (err) {
        if (!err.cancelled && typeof toast === 'function') toast(err.message || 'Purchase failed.', 'error');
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
        if (typeof toast === 'function') toast(res.toCard ? `Put ${fmt(res.refunded)} Orbs back on your credit card •••• ${res.cardLast4 || ''}.` : `Refunded ${fmt(res.refunded)} Orbs.${res.left > 0 ? ` The hacker still has ${fmt(res.left)} to pay back, so claim it again later.` : ''}`, 'success');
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

  // #128: the card security part (Transactions Freezers, freezing cards, Flashbang Trigger) is cardsec.js's
  const cs = window.FxCardSec;
  const csBox = body.querySelector('#bsec-fxcardsec');
  if (csBox && cs && typeof cs.render === 'function') {
    try { cs.render(csBox, st.data || {}); } catch (err) { console.warn('Card security did not render:', err); }
  }
};

window.hackReplaceCard = async function (cardId) {
  try {
    const fee = st.data?.protections?.insuranceActive ? 0 : 2500;
    const res = fee > 0
      ? await hackPayCall('replace_card', { cardId }, { title: 'Issue Replacement Card', amount: fee })
      : await hackCall('replace_card', { cardId });
    if (typeof toast === 'function') toast(`Issued replacement card •••• ${res.last4}.`, 'success');
    await refreshHackStatus();
    if (typeof window.bankRefresh === 'function') await window.bankRefresh();
    if ($('bank-tab-body') && document.querySelector('.bank-tab.on[data-btab="security"]')) {
      window.renderBankSecurityTab($('bank-tab-body'));
    }
  } catch (err) {
    if (!err.cancelled && typeof toast === 'function') toast(err.message || 'Could not replace card.', 'error');
  }
};

// ---------- PROFILE MODAL VISIBILITY + SNITCH + BAIL HOOKS ----------
async function payBailFlow(target, bailCost) {
  try {
    const res = await hackPayCall('jail_pay_bail', { target }, { title: `Pay Bail (${target})`, amount: bailCost, frozenOk: typeof myUid !== 'undefined' && target === myUid });
    applyHackState(res);
    if (typeof window.bankRefresh === 'function') window.bankRefresh();
    if (typeof toast === 'function') toast(`Bail paid for @${target}.`, 'success');
    const pm = $('profile-modal');
    if (pm && !pm.classList.contains('hidden') && pm.dataset.user === target && typeof openProfileModal === 'function') {
      openProfileModal(target);
    }
  } catch (err) {
    if (!err.cancelled && typeof toast === 'function') toast(err.message || 'Could not pay bail.', 'error');
  }
}

// still: is their profile the one that's open? (closed while it loaded: no message about it afterwards)
window.hackCheckProfileOpen = async function (username, still) {
  try {
    const res = await hackCall('profile_check', { target: username });   // (friends, DMs and shared Servers are looked up by the server)
    if (!res.allowed) {
      if (typeof toast === 'function' && (!still || still())) toast(`@${username}'s profile is hidden by their privacy filter.`, 'error');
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
      ${info.canSnitch ? `<button type="button" class="btn-danger slim" id="pfbi-snitch-btn">Report to FBI</button>` : ''}
      ${info.canResetStars && !info.canSnitch ? '<button type="button" class="btn-secondary slim" id="pfbi-reset-btn">Reset stars</button>' : ''}
    </div>` : ''}
    ${snitchOnly ? `<div class="pfbi-row">
      <div class="pfbi-badge">${FBI_ICON_SVG}<span>Higher-Rank FBI Authority</span></div>
      <button type="button" class="btn-danger slim" id="pfbi-snitch-btn">Report to FBI</button>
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
            ? `Reported @${username} to the FBI. Reward: +${fmt(res.reward)} Orbs.`
            : res.higherRank ? `Issued higher-rank FBI warrant against @${username}.` : `Reported @${username} to the FBI. They had no Orbs left for the reward.`, 'success');
        }
        if (typeof window.bankRefresh === 'function') window.bankRefresh();
        if (typeof openProfileModal === 'function') openProfileModal(username);
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Report failed.', 'error');
        if ($('pfbi-snitch-btn')) $('pfbi-snitch-btn').disabled = false;
      }
    };
  }
  if ($('pfbi-bail-btn')) {
    $('pfbi-bail-btn').onclick = () => payBailFlow(username, j.bailCost);
  }
  if ($('pfbi-reset-btn')) {
    $('pfbi-reset-btn').onclick = async () => {
      const btn = $('pfbi-reset-btn');
      btn.disabled = true;
      if (!(await window.hackResetStars()) && btn.isConnected) btn.disabled = false;
    };
  }
};

// Admins and up reset their own wanted stars to 0 (#128; the server checks the real rank). script.js's profile card
// calls this (or passes canResetStars in hackDecorateProfileModal's info for your own profile). True when it worked.
window.hackResetStars = async function () {
  try {
    const res = await hackCall('stars_reset');
    applyHackState(res);
    eggFrom(res);
    if (!res || res.wanted === undefined) await refreshHackStatus();
    if (typeof toast === 'function') toast(res && res.reset === false ? "You don't have any stars to reset." : 'Your wanted stars are back to 0.', 'success');
    const me = typeof myUid !== 'undefined' ? myUid : '';
    const pm = $('profile-modal');
    if (me && pm && !pm.classList.contains('hidden') && pm.dataset.user === me && typeof openProfileModal === 'function') openProfileModal(me);
    if (st.winOpen) renderHackWindow();
    return true;
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || "Could not reset your stars.", 'error');
    return false;
  }
};

// Changing your display name with 1+ stars is a disguise (#128): 10% less heat until you're back at 0 stars. script.js
// calls this after a display name change; the server compares the name and decides.
window.hackDisguiseCheck = async function () {
  const before = !!(st.data && st.data.wanted && st.data.wanted.disguise);
  try {
    const res = await hackCall('disguise_check');
    applyHackState(res);
    eggFrom(res);
    const turnedOn = res && res.turnedOn !== undefined ? res.turnedOn === true : !before && !!(res && res.wanted && res.wanted.disguise);
    if (turnedOn && typeof toast === 'function') {
      toast("Name changed. Your heat builds 10% slower until you're back at 0 stars.", 'success');
    }
    return res;
  } catch (_) {
    return null;
  }
};

// ---------- STATE SYNC ----------
function applyHackState(res) {
  if (!res || typeof res !== 'object') return;
  if (!st.data) st.data = {};
  const keys = ['tiers', 'discovered', 'staffImmune', 'untraceableLocked', 'settings', 'caps', 'hotOrbs', 'hotAt', 'hotHeat', 'transferCdLeftMs', 'court', 'jail', 'wanted', 'profileVis', 'protections', 'hackAlerts',
    'identityErased', 'darkestShades', 'heatMods', 'jailShop', 'buffs'];   // (#128; buffs: #157)
  keys.forEach(k => { if (res[k] !== undefined) st.data[k] = res[k]; });
  if (res.transferCdLeftMs !== undefined) st.cdUntil = Date.now() + (Number(res.transferCdLeftMs) || 0);
  window.hackDiscoveredBlackMarket = !!(st.data.discovered || (st.data.tiers && st.data.tiers.length));
  // #128: the summary goes out to the other add-ons (jailshop.js first, so the jail window shows its click power)
  window.fxHackSummary = st.data;
  const f = fxJail();
  if (f && typeof f.onSummary === 'function') { try { f.onSummary(st.data); } catch (err) { console.warn('FxJail.onSummary:', err); } }
  syncJailUiState();
  try { document.dispatchEvent(new CustomEvent('fx-hack-summary', { detail: st.data })); } catch (_) {}
  // ...and this answer's news
  if (res.autoBail && !res.autoBailShown && typeof toast === 'function') {
    res.autoBailShown = true;
    toast(autoBailText(res), 'success');
  }
  if (res.flashbang) noteFlashbang(res.flashbang);
  checkForcedTheme();
  scheduleOnlineTick();
}

// ---- The online heartbeat (#128): a wanted star wears off per hour online. While the page is visible and you have
// 1+ stars it sends online_tick every 5 minutes (and once on load); the server counts the real time between ticks,
// capped, so a hidden or closed page doesn't count.
function onlineTickDue() {
  if (st.tickBusy || document.hidden) return false;
  if (typeof myUid === 'undefined' || !myUid) return false;
  if (!((Number(st.data && st.data.wanted && st.data.wanted.stars) || 0) >= 1)) return false;
  return Date.now() - st.lastTickAt >= ONLINE_TICK_MS;
}
async function onlineTick() {
  if (!onlineTickDue()) return;
  st.tickBusy = true;
  st.lastTickAt = Date.now();
  const uid = myUid;
  try {
    const res = await hackCall('online_tick');
    if (typeof myUid === 'undefined' || myUid !== uid) return;
    applyHackState(res);
    eggFrom(res);
    const n = Number(res && (res.removed != null ? res.removed : res.starsRemoved)) || 0;
    if (n > 0 && typeof toast === 'function') {
      const left = Number(st.data && st.data.wanted && st.data.wanted.stars) || 0;
      toast(n === 1 ? `A wanted star wore off. ${left ? `${left} left.` : "No stars left."}` : `${n} wanted stars wore off. ${left ? `${left} left.` : "No stars left."}`, 'success');
    }
    if (st.winOpen && st.tab === 'market') renderHackWindow();
  } catch (_) {
  } finally {
    st.tickBusy = false;
  }
}
// The first tick after a summary shows 1+ stars goes out right away (the "once on load" one); the rest wait their turn.
function scheduleOnlineTick() {
  if (onlineTickDue()) setTimeout(onlineTick, 0);
}

async function refreshHackStatus(opts = {}) {
  if (st.loading && !opts.discover) return st.loading;   // (the one that's on its way)
  const uid = typeof myUid !== 'undefined' ? myUid : '';
  const run = (async () => {
    try {
      const res = await hackCall('status', opts.discover ? { discover: true } : {});
      if (typeof myUid === 'undefined' || myUid === uid) applyHackState(res);   // (not the last account's)
    } catch (_) {
    } finally {
      if (st.loading === run) st.loading = null;
    }
    return st.data;
  })();
  st.loading = run;
  return run;
}
window.refreshHackStatus = refreshHackStatus;
window.hackState = () => st.data;

// Logging out (and before the next account's status loads): nothing of this account's jail, court case or console stays.
window.hackResetOnLogout = function () {
  if (st.pollTimer) clearInterval(st.pollTimer);
  if (st.onlineTimer) clearInterval(st.onlineTimer);
  st.pollTimer = st.onlineTimer = null;
  clearTimeout(st.jailEndTimer);
  st.data = null;
  st.loading = null;
  window.hackDiscoveredBlackMarket = false;
  st.clickQueue = 0; st.clickQueueEst = 0; st.clickInflightEst = 0;
  if (st.clickFlushTimer) { clearTimeout(st.clickFlushTimer); st.clickFlushTimer = null; }
  window.fxHackSummary = null;
  st.session = null;
  st.scanResult = null;
  st.winOpen = false;
  st.lastTickAt = 0;
  st.fbSeenUntil = 0;
  st.fbToastAt = 0;
  if ($('hack-win')) $('hack-win').classList.add('hidden');
  removeJailBanner();
  removeJailWindow();
  if ($('fbi-court-modal')) $('fbi-court-modal').remove();
};

function nothingGoingOn() {
  const d = st.data;
  return !!d && !st.winOpen && !(d.tiers || []).length && !(Number(d.wanted && d.wanted.stars) || 0) && !(d.jail && d.jail.active) && !(d.court && d.court.active) && !(d.hackAlerts || []).length;
}

window.hackInitForUser = function () {
  window.hackResetOnLogout();
  setTimeout(() => { refreshHackStatus(); }, 1800);   // (its answer also sends the first online tick, with 1+ stars)
  let round = 0;
  st.pollTimer = setInterval(() => {
    if (document.hidden) return;   // (not in a background tab: each one is a server call)
    if (nothingGoingOn() && ++round % 2) return;   // (no stars, no jail, no court, no console, nobody hacked them: every 90 seconds)
    if (typeof myUid !== 'undefined' && myUid) refreshHackStatus();
  }, 45000);
  st.onlineTimer = setInterval(onlineTick, 60000);   // (only a local check: a tick goes out every 5 minutes)
};

// For jailshop.js and cardsec.js (#128): the same hack calls (with the payment picker), and a way to hand this file
// a hack answer they got, so everything (and the 'fx-hack-summary' event) updates without another status call.
window.hackCall = hackCall;
window.hackPayCall = hackPayCall;
window.hackApplyState = applyHackState;
})();
