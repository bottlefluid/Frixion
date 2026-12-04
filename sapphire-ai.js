// ============================================================
// SAPPHIRE AI — FRIXION AI ASSISTANT MODAL (v4.81)
// Exposes openSapphireAI, sapphireAiResetOnLogout, sapphireAiProfileChanged
// on window for script.js. Uses /api/admin/ai via orbsCall().
// ============================================================
(function () {
'use strict';

const $ = id => document.getElementById(id);
const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));

const STARTERS = [
  'Explain quantum tunneling simply',
  'Help me debug a JavaScript function',
  'Give me a clever riddle',
];

const state = {
  loaded: false,
  loading: false,
  sending: false,
  configured: true,
  needsSql: false,
  quota: null,
  chats: [],
  activeChatId: null,
  pendingPrompt: null,
  sidebarOpen: false,
};

let wired = false;

function sapphireAvatarSrc() {
  return typeof SAPPHIRE_AVATAR_URL === 'string' && SAPPHIRE_AVATAR_URL ? SAPPHIRE_AVATAR_URL : 'default-avatar.png';
}

function fmtNum(n) {
  return Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US');
}

function renderAiMarkdown(rawText) {
  const clean = String(rawText == null ? '' : rawText).replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  const codeBlocks = [];
  const withCodePlaceholders = clean.replace(/```([a-zA-Z0-9_+-]*)[ \t]*\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const label = lang ? e(lang) : 'code';
    const trimmed = String(code || '').replace(/\n$/, '');
    codeBlocks.push(
      `<div class="sai-code"><div class="sai-code-head"><span>${label}</span><button type="button" class="sai-copy-btn">Copy</button></div><pre><code>${e(trimmed)}</code></pre></div>`
    );
    return `\n\u0000CB_${idx}\u0000\n`;
  });

  const inlineCodes = [];
  const escaped = e(withCodePlaceholders).replace(/`([^`\n]+)`/g, (_, inner) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code>${inner}</code>`);
    return `\u0000IC_${idx}\u0000`;
  });

  const inlineFormat = s => s
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

  const lines = escaped.split('\n');
  const out = [];
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  for (const line of lines) {
    const cbMatch = /^\s*\u0000CB_(\d+)\u0000\s*$/.exec(line);
    if (cbMatch) {
      closeLists();
      out.push(codeBlocks[Number(cbMatch[1])] || '');
      continue;
    }
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      closeLists();
      const tag = hMatch[1].length === 1 ? 'h3' : 'h4';
      out.push(`<${tag}>${inlineFormat(hMatch[2])}</${tag}>`);
      continue;
    }
    const ulMatch = /^\s*[-*]\s+(.+)$/.exec(line);
    if (ulMatch) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${inlineFormat(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = /^\s*\d+\.\s+(.+)$/.exec(line);
    if (olMatch) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li>${inlineFormat(olMatch[1])}</li>`);
      continue;
    }
    closeLists();
    if (!line.trim()) {
      out.push('<div class="sai-gap"></div>');
    } else {
      out.push(`<p>${inlineFormat(line)}</p>`);
    }
  }
  closeLists();

  return out.join('').replace(/\u0000IC_(\d+)\u0000/g, (_, idx) => inlineCodes[Number(idx)] || '');
}

function activeChat() {
  if (!state.activeChatId) return null;
  return state.chats.find(c => c && c.id === state.activeChatId) || null;
}

function setSidebarOpen(open) {
  state.sidebarOpen = !!open;
  const sb = $('sai-sidebar'), bd = $('sai-backdrop');
  if (sb) sb.classList.toggle('open', state.sidebarOpen);
  if (bd) bd.classList.toggle('hidden', !state.sidebarOpen);
}

function syncAvatars() {
  const src = sapphireAvatarSrc();
  const a1 = $('sai-brand-avatar'), a2 = $('sai-head-avatar');
  if (a1 && a1.getAttribute('src') !== src) a1.src = src;
  if (a2 && a2.getAttribute('src') !== src) a2.src = src;
}

function renderQuota() {
  const box = $('sai-quota');
  if (!box) return;
  const q = state.quota;
  if (!q) {
    box.innerHTML = state.loading ? '<span class="sai-q-text">Loading tokens…</span>' : '';
    return;
  }
  if (q.unlimited) {
    box.innerHTML = '<span class="sai-q-pill is-inf">∞ Unlimited tokens</span>';
    return;
  }
  const limit = Math.max(1, Number(q.limit) || 20000);
  const used = Math.max(0, Number(q.used) || 0);
  const left = Math.max(0, Number(q.remaining != null ? q.remaining : (limit - used)));
  const pct = Math.min(100, Math.round((left / limit) * 100));
  const low = left <= Math.floor(limit * 0.1);
  const prem = q.tier === 'premium' ? '<span class="sai-q-badge">5x Premium</span>' : '';
  box.innerHTML = `<div class="sai-q-meta">${prem}<span class="sai-q-text${low ? ' is-low' : ''}">${fmtNum(left)} / ${fmtNum(limit)} left</span><span class="sai-q-reset" title="Resets daily at 00:00 UTC">UTC daily</span></div>
    <div class="sai-q-bar"><div class="sai-q-fill${low ? ' is-low' : ''}" style="width:${pct}%"></div></div>`;
}

function renderBanner() {
  const box = $('sai-banner');
  if (!box) return;
  if (state.needsSql) {
    box.className = 'sai-banner is-warn';
    box.innerHTML = '<span>SapphireAI storage is not initialized yet. Run SQL 018 in Supabase to enable synced chats.</span>';
    return;
  }
  if (!state.configured) {
    box.className = 'sai-banner';
    box.innerHTML = '<span>SapphireAI isn\'t connected to an AI key yet.</span>';
    return;
  }
  const q = state.quota;
  if (q && !q.unlimited && Number(q.remaining) <= 0) {
    box.className = 'sai-banner is-warn';
    if (q.tier === 'premium') {
      box.innerHTML = '<span>You\'ve used all 100,000 SapphireAI tokens for today. Resets at 00:00 UTC.</span>';
    } else {
      box.innerHTML = '<span>Daily token limit reached (20,000 / 20,000). Resets at 00:00 UTC.</span><button type="button" class="btn-primary slim" id="sai-upgrade-btn">Get 5x Tokens (Premium)</button>';
      const upBtn = $('sai-upgrade-btn');
      if (upBtn) {
        upBtn.onclick = () => {
          if (typeof closeModal === 'function') closeModal('sapphire-ai-modal');
          if (typeof openSettings === 'function') openSettings();
          const premNav = document.querySelector('#settings-nav .nav-item[data-pane="pane-premium"]');
          if (premNav) premNav.click();
        };
      }
    }
    return;
  }
  box.className = 'sai-banner hidden';
  box.innerHTML = '';
}

function renderSidebar() {
  const list = $('sai-chat-list');
  const clearBtn = $('sai-clear-btn');
  if (!list) return;
  if (clearBtn) clearBtn.disabled = state.sending || state.chats.length === 0;
  if (!state.chats.length) {
    list.innerHTML = '<div class="sai-empty-side">No saved chats yet.</div>';
    return;
  }
  list.innerHTML = state.chats.map(c => {
    const active = c.id === state.activeChatId ? ' active' : '';
    const count = Array.isArray(c.messages) ? c.messages.length : 0;
    return `<div class="sai-chat-item${active}" data-cid="${e(c.id)}">
      <div class="sai-chat-main">
        <div class="sai-chat-name">${e(c.title || 'New Chat')}</div>
        <div class="sai-chat-sub">${count} msg${count === 1 ? '' : 's'}</div>
      </div>
      <button type="button" class="sai-chat-del" data-del-cid="${e(c.id)}" title="Delete chat" aria-label="Delete chat">×</button>
    </div>`;
  }).join('');

  list.querySelectorAll('.sai-chat-item').forEach(row => {
    row.onclick = ev => {
      if (ev.target && ev.target.closest('.sai-chat-del')) return;
      state.activeChatId = row.dataset.cid;
      setSidebarOpen(false);
      renderAll();
    };
  });
  list.querySelectorAll('.sai-chat-del').forEach(btn => {
    btn.onclick = ev => {
      ev.stopPropagation();
      deleteChat(btn.dataset.delCid);
    };
  });
}

function renderMessages() {
  const wrap = $('sai-messages');
  const titleEl = $('sai-chat-title');
  if (!wrap) return;
  const chat = activeChat();
  const baseMsgs = chat && Array.isArray(chat.messages) ? [...chat.messages] : [];
  if (state.sending && state.pendingPrompt) {
    baseMsgs.push({ role: 'user', text: state.pendingPrompt, pending: true });
  }
  if (titleEl) titleEl.textContent = chat ? (chat.title || 'New Chat') : 'New Chat';

  if (!baseMsgs.length) {
    wrap.innerHTML = `<div class="sai-welcome">
      <img class="sai-avatar-lg" src="${e(sapphireAvatarSrc())}" alt="Sapphire">
      <h3>Hi, I'm Sapphire</h3>
      <p>Ask FrixionAI anything. Your chats and daily token budget sync across your devices.</p>
      <div class="sai-starters">
        ${STARTERS.map(s => `<button type="button" class="sai-starter" data-prompt="${e(s)}">${e(s)}</button>`).join('')}
      </div>
    </div>`;
    wrap.querySelectorAll('.sai-starter').forEach(btn => {
      btn.onclick = () => sendPrompt(btn.dataset.prompt);
    });
    return;
  }

  const parts = baseMsgs.map(m => {
    if (m.role === 'user') {
      return `<div class="sai-msg is-user"><div class="sai-bubble is-user">${e(m.text).replace(/\n/g, '<br>')}</div></div>`;
    }
    const tok = Number(m.tokens) > 0 ? `<div class="sai-msg-meta">${fmtNum(m.tokens)} tokens</div>` : '';
    return `<div class="sai-msg is-ai">
      <img class="sai-avatar-msg" src="${e(sapphireAvatarSrc())}" alt="Sapphire">
      <div class="sai-msg-col">
        <div class="sai-bubble is-ai">${renderAiMarkdown(m.text)}</div>
        ${tok}
      </div>
    </div>`;
  });

  if (state.sending) {
    parts.push(`<div class="sai-msg is-ai is-thinking">
      <img class="sai-avatar-msg" src="${e(sapphireAvatarSrc())}" alt="Sapphire">
      <div class="sai-msg-col">
        <div class="sai-bubble is-ai sai-thinking-bubble"><span class="sai-dots"><span></span><span></span><span></span></span> Sapphire is thinking...</div>
      </div>
    </div>`);
  }

  wrap.innerHTML = parts.join('');
  wrap.querySelectorAll('.sai-copy-btn').forEach(btn => {
    btn.onclick = async () => {
      const codeEl = btn.closest('.sai-code') && btn.closest('.sai-code').querySelector('code');
      const txt = codeEl ? codeEl.textContent : '';
      try {
        await navigator.clipboard.writeText(txt);
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
      } catch (_) {
        if (typeof toast === 'function') toast('Could not copy code.', 'error');
      }
    };
  });
  wrap.scrollTop = wrap.scrollHeight;
}

function updateComposer() {
  const input = $('sai-input'), sendBtn = $('sai-send-btn'), countEl = $('sai-char-count');
  if (!input) return;
  input.disabled = state.sending;
  if (sendBtn) sendBtn.disabled = state.sending || !input.value.trim();
  if (countEl) countEl.textContent = `${fmtNum(input.value.length)} / 4,000`;
  input.style.height = 'auto';
  input.style.height = Math.min(130, Math.max(38, input.scrollHeight)) + 'px';
}

function renderAll() {
  syncAvatars();
  renderQuota();
  renderBanner();
  renderSidebar();
  renderMessages();
  updateComposer();
}

async function loadAiStatus(quiet = false) {
  if (!myUid) return;
  state.loading = true;
  renderQuota();
  try {
    const r = await orbsCall('ai', { action: 'status' });
    state.loaded = true;
    state.configured = r.configured !== false;
    state.needsSql = !!r.needsSql;
    state.quota = r.quota || null;
    state.chats = Array.isArray(r.chats) ? r.chats : [];
    if (state.activeChatId && !state.chats.some(c => c.id === state.activeChatId)) state.activeChatId = null;
    renderAll();
  } catch (err) {
    if (!quiet && typeof toast === 'function') toast(err.message || 'Could not load SapphireAI.', 'error');
  } finally {
    state.loading = false;
    renderQuota();
  }
}

async function sendPrompt(rawText) {
  if (state.sending) return;
  const input = $('sai-input');
  const prompt = String(rawText != null ? rawText : (input ? input.value : '')).trim();
  if (!prompt) return;
  if (prompt.length > 4000) {
    if (typeof toast === 'function') toast('Prompts can be at most 4,000 characters.', 'error');
    return;
  }

  state.sending = true;
  state.pendingPrompt = prompt;
  if (input && rawText == null) input.value = '';
  setSidebarOpen(false);
  renderAll();

  try {
    const r = await orbsCall('ai', { action: 'send', chatId: state.activeChatId, prompt });
    state.pendingPrompt = null;
    state.sending = false;
    state.loaded = true;
    state.configured = r.configured !== false;
    state.needsSql = false;
    if (r.quota) state.quota = r.quota;
    if (Array.isArray(r.chats)) state.chats = r.chats;
    if (r.chatId) state.activeChatId = r.chatId;
    renderAll();

    if (typeof eggFindOnce === 'function') {
      eggFindOnce('sapphirehi');
      if (/\b(meaning of frixion|who made frixion)\b/i.test(prompt)) eggFindOnce('sapphirelore');
      if (state.chats.length >= 3) eggFindOnce('sapphirechats');
    }
  } catch (err) {
    const failedPrompt = state.pendingPrompt;
    state.pendingPrompt = null;
    state.sending = false;
    if (input && !input.value && failedPrompt) input.value = failedPrompt;
    if (err && err.quota) state.quota = err.quota;
    if (err && err.configured !== undefined) state.configured = !!err.configured;
    renderAll();
    if (typeof toast === 'function') toast((err && err.message) || 'Sapphire could not reply right now.', 'error');
  }
}

async function deleteChat(chatId) {
  if (!chatId || state.sending) return;
  try {
    const r = await orbsCall('ai', { action: 'delete_chat', chatId });
    state.chats = Array.isArray(r.chats) ? r.chats : state.chats.filter(c => c.id !== chatId);
    if (state.activeChatId === chatId) state.activeChatId = null;
    renderAll();
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Could not delete chat.', 'error');
  }
}

function clearAllChats() {
  if (state.sending || !state.chats.length) return;
  const runClear = async () => {
    try {
      const r = await orbsCall('ai', { action: 'clear_chats' });
      state.chats = Array.isArray(r.chats) ? r.chats : [];
      state.activeChatId = null;
      setSidebarOpen(false);
      renderAll();
      if (typeof toast === 'function') toast('Cleared SapphireAI chats.');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Could not clear chats.', 'error');
    }
  };
  if (typeof confirmAction === 'function') {
    confirmAction({ title: 'Clear All Chats', body: 'Delete all saved SapphireAI conversations?', confirmLabel: 'Clear All', onConfirm: runClear });
  } else {
    runClear();
  }
}

function wireOnce() {
  if (wired) return;
  wired = true;
  const newBtn = $('sai-new-btn');
  const clearBtn = $('sai-clear-btn');
  const menuBtn = $('sai-menu-btn');
  const backdrop = $('sai-backdrop');
  const sendBtn = $('sai-send-btn');
  const input = $('sai-input');
  const modal = $('sapphire-ai-modal');

  if (newBtn) newBtn.onclick = () => { if (!state.sending) { state.activeChatId = null; setSidebarOpen(false); renderAll(); if (input) input.focus(); } };
  if (clearBtn) clearBtn.onclick = clearAllChats;
  if (menuBtn) menuBtn.onclick = () => setSidebarOpen(!state.sidebarOpen);
  if (backdrop) backdrop.onclick = () => setSidebarOpen(false);
  if (sendBtn) sendBtn.onclick = () => sendPrompt();
  if (input) {
    input.addEventListener('input', updateComposer);
    input.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        sendPrompt();
      }
    });
  }
  if (modal) {
    modal.addEventListener('click', ev => {
      if (ev.target === modal && typeof closeModal === 'function') closeModal('sapphire-ai-modal');
    });
  }
}

async function openSapphireAI() {
  wireOnce();
  setSidebarOpen(false);
  if (typeof openModal === 'function') openModal('sapphire-ai-modal');
  renderAll();
  await loadAiStatus(false);
  const input = $('sai-input');
  if (input && typeof isMobile === 'function' && !isMobile()) input.focus();
}

function sapphireAiResetOnLogout() {
  state.loaded = false;
  state.loading = false;
  state.sending = false;
  state.configured = true;
  state.needsSql = false;
  state.quota = null;
  state.chats = [];
  state.activeChatId = null;
  state.pendingPrompt = null;
  setSidebarOpen(false);
  if (typeof closeModal === 'function' && $('sapphire-ai-modal') && !$('sapphire-ai-modal').classList.contains('hidden')) {
    closeModal('sapphire-ai-modal');
  }
}

function sapphireAiProfileChanged() {
  const modal = $('sapphire-ai-modal');
  if (modal && !modal.classList.contains('hidden') && !state.sending) loadAiStatus(true);
}

window.openSapphireAI = openSapphireAI;
window.sapphireAiResetOnLogout = sapphireAiResetOnLogout;
window.sapphireAiProfileChanged = sapphireAiProfileChanged;
})();
