// SapphireAI (FrixionAI) — fullscreen Claude-inspired client UI for Frixion
(() => {
  const MAX_PROMPT_STD = 5000;
  const MAX_PROMPT_PREM = 10000;
  const MAX_CHATS_STD = 5;
  const MAX_CHATS_PREM = 25;
  const SLOW_WAIT_MS = 120000; // 2 min (only triggers if ~5-6x slower than normal)
  const CROWD_HIDE_PREFIX = 'frixion.sapphire.crowdHideUntil.';
  const CROWD_HIDE_MIN_MS = 2 * 60 * 60 * 1000; // 2 hours
  const CROWD_HIDE_MAX_MS = 7 * 60 * 60 * 1000; // 7 hours
  const PERM_STORAGE_KEY = 'frixion.sapphire.perm';
  const SEND_SVG = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const STOP_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/></svg>';

  const DEFAULT_MODELS = [
    {
      id: 'sapphire-4.6-ultra',
      name: 'Sapphire 4.6 Ultra',
      desc: 'Deepest reasoning · Heavy token usage',
      badge: 'Premium',
      premiumOnly: true,
      tokenMultiplier: 5,
    },
    { id: 'sapphire-3.1-flash', name: 'Sapphire 3.1 Flash', desc: 'Fast, sharp responses for everyday tasks', default: true, tokenMultiplier: 1 },
    { id: 'sapphire-2.8-flash-lite', name: 'Sapphire 2.8 Flash-Lite', desc: 'Cheapest on tokens · Quick replies', tokenMultiplier: 0.4 },
    {
      id: 'sapphire-4-ultra',
      name: 'Sapphire 4 Ultra',
      desc: 'Previous flagship · Heavy token usage',
      badge: 'Premium',
      premiumOnly: true,
      legacy: true,
      tokenMultiplier: 5,
      alwaysCrowded: true,
      crowdNotice: 'Heads up: Sapphire 4 Ultra is super crowded right now, so replies take a bit longer than usual.',
    },
  ];

  const DEFAULT_EFFORTS = [
    { id: 'low', name: 'Low', desc: 'Quick, direct answers' },
    { id: 'medium', name: 'Medium', desc: 'Balanced depth and clarity', recommended: true, default: true },
    { id: 'high', name: 'High', desc: 'Deeper reasoning and detail' },
    { id: 'extra', name: 'Extra', desc: 'Thorough analysis and checks' },
    { id: 'max', name: 'Max', desc: '5x or more usage' },
  ];

  const DEFAULT_PERMS = [
    { id: 'manual', name: 'Manual', desc: 'Ask for consent before big or risky actions' },
    { id: 'auto', name: 'Auto', desc: 'Uses common sense to decide when to ask', default: true },
    { id: 'turbo', name: 'Turbo', desc: 'Does everything right away without asking' },
  ];

  function loadSavedPerm() {
    try {
      const v = localStorage.getItem(PERM_STORAGE_KEY);
      if (DEFAULT_PERMS.some(p => p.id === v)) return v;
    } catch (_) {}
    return 'auto';
  }

  const state = {
    wired: false,
    loading: false,
    sending: false,
    waitingSlow: false,
    streamingText: '',
    streamingTokens: 0,
    activeAbort: null,
    configured: true,
    needsSql: false,
    quota: null,
    limits: null,
    models: DEFAULT_MODELS.slice(),
    efforts: DEFAULT_EFFORTS.slice(),
    perms: DEFAULT_PERMS.slice(),
    selectedModel: 'sapphire-3.1-flash',
    selectedEffort: 'medium',
    selectedPerm: loadSavedPerm(),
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
  };
  let effortCloseTimer = null;
  let moreCloseTimer = null;
  let slowWaitTimer = null;

  const el = id => document.getElementById(id);
  const escHtml = s => (typeof esc === 'function' ? esc(s) : String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const activeChat = () => state.chats.find(c => c.id === state.activeChatId) || null;
  const modelById = id => state.models.find(m => m.id === id) || state.models.find(m => m.default) || state.models[0];
  const effortById = id => state.efforts.find(e => e.id === id) || state.efforts.find(e => e.default) || state.efforts[0];
  const permById = id => state.perms.find(p => p.id === id) || state.perms.find(p => p.default) || state.perms[1];

  function isCrowdDismissed(modelId) {
    if (!modelId) return false;
    try {
      const until = Number(localStorage.getItem(CROWD_HIDE_PREFIX + modelId) || 0);
      return Number.isFinite(until) && until > Date.now();
    } catch (_) {
      return false;
    }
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
    return p.owner === true || p.coowner === true || lim.tier === 'owner' || lim.tier === 'coowner' || lim.tier === 'premium' || Number(p.premiumUntil) > Date.now();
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
    const lim = currentLimits();
    const nameEl = el('sai-user-name');
    const tierEl = el('sai-user-tier');
    const avEl = el('sai-user-avatar');
    const displayName = String(p.displayName || p.username || 'Frixion User').trim();
    if (nameEl) nameEl.textContent = displayName || 'Frixion User';
    if (tierEl) tierEl.textContent = Number(p.premiumUntil) > Date.now() ? 'Premium' : 'Free';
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
    const text = String(raw || '').replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      const safeLang = escHtml((lang || 'code').trim() || 'code');
      const cleanCode = String(code || '').replace(/\n$/, '');
      blocks.push(
        `<div class="sai-code"><div class="sai-code-head"><span>${safeLang}</span><button type="button" class="sai-copy-btn">Copy</button></div><pre><code>${escHtml(cleanCode)}</code></pre></div>`
      );
      return `\n\u0000CB${idx}\u0000\n`;
    });

    const lines = text.split('\n');
    let html = '';
    let listType = '';
    const closeList = () => { if (listType) { html += `</${listType}>`; listType = ''; } };

    for (const line of lines) {
      const cb = /^\s*\u0000CB(\d+)\u0000\s*$/.exec(line);
      if (cb) {
        closeList();
        html += blocks[Number(cb[1])] || '';
        continue;
      }
      const ul = /^\s*[-*]\s+(.+)$/.exec(line);
      if (ul) {
        if (listType !== 'ul') { closeList(); listType = 'ul'; html += '<ul>'; }
        html += `<li>${formatInline(ul[1])}</li>`;
        continue;
      }
      const ol = /^\s*\d+[.)]\s+(.+)$/.exec(line);
      if (ol) {
        if (listType !== 'ol') { closeList(); listType = 'ol'; html += '<ol>'; }
        html += `<li>${formatInline(ol[1])}</li>`;
        continue;
      }
      closeList();
      const h = /^\s*(#{1,3})\s+(.+)$/.exec(line);
      if (h) {
        html += `<h4>${formatInline(h[2])}</h4>`;
        continue;
      }
      if (!line.trim()) {
        html += '<div class="sai-gap"></div>';
        continue;
      }
      html += `<p>${formatInline(line)}</p>`;
    }
    closeList();
    return html || `<p>${escHtml(raw)}</p>`;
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
    if (state.quota && !state.quota.unlimited && state.quota.remaining <= 0) {
      b.className = 'sai-banner is-warn';
      const upBtn = state.quota.tier === 'standard'
        ? '<button type="button" class="btn-primary" id="sai-upgrade-btn">Get 5x Premium</button>'
        : '';
      b.innerHTML = `<span>You've reached your daily SapphireAI token limit. Resets at midnight ET.</span>${upBtn}`;
      const btn = el('sai-upgrade-btn');
      if (btn) btn.onclick = openPremiumUpgrade;
      return;
    }
    if (lim.maxChats != null && state.chats.length >= lim.maxChats && !activeChat()) {
      b.className = 'sai-banner';
      const maxC = lim.maxChats;
      const upBtn = lim.tier === 'standard'
        ? '<button type="button" class="btn-primary" id="sai-cap-upgrade-btn">Upgrade for 25 chats</button>'
        : '';
      b.innerHTML = `<span>You've reached your ${maxC} saved conversation limit. Delete an existing chat to start a new one.</span>${upBtn}`;
      const btn = el('sai-cap-upgrade-btn');
      if (btn) btn.onclick = openPremiumUpgrade;
      return;
    }
    const mCfg = modelById(state.selectedModel);
    if (mCfg && mCfg.alwaysCrowded && !isCrowdDismissed(mCfg.id)) {
      b.className = 'sai-banner is-slow';
      const msg = mCfg.crowdNotice || `Heads up: ${mCfg.name} is heavily crowded right now, so replies take longer than usual.`;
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

  function renderGreeting() {
    const g = el('sai-greeting');
    if (!g) return;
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
      const dot = c.unread ? '<span class="sai-unread-dot" title="Unread"></span>' : '';
      const body = isRen
        ? `<input type="text" class="sai-chat-rename-inp" id="sai-rename-inp" maxlength="60" value="${escHtml(c.title || 'New Chat')}" aria-label="Rename conversation">`
        : `<span class="sai-chat-name">${escHtml(c.title || 'New Chat')}</span>`;
      const pinTag = c.pinned ? '<span class="sai-pin-ind" title="Pinned">★</span>' : '';
      return `<div class="sai-chat-item${isAct ? ' active' : ''}${c.unread ? ' is-unread' : ''}" data-cid="${escHtml(c.id)}">${dot}${body}${pinTag}<button type="button" class="sai-chat-more-btn" data-more="${escHtml(c.id)}" aria-label="Conversation options" title="More options">•••</button></div>`;
    }).join('');

    container.querySelectorAll('.sai-chat-item').forEach(row => {
      const cid = row.dataset.cid;
      row.onclick = e => {
        if (e.target.closest('.sai-chat-more-btn') || e.target.closest('.sai-chat-rename-inp')) return;
        selectChat(cid);
        closeMobileDrawer();
      };
      row.oncontextmenu = e => {
        e.preventDefault();
        openChatMenu(cid, e.clientX, e.clientY);
      };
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

  function bindModelMenuClicks(container) {
    if (!container) return;
    container.querySelectorAll('.sai-model-opt').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const m = modelById(btn.dataset.model);
        if ((m.premiumOnly || m.legacy) && !hasPremiumAccess()) {
          toast(`${m.name} requires Frixion Premium.`, 'info');
          openPremiumUpgrade();
          return;
        }
        state.selectedModel = m.id;
        const active = activeChat();
        if (active) active.model = m.id;
        closeAllPopovers();
        renderModelControls();
        renderBanner();
      };
    });
  }

  function renderModelOptionBtn(m, selected, premOk) {
    const locked = !!(m.premiumOnly || m.legacy) && !premOk;
    const premBadge = (m.premiumOnly || m.legacy) ? '<span class="sai-badge-prem">Premium</span>' : '';
    return `<button type="button" class="sai-model-opt${selected ? ' active' : ''}${locked ? ' is-locked' : ''}" data-model="${escHtml(m.id)}" role="menuitem">
      <div class="sai-model-main">
        <div class="sai-model-row"><span class="sai-model-name">${escHtml(m.name)}</span>${premBadge}</div>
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
      list.innerHTML = primaryModels.map(m => renderModelOptionBtn(m, m.id === state.selectedModel, premOk)).join('');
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
          const active = activeChat();
          if (active) active.effort = state.selectedEffort;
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
        const chk = btn.querySelector('.sai-perm-check');
        if (chk) chk.textContent = on ? '✓' : '';
      });
    }
  }

  function updateStreamingDom() {
    const bubble = el('sai-streaming-bubble');
    if (!bubble) {
      renderMessages();
      return;
    }
    bubble.innerHTML = `${renderAiMarkdown(state.streamingText)}<span class="sai-streaming-cursor"></span>`;
    const meta = el('sai-streaming-meta');
    if (meta) {
      const mCfg = modelById(state.selectedModel);
      const tok = state.streamingTokens > 0 ? `${Number(state.streamingTokens).toLocaleString('en-US')} tokens` : '';
      meta.textContent = [mCfg.name, tok].filter(Boolean).join(' · ');
    }
    const box = el('sai-messages');
    if (box) box.scrollTop = box.scrollHeight;
  }

  function renderMessages() {
    const stage = el('sai-stage');
    const box = el('sai-messages');
    const sub = el('sai-chat-title');
    const ch = activeChat();
    const hasMsgs = !!(ch && Array.isArray(ch.messages) && ch.messages.length);
    if (sub) sub.textContent = ch ? ch.title : 'New Chat';

    renderGreeting();
    if (!stage || !box) return;

    if (!hasMsgs) {
      stage.classList.add('is-home');
      stage.classList.remove('is-chat');
      box.innerHTML = '';
      return;
    }

    stage.classList.remove('is-home');
    stage.classList.add('is-chat');

    const src = typeof SAPPHIRE_AVATAR_URL === 'string' && SAPPHIRE_AVATAR_URL ? SAPPHIRE_AVATAR_URL : 'default-avatar.png';
    let html = '<div class="sai-thread">';
    html += ch.messages.map(m => {
      if (m.role === 'user') {
        return `<div class="sai-msg is-user"><div class="sai-bubble is-user">${escHtml(m.text)}</div></div>`;
      }
      const mInfo = m.model ? modelById(m.model).name : '';
      const tok = Number(m.tokens) > 0 ? `${Number(m.tokens).toLocaleString('en-US')} tokens` : '';
      const metaParts = [mInfo, tok].filter(Boolean);
      const meta = metaParts.length ? `<div class="sai-msg-meta">${escHtml(metaParts.join(' · '))}</div>` : '';
      return `<div class="sai-msg is-ai"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col"><div class="sai-bubble is-ai">${renderAiMarkdown(m.text)}</div>${meta}</div></div>`;
    }).join('');

    if (state.sending) {
      if (state.streamingText) {
        const mCfg = modelById(state.selectedModel);
        const tok = state.streamingTokens > 0 ? `${Number(state.streamingTokens).toLocaleString('en-US')} tokens` : '';
        const metaTxt = [mCfg.name, tok].filter(Boolean).join(' · ');
        html += `<div class="sai-msg is-ai sai-streaming" id="sai-streaming-msg"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col"><div class="sai-bubble is-ai" id="sai-streaming-bubble">${renderAiMarkdown(state.streamingText)}<span class="sai-streaming-cursor"></span></div><div class="sai-msg-meta" id="sai-streaming-meta">${escHtml(metaTxt)}</div></div></div>`;
      } else {
        const waitTxt = state.waitingSlow
          ? 'Sorry! This model is currently being heavily used, so replies are taking a few minutes longer than usual…'
          : 'Thinking…';
        html += `<div class="sai-msg is-ai sai-thinking is-thinking"><img class="sai-avatar-msg" alt="Sapphire" src="${escHtml(src)}"><div class="sai-msg-col"><div class="sai-bubble is-ai sai-thinking-bubble"><span class="sai-dots"><span></span><span></span><span></span></span><span class="sai-thinking-text">${waitTxt}</span></div></div></div>`;
      }
    }
    html += '</div>';
    box.innerHTML = html;

    box.querySelectorAll('.sai-copy-btn').forEach(btn => {
      btn.onclick = () => {
        const pre = btn.closest('.sai-code') && btn.closest('.sai-code').querySelector('pre code');
        if (!pre) return;
        navigator.clipboard.writeText(pre.textContent || '').then(() => {
          btn.textContent = 'Copied';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
        }).catch(() => toast('Could not copy code.', 'err'));
      };
    });

    box.scrollTop = box.scrollHeight;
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

    if (state.sending) {
      btn.classList.add('is-stop');
      if (btn.dataset.mode !== 'stop') {
        btn.dataset.mode = 'stop';
        btn.innerHTML = STOP_SVG;
      }
      btn.setAttribute('aria-label', 'Stop generating');
      btn.title = 'Stop generating';
      btn.disabled = false;
      return;
    }

    btn.classList.remove('is-stop');
    if (btn.dataset.mode !== 'send') {
      btn.dataset.mode = 'send';
      btn.innerHTML = SEND_SVG;
    }
    btn.setAttribute('aria-label', 'Send message');
    btn.removeAttribute('title');

    const blockedByQuota = state.quota && !state.quota.unlimited && state.quota.remaining <= 0;
    const blockedByChats = !activeChat() && lim.maxChats != null && state.chats.length >= lim.maxChats;
    btn.disabled = !inp.value.trim() || !state.configured || state.needsSql || blockedByQuota || blockedByChats || over;
  }

  function renderAll() {
    applyAvatars();
    syncUserCard();
    renderQuota();
    renderBanner();
    renderSidebar();
    renderModelControls();
    renderMessages();
    syncComposer();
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

  function cancelEffortClose() {
    if (effortCloseTimer) { clearTimeout(effortCloseTimer); effortCloseTimer = null; }
  }

  function cancelMoreClose() {
    if (moreCloseTimer) { clearTimeout(moreCloseTimer); moreCloseTimer = null; }
  }

  function hideFlyout(menuId, trigId) {
    const menu = el(menuId);
    const trig = el(trigId);
    if (menu) menu.classList.add('hidden');
    if (trig) trig.setAttribute('aria-expanded', 'false');
  }

  function hideEffortFlyout() {
    cancelEffortClose();
    hideFlyout('sai-effort-menu', 'sai-effort-trigger');
  }

  function hideMoreModelsFlyout() {
    cancelMoreClose();
    hideFlyout('sai-more-menu', 'sai-more-trigger');
  }

  function scheduleCloseEffortFlyout(delay = 140) {
    cancelEffortClose();
    effortCloseTimer = setTimeout(hideEffortFlyout, delay);
  }

  function scheduleCloseMoreFlyout(delay = 140) {
    cancelMoreClose();
    moreCloseTimer = setTimeout(hideMoreModelsFlyout, delay);
  }

  function closeAllPopovers() {
    cancelEffortClose();
    cancelMoreClose();
    for (const id of ['sai-model-menu', 'sai-effort-menu', 'sai-more-menu', 'sai-perm-menu', 'sai-chat-menu']) {
      const node = el(id);
      if (node) node.classList.add('hidden');
    }
    for (const tid of ['sai-model-btn', 'sai-perm-btn', 'sai-effort-trigger', 'sai-more-trigger']) {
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

  function openEffortFlyout() {
    cancelEffortClose();
    hideMoreModelsFlyout();
    positionFlyoutMenu(el('sai-effort-menu'), el('sai-effort-trigger'), el('sai-model-menu'));
  }

  function openMoreModelsFlyout() {
    cancelMoreClose();
    hideEffortFlyout();
    positionFlyoutMenu(el('sai-more-menu'), el('sai-more-trigger'), el('sai-model-menu'));
  }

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

    menu.querySelectorAll('.sai-menu-item').forEach(btn => {
      btn.onclick = () => runChatMenuAction(cid, btn.dataset.act);
    });
  }

  function runChatMenuAction(cid, act) {
    const chat = state.chats.find(c => c.id === cid);
    closeAllPopovers();
    if (!chat) return;

    if (act === 'new_window') {
      const url = new URL(location.href);
      url.searchParams.set('sapphire', chat.id);
      const w = window.open(url.toString(), '_blank', 'noopener');
      if (!w) toast('Allow popups to open this chat in a new window.', 'err');
      return;
    }
    if (act === 'unread') {
      commitChatPatch(cid, { unread: !chat.unread });
      return;
    }
    if (act === 'pin') {
      commitChatPatch(cid, { pinned: !chat.pinned });
      return;
    }
    if (act === 'rename') {
      state.renamingChatId = cid;
      renderSidebar();
      return;
    }
    if (act === 'archive') {
      const nextArchived = !chat.archived;
      if (state.activeChatId === cid && nextArchived !== state.showArchived) {
        state.activeChatId = null;
      }
      commitChatPatch(cid, { archived: nextArchived });
      return;
    }
    if (act === 'delete') {
      deleteChat(cid);
    }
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
      if (Array.isArray(res.chats)) state.chats = res.chats;
      renderSidebar();
      renderMessages();
    } catch (err) {
      state.chats[idx] = prev;
      renderSidebar();
      renderMessages();
      toast(err.message || 'Could not update conversation.', 'err');
    }
  }

  function selectChat(cid) {
    if (state.sending) stopGeneration();
    state.activeChatId = cid || null;
    const ch = activeChat();
    if (ch) {
      if (ch.model) state.selectedModel = modelById(ch.model).id;
      if (ch.effort) state.selectedEffort = effortById(ch.effort).id;
      if (ch.perm) state.selectedPerm = permById(ch.perm).id;
      if (ch.unread) commitChatPatch(ch.id, { unread: false });
    }
    renderAll();
  }

  async function loadStatus() {
    if (state.loading || typeof orbsCall !== 'function') return;
    state.loading = true;
    try {
      const res = await orbsCall('ai', { action: 'status' });
      state.configured = !!res.configured;
      state.needsSql = !!res.needsSql;
      state.quota = res.quota || null;
      state.limits = res.limits || null;
      if (Array.isArray(res.models) && res.models.length) state.models = res.models;
      if (Array.isArray(res.efforts) && res.efforts.length) state.efforts = res.efforts;
      if (Array.isArray(res.perms) && res.perms.length) state.perms = res.perms;
      state.chats = Array.isArray(res.chats) ? res.chats : [];
      state.uidLoaded = typeof myUid === 'string' ? myUid : null;

      if (state.pendingChatId) {
        const match = state.chats.find(c => c.id === state.pendingChatId);
        state.pendingChatId = null;
        if (match) {
          state.activeChatId = match.id;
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
      toast(err.message || 'Could not load SapphireAI.', 'err');
    } finally {
      state.loading = false;
      renderAll();
    }
  }

  function startNewChat() {
    if (state.sending) return;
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
        toast(err.message || 'Could not delete chat.', 'err');
      }
    };
    if (typeof confirmAction === 'function') {
      confirmAction({
        title: 'Delete conversation?',
        body: `Delete "${ch.title || 'this chat'}" from SapphireAI?`,
        confirmLabel: 'Delete',
        onConfirm: go,
      });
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
            toast(err.message || 'Could not clear chats.', 'err');
          }
        },
      });
    }
  }

  function stopGeneration() {
    if (!state.sending) return;
    const ac = state.activeAbort;
    state.activeAbort = null;
    if (ac) try { ac.abort(); } catch (_) {}
  }

  async function sendPrompt() {
    if (state.sending || typeof orbsCall !== 'function') return;
    const inp = el('sai-input');
    const prompt = String((inp && inp.value) || '').trim();
    if (!prompt) return;

    const lim = currentLimits();
    if (lim.maxPromptChars != null && prompt.length > lim.maxPromptChars) {
      toast(`Messages can be up to ${lim.maxPromptChars.toLocaleString('en-US')} characters.`, 'err');
      return;
    }

    const mCfg = modelById(state.selectedModel);
    if ((mCfg.premiumOnly || mCfg.legacy) && !hasPremiumAccess()) {
      toast(`${mCfg.name} requires Frixion Premium.`, 'err');
      openPremiumUpgrade();
      return;
    }

    const hadChat = !!activeChat();
    const targetId = state.activeChatId || null;
    let tempChatId = hadChat ? targetId : '__pending__';
    if (!hadChat) {
      state.chats.unshift({
        id: tempChatId,
        title: 'New Chat',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        pinned: false,
        archived: false,
        unread: false,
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
    state.waitingSlow = false;
    state.streamingText = '';
    state.streamingTokens = 0;

    const waitMs = (typeof window.__saiSlowWaitMs === 'number' && window.__saiSlowWaitMs > 0) ? window.__saiSlowWaitMs : SLOW_WAIT_MS;
    if (slowWaitTimer) { clearTimeout(slowWaitTimer); slowWaitTimer = null; }
    slowWaitTimer = setTimeout(() => {
      if (!state.sending || state.streamingText) return;
      state.waitingSlow = true;
      const tt = document.querySelector('#sai-messages .sai-thinking-text');
      if (tt) tt.textContent = 'Sorry! This model is currently being heavily used, so replies are taking a few minutes longer than usual…';
    }, waitMs);
    closeAllPopovers();
    renderAll();

    let wasAborted = false;
    let finalDone = null;

    try {
      const canStream = typeof ADMIN_API === 'string' && typeof auth === 'object' && auth && auth.currentUser;
      const payload = {
        action: 'send',
        chatId: targetId,
        prompt,
        model: state.selectedModel,
        effort: state.selectedEffort,
        perm: state.selectedPerm,
      };

      if (!canStream) {
        finalDone = await orbsCall('ai', payload);
      } else {
        const token = await auth.currentUser.getIdToken();
        const r = await fetch(`${ADMIN_API}/ai`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ token, stream: true, ...payload }),
          signal: ac.signal,
        });

        const ct = String(r.headers.get('content-type') || '');
        if (!r.ok || !r.body || !/text\/event-stream/i.test(ct)) {
          const j = await r.json().catch(() => ({}));
          if (!r.ok || j.error) {
            const err = Object.assign(new Error(j.error || 'Sapphire could not answer right now.'), {
              status: r.status,
              declined: !!j.declined,
              bricked: !!j.bricked,
              needCard: !!j.needCard,
              code: j.code || '',
              declines: j.declines,
              quota: j.quota,
              limits: j.limits,
              configured: j.configured,
            });
            if (typeof bankHandleApiError === 'function') bankHandleApiError(err);
            throw err;
          }
          finalDone = j;
        } else {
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
            const ev = JSON.parse(dataStr);

            if (evName === 'start') {
              if (ev.chatId && !hadChat) {
                const pending = state.chats.find(c => c.id === tempChatId);
                if (pending) pending.id = ev.chatId;
                tempChatId = ev.chatId;
                state.activeChatId = ev.chatId;
              }
              if (ev.tokensUsed) state.streamingTokens = ev.tokensUsed;
              if (ev.quota) { state.quota = ev.quota; renderQuota(); }
            } else if (evName === 'usage') {
              if (ev.tokensUsed) state.streamingTokens = ev.tokensUsed;
              if (ev.quota) { state.quota = ev.quota; renderQuota(); }
              if (state.streamingText) updateStreamingDom();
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
              throw new Error(ev.error || 'Sapphire could not answer right now.');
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
        }
      }

      if (finalDone) {
        state.configured = finalDone.configured !== false;
        state.quota = finalDone.quota || state.quota;
        state.limits = finalDone.limits || state.limits;
        if (Array.isArray(finalDone.chats)) state.chats = finalDone.chats;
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
        const partial = state.streamingText.trim();
        if (partial) {
          const cur = activeChat();
          if (cur) {
            cur.messages.push({
              role: 'assistant',
              text: partial,
              at: Date.now(),
              tokens: state.streamingTokens || undefined,
              model: state.selectedModel,
              effort: state.selectedEffort,
              perm: state.selectedPerm,
              stopped: true,
            });
          }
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
      } else {
        state.chats = state.chats.filter(c => c.id !== tempChatId && c.id !== '__pending__');
        if (state.activeChatId === tempChatId || state.activeChatId === '__pending__') state.activeChatId = null;
        if (hadChat && activeChat()) {
          const last = activeChat().messages[activeChat().messages.length - 1];
          if (last && last.role === 'user' && last.text === prompt) activeChat().messages.pop();
        }
        inp.value = prompt;
        if (err && err.quota) state.quota = err.quota;
        if (err && err.limits) state.limits = err.limits;
        if (err && err.configured === false) state.configured = false;
        toast((err && err.message) || 'Sapphire could not answer right now.', 'err');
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
      renderAll();
      if (inp) inp.focus();
      if (wasAborted) {
        setTimeout(() => { if (!state.sending) loadStatus(); }, 350);
      }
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
    if (send) send.onclick = () => (state.sending ? stopGeneration() : sendPrompt());

    if (modeCode) modeCode.onclick = () => toast('Coming soon...', 'info');
    if (modeChat) modeChat.onclick = () => { closeAllPopovers(); };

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
        }
      };
    }

    const modelList = el('sai-model-list');
    if (modelList) {
      modelList.onmouseenter = () => { hideEffortFlyout(); hideMoreModelsFlyout(); };
    }

    if (effTrig && effWrap && effMenu) {
      effWrap.onmouseenter = () => openEffortFlyout();
      effWrap.onmouseleave = () => scheduleCloseEffortFlyout(180);
      effMenu.onmouseenter = () => cancelEffortClose();
      effMenu.onmouseleave = () => scheduleCloseEffortFlyout(160);
      effTrig.onclick = e => {
        e.stopPropagation();
        if (effMenu.classList.contains('hidden')) openEffortFlyout();
        else hideEffortFlyout();
      };
    }

    if (moreTrig && moreWrap && moreMenu) {
      moreWrap.onmouseenter = () => openMoreModelsFlyout();
      moreWrap.onmouseleave = () => scheduleCloseMoreFlyout(180);
      moreMenu.onmouseenter = () => cancelMoreClose();
      moreMenu.onmouseleave = () => scheduleCloseMoreFlyout(160);
      moreTrig.onclick = e => {
        e.stopPropagation();
        if (moreMenu.classList.contains('hidden')) openMoreModelsFlyout();
        else hideMoreModelsFlyout();
      };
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
          const ch = activeChat();
          if (ch) ch.perm = mode;
          closeAllPopovers();
          renderModelControls();
        };
      });
    }

    document.querySelectorAll('#sai-starters .sai-starter').forEach(btn => {
      btn.onclick = () => {
        if (!inp) return;
        inp.value = btn.dataset.prompt || btn.textContent.trim();
        syncComposer();
        inp.focus();
      };
    });

    document.addEventListener('click', e => {
      if (!modal || modal.classList.contains('hidden')) return;
      if (e.target.closest('.sai-popover') || e.target.closest('#sai-model-btn') || e.target.closest('#sai-perm-btn') || e.target.closest('.sai-chat-more-btn')) return;
      closeAllPopovers();
    });

    document.addEventListener('keydown', e => {
      if (!modal || modal.classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        const hasPop = ['sai-model-menu', 'sai-effort-menu', 'sai-more-menu', 'sai-perm-menu', 'sai-chat-menu'].some(id => el(id) && !el(id).classList.contains('hidden'));
        if (hasPop) {
          e.stopPropagation();
          closeAllPopovers();
          return;
        }
      }
      if (state.menuChatId && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        const map = { u: 'unread', p: 'pin', r: 'rename', a: 'archive', d: 'delete' };
        if (map[k]) {
          e.preventDefault();
          runChatMenuAction(state.menuChatId, map[k]);
        }
      }
    });
  }

  window.openSapphireAI = async function openSapphireAI(initialChatId) {
    if (typeof myUid !== 'string' || !myUid) {
      toast('Sign in to use SapphireAI.', 'err');
      return;
    }
    wire();
    if (typeof initialChatId === 'string' && initialChatId.trim()) {
      state.pendingChatId = initialChatId.trim().slice(0, 40);
      const match = state.chats.find(c => c.id === state.pendingChatId);
      if (match) {
        state.activeChatId = match.id;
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

  window.sapphireAiResetOnLogout = function sapphireAiResetOnLogout() {
    stopGeneration();
    if (slowWaitTimer) { clearTimeout(slowWaitTimer); slowWaitTimer = null; }
    state.waitingSlow = false;
    state.streamingText = '';
    state.streamingTokens = 0;
    state.quota = null;
    state.limits = null;
    state.chats = [];
    state.activeChatId = null;
    state.pendingChatId = null;
    state.configured = true;
    state.needsSql = false;
    state.uidLoaded = null;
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
