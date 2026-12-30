// The Easter Event all over Frixion: five painted eggs are hidden each day. season-pass.js loads this file (and event-5.css)
// once the server says the event is on. The server picks the five places and gives each a code (frixion-season.js, spotKey);
// here is where on the page such a place is. An egg looks out from behind a card or a row, a click collects it.
import { hash32, rng } from './holiday-data.js?v=4';
import { egg, DESIGNS } from './season-art-5.js?v=1';

// place -> [the list it hides in, a part that has to be there as well]. In a list whose parts don't lie under each other
// (side) the egg sits at the lower edge instead.
const shop = t => ['#shop-pane-' + t], set = t => ['#pane-' + t], bank = t => ['#bank-tab-body', `.bank-tab.on[data-btab="${t}"]`];
const SPOTS = {
  friends: ['#friends-view .mp-body'], games: ['#quests-view .mp-body'], customize: ['#customize-view', '', true],
  featured: shop('featured'), bundles: shop('bundles'), themes: shop('themes'), favorites: shop('favorites'), delivery: shop('delivery'), pings: shop('pings'), music: shop('music'), fonts: shop('fonts'),
  banners: shop('banners'), masks: shop('masks'), titles: shop('titles'), badges: shop('badges'), nameplates: shop('nameplates'),
  cards: bank('cards'), makecard: bank('create'), gubby: bank('gubby'),
  inventory: set('inventory'), privacy: set('privacy'), sounds: set('notifications'), voice: set('voice'), updates: set('updates'), plugins: set('plugins'), easy: set('accessibility'),
};
const svgEgg = (kind, id) => `<svg viewBox="-33 -43 66 86" aria-hidden="true">${egg(id, 0, 0, 41, DESIGNS[kind] || DESIGNS[0])}</svg>`;

let F = null, day = '', me = '', places = [], busy = '', count = 0;
const here = new Map();        // place -> its egg on the page

// Which of the places have an egg for you today: the server's codes name none, so each place's own code is worked out
function plan() {
  const s = F.state(), h = s && s.box && s.box.kind === 'egg' && s.box.earning ? s.box.hunt : null, today = new Date(F.now()).toISOString().slice(0, 10), name = typeof myUid === 'string' ? myUid : '';
  if (!h || !name) { places = []; return; }
  if (today !== day || name !== me) { clear(); day = today; me = name; }
  places = Object.keys(SPOTS).map(id => { const key = hash32(`egg|${name}|${today}|${id}`).toString(36); return { id, key, spot: h.today.find(t => t.key === key) }; }).filter(p => p.spot);
}
function clear() { here.forEach(el => el.remove()); here.clear(); }

const shown = el => !!el && el.isConnected && el.offsetParent !== null && el.clientWidth > 0;
function keep() {
  if (!F) return;
  plan();
  for (const [id, el] of here) if (!el.isConnected || !places.some(p => p.id === id && !p.spot.found)) { if (!el.classList.contains('is-found')) el.remove(); here.delete(id); }
  for (const p of places) {
    if (p.spot.found || here.has(p.id)) continue;
    const [sel, also, side] = SPOTS[p.id], box = document.querySelector(sel);
    if (!shown(box) || (also && !document.querySelector(also))) continue;
    put(p, box, side);
  }
}
function put(p, box, side) {
  const R = rng(hash32('place|' + p.key)), nest = document.createElement('div');
  // between two parts of the list, near its start; or after all of it
  const top = box.getBoundingClientRect().top - box.scrollTop, parts = [...box.children].filter((c, i) => i && c.offsetHeight > 13 && c.offsetWidth > 60 && c.getBoundingClientRect().top - top > 46 && getComputedStyle(c).position !== 'absolute'), at = side || !parts.length ? null : parts[Math.floor(R() * Math.min(parts.length, 5))];
  nest.className = 'fx-egg-nest' + (side ? ' is-side' : at ? '' : ' is-end');
  nest.innerHTML = `<button type="button" class="fx-egg" style="left:${(10 + R() * 78).toFixed(1)}%;--t:${(R() * 24 - 12).toFixed(0)}deg;--d:-${(R() * 9).toFixed(1)}s" aria-label="Painted egg"><span>${svgEgg(p.spot.kind, 'fxe' + (++count))}</span></button>`;
  nest.firstChild.onclick = e => { e.stopPropagation(); find(p, nest); };
  if (at) box.insertBefore(nest, at); else box.appendChild(nest);
  here.set(p.id, nest);
}
async function find(p, nest) {
  if (busy) return;
  busy = p.key; nest.classList.add('is-found');
  try {
    const j = await F.call('find', { key: p.key });
    card(j.found);
    setTimeout(() => nest.remove(), 700);
  } catch (e) {
    nest.classList.remove('is-found');
    if (typeof toast === 'function') toast(e.message, 'error');
    if (e.status) F.load();
  } finally { busy = ''; }
}

// What you found: the egg, its name, and how many of today's are left
function card(f) {
  const s = F.state(), hunt = (s && s.box && s.box.hunt) || { today: [], kinds: [] }, left = hunt.today.filter(t => !t.found).length, el = document.createElement('div');
  document.querySelectorAll('.fx-egg-card').forEach(x => x.remove());
  el.className = 'fx-egg-card'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="fx-egg-pic">${svgEgg(f.kind, 'fxc')}</div><div><b></b><span></span></div>`;
  el.querySelector('b').textContent = f.name;
  el.querySelector('span').textContent = left ? `${f.fresh ? `New, ${f.have} of ${hunt.kinds.length || 24} collected. ` : ''}${left} more hidden today.` : 'All of today\'s eggs found. You got 1 more.';
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('is-out'), 3800);
  setTimeout(() => el.remove(), 4200);
}

export function start(season) {
  if (F) return;
  F = season;
  setInterval(() => { if (!document.hidden) keep(); }, 700);
  keep();
}
