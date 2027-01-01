// November's Seasonal Pass (Greedy Noob's House): the drawings of its page and the Haggling, loaded by season-view.js only once the
// server says that November's pass is on. The colours are in season-noob.css.
import { n, r1, GRN, BLUE, RED, GOLD, STEEL, WOODY, INK, block, word, coin, bars, crown, noob, box, thing, pack, house, hoard, HOARD, tree, cloud, home, truck } from './season-art-13.js?v=1';
const sec = v => Math.round(v * 100) / 100 + 's', stack = (list, y, s) => pack(list, y, s).map(([k, x, Y, a]) => thing(k, x, Y, s, a)).join('');

// ============================================================
// HIS HOUSE, cut open: with every level one more thing falls in, 95 in all. He stands in front of it and gets richer on the way
// (a crown, a chain, dark glasses), and at the last level he sits on top of the roof
// ============================================================
const X = 1098, Y = 306, K = .86, LAST = 95;
let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
const WALLS = [['#e9dcbc', '#fff', '#cfc19c'], ['#c9dff2', '#fff', '#a5c3de'], ['#efd0c4', '#fff', '#d3aa9b'], ['#dcebc0', '#fff', '#b9cf93']], ROOFS = [['#c77563', '', '#ad5e4d'], ['#5d8fc4', '', '#4877a9'], ['#a5886a', '', '#8a6e52'], ['#83ab6a', '', '#698f52']];
const HIM = lv => lv >= 76 ? { face: 'money', crown: 2, chain: 1, arms: [132, 132] } : lv >= 57 ? { face: 'shades', crown: 1, chain: 1, arms: [-44, -44] } : lv >= 38 ? { face: 'grin', crown: 1, chain: 1, arms: [8, 150], look: [2, 0] } : lv >= 19 ? { face: 'grin', crown: 1, arms: [-16, -16], look: [3, 0], hold: `<g transform="translate(0 -36)">${box(62, 38, { mine: true })}</g>` } : { face: 'sly', arms: [-30, -30], look: [3, 0], hold: thing('sack', 0, -36, 1) };
function yard(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level);
  if (now - seen > 600000) { opened = now; from0 = Math.max(0, lv - 12); } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the newest things fall in)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, grow = ago < 6, first = Math.max(from0, lv - 20), gap = 2.6 / Math.max(5, lv - first), pop = j => (grow && j >= first ? ['gn-n', `--a:${sec(.4 + (j - first) * gap)}`] : null);
  const [defs, inside, outside] = hoard('gn', lv, pop), at = `translate(${X} ${Y})scale(${K})`, top = lv >= LAST;
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}" style="--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="gn-y" x2="0" y2="1"><stop stop-color="#2f86d6"/><stop offset=".62" stop-color="#8fd0f8"/><stop offset="1" stop-color="#d9f1ff"/></linearGradient></defs>${defs}
    <path d="M0 0H1600V340H0z" fill="url(#gn-y)"/><circle cx="1500" cy="58" r="30" fill="#fff3b8"/><circle cx="1500" cy="58" r="24" fill="#ffd94a"/>
    <g class="gn-c">${cloud(760, 78, 1.100)}${cloud(1420, 112, .9)}${cloud(300, 92, 1.200)}</g><g class="gn-c is-b">${cloud(980, 52, .75)}${cloud(1590, 150, 1)}${cloud(560, 120, .8)}</g>
    <path d="${n(27, i => `M${i * 60} 300V${[262, 244, 268, 236, 256, 248, 264][i % 7]}h60V300z`)}" fill="#8cc3ea"/>${[[560, 1, 0, 0], [690, .84, 1, 1], [1500, .95, 2, 2], [1592, .86, 3, 3], [430, .9, 3, 2], [300, 1, 1, 0]].map(([x, q, w, r]) => home(x, 300, q, WALLS[w], ROOFS[r])).join('')}${[[622, .8], [756, .9], [1442, .9], [1548, .72], [365, .8], [496, .7]].map(([x, q]) => tree(x, 301, q, ['#8fbf5a', '#a9d274', '#6f9d42'])).join('')}
    <path d="M0 298H1600V322H0z" fill="${GRN[0]}"/><path d="M0 298H1600V301H0z" fill="${GRN[1]}"/><path d="M0 320H1600V324H0z" fill="#dfe6ea"/><path d="M0 324H1600V340H0z" fill="#56616d"/><path d="${n(34, i => `M${10 + i * 48} 333h22`)}" stroke="#dfe6ea" stroke-width="2"/>
    ${lv >= 10 ? '' : thing('sign', X - 190 * K, 306, .8)}<g transform="${at}">${house('gn')}${inside}${outside}</g>
    ${top ? `<g class="gn-t" transform="translate(${X} ${r1(Y - 272 * K)})"><g class="gn-h">${noob(0, 0, .56, { sit: 1, face: 'money', crown: 2, chain: 1, arms: [134, 134] })}</g></g>${n(12, i => `<g class="gn-f" style="--d:-${sec(i * .61)};--x:${r1(X - 210 + i * 38)}px">${coin(0, 0, 6.500, { w: [1, .4, .7][i % 3] })}</g>`)}` : `<g transform="translate(${X + 152} 320)"><g class="gn-h">${noob(0, 0, .7, HIM(lv))}</g></g>`}
    <g class="gn-k"><g class="gn-j">${truck(0, 337, .34, 'gn-w')}</g></g></svg>`;
}

// ---------- the level: one of his coins ----------
const badge = `<svg class="gn-lv" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="52" r="47" fill="${GOLD[3]}"/><circle cx="50" cy="49" r="47" fill="${GOLD[2]}"/><circle cx="50" cy="49" r="43" fill="${GOLD[0]}"/><path d="M14 37A38 38 0 0 1 62 13" stroke="${GOLD[1]}" stroke-width="4.500" stroke-linecap="round" fill="none"/><circle cx="50" cy="49" r="34" fill="#ffd95a"/><path d="M50 15A34 34 0 0 1 50 83 38 38 0 0 0 50 15z" fill="#f2b322"/></svg>`;
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${crown(52, 31, 1.750)}</svg>`;

// ============================================================
// HAGGLING: he stands behind his counter with one of his things. You ask for more Orbs, he says what he thinks of it
// ============================================================
const FACE = { '': ['grin', [-30, -30]], near: ['sly', [-30, 60]], no: ['flat', [-42, -42]], angry: ['angry', [126, 126]], back: ['shock', [24, 130]], deal: ['smile', [-26, 100]], bye: ['angry', [-44, -44]], end: ['angry', [-44, -44]], shut: ['flat', [-44, -44]] };
const scene = m => { const [face, arms] = FACE[m] || FACE['']; return `<svg class="hg-s" viewBox="0 0 640 270" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M-400-90H1040V270H-400z" fill="#8d2f4c"/><path d="${n(33, i => `M${-400 + i * 44}-90h22v360h-22z`)}" fill="#9c3655"/><path d="M-400 184H1040V190H-400z" fill="#5f1c33" opacity=".5"/>
    <path d="M442 150H628V157H442z" fill="${WOODY[0]}"/><path d="M442 150H628V152H442z" fill="${WOODY[1]}"/><path d="M458 157v10M612 157v10" stroke="${WOODY[2]}" stroke-width="4"/>${stack([['trophy', 462], ['bars', 506], ['gems', 556], ['pig', 602]], 150, .92)}
    <g class="hg-n is-${m || 'new'}">${noob(352, 276, 1.720, { face, arms, crown: 1, chain: 1, look: [m === 'angry' || m === 'shut' ? 0 : -3, 0] })}</g>
    <path d="M-400 192H1040V206H-400z" fill="${WOODY[1]}"/><path d="M-400 204H1040V270H-400z" fill="${WOODY[0]}"/><path d="M-400 204H1040V209H-400z" fill="${WOODY[2]}"/><path d="${n(18, i => `M${-390 + i * 80} 218h62v40h-62z`)}" stroke="${WOODY[2]}" stroke-width="3"/><g class="hg-c">${bars(436, 200, .66, 2)}</g></svg>`; };
const says = (d, o) => (d.done !== undefined ? { deal: 'Fine. Take it and go.', bye: 'Then go. That was my last offer.', end: 'Enough. That was my last offer.' }[d.m] || 'We are done here.'
  : d.shut ? 'Come back later.' : { '': `You get ${o} Orbs with it. That is a lot.`, near: `So close. I give you ${o}.`, no: `No. But I give you ${o}.`, angry: `Never! ${o}, and that is a gift.`, back: `Wait, come back. I give you ${o}.` }[d.m]);
const ten = v => Math.round(v / 10) * 10;
function seat(s, K) {
  const own = K.own(), L = s.haggle.deals, lv = s.xp.level, open = L.filter(d => d.done === undefined && d.level <= lv);
  if (!L.some(d => d.n === own.n)) own.n = (open[0] || L.find(d => d.level > lv) || L[L.length - 1]).n;
  const d = { ...L.find(x => x.n === own.n) }; d.shut = d.level > lv; d.m = d.done !== undefined ? (own.end && own.end.n === d.n ? own.end.m : 'done') : d.last || '';
  own.ask = own.ask || {}; if (d.done === undefined) { const a = own.ask[d.n]; d.ask = Math.min(d.max, Math.max(d.offer + 10, a || ten(d.offer * 1.5))); own.ask[d.n] = d.ask; }
  return d;
}
function haggleHTML(s, K) {
  const d = seat(s, K), L = s.haggle.deals, lv = s.xp.level, it = K.itemOf(d.r), closed = d.done !== undefined, orb = z => orbIconSVG(z), N = v => v.toLocaleString(), on = closed && K.wearing(d.r);
  const side = closed ? `<div class="hg-o is-done"><span>You got</span><b>${orb(22)}${N(d.done)}</b></div><p class="hg-m">${d.done >= d.top ? 'He would not have gone any higher.' : `He would have gone up to ${N(d.top)}.`}</p><button type="button" class="sp-btn${on ? ' is-quiet' : ''}" data-sv="wear" data-cat="${K.esc(d.r.cat)}" data-id="${K.esc(d.r.id)}" data-off="${on ? 1 : ''}">${on ? 'Unequip' : 'Equip'}</button>`
    : d.shut ? `<div class="sp-stage-need">${K.LOCK} Opens at level ${d.level}</div>`
      : `<p class="hg-m">${K.esc(d.mood)}</p><div class="hg-w"><div class="hg-o"><span>His offer</span><b>${orb(22)}${N(d.offer)}</b></div><div class="hg-p"><span>His patience</span><div role="img" aria-label="${d.left} of ${d.patience}">${n(d.patience, i => `<i${i < d.left ? ' class="is-on"' : ''}></i>`)}</div></div></div>
        <div class="hg-a"><label for="hg-r">You ask for</label><b>${orb(18)}<output for="hg-r">${N(d.ask)}</output></b></div><div class="hg-r"><button type="button" data-hg="-10" aria-label="10 less">−</button><input type="range" id="hg-r" min="${d.offer + 10}" max="${d.max}" step="10" value="${d.ask}" style="--v:${share(d)}"><button type="button" data-hg="10" aria-label="10 more">+</button></div>
        <button type="button" class="sp-btn" data-hg="ask">Ask for <span>${N(d.ask)}</span></button><div class="hg-b"><button type="button" class="sp-btn is-quiet" data-hg="take">Take ${N(d.offer)}</button>${d.went ? '' : '<button type="button" class="sp-btn is-quiet" data-hg="leave">Go to the door</button>'}</div>${d.went ? '' : '<p class="hg-h">At the door he calls you back with more, or it ends at his offer.</p>'}`;
  const spot = x => { const me = x.n === d.n, st = x.done !== undefined ? 'done' : x.level > lv ? 'shut' : 'open', i = K.itemOf(x.r), name = i ? i.name : 'Limited item'; return `<button type="button" class="hg-i is-${st} is-${K.esc(x.r.cat)}${me ? ' is-on' : ''}" data-hg="go" data-n="${x.n}" aria-pressed="${me}" aria-label="${K.esc(name)}, ${st === 'done' ? `closed for ${x.done} Orbs` : st === 'shut' ? `opens at level ${x.level}` : 'open'}"><span class="hg-t">${K.tileArt(x.r)}</span><span class="hg-l">${st === 'done' ? `${orb(12)}${N(x.done)}` : st === 'shut' ? `Level ${x.level}` : 'Haggle'}</span></button>`; };
  return `<section class="sp-own hg" id="hg" aria-label="Haggling"><div class="sp-own-h"><div><h3>Haggling</h3><p>At every 10th level one of his items is yours. How many Orbs come with it is up to you.</p></div></div>
    <div class="hg-f"><div class="hg-v">${scene(d.shut ? 'shut' : d.m === 'done' ? 'bye' : d.m)}<div class="hg-g is-${K.esc(d.r.cat)}">${K.big(d.r)}</div><p class="hg-y" aria-live="polite">${K.esc(says(d, N(d.offer || 0)))}</p></div>
      <div class="hg-d"><div class="hg-e"><b>${K.esc(it ? it.name : 'Limited item')}</b><span>${K.esc(K.kindOf(d.r.cat))}</span></div>${side}</div></div>
    <div class="hg-q">${L.map(spot).join('')}</div></section>`;
}
const share = d => r1((d.ask - d.offer - 10) / Math.max(1, d.max - d.offer - 10) * 100) + '%';
let run = null;
function wireHaggle(el, s, K) {
  const own = K.own(), cv = el.querySelector('.hg-g canvas[data-fx]'); if (run) run.stop(); run = cv ? K.fx(cv) : null; K.stills(el.querySelector('.hg-q'));
  const redraw = sel => { const now = document.querySelector('.sp-own.hg'), st = K.F.state(); if (!now || !st || !st.haggle) return null; now.insertAdjacentHTML('afterend', haggleHTML(st, K)); const next = now.nextElementSibling; now.remove(); wireHaggle(next, st, K); const f = sel && next.querySelector(sel); if (f) f.focus({ preventScroll: true }); return next; };
  const range = el.querySelector('#hg-r'), put = v => { const d = seat(K.F.state(), K), a = Math.min(d.max, Math.max(d.offer + 10, v)); own.ask[d.n] = a; range.value = a; range.style.setProperty('--v', share({ ...d, ask: a })); el.querySelector('.hg-a output').textContent = el.querySelector('[data-hg="ask"] span').textContent = a.toLocaleString(); };
  if (range) range.addEventListener('input', () => put(Number(range.value)));
  const on = el.querySelector('.hg-i.is-on'), strip = el.querySelector('.hg-q'); strip.scrollLeft = own.left === undefined ? on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2 : own.left; strip.addEventListener('scroll', () => { own.left = strip.scrollLeft; }, { passive: true });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-hg]'); if (!b || own.busy) return; const how = b.dataset.hg;
    if (how === 'go') { own.n = Number(b.dataset.n); own.end = null; redraw('.hg-i.is-on'); return; }
    if (how === '10' || how === '-10') { put(own.ask[own.n] + Number(how)); return; }
    K.once(b, async () => {
      own.busy = true; let j; const at = own.n;
      try { j = await K.call('haggle', { n: at, how, ask: own.ask[at] }); } catch (err) { own.busy = false; redraw(); K.say(err.message, 'error'); K.behind(err); return; }
      own.busy = false; if (j.deal.done !== undefined) own.end = { n: at, m: how === 'take' ? 'deal' : j.deal.m };
      const next = redraw(`[data-hg="${how}"]`); if (next) { next.classList.add('is-hit'); if (j.deal.m === 'deal') next.classList.add('is-sold'); }
      if (j.got) setTimeout(() => K.got(j.got, 'You got'), K.still() ? 0 : 1100);
    });
  });
}

export const LOOK = {
  scene: yard, air: '', badge, ms, extra: (s, K) => (s.haggle ? haggleHTML(s, K) : ''), wire: (el, s, K) => { if (s.haggle) wireHaggle(el, s, K); },
  more: s => (s.haggle && s.haggle.deals.some(d => d.done === undefined && d.level <= s.xp.level) ? { text: 'Haggling', to: '.sp-own.hg' } : null),
};
