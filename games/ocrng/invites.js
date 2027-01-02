// Inviting friends into a 3D game: one list for all of them (the user, 2027-01-01: "Add invites to games where it notifies a friend to
// join you."). Slapfall has its own page for it. A game puts an empty place into its window and hangs the list in there:
//   const inv = createInvites({ api, game, btn, skip, before, say, sfx })
//     api     window.FrixionGameAPI (friends, invite)      game   the id the server knows (functions/_lib/frixion-invite.js)
//     btn     the game's own class for a button            skip   uid => somebody who is with you already and isn't in the list
//     before  uid => a promise: what has to happen first (opening your game for friends)
//   inv.into(place)   puts the list in there. The same list every time, so a search that is being typed stays (inv.hold() before the window is written anew)
//   inv.fresh()       who is here has changed
//   inv.stop()        the game closes
// Its colors come from the game: --inv-line, --inv-soft, --inv-on (a friend who is online), --inv-back (the search field)
const AGAIN = 30000, EVERY = 8000, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `.inv { display: flex; flex-direction: column; gap: 8px; text-align: left; }
.inv-find { width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border: 1px solid var(--inv-line, rgba(255, 255, 255, .18)); border-radius: var(--inv-round, 8px); background: var(--inv-back, rgba(0, 0, 0, .25)); color: inherit; font: inherit; font-size: 15px; outline: none; user-select: text; -webkit-user-select: text; }
.inv-find:focus { border-color: var(--inv-on, #57c25a); } .inv-find::placeholder { color: inherit; opacity: .6; }
.inv-list { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.inv-list li { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 6px 2px; box-sizing: border-box; } .inv-list li + li { border-top: 1px solid var(--inv-line, rgba(255, 255, 255, .12)); }
.inv-face { position: relative; flex-shrink: 0; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background-color: #59616e; background-position: center; background-size: cover; color: #fff; font-size: 17px; font-weight: 700; }
.inv-face::after { content: ''; position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px; border-radius: 50%; background: #8a8f98; box-shadow: 0 0 0 2px rgba(0, 0, 0, .45); } .is-on .inv-face::after { background: var(--inv-on, #57c25a); }
.inv-who { flex: 1; min-width: 0; line-height: 1.25; } .inv-who b { display: block; overflow: hidden; font-size: 16px; text-overflow: ellipsis; white-space: nowrap; } .inv-who span { display: block; overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; color: var(--inv-soft, rgba(255, 255, 255, .66)); }
.inv-list button { flex-shrink: 0; min-width: 88px; } .inv-none { margin: 0; padding: 14px 0; font-size: 15px; color: var(--inv-soft, rgba(255, 255, 255, .66)); }`;
const sent = new Map();   // (who was asked and until when the button says so: the same in every window of a visit)

export function createInvites({ api, game, btn = '', skip = () => false, before, say = () => {}, sfx = () => {} }) {
  if (!document.getElementById('inv-css')) { const s = document.createElement('style'); s.id = 'inv-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'inv'; el.innerHTML = '<input type="search" class="inv-find" placeholder="Search friends" aria-label="Search friends" autocomplete="off" spellcheck="false" maxlength="40"><ul class="inv-list"></ul><p class="inv-none"></p>';
  const [find, ul, none] = el.children; let all = null, was = '', bad = '', busy = '', at = 0, timer = 0, typing = false;
  const key = uid => game + ' ' + uid, isSent = uid => (sent.get(key(uid)) || 0) > Date.now();
  // who is online first. The list stands still while it's open: somebody who comes online moves up the next time
  async function load() { at = Date.now(); try { const l = await api.friends(), old = new Map((all || []).map((f, i) => [f.uid, i])), last = f => (old.has(f.uid) ? old.get(f.uid) : 1e6); all = l.sort((a, b) => (old.size ? last(a) - last(b) : 0) || b.online - a.online || a.name.localeCompare(b.name)); bad = ''; } catch (e) { bad = 'Your friends could not be loaded.'; } draw(); }
  function draw() {
    const q = find.value.trim().toLowerCase(), free = (all || []).filter(f => !skip(f.uid)), l = free.filter(f => !q || f.name.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)); find.hidden = !all || (all.length < 8 && !q);
    const html = l.map(f => { const s = isSent(f.uid); return `<li class="${f.online ? 'is-on' : ''}"><i class="inv-face" style="${f.color ? `background-color:${esc(f.color)};` : ''}">${f.pic ? '' : esc((f.name[0] || '?').toUpperCase())}</i><div class="inv-who"><b>${esc(f.name)}</b><span>${f.doing ? `Playing ${esc(f.doing)}` : f.online ? 'Online' : 'Offline'}</span></div><button type="button" class="${btn}" data-inv="${esc(f.uid)}" aria-label="${s ? 'Invited' : 'Invite'} ${esc(f.name)}"${s || busy ? ' disabled' : ''}>${s ? 'Invited' : busy === f.uid ? 'Inviting' : 'Invite'}</button></li>`; }).join('');
    if (html !== was) { was = html; ul.innerHTML = html; for (const [i, f] of l.entries()) if (f.pic) ul.children[i].firstChild.style.backgroundImage = `url("${String(f.pic).replace(/["\\\n]/g, encodeURIComponent)}")`; }
    const t = !all ? bad || 'Loading your friends' : l.length ? '' : q ? 'Nobody found' : all.length ? 'All your friends are here.' : 'Add friends in Frixion to invite them.'; none.hidden = !t; if (none.textContent !== t) none.textContent = t;
  }
  async function ask(uid) {
    if (busy || isSent(uid)) return; const f = (all || []).find(x => x.uid === uid); busy = uid; draw();
    try { if (before) await before(uid); await api.invite(uid, game); sent.set(key(uid), Date.now() + AGAIN); setTimeout(draw, AGAIN + 50); sfx('good'); say(`${f ? f.name : uid} got your invite.`, 'good'); } catch (e) { sfx('bad'); say((e && e.message) || 'That did not work. Try again.', 'bad'); }
    busy = ''; draw();
  }
  el.addEventListener('click', e => { const b = e.target.closest('[data-inv]'); if (b) { e.stopPropagation(); ask(b.dataset.inv); } }); find.addEventListener('input', draw); for (const n of ['keydown', 'keyup', 'keypress']) find.addEventListener(n, e => { if (e.key !== 'Escape') e.stopPropagation(); });
  return {
    el, hold() { typing = document.activeElement === find; el.remove(); }, fresh: () => { if (all) draw(); },
    into(place) { if (!place || el.parentNode === place) return; place.appendChild(el); if (typing) find.focus(); typing = false; if (!all || Date.now() - at > EVERY) { if (!timer) all = null; load(); } clearInterval(timer); timer = setInterval(() => { if (!el.isConnected) { clearInterval(timer); timer = 0; return; } if (!document.hidden) load(); }, EVERY); setTimeout(() => { if (el.isConnected) load(); }, 1500); },   // (1500: who is online is only known a moment after it's asked for the first time)
    async send(uid) { if (before) await before(uid); await api.invite(uid, game); sent.set(key(uid), Date.now() + AGAIN); draw(); },   // (by name, without the list: HELLDIVE)
    stop() { clearInterval(timer); el.remove(); },
  };
}
