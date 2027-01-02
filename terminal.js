// ============================================================
// FRIXION TERMINAL APP & /terminal CHAT PLUGIN (v4.84)
// Fullscreen cmd.exe-style terminal (Settings > App > Terminal)
// and live public /terminal chat cards (Settings > App > Plugins > Terminal).
// Purely uses active Frixion CSS theme variables so every viewer sees
// it styled in their own theme.
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));

const TERM_HEADER = [
  { t: 'head', s: 'Frixion Terminal [Version 4.84]' },
  { t: 'muted', s: '(c) Frixion. Type "help" for commands.' },
  { t: 'out', s: '' },
];

const fsState = {
  open: false,
  lines: [...TERM_HEADER],
  pending: null,
  history: [],
  histIdx: -1,
  busy: false,
};

// In a chat card everyone in the conversation reads the lines, and they stay in the message: these are for the Terminal app.
const PRIVATE_CMDS = ['dm', 'balance', 'bal', 'sub', 'subscription'];

function promptPrefixFor(ownerName) {
  const who = String(ownerName || (typeof myUid !== 'undefined' && myUid) || 'user');
  return `C:\\Users\\${who}>`;
}

// Terminal lines can sit in a chat message other people read, and they echo what was typed, so they get the word filter.
const filterLine = it => (it && typeof it.s === 'string' && typeof applyMessageFilter === 'function' ? { ...it, s: applyMessageFilter(it.s) } : it);
function pushLines(arr, ...items) {
  for (const it of items) {
    arr.push(filterLine(typeof it === 'string' ? { t: 'out', s: it } : it));
  }
  while (arr.length > 60) arr.shift();
}

function resolveShopLookup(queryRaw) {
  if (typeof SHOP_CATEGORY_DEFS !== 'object' || !SHOP_CATEGORY_DEFS) return { err: 'Shop catalogs unavailable right now.' };
  const raw = String(queryRaw || '').trim();
  if (!raw) return { err: 'Usage: buy <item> (e.g. buy theme_disco or buy crown)' };
  const qLower = raw.toLowerCase();
  const slugify = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const qSlug = slugify(raw);

  const prefixCats = [
    ['theme_', 'themes'], ['themes_', 'themes'],
    ['banner_', 'banners'], ['banners_', 'banners'],
    ['nameplate_', 'nameplates'], ['nameplates_', 'nameplates'],
    ['frame_', 'profile_frames'], ['profile_frame_', 'profile_frames'], ['profile_frames_', 'profile_frames'],
    ['deco_', 'decorations'], ['decoration_', 'decorations'], ['decorations_', 'decorations'],
    ['mask_', 'masks'], ['masks_', 'masks'],
    ['effect_', 'profile_effects'], ['profile_effect_', 'profile_effects'], ['profile_effects_', 'profile_effects'],
    ['badge_', 'badges'], ['badges_', 'badges'],
    ['music_', 'music'], ['song_', 'music'],
    ['ping_', 'pings'], ['pings_', 'pings'],
  ];

  let preferCat = null;
  let subQuery = qLower;
  let subSlug = qSlug;
  for (const [pfx, cat] of prefixCats) {
    if (qLower.startsWith(pfx) && qLower.length > pfx.length) {
      preferCat = cat;
      subQuery = qLower.slice(pfx.length);
      subSlug = slugify(subQuery);
      break;
    }
  }

  const catsToSearch = preferCat ? [preferCat, ...Object.keys(SHOP_CATEGORY_DEFS).filter(k => k !== preferCat)] : Object.keys(SHOP_CATEGORY_DEFS);
  const matches = [];
  for (const cat of catsToSearch) {
    const def = SHOP_CATEGORY_DEFS[cat];
    if (!def || !Array.isArray(def.catalog)) continue;
    for (const item of def.catalog) {
      if (!item || item.disabled) continue;
      const idLow = String(item.id || '').toLowerCase();
      const nameLow = String(item.name || '').toLowerCase();
      const nameSlug = slugify(item.name);
      if (idLow === qLower || (preferCat === cat && (idLow === subQuery || idLow === subSlug || nameSlug === subSlug || nameLow === subQuery))) {
        return { cat, def, item };
      }
      if (idLow === subQuery || nameLow === qLower || nameSlug === qSlug) {
        matches.push({ cat, def, item, score: preferCat === cat ? 3 : 2 });
      }
    }
  }
  if (matches.length) {
    matches.sort((a, b) => b.score - a.score);
    return { cat: matches[0].cat, def: matches[0].def, item: matches[0].item };
  }

  // Soft contains search when exact lookup missed
  const soft = [];
  for (const cat of catsToSearch) {
    const def = SHOP_CATEGORY_DEFS[cat];
    if (!def || !Array.isArray(def.catalog)) continue;
    for (const item of def.catalog) {
      if (!item || item.disabled) continue;
      const idLow = String(item.id || '').toLowerCase();
      const nameLow = String(item.name || '').toLowerCase();
      if (idLow.includes(subQuery) || nameLow.includes(subQuery)) {
        soft.push({ cat, def, item });
      }
    }
  }
  if (soft.length === 1) return soft[0];
  if (soft.length > 1) {
    const preview = soft.slice(0, 4).map(x => `${x.item.id} (${x.def.label})`).join(', ');
    return { err: `Multiple items match "${raw}": ${preview}` };
  }
  return { err: `No Shop item found matching "${raw}".` };
}

async function execTerminalBuy(cat, item) {
  if (typeof bankGuardAction === 'function' && !bankGuardAction('buy shop items')) {
    return { err: 'Bank account bricked. Update your payment method first.' };
  }
  if (typeof isJailedClient === 'function' && isJailedClient() && !(typeof window.jailPass === 'function' && window.jailPass('shop'))) {
    return { err: 'Locked in Solitary Jail: cannot use the Shop.' };
  }
  const def = SHOP_CATEGORY_DEFS[cat];
  if (!def || !item) return { err: 'Item not found.' };
  if (myProfile && Array.isArray(myProfile[def.ownedField]) && myProfile[def.ownedField].includes(item.id)) {
    return { msg: `You already own ${item.name}.` };
  }
  if (typeof flushEarn === 'function') await Promise.resolve(flushEarn()).catch(() => {});
  const price = Number(item.price) || 0;
  const r = typeof bankWithPayment === 'function'
    ? await bankWithPayment(`Buy ${item.name}`, price, pay => orbsCall('buy', { cat, id: item.id, ...pay }))
    : await orbsCall('buy', { cat, id: item.id });
  if (myProfile) {
    myProfile[def.ownedField] = [...new Set([...(myProfile[def.ownedField] || []), item.id])];
    if (r && r.orbs != null) myProfile.orbs = r.orbs;
  }
  if (r && r.fee > 0 && typeof eggFindOnce === 'function') eggFindOnce('taxseason');
  if (cat === 'badges' && typeof checkAllBadges === 'function') checkAllBadges();
  if (typeof refreshOpenShopPanes === 'function') refreshOpenShopPanes();
  if (typeof bankRefresh === 'function') bankRefresh();
  const taxNote = r && r.fee > 0 ? ` (+${Number(r.fee).toLocaleString()} tax)` : '';
  return { msg: `Purchased ${item.name} for ${price.toLocaleString()} Orbs${taxNote}.` };
}

async function execTerminalPurchaseSub(planId) {
  if (typeof bankGuardAction === 'function' && !bankGuardAction('subscribe')) {
    return { err: 'Bank account bricked. Update your payment method first.' };
  }
  if (typeof isJailedClient === 'function' && isJailedClient()) {
    return { err: 'Locked in Solitary Jail: cannot manage subscriptions.' };
  }
  const r = await orbsCall('bank', { action: 'sub_subscribe', plan: planId });
  if (myProfile) {
    myProfile.subPlan = r.subPlan;
    myProfile.subUntil = r.subUntil;
    myProfile.premiumUntil = r.premiumUntil;
    myProfile.subAutoRenew = r.subAutoRenew !== undefined ? !!r.subAutoRenew : true;
    myProfile.subMigrated = true;
  }
  if (typeof bankApplyGubbyPayload === 'function') bankApplyGubbyPayload(r);
  if (typeof renderSubscriptionsIfOpen === 'function') renderSubscriptionsIfOpen();
  if (typeof bankRefresh === 'function') bankRefresh();
  if (typeof renderSelfPanel === 'function') renderSelfPanel();
  const untilStr = r.subUntil ? new Date(r.subUntil).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '1 month';
  if (r.converted) {
    return { msg: `Converted to ${r.planName} for free. Active until ${untilStr}.` };
  }
  return { msg: `Subscribed to ${r.planName}. Active until ${untilStr} (auto-renews monthly).` };
}

async function execTerminalDm(targetRaw, textRaw) {
  const target = String(targetRaw || '').replace(/^@/, '').trim();
  const msgText = String(textRaw || '').trim();
  if (!target || !msgText) return { err: 'Usage: dm <username> <message>' };
  if (typeof myUid !== 'undefined' && target === myUid) return { err: 'You cannot DM yourself.' };
  if (typeof messageTooLong === 'function') {
    const tl = messageTooLong(msgText);
    if (tl) return { err: tl };
  }
  if (typeof isSiteMuted === 'function' && isSiteMuted()) return { err: siteMuteText() };
  if (typeof bankGuardAction === 'function' && !bankGuardAction('send DMs')) return { err: 'Account bricked. Add a payment method to send DMs.' };
  const snap = await db.collection('users').doc(target).get();
  if (!snap.exists || (snap.data() && snap.data().terminated === true)) {
    return { err: `User "${target}" not found.` };
  }
  profileCache[target] = snap.data();
  const { ref, snap: dsnap } = await dmWith(target);
  // (counted here, once there's someone to send it to)
  if (typeof isJailedClient === 'function' && isJailedClient() && typeof window.hackBeforeSendDm === 'function' && !(await window.hackBeforeSendDm('dm'))) {
    return { err: 'DM blocked by jail message limit.' };
  }
  if (!dsnap.exists) {
    try {
      await ref.set({ participants: [myUid, target], autoDelete: true, createdAt: FieldValue.serverTimestamp() });
    } catch (_) {
      return { err: `Could not start DM with ${target}.` };
    }
    db.collection('users').doc(myUid).update({ 'stats.dmsStarted': FieldValue.increment(1) }).catch(() => {});
  }
  const text = applyMessageFilter(msgText);   // same word filter as chat
  // (with the chat list's line, or it stays quiet for the other one)
  const sent = await addConvMessage(ref, { text, uid: myUid, username: myProfile.username, createdAt: FieldValue.serverTimestamp() }, { text: previewForMessage({ text }), username: myProfile.username });
  pushOut({ kind: 'dm', id: ref.id, mid: sent.id });
  db.collection('users').doc(myUid).update({ 'dailyStats.dmsMessaged': FieldValue.increment(1), 'stats.messagesSent': FieldValue.increment(1), 'dailyStats.messagesSent': FieldValue.increment(1) }).catch(() => {});
  return { msg: `Sent DM to @${target}.` };
}

async function runTerminalCommand(raw, ctx) {
  const input = String(raw || '').trim();
  const lines = ctx.lines;
  const prefix = promptPrefixFor(ctx.owner);
  const first = input.replace(/^[>\s]+/, '').split(/\s+/)[0].toLowerCase();
  if (ctx.pub && PRIVATE_CMDS.includes(first)) {   // (what was typed isn't put in the card either)
    ctx.pending = null;
    pushLines(lines, { t: 'err', s: `Everyone in this chat can read this terminal. Use "${first}" in Settings > App > Terminal.` });
    return { done: true };
  }
  pushLines(lines, { t: 'cmd', s: `${prefix}${input}` });
  if (!input) return { done: true };

  // Handle interactive [y/n] confirmation
  if (ctx.pending) {
    const ans = input.toLowerCase();
    const p = ctx.pending;
    ctx.pending = null;
    if (ans === 'y' || ans === 'yes') {
      try {
        if (p.kind === 'buy') {
          const res = await execTerminalBuy(p.cat, { id: p.id, name: p.name, price: p.price });
          pushLines(lines, res.err ? { t: 'err', s: res.err } : { t: 'ok', s: res.msg });
        } else if (p.kind === 'purchase') {
          const res = await execTerminalPurchaseSub(p.planId);
          pushLines(lines, res.err ? { t: 'err', s: res.err } : { t: 'ok', s: res.msg });
        }
      } catch (err) {
        if (err && err.cancelled) pushLines(lines, { t: 'muted', s: 'Purchase cancelled.' });
        else pushLines(lines, { t: 'err', s: (err && err.message) || 'Command failed.' });
      }
      return { done: true };
    }
    if (ans === 'n' || ans === 'no') {
      pushLines(lines, { t: 'muted', s: 'Cancelled.' });
      return { done: true };
    }
    pushLines(lines, { t: 'muted', s: 'Confirmation cancelled.' });
    // If they typed a new command instead of y/n, fall through? Safer to cancel & stop like real CLI.
    return { done: true };
  }

  const cmd = first;
  const rest = input.replace(/^[>\s]+/, '').slice(first.length).trim();

  if (cmd === 'help' || cmd === '?') {
    pushLines(lines,
      { t: 'out', s: 'Available commands:' },
      ...(ctx.pub ? [] : [{ t: 'out', s: '  dm <username> <message>   Send a direct message' }]),
      { t: 'out', s: '  buy <item>                Buy a Shop item (e.g. buy theme_disco)' },
      { t: 'out', s: '  purchase <plan>           Subscribe (frixion-go/plus/pro/ultra/max)' },
      ...(ctx.pub ? [] : [
        { t: 'out', s: '  balance                   Show your Orbs & Main Card GubbyCoin' },
        { t: 'out', s: '  sub                       Check active subscription status' },
      ]),
      { t: 'out', s: '  whoami                    Show current Frixion user' },
      { t: 'out', s: '  clear / cls               Clear terminal output' },
      { t: 'out', s: '  logout                    Log out of Frixion' },
      { t: 'out', s: '  exit                      Close terminal' }
    );
    return { done: true };
  }

  if (cmd === 'clear' || cmd === 'cls') {
    lines.length = 0;
    pushLines(lines, ...TERM_HEADER);
    return { done: true };
  }

  if (cmd === 'exit' || cmd === 'quit') {
    pushLines(lines, { t: 'muted', s: 'Session closed.' });
    return { done: true, exit: true };
  }

  if (cmd === 'whoami') {
    const name = typeof myUid !== 'undefined' ? myUid : 'guest';
    const dname = myProfile && typeof displayNameOf === 'function' ? displayNameOf(myProfile) : name;
    pushLines(lines, { t: 'out', s: `${name} (${dname})` });
    return { done: true };
  }

  if (cmd === 'balance' || cmd === 'bal') {
    const orbsTxt = myProfile && typeof orbsLabel === 'function' ? orbsLabel(myProfile) : String((myProfile && myProfile.orbs) || 0);
    let gubTxt = '—';
    try {
      const r = await orbsCall('bank', { action: 'gubby_summary' });
      if (typeof bankApplyGubbyPayload === 'function') bankApplyGubbyPayload(r);
      gubTxt = `${gubbyText(gubbyUnitsFrom(r.balance))} (Main •••• ${r.mainCardLast4 || '----'})`;
    } catch (_) {}
    pushLines(lines,
      { t: 'out', s: `Orbs: ${orbsTxt}` },
      { t: 'out', s: `GubbyCoin: ${gubTxt}` }
    );
    return { done: true };
  }

  if (cmd === 'sub' || cmd === 'subscription') {
    const sp = typeof activeSubPlan === 'function' ? activeSubPlan(myProfile) : null;
    if (sp) {
      const until = myProfile && myProfile.subUntil ? new Date(myProfile.subUntil).toLocaleDateString() : 'Active';
      pushLines(lines, { t: 'ok', s: `Active: ${sp.name} · Until ${until} · Auto-renew: ${myProfile.subAutoRenew !== false ? 'ON' : 'OFF'}` });
    } else {
      pushLines(lines, { t: 'muted', s: 'No active subscription. Type "purchase frixion-plus" to subscribe.' });
    }
    return { done: true };
  }

  if (cmd === 'logout') {
    pushLines(lines, { t: 'muted', s: 'Logging out of Frixion...' });
    return { done: true, logout: true };
  }

  if (cmd === 'dm') {
    const m = /^(\S+)\s+([\s\S]+)$/.exec(rest);
    if (!m) {
      pushLines(lines, { t: 'err', s: 'Usage: dm <username> <message>' });
      return { done: true };
    }
    try {
      const res = await execTerminalDm(m[1], m[2]);
      pushLines(lines, res.err ? { t: 'err', s: res.err } : { t: 'ok', s: res.msg });
    } catch (err) {
      pushLines(lines, { t: 'err', s: (err && err.message) || 'Could not send DM.' });
    }
    return { done: true };
  }

  if (cmd === 'buy') {
    if (typeof ensureCatalogsLoaded === 'function') await Promise.resolve(ensureCatalogsLoaded()).catch(() => {});
    if (typeof ensureAvatarItems === 'function') await ensureAvatarItems().catch(() => {});
    const found = resolveShopLookup(rest);
    if (found.err) {
      pushLines(lines, { t: 'err', s: found.err });
      return { done: true };
    }
    const { cat, def, item } = found;
    if (myProfile && Array.isArray(myProfile[def.ownedField]) && myProfile[def.ownedField].includes(item.id)) {
      pushLines(lines, { t: 'muted', s: `You already own ${item.name} (${def.label}).` });
      return { done: true };
    }
    const price = Number(item.price) || 0;
    ctx.pending = { kind: 'buy', cat, id: item.id, name: item.name, price };
    pushLines(lines,
      { t: 'out', s: `Item: ${item.name} [${def.label}], ${price.toLocaleString()} Orbs` },
      { t: 'warn', s: 'Confirm? [y/n]' }
    );
    return { done: true };
  }

  if (cmd === 'purchase') {
    const plans = (typeof FRIXION_SUB_PLANS === 'object' && FRIXION_SUB_PLANS) ? FRIXION_SUB_PLANS : null;
    if (!plans) {
      pushLines(lines, { t: 'err', s: 'Subscriptions unavailable.' });
      return { done: true };
    }
    const clean = rest.toLowerCase().replace(/^frixion[\s_-]*/, '');
    const p = Object.prototype.hasOwnProperty.call(plans, clean) && plans[clean];
    if (!p) {
      pushLines(lines, { t: 'err', s: 'Usage: purchase <plan> (frixion-go, frixion-plus, frixion-pro, frixion-ultra, frixion-max)' });
      return { done: true };
    }
    const curSp = typeof activeSubPlan === 'function' ? activeSubPlan(myProfile) : null;
    if (myProfile && myProfile.subMigrated === true && curSp && curSp.id === p.id) {
      pushLines(lines, { t: 'err', s: `${p.name} is already active and auto-renews monthly. You can't stack months.` });
      return { done: true };
    }
    ctx.pending = { kind: 'purchase', planId: p.id, name: p.name, priceStr: p.priceStr };
    const isConv = !!(myProfile && myProfile.subMigrated === true && curSp && curSp.rank > p.rank);
    pushLines(lines,
      { t: 'out', s: isConv ? `Convert: ${curSp.name} -> ${p.name} (Free, converts remaining time)` : `Subscription: ${p.name}, ${gubbySay(p.units)} a month (auto-renews)` },
      { t: 'warn', s: 'Confirm? [y/n]' }
    );
    return { done: true };
  }

  pushLines(lines, { t: 'err', s: `'${cmd}' is not recognized as an internal or external command. Type "help".` });
  return { done: true };
}

function linesHTML(lines) {
  return (Array.isArray(lines) ? lines : []).map(ln => {
    const cls = ln && ln.t ? `term-line is-${e(ln.t)}` : 'term-line';
    return `<div class="${cls}">${ln && ln.s ? e(ln.s) : '&nbsp;'}</div>`;
  }).join('');
}

// ---------- Fullscreen Terminal (Settings > App > Terminal) ----------
function ensureFullscreenTerminalDOM() {
  let modal = $('frx-terminal-modal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'frx-terminal-modal';
  modal.className = 'frx-term-overlay hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Frixion Terminal');
  modal.innerHTML = `
    <div class="frx-term-win">
      <div class="frx-term-bar">
        <div class="frx-term-title"><span class="frx-term-badge">&gt;_</span> Frixion Terminal</div>
        <button type="button" class="frx-term-close" id="frx-term-close" title="Close Terminal (Esc)" aria-label="Close Terminal">✕</button>
      </div>
      <div class="frx-term-body" id="frx-term-body">
        <div id="frx-term-lines"></div>
        <form class="frx-term-prompt-row" id="frx-term-form" autocomplete="off">
          <span class="frx-term-prompt" id="frx-term-prompt"></span>
          <input type="text" class="frx-term-input" id="frx-term-input" spellcheck="false" autocomplete="off" aria-label="Terminal command">
        </form>
      </div>
    </div>`;
  document.body.appendChild(modal);

  $('frx-term-close').onclick = () => closeFullscreenTerminal();
  $('frx-term-body').onclick = () => { if ($('frx-term-input')) $('frx-term-input').focus(); };
  $('frx-term-input').addEventListener('keydown', ev => {
    if (ev.key === 'ArrowUp') {
      if (!fsState.history.length) return;
      ev.preventDefault();
      fsState.histIdx = fsState.histIdx < 0 ? fsState.history.length - 1 : Math.max(0, fsState.histIdx - 1);
      $('frx-term-input').value = fsState.history[fsState.histIdx] || '';
    } else if (ev.key === 'ArrowDown') {
      if (fsState.histIdx < 0) return;
      ev.preventDefault();
      fsState.histIdx++;
      if (fsState.histIdx >= fsState.history.length) {
        fsState.histIdx = -1;
        $('frx-term-input').value = '';
      } else {
        $('frx-term-input').value = fsState.history[fsState.histIdx] || '';
      }
    }
  });
  $('frx-term-form').onsubmit = async ev => {
    ev.preventDefault();
    if (fsState.busy) return;
    const inp = $('frx-term-input');
    const val = inp.value;
    inp.value = '';
    if (val.trim()) {
      fsState.history.push(val.trim());
      if (fsState.history.length > 50) fsState.history.shift();
      fsState.histIdx = -1;
    }
    fsState.busy = true;
    renderFullscreenTerminal();
    try {
      const ctx = { lines: fsState.lines, pending: fsState.pending, owner: typeof myUid !== 'undefined' ? myUid : 'user' };
      const run = runTerminalCommand(val, ctx);
      renderFullscreenTerminal();   // (the command itself shows right away, its answer when it's there)
      const res = await run;
      fsState.pending = ctx.pending;
      renderFullscreenTerminal();
      if (res.exit) closeFullscreenTerminal();
      if (res.logout) {
        closeFullscreenTerminal();
        const lb = $('logout-btn');
        if (lb && typeof lb.onclick === 'function') await lb.onclick();
        else if (lb) lb.click();
      }
    } finally {
      fsState.busy = false;
      if (fsState.open && $('frx-term-input')) $('frx-term-input').focus();
    }
  };
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && fsState.open) {
      ev.stopPropagation();
      closeFullscreenTerminal();
    }
  });
  return modal;
}

function renderFullscreenTerminal() {
  const linesEl = $('frx-term-lines');
  const prEl = $('frx-term-prompt');
  const bodyEl = $('frx-term-body');
  if (linesEl) linesEl.innerHTML = linesHTML(fsState.lines);
  if (prEl) prEl.textContent = promptPrefixFor(typeof myUid !== 'undefined' ? myUid : 'user');
  if (bodyEl) bodyEl.scrollTop = bodyEl.scrollHeight;
}

function openFullscreenTerminal() {
  const modal = ensureFullscreenTerminalDOM();
  fsState.open = true;
  if (!fsState.lines.length) fsState.lines = [...TERM_HEADER];
  modal.classList.remove('hidden');
  renderFullscreenTerminal();
  if (typeof eggFindOnce === 'function') eggFindOnce('rootaccess');
  setTimeout(() => { if ($('frx-term-input')) $('frx-term-input').focus(); }, 20);
}

function closeFullscreenTerminal() {
  const modal = $('frx-terminal-modal');
  fsState.open = false;
  if (modal) modal.classList.add('hidden');
}

// Logging out: the next account doesn't get this one's lines, history (Arrow Up) or an unanswered purchase.
function terminalResetOnLogout() {
  closeFullscreenTerminal();
  fsState.lines = [...TERM_HEADER];
  fsState.pending = null;
  fsState.history = [];
  fsState.histIdx = -1;
  if ($('frx-term-lines')) $('frx-term-lines').innerHTML = '';
  if ($('frx-term-input')) $('frx-term-input').value = '';
}

// ---------- Inline Public Chat Terminal (/terminal plugin) ----------
async function openChatTerminalCommand() {
  if (typeof isPluginEnabled === 'function' && !isPluginEnabled('terminal')) {
    if (typeof toast === 'function') toast('Enable the Terminal plugin in Settings > Plugins first.', 'error');
    return;
  }
  if (typeof currentView === 'undefined' || !['channel', 'dm', 'groupdm'].includes(currentView)) {
    if (typeof toast === 'function') toast('Pick a conversation first.');
    return;
  }
  const term = {
    version: '4.84',
    owner: myUid,
    active: true,
    pending: null,
    lines: [...TERM_HEADER],
    updatedAt: Date.now(),
  };
  try {
    await sendToCurrentConversation({
      text: '',
      terminal: term,
      uid: myUid,
      username: myProfile.username,
      createdAt: FieldValue.serverTimestamp(),
    });
    if (typeof eggFindOnce === 'function') eggFindOnce('rootaccess');
  } catch (err) {
    if (typeof toast === 'function') toast((err && err.message) || 'Could not open terminal.', 'error');
  }
}

function chatTerminalCardHTML(m) {
  const t = m && m.terminal ? m.terminal : {};
  const owner = t.owner || m.username || m.uid || 'user';
  const active = t.active !== false;
  const isOwner = typeof myUid !== 'undefined' && m.uid === myUid;
  const lines = Array.isArray(t.lines) ? t.lines : TERM_HEADER;
  return `<div class="chat-term-card${active ? '' : ' is-closed'}" data-mid="${e(m.id)}">
    <div class="chat-term-head">
      <div class="chat-term-title"><span class="frx-term-badge">&gt;_</span> <span>${e(owner)} - Frixion Terminal</span></div>
      <div class="chat-term-status">${active ? (isOwner ? '<button type="button" class="chat-term-close" title="Close terminal">✕</button>' : '<span class="ct-live">LIVE</span>') : '<span class="ct-ended">CLOSED</span>'}</div>
    </div>
    <div class="chat-term-body">
      <div class="chat-term-lines">${linesHTML(lines)}</div>
      ${active && isOwner ? `<form class="chat-term-form" autocomplete="off">
        <span class="frx-term-prompt">${e(promptPrefixFor(owner))}</span>
        <input type="text" class="chat-term-input" placeholder="Type command..." spellcheck="false" autocomplete="off">
      </form>` : ''}
    </div>
  </div>`;
}

function wireChatTerminalEl(rowWrap, m) {
  const card = rowWrap && rowWrap.querySelector('.chat-term-card');
  if (!card || !m || !m.terminal) return;
  const body = card.querySelector('.chat-term-body');
  if (body) body.scrollTop = body.scrollHeight;
  const isOwner = typeof myUid !== 'undefined' && m.uid === myUid;
  if (!isOwner || m.terminal.active === false) return;

  const form = card.querySelector('.chat-term-form');
  const inp = card.querySelector('.chat-term-input');
  const closeBtn = card.querySelector('.chat-term-close');
  if (body && inp) body.onclick = ev => { if (!ev.target.closest('button')) inp.focus(); };

  const persistTerm = async nextTerm => {
    const ref = typeof msgRef === 'function' ? msgRef(m.id) : null;
    if (!ref) return;
    await ref.update({ terminal: nextTerm });
  };

  if (closeBtn) {
    closeBtn.onclick = async ev => {
      ev.stopPropagation();
      closeBtn.disabled = true;
      const lines = [...(m.terminal.lines || []), { t: 'muted', s: 'Session closed.' }].slice(-45);
      try {
        await persistTerm({ ...m.terminal, active: false, pending: null, lines, updatedAt: Date.now() });
      } catch (err) {
        closeBtn.disabled = false;
        if (typeof toast === 'function') toast((err && err.message) || 'Could not close terminal.', 'error');
      }
    };
  }

  if (form && inp) {
    form.onsubmit = async ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const raw = inp.value;
      if (inp.disabled) return;
      if (document.activeElement === inp) inp.dataset.sent = '1';   // (the card is drawn again with the answer: the cursor goes back in)
      inp.disabled = true;
      const lines = Array.isArray(m.terminal.lines) ? m.terminal.lines.map(x => ({ ...x })) : [...TERM_HEADER];
      const ctx = {
        lines,
        pending: m.terminal.pending || null,
        owner: m.terminal.owner || m.uid || myUid,
        pub: true,
      };
      try {
        const res = await runTerminalCommand(raw, ctx);
        const nextActive = !res.exit && !res.logout;
        const nextTerm = {
          ...m.terminal,
          active: nextActive,
          pending: ctx.pending,
          lines: lines.slice(-45),
          updatedAt: Date.now(),
        };
        await persistTerm(nextTerm);
        if (res.logout) {
          const lb = $('logout-btn');
          if (lb && typeof lb.onclick === 'function') await lb.onclick();
          else if (lb) lb.click();
        }
      } catch (err) {
        if (typeof toast === 'function') toast((err && err.message) || 'Terminal update failed.', 'error');
      } finally {
        if (inp.isConnected) { inp.value = ''; inp.disabled = false; if (inp.dataset.sent) inp.focus(); } delete inp.dataset.sent;
      }
    };
  }
}

window.openFullscreenTerminal = openFullscreenTerminal;
window.closeFullscreenTerminal = closeFullscreenTerminal;
window.terminalResetOnLogout = terminalResetOnLogout;
window.openChatTerminalCommand = openChatTerminalCommand;
window.chatTerminalCardHTML = chatTerminalCardHTML;
window.wireChatTerminalEl = wireChatTerminalEl;
})();
