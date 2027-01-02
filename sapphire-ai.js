// SapphireAI (FrixionAI) & Sapphire Code — the page's half of it, in fullscreen
(() => {
  const MAX_PROMPT_STD = 5000;
  const MAX_PROMPT_PREM = 10000;
  const MAX_CHATS_STD = 5;
  const MAX_CHATS_PREM = 25;
  const SLOW_WAIT_MS = 120000;
  const CROWD_HIDE_PREFIX = 'frixion.sapphire.crowdHideUntil.';
  const CROWD_HIDE_MIN_MS = 2 * 60 * 60 * 1000;
  const CROWD_HIDE_MAX_MS = 7 * 60 * 60 * 1000;
  const PERM_STORAGE_KEY = 'frixion.sapphire.perm';
  const ENV_STORAGE_KEY = 'frixion.sapphire.codeEnv';
  const REPO_STORAGE_KEY = 'frixion.sapphire.ghRepo';
  const BRANCH_STORAGE_KEY = 'frixion.sapphire.ghBranch';
  const ULTRA_STORAGE_KEY = 'frixion.sapphire.ultracode';

  const SEND_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const STOP_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/></svg>';
  const STEP_DONE_SVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.3"/><path d="M5.2 8.2 7.1 10.1 11 6.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const STEP_ACTIVE_SVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor"><circle cx="5.2" cy="5.2" r="1.5"/><circle cx="10.8" cy="5.2" r="1.5"/><circle cx="5.2" cy="10.8" r="1.5"/><circle cx="10.8" cy="10.8" r="1.5"/></svg>';
  const STEP_PENDING_SVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.3"/></svg>';
  const STEP_FAIL_SVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.3"/><path d="M5.7 5.7 10.3 10.3M10.3 5.7 5.7 10.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  const DEFAULT_MODELS = [
    { id: 'sapphire-4-null', name: 'Sapphire 4 Null', desc: 'Best for hard problems and coding · Highest token usage', badge: 'Plus', premiumOnly: true, tokenMultiplier: 5 },
    { id: 'sapphire-4-core', name: 'Sapphire 4 Core', desc: 'Coding and complex work · High token usage', badge: 'Plus', premiumOnly: true, tokenMultiplier: 3 },
    { id: 'sapphire-4-flux', name: 'Sapphire 4 Flux', desc: 'Fast answers for everyday tasks', default: true, tokenMultiplier: 1 },
    { id: 'sapphire-4-bolt', name: 'Sapphire 4 Bolt', desc: 'Lowest token usage · Fastest replies', tokenMultiplier: 0.4 },
    { id: 'sapphire-3.8-spark', name: 'Sapphire 3.8 Spark', desc: 'Older Spark model · Fast', badge: 'Plus', premiumOnly: true, legacy: true, tokenMultiplier: 1.5 },
  ];

  const DEFAULT_EFFORTS = [
    { id: 'low', name: 'Low', desc: 'Short, direct answers' },
    { id: 'medium', name: 'Medium', desc: 'Balanced answers', recommended: true, default: true },
    { id: 'high', name: 'High', desc: 'More detailed answers' },
    { id: 'extra', name: 'Extra', desc: 'Detailed answers with extra checking' },
    { id: 'max', name: 'Max', desc: '5x or more usage' },
  ];

  const DEFAULT_PERMS = [
    { id: 'manual', name: 'Manual', desc: 'Asks before every change' },
    { id: 'auto', name: 'Auto', desc: 'Asks before deleting files and other risky changes', default: true },
    { id: 'turbo', name: 'Turbo', desc: 'Does everything without asking' },
  ];

  const loadLs = (k, def) => { try { const v = localStorage.getItem(k); return v || def; } catch (_) { return def; } };
  const saveLs = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (_) {} };
  const loadSavedPerm = () => {
    const v = loadLs(PERM_STORAGE_KEY, 'auto');
    return DEFAULT_PERMS.some(p => p.id === v) ? v : 'auto';
  };

  const state = {
    wired: false,
    loading: false,
    sending: false,
    waitingSlow: false,
    streamingText: '',
    streamingTokens: 0,
    liveSteps: [],
    liveSwarm: [],
    liveDoing: '',
    liveSaved: 0,   // files the running Code job has saved
    activeRunId: null,
    activeAbort: null,
    pollTimer: null,
    configured: true,
    needsSql: false,
    quota: null,
    limits: null,
    models: DEFAULT_MODELS.slice(),
    efforts: DEFAULT_EFFORTS.slice(),
    perms: DEFAULT_PERMS.slice(),
    selectedModel: 'sapphire-4-flux',
    selectedEffort: 'medium',
    selectedPerm: loadSavedPerm(),
    mode: 'chat',
    env: loadLs(ENV_STORAGE_KEY, 'cloud') === 'local' ? 'local' : 'cloud',
    ghStatus: null,
    ghRepo: loadLs(REPO_STORAGE_KEY, ''),
    ghBranch: loadLs(BRANCH_STORAGE_KEY, 'main'),
    ghBranches: ['main'],
    localFolder: null,
    ultracode: loadLs(ULTRA_STORAGE_KEY, '0') === '1',
    chats: [],
    activeChatId: null,
    pendingChatId: null,
    search: '',
    showArchived: false,
    pinnedCollapsed: false,
    recentsCollapsed: false,
    sidebarCollapsed: false,
    renamingChatId: null,
    menuChatId: null,
    uidLoaded: null,
    allModels: false,   // (the server says so: premium models are theirs to use)
    picks: {},          // chat id -> { model, effort, perm } picked here and still on their way to the server
    shownChat: null,    // the chat that's drawn, and whether the next drawing goes to its end
    toEnd: false,
  };
  let effortCloseTimer = null;
  let moreCloseTimer = null;
  let slowWaitTimer = null;

  const el = id => document.getElementById(id);
  const escHtml = s => (typeof esc === 'function' ? esc(s) : String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  // The server's list, with what was just picked here on top
  const setChats = list => { state.chats = list.map(c => (c && state.picks[c.id] ? { ...c, ...state.picks[c.id] } : c)); };
  const atEnd = box => box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  const activeChat = () => state.chats.find(c => c.id === state.activeChatId) || null;
  // (the Owner's list has every model there is; `was` says which of the five each one stands for in older chats)
  // The name under an older answer: what it was then, also when that model isn't in today's list
  const OTHER_NAMES = { 'sapphire-4.6-null': 'Sapphire 4.6 Null', 'sapphire-5-preview': 'Sapphire 5 Preview' };
  const modelNameOf = id => (state.models.find(m => m.id === id) || DEFAULT_MODELS.find(m => m.id === id) || { name: OTHER_NAMES[id] || modelById(id).name }).name;
  const modelById = id => state.models.find(m => m.id === id) || state.models.find(m => m.was && m.was.includes(id)) || state.models.find(m => m.default) || state.models[0];
  // the day's tokens are used up (`open`: a model that doesn't need any)
  const usedUp = () => { const ch = activeChat(), m = modelById((ch && ch.model) || state.selectedModel); return !!(state.quota && !state.quota.unlimited && state.quota.remaining <= 0 && !(m && m.open)); };
  const effortById = id => state.efforts.find(e => e.id === id) || state.efforts.find(e => e.default) || state.efforts[0];
  const permById = id => state.perms.find(p => p.id === id) || state.perms.find(p => p.default) || state.perms[1];

  function isCrowdDismissed(modelId) {
    if (!modelId) return false;
    try {
      const until = Number(localStorage.getItem(CROWD_HIDE_PREFIX + modelId) || 0);
      return Number.isFinite(until) && until > Date.now();
    } catch (_) { return false; }
  }

  function dismissCrowdNotice(modelId) {
    if (!modelId) return 0;
    const delayMs = Math.round(CROWD_HIDE_MIN_MS + Math.random() * (CROWD_HIDE_MAX_MS - CROWD_HIDE_MIN_MS));
    const until = Date.now() + delayMs;
    try { localStorage.setItem(CROWD_HIDE_PREFIX + modelId, String(until)); } catch (_) {}
    return until;
  }

  function currentLimits() {
    if (state.limits) return state.limits;
    const p = typeof myProfile === 'object' && myProfile ? myProfile : {};
    const isOwner = p.owner === true;
    const isCoOwner = !isOwner && p.coowner === true;
    const isPrem = Number(p.premiumUntil) > Date.now();
    const unlimitedTokens = !!(state.quota && state.quota.unlimited);
    return {
      tier: isOwner ? 'owner' : (isCoOwner ? 'coowner' : (isPrem ? 'premium' : 'standard')),
      unlimitedTokens,
      dailyTokens: unlimitedTokens ? null : (isOwner ? 2500000 : (isCoOwner ? 1000000 : (isPrem ? 100000 : 20000))),
      maxPromptChars: isOwner ? null : (isPrem ? MAX_PROMPT_PREM : MAX_PROMPT_STD),
      maxChats: (isOwner || isCoOwner) ? null : (isPrem ? MAX_CHATS_PREM : MAX_CHATS_STD),
    };
  }

  function hasPremiumAccess() {
    const p = typeof myProfile === 'object' && myProfile ? myProfile : {};
    const lim = currentLimits();
    return state.allModels || p.owner === true || p.coowner === true || lim.tier === 'owner' || lim.tier === 'coowner' || lim.tier === 'premium' || Number(p.premiumUntil) > Date.now();
  }

  function applyAvatars() {
    const src = typeof SAPPHIRE_AVATAR_URL === 'string' && SAPPHIRE_AVATAR_URL ? SAPPHIRE_AVATAR_URL : 'default-avatar.png';
    for (const id of ['sai-head-avatar', 'sai-welcome-avatar']) {
      const node = el(id);
      if (node && node.src !== src) node.src = src;
    }
  }

  function syncUserCard() {
    const p = typeof myProfile === 'object' && myProfile ? myProfile : {};
    const nameEl = el('sai-user-name');
    const tierEl = el('sai-user-tier');
    const avEl = el('sai-user-avatar');
    const displayName = String(p.displayName || p.username || 'Frixion User').trim();
    if (nameEl) nameEl.textContent = displayName || 'Frixion User';
    if (tierEl) { const plan = typeof activeSubPlan === 'function' ? activeSubPlan(p) : null; tierEl.textContent = plan ? plan.name : 'Free'; }
    if (avEl) {
      if (p.avatarUrl) {
        avEl.innerHTML = `<img src="${escHtml(p.avatarUrl)}" alt="">`;
        avEl.style.background = '';
      } else {
        avEl.textContent = (displayName[0] || 'F').toUpperCase();
        avEl.style.background = p.avatarColor || '#5865f2';
      }
    }
  }

  function formatInline(raw) {
    const inlineCode = [];
    let s = String(raw || '').replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = inlineCode.length;
      inlineCode.push(`<code>${escHtml(code)}</code>`);
      return `\u0000IC${idx}\u0000`;
    });
    s = escHtml(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000IC(\d+)\u0000/g, (_, idx) => inlineCode[Number(idx)] || '');
    return s;
  }

  function renderAiMarkdown(raw) {
    const blocks = [];
    const text = String(raw || '').replace(/```([a-zA-Z0-9_+#.-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const safeLang = escHtml((lang || 'code').trim() || 'code');
      const cleanCode = String(code || '').replace(/\n$/, '');
      blocks.push(`<div class="sai-code"><div class="sai-code-head"><span>${safeLang}</span><button type="button" class="sai-copy-btn">Copy</button></div><pre><code>${escHtml(cleanCode)}</code></pre></div>`);
      return `\n\u0000CB${idx}\u0000\n`;
    });

    const lines = text.split('\n');
    let html = '';
    let listType = '';
    const closeList = () => { if (listType) { html += `</${listType}>`; listType = ''; } };

    for (const line of lines) {
      const cb = /^\s*\u0000CB(\d+)\u0000\s*$/.exec(line);
      if (cb) { closeList(); html += blocks[Number(cb[1])] || ''; continue; }
      const ul = /^\s*[-*]\s+(.+)$/.exec(line);
      if (ul) {
        if (listType !== 'ul') { closeList(); listType = 'ul'; html += '<ul>'; }
        html += `<li>${formatInline(ul[1])}</li>`;
        continue;
      }
      const ol = /^\s*(\d{1,9})[.)]\s+(.+)$/.exec(line);
      if (ol) {
        if (listType !== 'ol') { closeList(); listType = 'ol'; html += `<ol start="${Number(ol[1])}">`; }   // (a blank line or code in between ends the list: go on counting)
        html += `<li>${formatInline(ol[2])}</li>`;
        continue;
      }
      closeList();
      const h = /^\s*(#{1,3})\s+(.+)$/.exec(line);
      if (h) { html += `<h4>${formatInline(h[2])}</h4>`; continue; }
      if (!line.trim()) { html += '<div class="sai-gap"></div>'; continue; }
      html += `<p>${formatInline(line)}</p>`;
    }
    closeList();
    return html || `<p>${escHtml(raw)}</p>`;
  }

  function renderStepsHTML(steps) {
    if (!Array.isArray(steps) || !steps.length) return '';
    return `<div class="sai-checklist">${steps.map(s => {
      const st = s.status === 'done' ? 'is-done' : (s.status === 'in_progress' ? 'is-active' : (s.status === 'failed' ? 'is-failed' : 'is-pending'));
      const ico = s.status === 'done' ? STEP_DONE_SVG : (s.status === 'in_progress' ? STEP_ACTIVE_SVG : (s.status === 'failed' ? STEP_FAIL_SVG : STEP_PENDING_SVG));
      return `<div class="sai-step ${st}"><span class="sai-step-ico">${ico}</span><span>${escHtml(s.title)}</span></div>`;
    }).join('')}</div>`;
  }

  // ULTRACODE's agents, in the groups Sapphire made for this task. live: while they work all of them are shown, later one line that opens
  const shownAgents = new Set();   // (each one comes in once, not with every update)
  function renderSwarmHTML(swarm, live = false) {
    if (!Array.isArray(swarm) || !swarm.length) return '';
    const isNew = w => { const k = `${state.activeChatId} ${state.activeRunId} ${w.id}`, yes = live && !shownAgents.has(k); shownAgents.add(k); return yes; };
    const groups = [];
    for (const w of swarm) {
      const name = w.phase || 'Agents', last = groups[groups.length - 1];
      if (last && last.name === name) last.list.push(w); else groups.push({ name, list: [w] });
    }
    const icon = st => (st === 'done' ? STEP_DONE_SVG : st === 'working' ? STEP_ACTIVE_SVG : st === 'failed' ? STEP_FAIL_SVG : STEP_PENDING_SVG);
    const body = groups.map(g => {
      const ready = g.list.filter(w => w.status === 'done' || w.status === 'failed').length, on = g.list.some(w => w.status === 'working');
      return `<div class="sai-group${ready === g.list.length ? ' is-done' : on ? ' is-active' : ''}"><div class="sai-group-head"><span>${escHtml(g.name)}</span><span>${ready} of ${g.list.length}</span></div>${g.list.map(w => `<div class="sai-agent${isNew(w) ? ' is-new' : ''} is-${w.status === 'working' ? 'active' : w.status === 'done' ? 'done' : w.status === 'failed' ? 'failed' : 'pending'}"><span class="sai-step-ico">${icon(w.status)}</span><span class="sai-agent-name">${escHtml(w.role)}</span>${w.note ? `<span class="sai-agent-note">${escHtml(w.note)}</span>` : ''}</div>`).join('')}</div>`;
    }).join('');
    if (live) return `<div class="sai-agents">${body}</div>`;
    return `<details class="sai-agents"><summary>${swarm.length} ${swarm.length === 1 ? 'agent' : 'agents'} worked on this</summary>${body}</details>`;
  }

  function renderCommitsHTML(commits, all = false) {
    if (!Array.isArray(commits) || !commits.length) return '';
    if (!all && commits.length > 24) {   // (a large job: the first 12 files, so its answer stays in view)
      return renderCommitsHTML(commits.slice(0, 12), true) + `<details class="sai-more-files"><summary><span>Show ${commits.length - 12} more files</span><span>Show fewer files</span></summary>${renderCommitsHTML(commits.slice(12), true)}</details>`;
    }
    return `<div class="sai-commit-list">${commits.map(c => {
      const shortSha = c.sha ? ` · ${String(c.sha).slice(0, 7)}` : '';
      const tag = c.deleted ? 'Deleted ' : 'Committed ';
      if (c.url) {
        return `<a class="sai-commit-chip" href="${escHtml(c.url)}" target="_blank" rel="noopener">${escHtml(tag + c.path + shortSha)}</a>`;
      }
      return `<span class="sai-commit-chip">${escHtml(tag + c.path + shortSha)}</span>`;
    }).join('')}</div>`;
  }

  function renderQuota() {
    const box = el('sai-quota');
    if (!box) return;
    const q = state.quota;
    if (!q) {
      const lim = currentLimits();
      if (lim.unlimitedTokens) {
        box.innerHTML = '<span class="sai-q-pill is-inf">∞ tokens</span>';
      } else {
        const cap = Number(lim.dailyTokens || 20000).toLocaleString('en-US');
        box.innerHTML = `<div class="sai-q-meta"><span class="sai-q-text">${cap} left</span></div>`;
      }
      return;
    }
    if (q.unlimited) {
      box.innerHTML = '<span class="sai-q-pill is-inf" title="Unlimited daily SapphireAI tokens">∞ tokens</span>';
      return;
    }
    const used = Math.max(0, Number(q.used) || 0);
    const limit = Math.max(1, Number(q.limit) || 20000);
    const rem = Math.max(0, limit - used);
    const pct = Math.min(100, Math.round((rem / limit) * 100));
    const low = rem <= Math.round(limit * 0.12);
    const premTag = q.tier === 'premium' ? '<span class="sai-q-badge">5x</span>' : '';
    box.innerHTML =
      `<div class="sai-q-meta">${premTag}<span class="sai-q-text${low ? ' is-low' : ''}">${rem.toLocaleString('en-US')} / ${limit.toLocaleString('en-US')}</span></div>` +
      `<div class="sai-q-bar"><div class="sai-q-fill${low ? ' is-low' : ''}" style="width:${pct}%"></div></div>`;
  }

  function renderBanner() {
    const b = el('sai-banner');
    if (!b) return;
    const lim = currentLimits();
    if (state.needsSql) {
      b.className = 'sai-banner is-warn';
      b.innerHTML = '<span>SapphireAI database tables aren\'t initialized yet. Run <code>supabase/sql/018_sapphire_ai.sql</code> in Supabase.</span>';
      return;
    }
    if (!state.configured) {
      b.className = 'sai-banner';
      b.innerHTML = '<span>SapphireAI isn\'t connected to an AI key yet.</span>';
      return;
    }
    if (state.mode === 'code' && state.env === 'cloud' && state.ghStatus && !state.ghStatus.connected) {
      b.className = 'sai-banner';
      b.innerHTML = '<span>Connect GitHub in <strong>Settings, Applications</strong> to run Sapphire Code in the Cloud, or switch to Local PC Folder.</span><button type="button" class="btn-primary" id="sai-banner-apps-btn">Connect GitHub</button>';
      const btn = el('sai-banner-apps-btn');
      if (btn) btn.onclick = openGithubSettings;
      return;
    }
    if (usedUp()) {
      b.className = 'sai-banner is-warn';
      const upBtn = state.quota.tier === 'standard' ? '<button type="button" class="btn-primary" id="sai-upgrade-btn">Get a Subscription</button>' : '';
      b.innerHTML = `<span>You've reached your daily SapphireAI token limit. Resets at midnight ET.</span>${upBtn}`;
      const btn = el('sai-upgrade-btn');
      if (btn) btn.onclick = openPremiumUpgrade;
      return;
    }
    if (lim.maxChats != null && state.chats.length >= lim.maxChats && !activeChat()) {
      b.className = 'sai-banner';
      const upBtn = lim.tier === 'standard' ? '<button type="button" class="btn-primary" id="sai-cap-upgrade-btn">Upgrade for 25 chats</button>' : '';
      b.innerHTML = `<span>You've reached your ${lim.maxChats} saved conversation limit. Delete an existing chat to start a new one.</span>${upBtn}`;
      const btn = el('sai-cap-upgrade-btn');
      if (btn) btn.onclick = openPremiumUpgrade;
      return;
    }
    const mCfg = modelById(state.selectedModel);
    if (mCfg && mCfg.alwaysCrowded && !isCrowdDismissed(mCfg.id)) {
      b.className = 'sai-banner is-slow';
      const msg = mCfg.crowdNotice || `${mCfg.name} is busy right now. Replies take longer than usual.`;
      b.innerHTML = `<span>${escHtml(msg)}</span><button type="button" class="sai-banner-x" id="sai-crowd-close" aria-label="Dismiss">✕</button>`;
      const x = el('sai-crowd-close');
      if (x) x.onclick = () => { dismissCrowdNotice(mCfg.id); renderBanner(); };
      return;
    }
    b.className = 'sai-banner hidden';
    b.innerHTML = '';
  }

  function openPremiumUpgrade() {
    closeAllPopovers();
    if (typeof openModal === 'function') openModal('premium-modal');
  }

  function openGithubSettings() {
    closeAllPopovers();
    if (typeof closeModal === 'function') closeModal('sapphire-ai-modal');
    if (typeof openSettings === 'function') openSettings();
    const nav = document.querySelector('#settings-nav .nav-item[data-pane="pane-applications"]');
    if (nav) nav.click();
  }

  function renderGreeting() {
    const g = el('sai-greeting');
    if (!g) return;
    if (state.mode === 'code') {
      if (state.env === 'local' && state.localFolder) g.textContent = `Code in ${state.localFolder.name}`;
      else if (state.env === 'cloud' && state.ghRepo) g.textContent = `Code in ${state.ghRepo}`;
      else g.textContent = 'Start a Sapphire Code session';
      return;
    }
    const hr = new Date().getHours();
    const part = hr < 12 ? 'Good morning' : (hr < 18 ? 'Good afternoon' : 'Good evening');
    const p = typeof myProfile === 'object' && myProfile ? myProfile : {};
    const rawName = String(p.displayName || p.username || '').trim();
    const shortName = rawName.length > 26 ? rawName.slice(0, 25).trimEnd() + '…' : rawName;
    g.textContent = shortName ? `${part}, ${shortName}` : part;
  }

  function matchesSearch(chat, query) {
    if (!query) return true;
    if (String(chat.title || '').toLowerCase().includes(query)) return true;
    return Array.isArray(chat.messages) && chat.messages.some(m => String(m.text || '').toLowerCase().includes(query));
  }

  function renderChatRows(container, list, emptyMsg) {
    if (!container) return;
    if (!list.length) {
      container.innerHTML = emptyMsg ? `<div class="sai-empty-side">${escHtml(emptyMsg)}</div>` : '';
      return;
    }
    container.innerHTML = list.map(c => {
      const isAct = c.id === state.activeChatId;
      const isRen = c.id === state.renamingChatId;
      const isRunning = c.run && c.run.status === 'running';
      const dot = isRunning
        ? '<span class="sai-chat-running" title="Running in background"></span>'
        : (c.unread ? '<span class="sai-unread-dot" title="Unread"></span>' : '');
      const codeBadge = c.mode === 'code' ? '<span class="sai-mode-tag">Code</span>' : '';
      const body = isRen
        ? `<input type="text" class="sai-chat-rename-inp" id="sai-rename-inp" maxlength="60" value="${escHtml(c.title || 'New Chat')}" aria-label="Rename conversation">`
        : `<span class="sai-chat-name">${escHtml(c.title || 'New Chat')}</span>`;
      const pinTag = c.pinned ? '<span class="sai-pin-ind" title="Pinned">★</span>' : '';
      return `<div class="sai-chat-item${isAct ? ' active' : ''}${c.unread ? ' is-unread' : ''}" data-cid="${escHtml(c.id)}">${dot}${body}${codeBadge}${pinTag}<button type="button" class="sai-chat-more-btn" data-more="${escHtml(c.id)}" aria-label="Conversation options" title="More options">•••</button></div>`;
    }).join('');

    container.querySelectorAll('.sai-chat-item').forEach(row => {
      const cid = row.dataset.cid;
      row.onclick = e => {
        if (e.target.closest('.sai-chat-more-btn') || e.target.closest('.sai-chat-rename-inp')) return;
        selectChat(cid);
        closeMobileDrawer();
      };
      row.oncontextmenu = e => { e.preventDefault(); openChatMenu(cid, e.clientX, e.clientY); };
    });

    container.querySelectorAll('.sai-chat-more-btn').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const rect = btn.getBoundingClientRect();
        openChatMenu(btn.dataset.more, rect.right, rect.bottom + 4, btn);
      };
    });

    const rInp = el('sai-rename-inp');
    if (rInp) {
      rInp.focus();
      rInp.select();
      const finish = save => {
        const cid = state.renamingChatId;
        state.renamingChatId = null;
        if (!cid) return;
        const val = rInp.value.trim().slice(0, 60);
        if (save && val) commitChatPatch(cid, { title: val });
        else renderSidebar();
      };
      rInp.onkeydown = e => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      };
      rInp.onblur = () => finish(true);
    }
  }

  function renderSidebar() {
    const q = state.search.trim().toLowerCase();
    const pinnedSec = el('sai-pinned-sec');
    const recentsSec = el('sai-recents-sec');
    const pinnedList = el('sai-pinned-list');
    const recentsList = el('sai-recents-list');
    const recLabel = el('sai-recents-label');
    const filterBtn = el('sai-filter-btn');
    const capEl = el('sai-chat-cap');
    const clr = el('sai-clear-btn');
    const lim = currentLimits();

    if (clr) clr.disabled = !state.chats.length || state.sending;
    if (filterBtn) {
      filterBtn.classList.toggle('active', state.showArchived);
      filterBtn.title = state.showArchived ? 'Showing archived · Click for active' : 'Show archived chats';
    }
    if (capEl) {
      const count = state.chats.length;
      capEl.textContent = lim.maxChats == null
        ? `${count} conversation${count === 1 ? '' : 's'}`
        : `${count} / ${lim.maxChats} conversations`;
    }

    const visible = state.chats.filter(c => (state.showArchived ? !!c.archived : !c.archived) && matchesSearch(c, q));
    if (state.showArchived) {
      if (pinnedSec) pinnedSec.classList.add('hidden');
      if (recLabel) recLabel.textContent = 'Archived';
      if (recentsSec) recentsSec.classList.toggle('is-collapsed', state.recentsCollapsed);
      renderChatRows(recentsList, visible, q ? 'No archived matches.' : 'No archived conversations.');
    } else {
      const pinned = visible.filter(c => c.pinned);
      const recents = visible.filter(c => !c.pinned);
      if (pinnedSec) {
        pinnedSec.classList.toggle('hidden', !pinned.length);
        pinnedSec.classList.toggle('is-collapsed', state.pinnedCollapsed);
      }
      if (recLabel) recLabel.textContent = 'Recents';
      if (recentsSec) recentsSec.classList.toggle('is-collapsed', state.recentsCollapsed);
      renderChatRows(pinnedList, pinned, '');
      renderChatRows(recentsList, recents, q ? 'No matching chats.' : (pinned.length ? '' : 'No conversations yet.'));
    }
  }

  function renderCodeControls() {
    const modeChat = el('sai-mode-chat');
    const modeCode = el('sai-mode-code');
    const codeCtrls = el('sai-code-controls');
    const chatStarters = el('sai-starters');
    const codeStarters = el('sai-code-starters');
    const titleEl = el('sai-title');
    const inp = el('sai-input');
    const envBtn = el('sai-env-btn');
    const envLab = el('sai-env-label');
    const ultraBtn = el('sai-ultracode-btn');

    const isCode = state.mode === 'code';
    if (modeChat) { modeChat.classList.toggle('active', !isCode); modeChat.setAttribute('aria-selected', String(!isCode)); }
    if (modeCode) { modeCode.classList.toggle('active', isCode); modeCode.setAttribute('aria-selected', String(isCode)); }
    if (codeCtrls) codeCtrls.classList.toggle('hidden', !isCode);
    if (el('sai-perm-btn')) el('sai-perm-btn').classList.toggle('hidden', !isCode);   // (a chat changes nothing it could ask about)
    if (chatStarters) chatStarters.classList.toggle('hidden', isCode);
    if (codeStarters) codeStarters.classList.toggle('hidden', !isCode);
    if (titleEl) titleEl.textContent = isCode ? 'Sapphire Code' : 'Sapphire';
    if (inp) inp.placeholder = isCode ? 'Describe what to build, inspect, or edit...' : 'How can I help you today?';

    if (ultraBtn) {
      ultraBtn.classList.toggle('is-on', !!state.ultracode);
      ultraBtn.setAttribute('aria-pressed', String(!!state.ultracode));
    }

    if (envBtn && envLab) {
      if (state.env === 'local') {
        envLab.textContent = state.localFolder ? `Local · ${state.localFolder.name}` : 'Local · Pick folder';
      } else {
        envLab.textContent = state.ghRepo ? `Cloud · ${state.ghRepo.split('/').pop()} (${state.ghBranch || 'main'})` : 'Cloud · Select repo';
      }
    }

    // Popover contents
    const cloudTab = document.querySelector('#sai-env-menu .sai-env-tab[data-env="cloud"]');
    const localTab = document.querySelector('#sai-env-menu .sai-env-tab[data-env="local"]');
    const cloudPane = el('sai-env-cloud-pane');
    const localPane = el('sai-env-local-pane');
    if (cloudTab) cloudTab.classList.toggle('active', state.env === 'cloud');
    if (localTab) localTab.classList.toggle('active', state.env === 'local');
    if (cloudPane) cloudPane.classList.toggle('hidden', state.env !== 'cloud');
    if (localPane) localPane.classList.toggle('hidden', state.env !== 'local');

    const ghLine = el('sai-gh-status-line');
    const repoWrap = el('sai-gh-repo-wrap');
    const brWrap = el('sai-gh-branch-wrap');
    const repoSel = el('sai-gh-repo');
    const brSel = el('sai-gh-branch');

    if (state.ghStatus && state.ghStatus.connected) {
      const allowed = state.ghStatus.scopeMode === 'selected'
        ? (state.ghStatus.repos || []).filter(r => (state.ghStatus.selectedRepos || []).includes(r.fullName))
        : (state.ghStatus.repos || []);
      if (ghLine) ghLine.textContent = allowed.length
        ? `Connected as @${state.ghStatus.login} (${allowed.length} repo${allowed.length === 1 ? '' : 's'})`
        : `Connected as @${state.ghStatus.login}, but 0 repos are enabled in Settings, Applications.`;
      if (repoWrap) repoWrap.classList.toggle('hidden', !allowed.length);
      if (brWrap) brWrap.classList.toggle('hidden', !allowed.length);
      if (repoSel && allowed.length) {
        if (!allowed.some(r => r.fullName === state.ghRepo)) {
          state.ghRepo = allowed[0].fullName;
          saveLs(REPO_STORAGE_KEY, state.ghRepo);
        }
        repoSel.innerHTML = allowed.map(r => `<option value="${escHtml(r.fullName)}"${r.fullName === state.ghRepo ? ' selected' : ''}>${escHtml(r.fullName)}</option>`).join('');
      }
      if (brSel && state.ghRepo) {
        const brs = state.ghBranches.length ? state.ghBranches : [state.ghBranch || 'main'];
        if (!brs.includes(state.ghBranch)) state.ghBranch = brs[0] || 'main';
        brSel.innerHTML = brs.map(b => `<option value="${escHtml(b)}"${b === state.ghBranch ? ' selected' : ''}>${escHtml(b)}</option>`).join('');
      }
    } else {
      if (ghLine) ghLine.textContent = 'GitHub not connected yet. Link your account in Settings, Applications.';
      if (repoWrap) repoWrap.classList.add('hidden');
      if (brWrap) brWrap.classList.add('hidden');
    }

    const locLine = el('sai-local-status-line');
    if (locLine) {
      const viaDesktop = !!(window.frixionDesktop && window.frixionDesktop.codeFs);
      locLine.textContent = state.localFolder
        ? `Selected folder: ${state.localFolder.name} (${state.localFolder.files.length} indexed files)`
        : (viaDesktop ? 'Choose a folder on your PC via Frixion Desktop.' : 'Choose a folder on your PC (Chrome/Edge desktop or Frixion App).');
    }
  }

  // Saved with the chat, or the next answer from the server would put the old one back
  function savePick(patch) {
    const ch = activeChat();
    if (!ch) return;
    Object.assign(ch, patch);
    if (ch.id === '__pending__' || typeof orbsCall !== 'function') return;
    const cid = ch.id, p = { ...state.picks[cid], ...patch };
    state.picks[cid] = p;
    orbsCall('ai', { action: 'update_chat', chatId: cid, ...patch })
      .catch(err => toast(err.message || 'Could not update conversation.', 'error'))
      .finally(() => { if (state.picks[cid] === p) delete state.picks[cid]; });
  }

  function bindModelMenuClicks(container) {
    if (!container) return;
    container.querySelectorAll('.sai-model-opt').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const m = modelById(btn.dataset.model);
        if ((m.premiumOnly || m.legacy) && !hasPremiumAccess()) {
          toast(`${m.name} requires Frixion Plus.`, 'info');
          openPremiumUpgrade();
          return;
        }
        state.selectedModel = m.id;
        savePick({ model: m.id });
        closeAllPopovers();
        renderModelControls();
        renderBanner();
      };
    });
  }

  // The server says which models somebody can pick and, where there's a limit in percent, what's left of it today. When that is used
  // up, other models take their place until the next day.
  function takeModels(res, quiet) {
    if (!Array.isArray(res.models) && !('strongLeft' in res)) return;
    const had = state.strongLeft, names = state.models.map(m => m.name);
    if ('strongLeft' in res) state.strongLeft = res.strongLeft == null ? null : res.strongLeft;
    if ('allModels' in res) state.allModels = res.allModels === true;
    if (Array.isArray(res.models) && res.models.length) state.models = res.models;
    if (!quiet && had != null && res.strongOut) toast(`${names.join(' and ')} are used up for today. They come back at midnight ET.`, 'info');
  }
  // After an answer: what it took is counted a moment later
  function checkModels() {
    if (state.strongLeft == null) return;
    const uid = myUid;
    setTimeout(() => orbsCall('ai', { action: 'poll' }).then(res => {
      if (myUid !== uid || state.sending) return;
      takeModels(res); renderModelControls(); renderBanner();
    }).catch(() => {}), 1200);
  }

  function renderModelOptionBtn(m, selected, premOk) {
    const left = state.strongLeft == null ? '' : state.strongLeft > 0 ? `${state.strongLeft}% left today` : 'Used up for today';   // (only some people have a limit in percent: takeModels)
    const locked = !!(m.premiumOnly || m.legacy) && !premOk;
    const premBadge = (m.premiumOnly || m.legacy) ? '<span class="sai-badge-prem">Premium</span>' : '';
    return `<button type="button" class="sai-model-opt${selected ? ' active' : ''}${locked ? ' is-locked' : ''}" data-model="${escHtml(m.id)}" role="menuitem">
      <div class="sai-model-main">
        <div class="sai-model-row"><span class="sai-model-name">${escHtml(m.name)}</span>${premBadge}${left ? `<span class="sai-model-left">${escHtml(left)}</span>` : ''}</div>
        <div class="sai-model-desc">${escHtml(m.desc)}</div>
      </div>
      <span class="sai-check">${selected ? '✓' : ''}</span>
    </button>`;
  }

  function renderModelControls() {
    const ch = activeChat();
    const curModelId = (ch && ch.model) || state.selectedModel;
    const curEffortId = (ch && ch.effort) || state.selectedEffort;
    const curPermId = (ch && ch.perm) || state.selectedPerm;
    const mCfg = modelById(curModelId);
    const eCfg = effortById(curEffortId);
    const pCfg = permById(curPermId);
    state.selectedModel = mCfg.id;
    state.selectedEffort = eCfg.id;
    state.selectedPerm = pCfg.id;

    const mLab = el('sai-model-label');
    const eLab = el('sai-effort-label');
    const eCur = el('sai-effort-cur');
    const pLab = el('sai-perm-label');
    if (mLab) mLab.textContent = mCfg.name;
    if (eLab) eLab.textContent = eCfg.name;
    if (eCur) eCur.textContent = eCfg.name;
    if (pLab) pLab.textContent = pCfg.name;

    const list = el('sai-model-list');
    const moreWrap = el('sai-more-wrap');
    const moreMenu = el('sai-more-menu');
    const premOk = hasPremiumAccess();
    const primaryModels = state.models.filter(m => !m.legacy);
    const legacyModels = state.models.filter(m => !!m.legacy);

    if (list) {
      let group = '';
      list.innerHTML = primaryModels.map(m => (m.group && m.group !== group ? `<div class="sai-perm-head">${escHtml(group = m.group)}</div>` : '') + renderModelOptionBtn(m, m.id === state.selectedModel, premOk)).join('');
      bindModelMenuClicks(list);
    }
    if (moreWrap) moreWrap.classList.toggle('hidden', !legacyModels.length);
    if (moreMenu) {
      moreMenu.innerHTML = legacyModels.map(m => renderModelOptionBtn(m, m.id === state.selectedModel, premOk)).join('');
      bindModelMenuClicks(moreMenu);
    }

    const effMenu = el('sai-effort-menu');
    if (effMenu) {
      effMenu.innerHTML = state.efforts.map(e => {
        const selected = e.id === state.selectedEffort;
        const rec = e.recommended ? '<span class="sai-rec-tag">Recommended</span>' : '';
        return `<button type="button" class="sai-effort-opt${selected ? ' active' : ''}" data-effort="${escHtml(e.id)}" role="menuitem">
          <div class="sai-eff-main">
            <div class="sai-eff-row"><span>${escHtml(e.name)}</span>${rec}</div>
            ${e.desc ? `<div class="sai-eff-desc">${escHtml(e.desc)}</div>` : ''}
          </div>
          <span class="sai-check">${selected ? '✓' : ''}</span>
        </button>`;
      }).join('');

      effMenu.querySelectorAll('.sai-effort-opt').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation();
          state.selectedEffort = effortById(btn.dataset.effort).id;
          savePick({ effort: state.selectedEffort });
          closeAllPopovers();
          renderModelControls();
        };
      });
    }

    const permMenu = el('sai-perm-menu');
    if (permMenu) {
      permMenu.querySelectorAll('.sai-perm-opt').forEach(btn => {
        const on = btn.dataset.perm === state.selectedPerm;
        btn.classList.toggle('active', on);
        btn.querySelector('.sai-perm-sub').textContent = permById(btn.dataset.perm).desc;
        const chk = btn.querySelector('.sai-perm-check');
        if (chk) chk.textContent = on ? '✓' : '';
      });
    }
  }

  function updateStreamingDom() {
    const bubble = el('sai-streaming-bubble');
    if (!bubble) { renderMessages(); return; }
    const box = el('sai-messages');
    const follow = !!box && atEnd(box);   // (scrolled up to read: it stays there)
    bubble.innerHTML = `${renderAiMarkdown(state.streamingText)}<span class="sai-streaming-cursor"></span>`;
    const meta = el('sai-streaming-meta');
    if (meta) {
      const mCfg = modelById(state.selectedModel);
      const tok = state.streamingTokens > 0 ? `${Number(state.streamingTokens).toLocaleString('en-US')} tokens` : '';
      meta.textContent = [mCfg.name, tok].filter(Boolean).join(' · ');
    }
    if (follow) box.scrollTop = box.scrollHeight;
  }

  function isChatActivelyRunning(ch) {
    return !!(ch && ch.run && ch.run.status === 'running');
  }

  // What a Code job says while it works: "Reading 3 files… 12 files saved". (The server tells it: 'doing')
  function codeWaitText(ch) {
    const n = state.sending ? state.liveSaved : ((ch && ch.run && ch.run.commits) || []).length;
    return ((state.sending && state.liveDoing) || (state.sending ? 'Thinking' : 'Working')) + '…' + (n ? ` ${n} file${n === 1 ? '' : 's'} saved` : '');
  }

  function renderMessages() {
    const stage = el('sai-stage');
    const box = el('sai-messages');
    const sub = el('sai-chat-title');
    const ch = activeChat();
    const hasMsgs = !!(ch && Array.isArray(ch.messages) && ch.messages.length);
    if (sub) {
      sub.textContent = ch ? ch.title : (state.mode === 'code' ? (state.env === 'local' && state.localFolder ? state.localFolder.name : (state.ghRepo || 'New Session')) : 'New Chat');
    }

    renderGreeting();
    if (!stage || !box) return;

    if (!hasMsgs) {
      stage.classList.add('is-home');
      stage.classList.remove('is-chat');
      box.innerHTML = '';
      state.shownChat = null;
      return;
    }

    stage.classList.remove('is-home');
    stage.classList.add('is-chat');

    const src = typeof SAPPHIRE_AVATAR_URL === 'string' && SAPPHIRE_AVATAR_URL ? SAPPHIRE_AVATAR_URL : 'default-avatar.png';
    let html = '<div class="sai-thread">';
    ch.messages.forEach((m, idx) => {
      if (m.role === 'user') {
        html += `<div class="sai-msg is-user"><div class="sai-bubble is-user">${escHtml(m.text)}</div></div>`;
        return;
      }
      const mInfo = m.model ? modelNameOf(m.model) : '';
      const tok = Number(m.tokens) > 0 ? `${Number(m.tokens).toLocaleString('en-US')} tokens` : '';
      const metaParts = [m.ultracode ? 'ULTRACODE' : '', mInfo, tok].filter(Boolean);
      const meta = metaParts.length ? `<div class="sai-msg-meta">${escHtml(metaParts.join(' · '))}</div>` : '';
      const swarmHtml = renderSwarmHTML(m.swarm);
      const stepsHtml = renderStepsHTML(m.steps);
      const commitsHtml = renderCommitsHTML(m.commits);

      let qHtml = '';
      if (m.question && m.question.prompt) {
        const isLast = idx === ch.messages.length - 1;
        if (m.question.answer) {
          qHtml = `<div class="sai-question-answered"><strong>Question:</strong> ${escHtml(m.question.prompt)}<br><strong>Selected:</strong> ${escHtml(m.question.answer)}</div>`;
        } else if (isLast && !state.sending && (!ch.run || ch.run.status === 'waiting_question')) {
          const optsHtml = (m.question.options || []).map(o => `<button type="button" class="sai-q-opt" data-ans="${escHtml(o.label)}"><strong>${escHtml(o.label)}</strong>${o.desc ? `<span>${escHtml(o.desc)}</span>` : ''}</button>`).join('');
          const custHtml = m.question.allowCustom !== false
            ? `<div class="sai-q-custom-row"><input type="text" id="sai-q-custom-inp" placeholder="Or type your own answer"><button type="button" class="btn-primary slim" id="sai-q-custom-btn">Answer</button></div>`
            : '';
          qHtml = `<div class="sai-question-card" id="sai-question-card"><div class="sai-q-prompt">${escHtml(m.question.prompt)}</div><div class="sai-q-opts">${optsHtml}</div>${custHtml}</div>`;
        }
      }

      html += `<div class="sai-msg is-ai"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col">${swarmHtml}${stepsHtml}<div class="sai-bubble is-ai">${renderAiMarkdown(m.text)}</div>${commitsHtml}${qHtml}${meta}</div></div>`;
    });

    if (ch && ch.run && ch.run.status === 'waiting_approval' && ch.run.pendingApproval && !state.sending) {
      const pa = ch.run.pendingApproval;
      const list = (pa.changes || []).map(c => `<li><code>${escHtml(c.op === 'delete' ? 'DELETE ' : 'WRITE ') + escHtml(c.path)}</code></li>`).join('');
      html += `<div class="sai-approval-card" id="sai-approval-card"><div class="sai-q-prompt">${escHtml(pa.title || 'Approve Changes')}</div><div class="sai-model-desc">${escHtml(pa.summary || '')}</div><ul>${list}</ul><div class="apps-actions"><button type="button" class="btn-primary slim" id="sai-approve-yes">Approve &amp; Apply</button><button type="button" class="btn-secondary slim" id="sai-approve-no">Decline</button></div></div>`;
    }

    const bgRunning = !state.sending && isChatActivelyRunning(ch);
    const showLive = state.sending || bgRunning;
    if (showLive) {
      const liveText = state.sending ? state.streamingText : String((ch.run && ch.run.partialText) || '');
      const liveTok = state.sending ? state.streamingTokens : Number((ch.run && ch.run.tokensUsed) || 0);
      const liveSteps = (state.sending && state.liveSteps.length) ? state.liveSteps : ((ch.run && ch.run.steps) || []);
      const liveSwarm = (state.sending && state.liveSwarm.length) ? state.liveSwarm : ((ch.run && ch.run.swarm) || []);
      const swarmHtml = renderSwarmHTML(liveSwarm, true);
      const stepsHtml = renderStepsHTML(liveSteps);

      if (liveText) {
        const mCfg = modelById((ch && ch.run && ch.run.model) || state.selectedModel);
        const tok = liveTok > 0 ? `${Number(liveTok).toLocaleString('en-US')} tokens` : '';
        const metaTxt = [mCfg.name, tok].filter(Boolean).join(' · ');
        html += `<div class="sai-msg is-ai sai-streaming" id="sai-streaming-msg"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col">${swarmHtml}${stepsHtml}<div class="sai-bubble is-ai" id="sai-streaming-bubble">${renderAiMarkdown(liveText)}<span class="sai-streaming-cursor"></span></div><div class="sai-msg-meta" id="sai-streaming-meta">${escHtml(metaTxt)}</div></div></div>`;
      } else {
        const waitTxt = state.waitingSlow
          ? 'This model is busy, so replies are taking a few minutes longer than usual…'
          : (state.mode === 'code' || (ch && ch.mode === 'code')
            ? codeWaitText(ch)
            : (bgRunning ? 'Continuing reply in background…' : 'Thinking…'));
        html += `<div class="sai-msg is-ai sai-thinking is-thinking"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col">${swarmHtml}${stepsHtml}<div class="sai-bubble is-ai sai-thinking-bubble"><span class="sai-dots"><span></span><span></span><span></span></span><span class="sai-thinking-text">${escHtml(waitTxt)}</span></div></div></div>`;
      }
    }
    html += '</div>';
    // The same chat drawn again stays where you're reading, unless you're at its end, and keeps an answer you're typing
    const same = state.shownChat === ch.id;
    const top = same && !state.toEnd && !atEnd(box) ? box.scrollTop : -1;
    const typing = same ? el('sai-q-custom-inp') : null;
    const typed = typing ? { v: typing.value, on: document.activeElement === typing } : null;
    const opened = same ? [...box.querySelectorAll('.sai-more-files, details.sai-agents')].map(d => d.open) : [];
    state.shownChat = ch.id;
    state.toEnd = false;
    box.innerHTML = html;
    box.querySelectorAll('.sai-more-files, details.sai-agents').forEach((d, i) => { d.open = !!opened[i]; });

    box.querySelectorAll('.sai-q-opt').forEach(btn => {
      btn.onclick = () => submitQuestionAnswer(ch.id, btn.dataset.ans || '');
    });
    const custBtn = el('sai-q-custom-btn');
    const custInp = el('sai-q-custom-inp');
    if (custBtn && custInp) {
      if (typed) { custInp.value = typed.v; if (typed.on) custInp.focus(); }
      custBtn.onclick = () => submitQuestionAnswer(ch.id, custInp.value.trim());
      custInp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submitQuestionAnswer(ch.id, custInp.value.trim()); } };
    }
    const appYes = el('sai-approve-yes');
    const appNo = el('sai-approve-no');
    if (appYes) appYes.onclick = () => submitApprovalDecision(ch.id, true);
    if (appNo) appNo.onclick = () => submitApprovalDecision(ch.id, false);

    box.scrollTop = top >= 0 ? top : box.scrollHeight;
  }

  function syncComposer() {
    const inp = el('sai-input');
    const btn = el('sai-send-btn');
    const cnt = el('sai-char-count');
    const lim = currentLimits();
    const maxChars = lim.maxPromptChars;
    if (!inp || !btn) return;

    if (maxChars == null) inp.removeAttribute('maxlength');
    else inp.maxLength = maxChars;

    inp.style.height = 'auto';
    inp.style.height = Math.min(180, Math.max(24, inp.scrollHeight)) + 'px';

    const len = inp.value.length;
    const over = maxChars != null && len > maxChars;
    if (cnt) {
      cnt.textContent = maxChars == null ? `${len.toLocaleString('en-US')} / ∞` : `${len.toLocaleString('en-US')} / ${maxChars.toLocaleString('en-US')}`;
      cnt.classList.toggle('is-over', over);
    }

    const ch = activeChat();
    const isGenerating = state.sending || isChatActivelyRunning(ch);
    if (isGenerating) {
      btn.classList.add('is-stop');
      if (btn.dataset.mode !== 'stop') { btn.dataset.mode = 'stop'; btn.innerHTML = STOP_SVG; }
      btn.setAttribute('aria-label', 'Stop generating');
      btn.title = 'Stop generating';
      btn.disabled = false;
      return;
    }

    btn.classList.remove('is-stop');
    if (btn.dataset.mode !== 'send') { btn.dataset.mode = 'send'; btn.innerHTML = SEND_SVG; }
    btn.setAttribute('aria-label', 'Send message');
    btn.removeAttribute('title');

    const blockedByQuota = usedUp();
    const blockedByChats = !ch && lim.maxChats != null && state.chats.length >= lim.maxChats;
    btn.disabled = !inp.value.trim() || !state.configured || state.needsSql || blockedByQuota || blockedByChats || over;
  }

  function renderAll() {
    applyAvatars();
    syncUserCard();
    renderQuota();
    renderBanner();
    renderSidebar();
    renderCodeControls();
    renderModelControls();
    renderMessages();
    syncComposer();
    ensureBgPoll();
  }

  function closeMobileDrawer() {
    const sb = el('sai-sidebar');
    const bd = el('sai-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.add('hidden');
  }

  function openMobileDrawer() {
    const sb = el('sai-sidebar');
    const bd = el('sai-backdrop');
    if (sb) sb.classList.add('open');
    if (bd) bd.classList.remove('hidden');
  }

  function toggleSidebar() {
    if (window.innerWidth <= 780 || document.body.classList.contains('is-mobile')) {
      const sb = el('sai-sidebar');
      if (sb && sb.classList.contains('open')) closeMobileDrawer();
      else openMobileDrawer();
      return;
    }
    state.sidebarCollapsed = !state.sidebarCollapsed;
    const shell = el('sai-shell');
    if (shell) shell.classList.toggle('sb-collapsed', state.sidebarCollapsed);
  }

  function cancelEffortClose() { if (effortCloseTimer) { clearTimeout(effortCloseTimer); effortCloseTimer = null; } }
  function cancelMoreClose() { if (moreCloseTimer) { clearTimeout(moreCloseTimer); moreCloseTimer = null; } }
  function hideFlyout(menuId, trigId) {
    const menu = el(menuId);
    const trig = el(trigId);
    if (menu) menu.classList.add('hidden');
    if (trig) trig.setAttribute('aria-expanded', 'false');
  }
  function hideEffortFlyout() { cancelEffortClose(); hideFlyout('sai-effort-menu', 'sai-effort-trigger'); }
  function hideMoreModelsFlyout() { cancelMoreClose(); hideFlyout('sai-more-menu', 'sai-more-trigger'); }
  function scheduleCloseEffortFlyout(delay = 140) { cancelEffortClose(); effortCloseTimer = setTimeout(hideEffortFlyout, delay); }
  function scheduleCloseMoreFlyout(delay = 140) { cancelMoreClose(); moreCloseTimer = setTimeout(hideMoreModelsFlyout, delay); }

  function closeAllPopovers() {
    cancelEffortClose();
    cancelMoreClose();
    for (const id of ['sai-model-menu', 'sai-effort-menu', 'sai-more-menu', 'sai-perm-menu', 'sai-chat-menu', 'sai-env-menu']) {
      const node = el(id);
      if (node) node.classList.add('hidden');
    }
    for (const tid of ['sai-model-btn', 'sai-perm-btn', 'sai-effort-trigger', 'sai-more-trigger', 'sai-env-btn']) {
      const tn = el(tid);
      if (tn) tn.setAttribute('aria-expanded', 'false');
    }
    state.menuChatId = null;
  }

  function positionPopoverNear(menu, anchorRect, preferAbove = true) {
    if (!menu) return;
    menu.style.visibility = 'hidden';
    menu.classList.remove('hidden');
    const mw = menu.offsetWidth || 260;
    const mh = menu.offsetHeight || 220;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = Math.min(Math.max(8, anchorRect.left), Math.max(8, vw - mw - 8));
    let top = preferAbove ? (anchorRect.top - mh - 8) : (anchorRect.bottom + 6);
    if (top < 8) top = Math.min(vh - mh - 8, anchorRect.bottom + 6);
    if (top + mh > vh - 8) top = Math.max(8, vh - mh - 8);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    menu.style.visibility = '';
  }

  function positionFlyoutMenu(flyMenu, trig, modelMenu) {
    if (!flyMenu || !trig || !modelMenu || modelMenu.classList.contains('hidden')) return;
    flyMenu.style.visibility = 'hidden';
    flyMenu.classList.remove('hidden');
    trig.setAttribute('aria-expanded', 'true');
    const mRect = modelMenu.getBoundingClientRect();
    const tRect = trig.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ew = flyMenu.offsetWidth || 236;
    const eh = flyMenu.offsetHeight || 180;
    let placeLeft = false;
    let left = mRect.right + 4;
    if (left + ew > vw - 8) { left = mRect.left - ew - 4; placeLeft = true; }
    if (left < 8) { left = Math.max(8, Math.min(vw - ew - 8, mRect.left + 12)); placeLeft = false; }
    flyMenu.classList.toggle('is-left', placeLeft);
    const top = Math.min(Math.max(8, tRect.top - 6), Math.max(8, vh - eh - 8));
    flyMenu.style.left = `${Math.round(left)}px`;
    flyMenu.style.top = `${Math.round(top)}px`;
    flyMenu.style.visibility = '';
  }

  function openEffortFlyout() { cancelEffortClose(); hideMoreModelsFlyout(); positionFlyoutMenu(el('sai-effort-menu'), el('sai-effort-trigger'), el('sai-model-menu')); }
  function openMoreModelsFlyout() { cancelMoreClose(); hideEffortFlyout(); positionFlyoutMenu(el('sai-more-menu'), el('sai-more-trigger'), el('sai-model-menu')); }

  function openChatMenu(cid, x, y, anchorEl) {
    const chat = state.chats.find(c => c.id === cid);
    if (!chat) return;
    const wasSame = state.menuChatId === cid && el('sai-chat-menu') && !el('sai-chat-menu').classList.contains('hidden');
    closeAllPopovers();
    if (wasSame) return;

    state.menuChatId = cid;
    const menu = el('sai-chat-menu');
    if (!menu) return;
    menu.innerHTML = `
      <button type="button" class="sai-menu-item" data-act="new_window" role="menuitem"><span>Open in new window</span></button>
      <button type="button" class="sai-menu-item" data-act="unread" role="menuitem"><span>${chat.unread ? 'Mark as read' : 'Mark as unread'}</span><kbd>U</kbd></button>
      <div class="sai-menu-div"></div>
      <button type="button" class="sai-menu-item" data-act="pin" role="menuitem"><span>${chat.pinned ? 'Unpin' : 'Pin'}</span><kbd>P</kbd></button>
      <button type="button" class="sai-menu-item" data-act="rename" role="menuitem"><span>Rename</span><kbd>R</kbd></button>
      <div class="sai-menu-div"></div>
      <button type="button" class="sai-menu-item" data-act="archive" role="menuitem"><span>${chat.archived ? 'Unarchive' : 'Archive'}</span><kbd>A</kbd></button>
      <button type="button" class="sai-menu-item is-danger" data-act="delete" role="menuitem"><span>Delete</span><kbd>D</kbd></button>
    `;

    menu.style.visibility = 'hidden';
    menu.classList.remove('hidden');
    const mw = menu.offsetWidth || 216;
    const mh = menu.offsetHeight || 260;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = anchorEl ? Math.min(anchorEl.getBoundingClientRect().left, vw - mw - 8) : Math.min(x, vw - mw - 8);
    let top = anchorEl ? anchorEl.getBoundingClientRect().bottom + 4 : y;
    if (left < 8) left = 8;
    if (top + mh > vh - 8) top = Math.max(8, vh - mh - 8);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    menu.style.visibility = '';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    menu.querySelectorAll('.sai-menu-item').forEach(btn => { btn.onclick = () => runChatMenuAction(cid, btn.dataset.act); });
  }

  function runChatMenuAction(cid, act) {
    const chat = state.chats.find(c => c.id === cid);
    closeAllPopovers();
    if (!chat) return;
    if (act === 'new_window') {
      const url = new URL(location.href);
      url.searchParams.set('sapphire', chat.id);
      const w = window.open(url.toString(), '_blank');   // (with 'noopener' it always gives null)
      if (w) w.opener = null;
      else toast('Allow popups to open this chat in a new window.', 'error');
      return;
    }
    if (act === 'unread') { commitChatPatch(cid, { unread: !chat.unread }); return; }
    if (act === 'pin') { commitChatPatch(cid, { pinned: !chat.pinned }); return; }
    if (act === 'rename') { state.renamingChatId = cid; renderSidebar(); return; }
    if (act === 'archive') {
      const nextArchived = !chat.archived;
      if (state.activeChatId === cid && nextArchived !== state.showArchived) state.activeChatId = null;
      commitChatPatch(cid, { archived: nextArchived });
      return;
    }
    if (act === 'delete') deleteChat(cid);
  }

  async function commitChatPatch(cid, patch) {
    const idx = state.chats.findIndex(c => c.id === cid);
    if (idx === -1) return;
    const prev = { ...state.chats[idx] };
    state.chats[idx] = { ...prev, ...patch };
    renderSidebar();
    renderMessages();
    try {
      const res = await orbsCall('ai', { action: 'update_chat', chatId: cid, ...patch });
      if (Array.isArray(res.chats) && !state.sending) setChats(res.chats);
      renderSidebar();
      renderMessages();
    } catch (err) {
      const at = state.chats.findIndex(c => c.id === cid);   // (the list can have changed by now)
      if (at !== -1) for (const k of Object.keys(patch)) state.chats[at] = { ...state.chats[at], [k]: prev[k] };
      renderSidebar();
      renderMessages();
      toast(err.message || 'Could not update conversation.', 'error');
    }
  }

  function selectChat(cid) {
    if (state.sending && state.activeChatId !== cid) {
      const ac = state.activeAbort;
      state.activeAbort = null;
      if (ac) try { ac.abort(); } catch (_) {}
    }
    state.activeChatId = cid || null;
    const ch = activeChat();
    if (ch) {
      state.mode = ch.mode === 'code' ? 'code' : 'chat';
      if (ch.env) { state.env = ch.env; saveLs(ENV_STORAGE_KEY, ch.env); }
      if (ch.repo) { state.ghRepo = ch.repo; saveLs(REPO_STORAGE_KEY, ch.repo); }
      if (ch.branch) { state.ghBranch = ch.branch; saveLs(BRANCH_STORAGE_KEY, ch.branch); }
      if (ch.ultracode != null) { state.ultracode = !!ch.ultracode; saveLs(ULTRA_STORAGE_KEY, state.ultracode ? '1' : '0'); }
      if (ch.model) state.selectedModel = modelById(ch.model).id;
      if (ch.effort) state.selectedEffort = effortById(ch.effort).id;
      if (ch.perm) state.selectedPerm = permById(ch.perm).id;
      if (ch.unread) commitChatPatch(ch.id, { unread: false });
    }
    renderAll();
  }

  async function refreshGithubState() {
    if (typeof orbsCall !== 'function') return;
    try {
      const res = await orbsCall('github', { action: 'status' });
      state.ghStatus = res;
      const allowed = res.scopeMode === 'selected'
        ? (res.repos || []).filter(r => (res.selectedRepos || []).includes(r.fullName))
        : (res.repos || []);
      if (allowed.length && !allowed.some(r => r.fullName === state.ghRepo)) {
        state.ghRepo = allowed[0].fullName;
        saveLs(REPO_STORAGE_KEY, state.ghRepo);
      }
      if (state.ghRepo) loadBranchesForRepo(state.ghRepo).catch(() => {});
    } catch (_) {}
    renderCodeControls();
    renderBanner();
  }

  async function loadBranchesForRepo(repo) {
    if (!repo || typeof orbsCall !== 'function') return;
    try {
      const r = await orbsCall('github', { action: 'branches', repo });
      if (Array.isArray(r.branches) && r.branches.length) {
        state.ghBranches = r.branches;
        if (!r.branches.includes(state.ghBranch)) {
          state.ghBranch = r.branches[0];
          saveLs(BRANCH_STORAGE_KEY, state.ghBranch);
        }
        renderCodeControls();
      }
    } catch (_) {}
  }

  async function pickLocalFolder() {
    try {
      if (window.frixionDesktop && window.frixionDesktop.codeFs) {
        const res = await window.frixionDesktop.codeFs.pickFolder();
        if (!res || !res.ok || !res.folderId) return;
        const files = await window.frixionDesktop.codeFs.listFiles(res.folderId);
        state.localFolder = { kind: 'electron', folderId: res.folderId, name: res.name, files: Array.isArray(files) ? files : [] };
        state.env = 'local';
        saveLs(ENV_STORAGE_KEY, 'local');
        toast(`Opened local folder "${res.name}" (${state.localFolder.files.length} ${state.localFolder.files.length === 1 ? 'file' : 'files'}).`);
        renderAll();
        return;
      }
      if (typeof window.showDirectoryPicker === 'function') {
        const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        const files = await walkDirectoryHandle(dirHandle);
        state.localFolder = { kind: 'fsa', handle: dirHandle, name: dirHandle.name, files };
        state.env = 'local';
        saveLs(ENV_STORAGE_KEY, 'local');
        toast(`Opened local folder "${dirHandle.name}" (${files.length} ${files.length === 1 ? 'file' : 'files'}).`);
        renderAll();
        return;
      }
      toast('Local folder access requires Chrome/Edge or the Frixion Desktop App. Cloud (GitHub) works anywhere.', 'info');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      toast((err && err.message) || 'Could not open PC folder.', 'error');
    }
  }

  async function walkDirectoryHandle(rootHandle) {
    const out = [];
    const skip = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.cache']);
    // Level by level, so the project's own files aren't crowded out by one big folder
    for (let level = [[rootHandle, '']]; level.length && out.length < 300;) {
      const next = [];
      for (const [dir, prefix] of level) {
        for await (const [name, handle] of dir.entries()) {
          if (out.length >= 300) break;
          if (skip.has(name)) continue;
          const rel = prefix ? `${prefix}/${name}` : name;
          if (handle.kind === 'directory') next.push([handle, rel]);
          else if (handle.kind === 'file' && !/\.(?:png|jpe?g|gif|webp|ico|mp4|mp3|wav|ogg|woff2?|ttf|wasm|glb|zip|exe|apk|pdf)$/i.test(name)) out.push(rel);
        }
      }
      level = next;
    }
    return out.sort();
  }

  async function resolveFsaPath(rootHandle, relPath, createDirs = false) {
    const segs = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '').split('/').filter(Boolean);
    if (!segs.length || segs.some(s => s === '.' || s === '..')) throw new Error('Invalid local path');
    let cur = rootHandle;
    for (let i = 0; i < segs.length - 1; i++) {
      cur = await cur.getDirectoryHandle(segs[i], createDirs ? { create: true } : undefined);
    }
    return { dir: cur, name: segs[segs.length - 1] };
  }

  async function executeLocalClientTool(clientTool) {
    const lf = state.localFolder;
    if (!lf) throw new Error('Pick a Local PC folder first.');
    if (clientTool.type === 'read_files') {
      const files = [];
      for (const fp of (clientTool.files || [])) {
        try {
          if (lf.kind === 'electron') {
            files.push(await window.frixionDesktop.codeFs.readFile(lf.folderId, fp));
          } else {
            const { dir, name } = await resolveFsaPath(lf.handle, fp, false);
            const fh = await dir.getFileHandle(name);
            const f = await fh.getFile();
            const text = await f.text();
            files.push({ path: fp, content: text.slice(0, 80000), ...(text.length > 80000 ? { cut: true } : {}) });
          }
        } catch (e) {
          files.push({ path: fp, error: e.message || 'Read failed' });
        }
      }
      return { files };
    }
    if (clientTool.type === 'write_files') {
      const applied = [], skipped = [];
      for (const ch of (clientTool.changes || [])) {
        // Sapphire sees at most the first 60,000 characters of a file (AI_READ_CHARS on the server), so writing its version of a longer one would cut the rest off
        if (ch.op !== 'delete') {
          const [was] = (await executeLocalClientTool({ type: 'read_files', files: [ch.path] })).files;
          if (was && (was.error ? (lf.files || []).includes(ch.path) : String(was.content || '').length > 60000)) { skipped.push(ch.path); continue; }
        }
        if (lf.kind === 'electron') {
          if (ch.op === 'delete') await window.frixionDesktop.codeFs.deleteFile(lf.folderId, ch.path);
          else await window.frixionDesktop.codeFs.writeFile(lf.folderId, ch.path, ch.content || '');
        } else {
          if (ch.op === 'delete') {
            try {
              const { dir, name } = await resolveFsaPath(lf.handle, ch.path, false);
              await dir.removeEntry(name);
            } catch (_) {}
          } else {
            const { dir, name } = await resolveFsaPath(lf.handle, ch.path, true);
            const fh = await dir.getFileHandle(name, { create: true });
            const wr = await fh.createWritable();
            await wr.write(ch.content || '');
            await wr.close();
          }
        }
        applied.push(ch.path);
      }
      if (lf.kind === 'electron') lf.files = await window.frixionDesktop.codeFs.listFiles(lf.folderId);
      else lf.files = await walkDirectoryHandle(lf.handle);
      return { applied, skipped };
    }
    return {};
  }

  function ensureBgPoll() {
    const modal = el('sapphire-ai-modal');
    const isOpen = !!(modal && !modal.classList.contains('hidden'));
    const anyBgRunning = isOpen && !state.sending && state.chats.some(c => isChatActivelyRunning(c));
    if (anyBgRunning && !state.pollTimer) {
      let n = 0, last = '';
      state.pollTimer = setInterval(async () => {
        const m = el('sapphire-ai-modal');
        if (!m || m.classList.contains('hidden') || state.sending || typeof orbsCall !== 'function') {
          if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
          return;
        }
        if (++n > 33 && n % 6) return;   // (after a minute: every 11 seconds)
        const uid = myUid;
        try {
          const res = await orbsCall('ai', { action: 'poll', chatId: state.activeChatId });
          if (state.sending || myUid !== uid) return;   // (a message went out meanwhile: this list doesn't have it)
          const now = JSON.stringify([res.quota, res.limits, res.strongLeft, res.models, res.chats]);
          if (now === last) return;
          last = now;
          if (res.quota) state.quota = res.quota;
          takeModels(res);
          if (res.models) renderModelControls();
          if (res.limits) state.limits = res.limits;
          if (Array.isArray(res.chats)) setChats(res.chats);
          renderQuota();
          renderBanner();
          if (!state.renamingChatId && !state.menuChatId) renderSidebar();
          renderMessages();
          syncComposer();
          ensureBgPoll();
        } catch (_) {}
      }, 1800);
    } else if (!anyBgRunning && state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  async function loadStatus() {
    if (state.loading || typeof orbsCall !== 'function' || typeof myUid !== 'string' || !myUid) return;
    const uid = myUid;
    state.loading = true;
    try {
      const [res, gh] = await Promise.all([
        orbsCall('ai', { action: 'status' }),
        orbsCall('github', { action: 'status' }).catch(() => null),
      ]);
      if (myUid !== uid) return;   // (logged out meanwhile)
      state.configured = !!res.configured;
      state.needsSql = !!res.needsSql;
      state.quota = res.quota || null;
      state.limits = res.limits || null;
      takeModels(res, true);
      if (Array.isArray(res.efforts) && res.efforts.length) state.efforts = res.efforts;
      if (Array.isArray(res.perms) && res.perms.length) state.perms = res.perms;
      if (!state.sending) setChats(Array.isArray(res.chats) ? res.chats : []);   // (a message being sent isn't in this list; its own answers bring the chats)
      state.uidLoaded = uid;

      if (gh) {
        state.ghStatus = gh;
        const allowed = gh.scopeMode === 'selected'
          ? (gh.repos || []).filter(r => (gh.selectedRepos || []).includes(r.fullName))
          : (gh.repos || []);
        if (allowed.length && !allowed.some(r => r.fullName === state.ghRepo)) {
          state.ghRepo = allowed[0].fullName;
          saveLs(REPO_STORAGE_KEY, state.ghRepo);
        }
        if (state.ghRepo) loadBranchesForRepo(state.ghRepo).catch(() => {});
      }

      if (state.pendingChatId && !state.sending) {
        const match = state.chats.find(c => c.id === state.pendingChatId);
        state.pendingChatId = null;
        if (match) {
          state.activeChatId = match.id;
          state.mode = match.mode === 'code' ? 'code' : 'chat';
          if (match.archived) state.showArchived = true;
        }
      }

      if (state.activeChatId && !state.chats.some(c => c.id === state.activeChatId)) {
        state.activeChatId = null;
      }
      if (!hasPremiumAccess() && (modelById(state.selectedModel).premiumOnly || modelById(state.selectedModel).legacy)) {
        state.selectedModel = modelById(null).id;
      }
    } catch (err) {
      if (myUid === uid) toast(err.message || 'Could not load SapphireAI.', 'error');
    } finally {
      if (myUid === uid) { state.loading = false; renderAll(); }   // (logging out resets it for the next account)
    }
  }

  function startNewChat() {
    if (state.sending) { toast('Wait for the answer or press Stop.', 'info'); return; }
    closeAllPopovers();
    state.activeChatId = null;
    if (state.showArchived) state.showArchived = false;
    closeMobileDrawer();
    renderAll();
    const inp = el('sai-input');
    if (inp) inp.focus();
  }

  async function deleteChat(cid) {
    const ch = state.chats.find(c => c.id === cid);
    if (!ch) return;
    const go = async () => {
      try {
        const res = await orbsCall('ai', { action: 'delete_chat', chatId: cid });
        state.chats = Array.isArray(res.chats) ? res.chats : state.chats.filter(c => c.id !== cid);
        if (state.activeChatId === cid) state.activeChatId = null;
        renderAll();
      } catch (err) {
        toast(err.message || 'Could not delete chat.', 'error');
      }
    };
    if (typeof confirmAction === 'function') {
      confirmAction({ title: 'Delete conversation?', body: `Delete "${ch.title || 'this chat'}" from SapphireAI?`, confirmLabel: 'Delete', onConfirm: go });
    } else await go();
  }

  function clearChats() {
    if (!state.chats.length) return;
    if (typeof confirmAction === 'function') {
      confirmAction({
        title: 'Clear all SapphireAI chats?',
        body: 'Deletes all saved SapphireAI conversations. Your daily token count is unchanged.',
        confirmLabel: 'Clear All',
        onConfirm: async () => {
          try {
            await orbsCall('ai', { action: 'clear_chats' });
            state.chats = [];
            state.activeChatId = null;
            renderAll();
          } catch (err) {
            toast(err.message || 'Could not clear chats.', 'error');
          }
        },
      });
    }
  }

  function stopGeneration() {
    const ch = activeChat();
    const cid = state.activeChatId || (ch && ch.id);
    const runId = (state.sending ? state.activeRunId : ch && ch.run && ch.run.id) || undefined;
    const ac = state.activeAbort;
    state.activeAbort = null;
    if (ac) try { ac.abort(); } catch (_) {}
    if (cid && typeof orbsCall === 'function' && (state.sending || isChatActivelyRunning(ch))) {
      orbsCall('ai', { action: 'stop', chatId: cid, runId }).then(res => {
        if (res && res.quota) state.quota = res.quota;
        if (res && Array.isArray(res.chats)) setChats(res.chats);
        renderAll();
      }).catch(() => {});
    }
  }

  async function streamAiAction(payload, ac) {
    const enrichedPayload = payload;
    const canStream = typeof ADMIN_API === 'string' && typeof auth === 'object' && auth && auth.currentUser;
    if (!canStream) return { finalDone: await orbsCall('ai', enrichedPayload), pendingTool: null };

    const token = await auth.currentUser.getIdToken();
    const r = await fetch(`${ADMIN_API}/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ token, stream: true, ...enrichedPayload }),
      signal: ac.signal,
    });

    const ct = String(r.headers.get('content-type') || '');
    if (!r.ok || !r.body || !/text\/event-stream/i.test(ct)) {
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) {
        const msg = j.error || `Sapphire could not answer right now (HTTP ${r.status || 502}).`;
        console.error('[SapphireAI]', r.status, ct, msg, j);
        const err = Object.assign(new Error(msg), {
          status: r.status, declined: !!j.declined, bricked: !!j.bricked, needCard: !!j.needCard,
          code: j.code || '', declines: j.declines, quota: j.quota, limits: j.limits, configured: j.configured,
        });
        if (typeof bankHandleApiError === 'function') bankHandleApiError(err);
        throw err;
      }
      return { finalDone: j, pendingTool: null };
    }

    let finalDone = null;
    let pendingTool = null;
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';

    const handleFrame = frame => {
      if (!frame) return;
      let evName = 'message';
      let dataStr = '';
      for (const ln of frame.split(/\r?\n/)) {
        if (ln.startsWith('event:')) evName = ln.slice(6).trim();
        else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
      }
      if (!dataStr) return;
      let ev;
      try { ev = JSON.parse(dataStr); } catch (_) { return; }

      if (evName === 'start') {
        if (ev.runId) state.activeRunId = ev.runId;
        if (ev.chatId) {
          const pendingIdx = state.chats.findIndex(c => c.id === '__pending__');
          if (pendingIdx !== -1 && ev.chat) state.chats[pendingIdx] = ev.chat;
          state.activeChatId = ev.chatId;
        }
        if (Array.isArray(ev.chats)) setChats(ev.chats);
        if (Array.isArray(ev.steps)) state.liveSteps = ev.steps;
        if (Array.isArray(ev.swarm)) state.liveSwarm = ev.swarm;
        state.liveSaved = ev.saved || ((ev.chat && ev.chat.run && ev.chat.run.commits) || []).length;
        if (ev.quota) state.quota = ev.quota;
        if (ev.limits) state.limits = ev.limits;
        if (ev.chatId) renderAll();   // (the next part of a job looks the same)
      } else if (evName === 'saved') {
        state.liveSaved = Number(ev.files) || 0;
        const tt = document.querySelector('#sai-messages .sai-thinking-text');
        if (tt) tt.textContent = codeWaitText(activeChat());
      } else if (evName === 'usage') {
        if (ev.tokensUsed) state.streamingTokens = ev.tokensUsed;
        if (ev.quota) { state.quota = ev.quota; renderQuota(); }
        if (state.streamingText) updateStreamingDom();
      } else if (evName === 'doing') {
        state.liveDoing = String(ev.text || '');
        const tt = document.querySelector('#sai-messages .sai-thinking-text');
        if (state.streamingText) { state.streamingText = ''; renderMessages(); }   // (what it had begun to write wasn't the answer)
        else if (tt) tt.textContent = codeWaitText(activeChat());
      } else if (evName === 'steps') {
        if (Array.isArray(ev.steps)) { state.liveSteps = ev.steps; renderMessages(); }
      } else if (evName === 'swarm') {
        if (Array.isArray(ev.swarm)) { state.liveSwarm = ev.swarm; renderMessages(); }
      } else if (evName === 'question' || evName === 'approval') {
        if (ev.chat) {
          state.chats = [ev.chat, ...state.chats.filter(c => c.id !== ev.chat.id)];
          state.activeChatId = ev.chat.id;
        }
        finalDone = ev;
      } else if (evName === 'client_tool') {
        pendingTool = ev;
      } else if (evName === 'delta') {
        if (ev.tokensUsed) state.streamingTokens = ev.tokensUsed;
        if (ev.quota) { state.quota = ev.quota; renderQuota(); }
        if (ev.title) {
          const ch = activeChat();
          if (ch) ch.title = ev.title;
          if (el('sai-chat-title')) el('sai-chat-title').textContent = ev.title;
          renderSidebar();
        }
        if (ev.text) {
          const firstChunk = !state.streamingText;
          state.streamingText += ev.text;
          if (firstChunk) renderMessages();
          else updateStreamingDom();
        }
      } else if (evName === 'done') {
        finalDone = ev;
      } else if (evName === 'error') {
        throw Object.assign(new Error(ev.error || 'Sapphire could not answer right now.'), {
          code: ev.code || '', puterNeedsAuth: !!ev.puterNeedsAuth,
          quota: ev.quota, limits: ev.limits, configured: ev.configured,
        });
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const frames = buf.split(/\r?\n\r?\n/);
      buf = frames.pop() || '';
      for (const fr of frames) handleFrame(fr);
    }
    if (buf.trim()) handleFrame(buf.trim());
    return { finalDone, pendingTool };
  }

  async function runStreamWithLocalTools(initialPayload, ac) {
    let payload = initialPayload, soFar = null;
    for (let hop = 0; hop < 24;) {
      const { finalDone, pendingTool } = await streamAiAction(payload, ac).catch(e => {
        if (soFar && e instanceof TypeError) return { finalDone: { ...soFar, more: false } };   // (the connection was lost: the job is saved, and polling goes on with it)
        throw e;
      });
      if (finalDone && finalDone.more) {   // (a large job: it's saved up to here, and the next call goes on)
        soFar = finalDone;
        payload = { action: 'continue', chatId: finalDone.chatId, runId: finalDone.runId };
        continue;
      }
      if (pendingTool && pendingTool.clientTool) {
        hop++;
        if (Array.isArray(pendingTool.steps)) state.liveSteps = pendingTool.steps;
        if (Array.isArray(pendingTool.swarm)) state.liveSwarm = pendingTool.swarm;
        renderMessages();
        const toolResults = await executeLocalClientTool(pendingTool.clientTool);
        payload = {
          action: 'code_tool_result',
          chatId: pendingTool.chatId || state.activeChatId,
          runId: pendingTool.runId || state.activeRunId,
          results: toolResults,
          localTree: state.localFolder ? state.localFolder.files : [],
        };
        continue;
      }
      return finalDone;
    }
    // Its run is still waiting for the last file step: it ends here, so the chat isn't left working
    toast('Stopped after 24 file steps. Send a message to continue.', 'info');
    return await orbsCall('ai', { action: 'stop', chatId: payload.chatId }).catch(() => null);
  }

  async function sendPrompt() {
    if (state.sending || isChatActivelyRunning(activeChat()) || typeof orbsCall !== 'function') return;
    const inp = el('sai-input');
    const prompt = String((inp && inp.value) || '').trim();
    if (!prompt) return;

    const lim = currentLimits();
    if (lim.maxPromptChars != null && prompt.length > lim.maxPromptChars) {
      toast(`Messages can be up to ${lim.maxPromptChars.toLocaleString('en-US')} characters.`, 'error');
      return;
    }
    const mCfg = modelById(state.selectedModel);
    if ((mCfg.premiumOnly || mCfg.legacy) && !hasPremiumAccess()) {
      toast(`${mCfg.name} requires Frixion Plus.`, 'error');
      openPremiumUpgrade();
      return;
    }

    if (state.mode === 'code') {
      if (state.env === 'cloud') {
        if (!state.ghStatus || !state.ghStatus.connected) {
          toast('Connect GitHub in Settings, Applications first (or switch to Local PC Folder).', 'error');
          openGithubSettings();
          return;
        }
        if (!state.ghRepo) {
          toast('Select a GitHub repository in the Environment menu first.', 'error');
          return;
        }
      } else if (!state.localFolder) {
        await pickLocalFolder();
        if (!state.localFolder) return;
      }
    }

    const hadChat = !!activeChat();
    const targetId = state.activeChatId || null;
    let tempChatId = hadChat ? targetId : '__pending__';
    if (!hadChat) {
      state.chats.unshift({
        id: tempChatId,
        title: prompt.length > 42 ? prompt.slice(0, 39).trimEnd() + '...' : prompt,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        pinned: false,
        archived: false,
        unread: false,
        mode: state.mode,
        ...(state.mode === 'code' ? { env: state.env, repo: state.ghRepo, branch: state.ghBranch, ultracode: state.ultracode } : {}),
        model: state.selectedModel,
        effort: state.selectedEffort,
        perm: state.selectedPerm,
        messages: [{ role: 'user', text: prompt, at: Date.now() }],
      });
      state.activeChatId = tempChatId;
    } else {
      const cur = activeChat();
      cur.messages.push({ role: 'user', text: prompt, at: Date.now() });
    }

    inp.value = '';
    const ac = new AbortController();
    state.activeAbort = ac;
    state.sending = true;
    state.toEnd = true;
    state.waitingSlow = false;
    state.streamingText = '';
    state.streamingTokens = 0;
    state.liveSteps = [];
    state.liveSwarm = [];
    state.activeRunId = null;

    const waitMs = (typeof window.__saiSlowWaitMs === 'number' && window.__saiSlowWaitMs > 0) ? window.__saiSlowWaitMs : SLOW_WAIT_MS;
    if (slowWaitTimer) { clearTimeout(slowWaitTimer); slowWaitTimer = null; }
    slowWaitTimer = setTimeout(() => {
      if (!state.sending || state.streamingText || state.mode === 'code') return;   // (a Code job may well take minutes)
      state.waitingSlow = true;
      const tt = document.querySelector('#sai-messages .sai-thinking-text');
      if (tt) tt.textContent = 'This model is busy, so replies are taking a few minutes longer than usual…';
    }, waitMs);
    closeAllPopovers();
    renderAll();

    let wasAborted = false;
    let reloadAfterError = false;
    try {
      const payload = {
        action: 'send',
        chatId: targetId,
        prompt,
        model: state.selectedModel,
        effort: state.selectedEffort,
        perm: state.selectedPerm,
        mode: state.mode,
        ...(state.mode === 'code' ? {
          env: state.env,
          repo: state.env === 'cloud' ? state.ghRepo : '',
          branch: state.env === 'cloud' ? (state.ghBranch || 'main') : '',
          localFolderName: state.env === 'local' && state.localFolder ? state.localFolder.name : '',
          localTree: state.env === 'local' && state.localFolder ? state.localFolder.files : [],
          ultracode: !!state.ultracode,
        } : {}),
      };
      const finalDone = await runStreamWithLocalTools(payload, ac);
      if (finalDone) {
        if (finalDone.configured != null) state.configured = finalDone.configured !== false;
        if (finalDone.quota) state.quota = finalDone.quota;
        checkModels();
        if (finalDone.limits) state.limits = finalDone.limits;
        if (Array.isArray(finalDone.chats)) setChats(finalDone.chats);
        state.activeChatId = finalDone.chatId || (finalDone.chat && finalDone.chat.id) || state.activeChatId;

        if (typeof eggFindOnce === 'function') {
          eggFindOnce('sapphirehi');
          if (/\bfrixion\b|\borbs?\b|\bsapphire\b/i.test(prompt)) eggFindOnce('sapphirelore');
          if (state.chats.length >= 3) eggFindOnce('sapphirechats');
        }
      }
    } catch (err) {
      if (err && (err.name === 'AbortError' || ac.signal.aborted)) {
        wasAborted = true;
      } else {
        const persistedOnServer = !!state.activeRunId;
        if (persistedOnServer) {
          reloadAfterError = true;
        } else {
          if (!hadChat) {
            state.chats = state.chats.filter(c => c.id !== tempChatId && c.id !== '__pending__');
            if (state.activeChatId === tempChatId || state.activeChatId === '__pending__') state.activeChatId = null;
          } else if (activeChat()) {
            const last = activeChat().messages[activeChat().messages.length - 1];
            if (last && last.role === 'user' && last.text === prompt) activeChat().messages.pop();
          }
          inp.value = prompt;
        }
        if (err && err.quota) state.quota = err.quota;
        if (err && err.limits) state.limits = err.limits;
        if (err && err.configured === false) state.configured = false;
        toast((err && err.message) || 'Sapphire could not answer right now.', 'error');
        if (err && (err.code === 'AI_MODEL_PREMIUM' || err.code === 'AI_CHAT_LIMIT' || err.code === 'AI_PROMPT_LIMIT')) {
          if (!hasPremiumAccess()) openPremiumUpgrade();
        }
      }
    } finally {
      if (slowWaitTimer) { clearTimeout(slowWaitTimer); slowWaitTimer = null; }
      if (state.activeAbort === ac) state.activeAbort = null;
      state.waitingSlow = false;
      state.sending = false;
      state.streamingText = '';
      state.streamingTokens = 0;
      state.liveSteps = [];
      state.liveSwarm = [];
      state.liveSaved = 0;
      state.liveDoing = '';
      state.activeRunId = null;
      renderAll();
      if (inp) inp.focus();
      if (wasAborted || reloadAfterError) setTimeout(() => { if (!state.sending) loadStatus(); }, 250);
    }
  }

  async function submitQuestionAnswer(cid, answer) {
    if (state.sending || !answer || !cid) return;
    const ch = state.chats.find(c => c.id === cid);
    const sent = { role: 'user', text: `Answer: ${answer}`, at: Date.now() };
    if (ch) {
      const last = ch.messages[ch.messages.length - 1];
      if (last && last.question) last.question.answer = answer;
      ch.messages.push(sent);
    }
    let failed = false;
    const ac = new AbortController();
    state.activeAbort = ac;
    state.sending = true;
    state.toEnd = true;
    state.activeRunId = null;
    state.liveSteps = (ch && ch.run && ch.run.steps) || [];
    state.liveSwarm = (ch && ch.run && ch.run.swarm) || [];
    renderAll();
    try {
      const done = await runStreamWithLocalTools({ action: 'answer', chatId: cid, answer }, ac);
      if (done) {
        if (done.quota) state.quota = done.quota;
        checkModels();
        if (done.limits) state.limits = done.limits;
        if (Array.isArray(done.chats)) setChats(done.chats);
      }
    } catch (err) {
      if (!err || err.name !== 'AbortError') toast((err && err.message) || 'Could not submit answer.', 'error');
      if (state.activeRunId) setTimeout(() => { if (!state.sending) loadStatus(); }, 250);   // (it did arrive: the server knows how far it got)
      else if (ch) {   // the question is open again
        const at = ch.messages.indexOf(sent);
        if (at !== -1) ch.messages.splice(at, 1);
        const last = ch.messages[ch.messages.length - 1];
        if (last && last.question) delete last.question.answer;
        failed = true;
      }
    } finally {
      if (state.activeAbort === ac) state.activeAbort = null;
      state.sending = false;
      state.streamingText = '';
      state.streamingTokens = 0;
      state.liveSteps = [];
      state.liveSwarm = [];
      state.liveSaved = 0;
      state.liveDoing = '';
      state.activeRunId = null;
      renderAll();
      if (failed && el('sai-q-custom-inp')) el('sai-q-custom-inp').value = answer;
    }
  }

  async function submitApprovalDecision(cid, approved) {
    if (state.sending || !cid) return;
    const ch = state.chats.find(c => c.id === cid);
    const ac = new AbortController();
    state.activeAbort = ac;
    state.sending = true;
    state.toEnd = true;
    state.activeRunId = null;
    state.liveSteps = (ch && ch.run && ch.run.steps) || [];
    state.liveSwarm = (ch && ch.run && ch.run.swarm) || [];
    renderAll();
    try {
      const done = await runStreamWithLocalTools({ action: 'answer', chatId: cid, approved }, ac);
      if (done) {
        if (done.quota) state.quota = done.quota;
        checkModels();
        if (done.limits) state.limits = done.limits;
        if (Array.isArray(done.chats)) setChats(done.chats);
      }
    } catch (err) {
      if (!err || err.name !== 'AbortError') toast((err && err.message) || 'Could not apply changes.', 'error');
      if (state.activeRunId) setTimeout(() => { if (!state.sending) loadStatus(); }, 250);
    } finally {
      if (state.activeAbort === ac) state.activeAbort = null;
      state.sending = false;
      state.streamingText = '';
      state.streamingTokens = 0;
      state.liveSteps = [];
      state.liveSwarm = [];
      state.liveSaved = 0;
      state.liveDoing = '';
      state.activeRunId = null;
      renderAll();
    }
  }

  function wire() {
    if (state.wired) return;
    state.wired = true;

    const modal = el('sapphire-ai-modal');
    const inp = el('sai-input');
    const send = el('sai-send-btn');
    const newBtn = el('sai-new-btn');
    const clrBtn = el('sai-clear-btn');
    const menuBtn = el('sai-menu-btn');
    const sbToggle = el('sai-sb-toggle');
    const bd = el('sai-backdrop');
    const searchInp = el('sai-search-input');
    const searchClr = el('sai-search-clear');
    const pinnedTog = el('sai-pinned-toggle');
    const recentsTog = el('sai-recents-toggle');
    const filterBtn = el('sai-filter-btn');
    const modeCode = el('sai-mode-code');
    const modeChat = el('sai-mode-chat');
    const envBtn = el('sai-env-btn');
    const envMenu = el('sai-env-menu');
    const ultraBtn = el('sai-ultracode-btn');
    const repoSel = el('sai-gh-repo');
    const brSel = el('sai-gh-branch');
    const openAppsBtn = el('sai-open-gh-apps');
    const pickLocalBtn = el('sai-pick-local-btn');
    const modelBtn = el('sai-model-btn');
    const modelMenu = el('sai-model-menu');
    const effWrap = el('sai-effort-wrap');
    const effTrig = el('sai-effort-trigger');
    const effMenu = el('sai-effort-menu');
    const moreWrap = el('sai-more-wrap');
    const moreTrig = el('sai-more-trigger');
    const moreMenu = el('sai-more-menu');
    const permBtn = el('sai-perm-btn');
    const permMenu = el('sai-perm-menu');

    if (newBtn) newBtn.onclick = startNewChat;
    if (clrBtn) clrBtn.onclick = clearChats;
    if (menuBtn) menuBtn.onclick = toggleSidebar;
    if (sbToggle) sbToggle.onclick = toggleSidebar;
    if (bd) bd.onclick = closeMobileDrawer;
    const msgBox = el('sai-messages');
    if (msgBox) msgBox.addEventListener('click', e => {   // (one for all code blocks: those in an answer that's still coming too)
      const btn = e.target.closest('.sai-copy-btn');
      const pre = btn && btn.closest('.sai-code') && btn.closest('.sai-code').querySelector('pre code');
      if (!pre) return;
      navigator.clipboard.writeText(pre.textContent || '').then(() => {
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
      }).catch(() => toast('Could not copy code.', 'error'));
    });
    if (send) send.onclick = () => ((state.sending || isChatActivelyRunning(activeChat())) ? stopGeneration() : sendPrompt());

    const switchMode = m => {
      if (state.sending) { if (m !== state.mode) toast('Wait for the answer or press Stop.', 'info'); return; }
      state.mode = m;
      const cur = activeChat();
      if (cur && cur.mode !== m) state.activeChatId = null;
      closeAllPopovers();
      renderAll();
    };
    if (modeCode) modeCode.onclick = () => switchMode('code');
    if (modeChat) modeChat.onclick = () => switchMode('chat');

    if (envBtn && envMenu) {
      envBtn.onclick = e => {
        e.stopPropagation();
        const open = envMenu.classList.contains('hidden');
        closeAllPopovers();
        if (open) {
          envBtn.setAttribute('aria-expanded', 'true');
          positionPopoverNear(envMenu, envBtn.getBoundingClientRect(), true);
        }
      };
      envMenu.querySelectorAll('.sai-env-tab').forEach(tab => {
        tab.onclick = e => {
          e.stopPropagation();
          state.env = tab.dataset.env === 'local' ? 'local' : 'cloud';
          saveLs(ENV_STORAGE_KEY, state.env);
          renderAll();
        };
      });
    }
    if (repoSel) {
      repoSel.onchange = () => {
        state.ghRepo = repoSel.value;
        saveLs(REPO_STORAGE_KEY, state.ghRepo);
        loadBranchesForRepo(state.ghRepo);
        renderAll();
      };
    }
    if (brSel) {
      brSel.onchange = () => {
        state.ghBranch = brSel.value;
        saveLs(BRANCH_STORAGE_KEY, state.ghBranch);
        renderAll();
      };
    }
    if (openAppsBtn) openAppsBtn.onclick = openGithubSettings;
    if (pickLocalBtn) pickLocalBtn.onclick = pickLocalFolder;
    if (ultraBtn) {
      ultraBtn.onclick = () => {
        state.ultracode = !state.ultracode;
        saveLs(ULTRA_STORAGE_KEY, state.ultracode ? '1' : '0');
        renderCodeControls();
      };
    }

    if (pinnedTog) pinnedTog.onclick = () => { state.pinnedCollapsed = !state.pinnedCollapsed; renderSidebar(); };
    if (recentsTog) recentsTog.onclick = () => { state.recentsCollapsed = !state.recentsCollapsed; renderSidebar(); };
    if (filterBtn) filterBtn.onclick = () => { state.showArchived = !state.showArchived; renderSidebar(); };

    if (searchInp) {
      searchInp.oninput = () => {
        state.search = searchInp.value;
        if (searchClr) searchClr.classList.toggle('hidden', !state.search);
        renderSidebar();
      };
    }
    if (searchClr) {
      searchClr.onclick = () => {
        state.search = '';
        if (searchInp) searchInp.value = '';
        searchClr.classList.add('hidden');
        renderSidebar();
      };
    }

    if (inp) {
      inp.oninput = syncComposer;
      inp.onkeydown = e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (!state.sending) sendPrompt();
        }
      };
    }

    if (modelBtn && modelMenu) {
      modelBtn.onclick = e => {
        e.stopPropagation();
        const open = modelMenu.classList.contains('hidden');
        closeAllPopovers();
        if (open) {
          modelBtn.setAttribute('aria-expanded', 'true');
          positionPopoverNear(modelMenu, modelBtn.getBoundingClientRect(), true);
          const box = el('sai-model-list'), on = box && box.querySelector('.active');
          if (on) box.scrollTop += on.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
        }
      };
    }

    // Hovering opens these with a mouse, tapping with a finger (a tap also counts as hovering: it opened and closed at once).
    // A mouse is always over it when it clicks, so a click leaves it open.
    const hover = fn => e => { if (e.pointerType === 'mouse') fn(); };
    const flyClick = (trig, menu, show, hide) => {
      let mouse = false;
      trig.onpointerdown = e => { mouse = e.pointerType === 'mouse'; };
      trig.onclick = e => { e.stopPropagation(); if (menu.classList.contains('hidden') || (mouse && e.detail)) show(); else hide(); };
    };
    const modelList = el('sai-model-list');
    if (modelList) modelList.onpointerenter = hover(() => { hideEffortFlyout(); hideMoreModelsFlyout(); });

    if (effTrig && effWrap && effMenu) {
      effWrap.onpointerenter = hover(() => openEffortFlyout());
      effWrap.onpointerleave = hover(() => scheduleCloseEffortFlyout(180));
      effMenu.onpointerenter = hover(() => cancelEffortClose());
      effMenu.onpointerleave = hover(() => scheduleCloseEffortFlyout(160));
      flyClick(effTrig, effMenu, openEffortFlyout, hideEffortFlyout);
    }

    if (moreTrig && moreWrap && moreMenu) {
      moreWrap.onpointerenter = hover(() => openMoreModelsFlyout());
      moreWrap.onpointerleave = hover(() => scheduleCloseMoreFlyout(180));
      moreMenu.onpointerenter = hover(() => cancelMoreClose());
      moreMenu.onpointerleave = hover(() => scheduleCloseMoreFlyout(160));
      flyClick(moreTrig, moreMenu, openMoreModelsFlyout, hideMoreModelsFlyout);
    }

    if (permBtn && permMenu) {
      permBtn.onclick = e => {
        e.stopPropagation();
        const open = permMenu.classList.contains('hidden');
        closeAllPopovers();
        if (open) {
          permBtn.setAttribute('aria-expanded', 'true');
          positionPopoverNear(permMenu, permBtn.getBoundingClientRect(), true);
        }
      };
      permMenu.querySelectorAll('.sai-perm-opt').forEach(btn => {
        btn.onclick = () => {
          const mode = permById(btn.dataset.perm).id;
          state.selectedPerm = mode;
          try { localStorage.setItem(PERM_STORAGE_KEY, mode); } catch (_) {}
          savePick({ perm: mode });
          closeAllPopovers();
          renderModelControls();
        };
      });
    }

    document.querySelectorAll('#sai-starters .sai-starter, #sai-code-starters .sai-starter').forEach(btn => {
      btn.onclick = () => {
        if (!inp) return;
        inp.value = btn.dataset.prompt || btn.textContent.trim();
        syncComposer();
        inp.focus();
      };
    });

    document.addEventListener('click', e => {
      if (!modal || modal.classList.contains('hidden')) return;
      if (e.target.closest('.sai-popover') || e.target.closest('#sai-model-btn') || e.target.closest('#sai-perm-btn') || e.target.closest('#sai-env-btn') || e.target.closest('.sai-chat-more-btn')) return;
      closeAllPopovers();
    });

    document.addEventListener('keydown', e => {
      if (!modal || modal.classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        const hasPop = ['sai-model-menu', 'sai-effort-menu', 'sai-more-menu', 'sai-perm-menu', 'sai-chat-menu', 'sai-env-menu'].some(id => el(id) && !el(id).classList.contains('hidden'));
        if (hasPop) { e.stopPropagation(); closeAllPopovers(); return; }
      }
      if (state.menuChatId && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        const map = { u: 'unread', p: 'pin', r: 'rename', a: 'archive', d: 'delete' };
        if (map[k]) { e.preventDefault(); runChatMenuAction(state.menuChatId, map[k]); }
      }
    });
  }

  window.openSapphireAI = async function openSapphireAI(initialChatId, opts = null) {
    if (typeof window.jailGuardNav === 'function' && !window.jailGuardNav('open SapphireAI')) return;
    if (typeof myUid !== 'string' || !myUid) {
      toast('Sign in to use SapphireAI.', 'error');
      return;
    }
    if (typeof aiAgeOk === 'function' && !aiAgeOk(() => window.openSapphireAI(initialChatId, opts))) return;
    wire();
    if (opts && typeof opts === 'object') {
      if (opts.mode === 'code' || opts.mode === 'chat') {
        state.mode = opts.mode;
        if (!initialChatId) state.activeChatId = null;
      }
      if (opts.env === 'cloud' || opts.env === 'local') { state.env = opts.env; saveLs(ENV_STORAGE_KEY, state.env); }
      if (typeof opts.repo === 'string' && opts.repo) { state.ghRepo = opts.repo; saveLs(REPO_STORAGE_KEY, state.ghRepo); }
    }
    if (typeof initialChatId === 'string' && initialChatId.trim()) {
      state.pendingChatId = initialChatId.trim().slice(0, 40);
      const match = state.chats.find(c => c.id === state.pendingChatId);
      if (match) {
        state.activeChatId = match.id;
        state.mode = match.mode === 'code' ? 'code' : 'chat';
        if (match.archived) state.showArchived = true;
      }
    }
    closeAllPopovers();
    closeMobileDrawer();
    if (typeof openModal === 'function') openModal('sapphire-ai-modal');
    renderAll();
    const inp = el('sai-input');
    if (inp) inp.focus();
    await loadStatus();
  };

  window.sapphireAiGithubUpdated = refreshGithubState;
  window.sapphireAiResetOnLogout = function sapphireAiResetOnLogout() {
    if (state.activeAbort) { try { state.activeAbort.abort(); } catch (_) {} state.activeAbort = null; }
    if (slowWaitTimer) { clearTimeout(slowWaitTimer); slowWaitTimer = null; }
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
    state.waitingSlow = false;
    state.streamingText = '';
    state.streamingTokens = 0;
    state.liveSteps = [];
    state.liveSwarm = [];
    state.activeRunId = null;
    state.quota = null;
    state.strongLeft = null; state.allModels = false;
    state.limits = null;
    state.ghStatus = null;
    state.localFolder = null;
    state.ghRepo = '';
    state.ghBranch = 'main';
    state.ghBranches = ['main'];
    try { localStorage.removeItem(REPO_STORAGE_KEY); localStorage.removeItem(BRANCH_STORAGE_KEY); } catch (_) {}
    for (const id of ['sai-input', 'sai-search-input']) if (el(id)) el(id).value = '';   // (what they were typing)
    if (el('sai-search-clear')) el('sai-search-clear').classList.add('hidden');
    if (el('sai-messages')) el('sai-messages').innerHTML = '';
    state.picks = {};
    state.shownChat = null;
    state.chats = [];
    state.activeChatId = null;
    state.pendingChatId = null;
    state.configured = true;
    state.needsSql = false;
    state.uidLoaded = null;
    state.loading = false;
    state.search = '';
    state.showArchived = false;
    state.renamingChatId = null;
    closeAllPopovers();
  };

  window.sapphireAiProfileChanged = function sapphireAiProfileChanged() {
    const modal = el('sapphire-ai-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    renderAll();
    if (state.uidLoaded && typeof myUid === 'string' && state.uidLoaded === myUid) {
      state.limits = null;
      loadStatus();
    }
  };
})();
