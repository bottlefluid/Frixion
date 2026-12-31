// The birthday present: a window that opens by itself on August 22, 2027, once for each time Frixion is opened, as long as the
// present is still wrapped. season-pass.js loads this file (and event-7.css) once the server says that the birthday is on; the
// event's page (event-7-view.js) opens the same window from its button. What's inside is the server's part (frixion-birthday.js).
import { rnd, r1, BERRY, CREAM, BLUE, SUN, MINT, balloon, confetti } from './season-art-10.js?v=1';

let F = null, win = null, shown = false, busy = false;
const mine = () => { const s = F && F.state(), b = s && s.birthday; return b && b.present; };
const still = () => { try { return fxStill(); } catch (e) { return false; } };
const BOW = `<g class="by-bow"><path d="M0-6C-34-52-86-46-78-16-70 8-24 6 0-2z" fill="${CREAM[0]}"/><path d="M0-6C34-52 86-46 78-16 70 8 24 6 0-2z" fill="${CREAM[0]}"/><path d="M-10-12C-30-34-58-34-60-18M10-12C30-34 58-34 60-18" stroke="${CREAM[2]}" stroke-width="5" fill="none"/><path d="M-6 0L-34 26-22 28-18 36 4 4zM6 0L34 26 22 28 18 36-4 4z" fill="${CREAM[1]}"/><path d="M-15-14H15Q19-3 13 6H-13Q-19-3-15-14z" fill="${CREAM[1]}"/><path d="M-9-13H6Q8-4 5 5H-9Q-14-4-9-13z" fill="${CREAM[0]}"/></g>`;
// the present: 0 0 is the middle of its foot, 200 wide. The lid is a part of its own
export const presentArt = cls => `<svg class="by-pre ${cls || ''}" viewBox="-190 -232 380 262" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cy="4" rx="124" ry="14" fill="#000" opacity=".28"/><g class="by-rays"><path d="${Array.from({ length: 14 }, (_, k) => { const a = -Math.PI + (k + .5) * Math.PI / 14; return `M0-112L${r1(Math.cos(a - .06) * 210)} ${r1(-112 + Math.sin(a - .06) * 210)}L${r1(Math.cos(a + .06) * 210)} ${r1(-112 + Math.sin(a + .06) * 210)}z`; }).join('')}" fill="${SUN[0]}" opacity=".5"/></g>
  <g class="by-lift">${balloon(-134, -120, 1.2, SUN, -8)}${balloon(-158, -86, 1, BERRY, -12)}${balloon(140, -112, 1.2, MINT, 8)}</g><g class="by-box"><path d="M-92-112H92V0H-92z" fill="${BLUE[0]}"/><path d="M46-112H92V0H46z" fill="${BLUE[1]}"/><path d="M-92-112H92V-100H-92z" fill="#1f2b80" opacity=".4"/><path d="${(() => { const R = rnd(9); let d = ''; for (let k = 0; k < 26; k++) d += `M${r1(-82 + R() * 164)} ${r1(-90 + R() * 80)}h.1`; return d; })()}" stroke="#fff" stroke-width="6" opacity=".35"/><path d="M-19-112H19V0H-19z" fill="${CREAM[0]}"/><path d="M9-112H19V0H9z" fill="${CREAM[1]}"/></g>
  <g class="by-lid"><path d="M-104-150H104V-110H-104z" fill="${BLUE[3] || BLUE[0]}"/><path d="M-104-150H104V-110H-104z" fill="${BLUE[0]}" opacity=".5"/><path d="M58-150H104V-110H58z" fill="${BLUE[1]}" opacity=".55"/><path d="M-21-150H21V-110H-21z" fill="${CREAM[0]}"/><path d="M10-150H21V-110H10z" fill="${CREAM[1]}"/><g transform="translate(0 -150)">${BOW}</g></g></svg>`;
const paper = () => `<svg class="by-paper" viewBox="0 0 480 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g>${confetti(12, 46, 0, 0, 480, 420, 1.5)}</g><g>${confetti(31, 46, 0, 0, 480, 420, 1.5)}</g></svg>`;
const shut = '<button type="button" class="by-x" data-by-act="close" aria-label="Close"><svg viewBox="4 4 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';

// opened: what was in it. K: season-view.js's tools (names and pictures of items)
async function open() {
  if (win && !win.classList.contains('hidden')) return;
  const p = mine(); if (!p || p.opened || !p.yours) return;
  shown = true;
  if (!win) {
    win = document.createElement('div'); win.id = 'birthday-modal'; win.className = 'modal-overlay hidden'; document.body.appendChild(win);
    win.addEventListener('click', e => {
      const b = e.target.closest('[data-by-act]'), act = b && b.dataset.byAct;
      if (e.target === win || act === 'close') { if (!busy) closeModal(win.id); }
      else if (act === 'open') unwrap(b);
      else if (act === 'year') { closeModal(win.id); goHomePage('shop'); switchShopTab('holiday', document.querySelector('.shop-tab[data-shop-tab="holiday"]')); }
    });
  }
  win.innerHTML = `<div class="modal-box by-win" role="dialog" aria-modal="true" aria-label="Your birthday present">${shut}<div class="by-stage">${presentArt('')}</div>
    <h2>Frixion is 1 year old</h2><p>This present is for everyone who is here on August 22. You can open it until the event ends.</p><div class="by-btns"><button type="button" class="by-go" data-by-act="open">Open it</button><button type="button" class="by-later" data-by-act="close">Later</button></div></div>`;
  openModal(win.id);
}
async function unwrap(btn) {
  if (busy) return;
  busy = true; btn.disabled = true;
  const box = win.querySelector('.by-win'), pre = win.querySelector('.by-pre'), t0 = performance.now();
  pre.classList.add('is-shake');
  try {
    const [j, v] = await Promise.all([F.call('present'), F.view()]), K = v.KIT, g = j.present;
    K.markOwned(g.items);
    const rest = 700 - (performance.now() - t0); if (rest > 0 && !still()) await new Promise(r => setTimeout(r, rest));
    pre.classList.remove('is-shake'); box.classList.add('is-open'); box.querySelector('.by-stage').insertAdjacentHTML('beforeend', paper());
    const tiles = [...g.items.map(i => { const it = K.itemOf(i); return [K.tileArt({ t: 'item', ...i }), it ? it.name : '', `Limited ${K.kindOf(i.cat)}`]; }), [K.rewardArt({ t: 'orbs', n: g.orbs }, 56), `${g.orbs.toLocaleString()} Orbs`, 'August 22']];
    if (!still()) await new Promise(r => setTimeout(r, 550));
    box.querySelector('h2').textContent = 'Happy Birthday'; box.querySelector('p').textContent = 'The badge and the title are in your Inventory. They can\'t be got any other way.';
    box.querySelector('p').insertAdjacentHTML('afterend', `<div class="by-got">${tiles.map(([art, name, what], k) => `<div class="by-t" style="--d:${k * .14}s"><span class="by-t-a">${art}</span><b>${esc(name)}</b><span>${esc(what)}</span></div>`).join('')}</div>`);
    box.querySelector('.by-btns').innerHTML = '<button type="button" class="by-go" data-by-act="year">See the first year</button><button type="button" class="by-later" data-by-act="close">Close</button>';
    const f = box.querySelector('.by-go'); if (f) f.focus({ preventScroll: true });
  } catch (e) {
    pre.classList.remove('is-shake'); btn.disabled = false;
    toast((e && e.status && e.message) || 'That didn\'t work. Check your connection and try again.', 'error');
    if (e && e.status === 409) closeModal(win.id);
  } finally { busy = false; }
}
export const openPresent = open;

// Nobody is in a game, a call or another window, nothing half written stands anywhere, and no message is just being shown (on phones
// those stand where the window's buttons are)
function free() {
  try {
    if (window.frxPhone || document.body.classList.contains('keyboard-open') || currentGameId || game3dOpen() || ssLocalStream || ssWatchingUid || (window.FxVoice && FxVoice.busy())) return false;
    if (document.querySelector('.modal-overlay:not(.hidden), .sv-over, #toast-stack > *') || ['casino', 'customize'].includes(currentView)) return false;
    return ![...document.querySelectorAll('textarea, input[type="text"]')].some(t => t.offsetParent && t.value.trim());
  } catch (e) { return false; }
}
export function start(season) {
  F = season;
  const look = () => { const p = mine(); if (!shown && p && p.yours && p.today && !p.opened && !document.hidden && free()) open(); };
  F.onTick(look); look();
}
