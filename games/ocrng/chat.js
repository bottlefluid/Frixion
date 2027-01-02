// The chat of Frixion's 3D games (Overcontrol RNG and Slapfall have the same one), like Roblox's. Press / (or tap the
// chat button) to type, Enter to send. Nothing is saved: a message lives in the Realtime Database for 20 seconds so
// everyone in the game sees it, then it deletes itself (and anything left behind is removed when its sender disconnects).
// The games also post their own news here: biomes starting, the Jester, rare rolls, tournaments, unlocked gloves.
import { lately } from './lately.js';
const NAME_COLORS = ['#fd2943', '#01a2ff', '#02b857', '#a75ea6', '#f0841c', '#ebc71e', '#e8b0d7', '#d7c59a'];
const nameColor = name => { let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return NAME_COLORS[h % NAME_COLORS.length]; };

// Its look (chat.css) and its font, asked for as soon as a game loads, so the chat never shows without them.
(() => {
  const add = (id, href) => { if (document.getElementById(id)) return; const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };
  add('oc-chat-css', new URL('./chat.css?v=1', import.meta.url).href);
  add('ocrng-font', 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&display=swap');
})();

// path: where the messages go (each game has its own). touch: a phone, so the words don't name keys.
// welcome, help: the first line, and what /help says.
export function createChat({ host, rtdb, uid, name, onMessage, onCommand, path = 'ocrng/chat', touch = false, welcome = '', help = '' }) {
  const box = document.createElement('div');
  box.className = 'oc-chat idle';
  // two tabs like a Roblox chat window: General (players and the game) and Server (who found what, everywhere)
  box.innerHTML = '<div class="oc-chat-tabs"><button type="button" data-ch="general" class="on">General</button><button type="button" data-ch="server">Server<i class="oc-chat-new hidden"></i></button></div>'
    + '<div class="oc-chat-log" data-ch="general"></div><div class="oc-chat-log hidden" data-ch="server"></div>'
    + '<form class="oc-chat-bar"><input class="oc-chat-input" maxlength="150" autocomplete="off" spellcheck="false" aria-label="Chat" enterkeyhint="send" placeholder="' + (touch ? 'Tap here to chat' : 'To chat click here or press &quot;/&quot; key') + '"></form>';
  host.appendChild(box);
  const logs = { general: box.querySelector('[data-ch="general"].oc-chat-log'), server: box.querySelector('[data-ch="server"].oc-chat-log') };
  const log = logs.general, form = box.querySelector('form'), input = box.querySelector('input');
  let tab = 'general';
  const show = ch => {
    tab = ch;
    box.querySelectorAll('.oc-chat-tabs button').forEach(b => b.classList.toggle('on', b.dataset.ch === ch));
    for (const [k, el] of Object.entries(logs)) el.classList.toggle('hidden', k !== ch);
    if (ch === 'server') box.querySelector('.oc-chat-new').classList.add('hidden');
    logs[ch].scrollTop = logs[ch].scrollHeight;
  };
  box.querySelectorAll('.oc-chat-tabs button').forEach(b => b.addEventListener('click', () => { show(b.dataset.ch); wake(); }));
  const ref = rtdb ? rtdb.ref(path) : null;
  const joinedAt = Date.now();
  let lastSent = 0, idleTimer = 0, off = null, offset = 0, last = Promise.resolve();
  // Who wrote it: the name of their account, not the one in the message, which can say anything.
  const people = new Map();
  function whoIs(id, said) {
    const api = window.FrixionGameAPI;
    if (id === uid) return { name, staff: true };   // (yours went through the word filter already)
    if (!api || !api.personOf) return { name: said };
    if (!people.has(id)) {
      const p = Promise.race([api.personOf(id), new Promise(r => setTimeout(r, 3000))]).catch(() => null).then(v => { if (!v) people.delete(id); return v || { name: id }; });
      people.set(id, p);
    }
    return people.get(id);
  }
  const isStaff = () => { const g = window.FrixionGameAPI; return !!(g && g.rank && g.rank() >= 1); };   // (staff may write as fast as they like: the user, 2027-01-01)
  const again = {};   // the last line of each kind of news that can repeat (the mountain bell)

  function wake() {
    box.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (document.activeElement !== input) box.classList.add('idle'); }, 12000);
  }
  function line(html, cls = '', ch = 'general') {
    const to = logs[ch] || log, el = document.createElement('div');
    el.className = 'oc-chat-line ' + cls;
    el.innerHTML = html;
    to.appendChild(el);
    while (to.children.length > 60) to.firstChild.remove();
    to.scrollTop = to.scrollHeight;
    if (ch !== tab && ch === 'server') box.querySelector('.oc-chat-new').classList.remove('hidden');
    wake();
    return el;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  if (ref) {
    const add = s => {
      const m = s.val();
      if (!m || typeof m.text !== 'string' || !m.text || (m.t || 0) - offset < joinedAt - 1500) return;
      last = last.then(() => whoIs(String(m.uid), String(m.name))).then(p => {
        if (!off) return;   // (closed since)
        const text = p.staff || typeof window.applyMessageFilter !== 'function' ? m.text : window.applyMessageFilter(m.text);
        line(`<b style="color:${nameColor(p.name)}">[${esc(p.name)}]:</b> <span>${esc(text)}</span>`);
        if (onMessage) onMessage(m.uid, p.name, text);
      }).catch(e => console.error(e));
    };
    // the database's clock: on a computer whose own is off, every message looked old
    const clock = rtdb.ref('.info/serverTimeOffset'), tick = s => { offset = s.val() || 0; };
    clock.on('value', tick);
    const stop = lately(rtdb, ref, add);
    off = () => { clock.off('value', tick); stop(); off = null; };
  }

  form.addEventListener('submit', e => { e.preventDefault(); post(input.value); });
  // One message, typed here or by HELLDIVE (script.js). false: it didn't go out
  function post(said) {
    let text = String(said).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 150);
    // Every message closes the line, like Roblox's chat (the user, 2026-12-29): the keys play again, and / opens it for the next one
    const done = () => { input.value = ''; input.blur(); };
    if (!text) { done(); return false; }
    // a command if it is one; anything else that starts with / is just said, slash and all
    if (text.startsWith('/')) {
      const [cmd, ...args] = text.slice(1).split(' '), what = cmd.toLowerCase();
      done();
      if (what === 'help' && help) { api.system(help, '#bdbdbd'); return true; }
      if (what === 'clear') { log.innerHTML = ''; return true; }
      if (cmd && onCommand && onCommand(what, args)) return true;
    }
    if (Date.now() - lastSent < 900 && !isStaff()) { api.system('You are sending messages too fast.', '#ff8a80'); return false; }
    lastSent = Date.now();
    done();
    // same word filter as the main chat (script.js; Owner and Co-Owner are exempt)
    if (typeof window.applyMessageFilter === 'function') text = window.applyMessageFilter(text).slice(0, 150);
    if (!ref) { line(`<b style="color:${nameColor(name)}">[${esc(name)}]:</b> <span>${esc(text)}</span>`); if (onMessage) onMessage(uid, name, text); return true; }
    const r = ref.push({ uid, name, text, t: Date.now() + offset }, err => { if (err) api.system('Your message could not be sent.', '#ff8a80'); });
    r.onDisconnect().remove();
    setTimeout(() => { r.remove().catch(() => {}); r.onDisconnect().cancel(); }, 20000);
    return true;
  }
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; input.blur(); } e.stopPropagation(); });
  input.addEventListener('focus', () => { box.classList.add('typing'); if (tab !== 'general') show('general'); wake(); });
  input.addEventListener('blur', () => { box.classList.remove('typing'); wake(); });

  const api = {
    el: box,
    // a line from the game itself, like "[Server]: Starfall has begun". With a key, the same news again within a minute
    // counts up on its line ("x7") instead of filling the chat.
    system(text, color = '#ffffff', ch = 'general', key = '') {
      const was = key && again[key], t = Date.now();
      if (was && was.el.isConnected && was.text === text && t - was.t < 60000) { was.t = t; was.el.firstChild.textContent = `${text} (x${++was.n})`; return; }
      const el = line(`<span style="color:${color}">${esc(text)}</span>`, 'sys', ch);
      if (key) again[key] = { el, text, t, n: 1 };
    },
    send: text => post(text),
    focus() { wake(); input.focus(); },   // (awake first: on a phone the line isn't there while the chat rests)
    get typing() { return document.activeElement === input; },
    destroy() { if (off) off(); clearTimeout(idleTimer); box.remove(); if (window.FxGameChat === api) delete window.FxGameChat; },
  };
  window.FxGameChat = api;   // (HELLDIVE writes into it)
  if (welcome) api.system(welcome, '#bdbdbd');
  return api;
}
