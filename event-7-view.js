// Frixion's 1st birthday in the Shop's event tab: the garden party on top, the present of August 22, and "The First Year": a
// street with one place for each month. You walk along it, read what came out that month (the real Update Log) and answer three
// questions at each place. season-view.js loads this file when the event is on (F.eventView) and hands over its tools (K);
// shop-holiday.js puts hero() and box() on the page. The places are drawn in event-7-street.js, the styles are in event-7.css.
import { rnd, r1, BERRY, CREAM, BLUE, SUN, MINT, SKIN, balloon, bunting, lamps, gift, hat, person, bubble, cupcake, cherry, strawberry, cake, one, slice } from './season-art-10.js?v=1';
import { placeSvg, SKY, GROUND } from './event-7-street.js?v=1';
import { openPresent, presentArt } from './event-7.js?v=1';

const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), still = () => { try { return fxStill(); } catch (e) { return false; } };
const monthOf = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), dayOf = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

// ---------- the party ----------
const home = (x, y, s, c, r, lit = 1) => `<g transform="translate(${x} ${y})scale(${s})"><path d="M-34-46H34V0H-34z" fill="${c[0]}"/><path d="M12-46H34V0H12z" fill="${c[1]}"/><path d="M-42-44L0-82 42-44z" fill="${r[0]}"/><path d="M0-82L42-44H22L-5-77.500z" fill="${r[1]}"/><path d="M-24-34h15v15h-15zM12-34h15v15H12z" fill="${lit ? '#ffe39a' : '#33407a'}"/><path d="M-16.500-34v15M19.500-34v15" stroke="${c[0]}" stroke-width="2"/><path d="M-6-22H7V0H-6z" fill="${r[1]}"/></g>`;
let party = '';
function scene() {
  if (party) return party;
  const R = rnd(8), W = [['#fff1df', '#ecd2b4'], ['#dfe6ff', '#b9c4f0'], ['#ffe0d6', '#eab9a8']], T = [[BERRY[0], BERRY[1]], [BLUE[0], BLUE[1]], ['#3f9d86', '#2f7a68'], [SUN[1], '#b97a12']];
  const paper = n(4, j => { let d = ''; for (let q = 0; q < 22; q++) { const x = 480 + R() * 1120, y = R() * 400, a = R() * 3.1, l = 2.6 + R() * 2.8, C = Math.cos(a) * l, S = Math.sin(a) * l; d += `M${r1(x - C + S / 2)} ${r1(y - S - C / 2)}l${r1(2 * C)} ${r1(2 * S)}l${r1(-S)} ${r1(C)}l${r1(-2 * C)} ${r1(-2 * S)}z`; } const p = `<path d="${d}" fill="${[BERRY[0], SUN[0], '#fff', MINT[0]][j]}"/>`; return `<g class="by-fall" style="animation-duration:${13 + j * 2.3}s;animation-delay:-${j * 4.1}s">${p}<g transform="translate(0 -400)">${p}</g></g>`; });
  const crowd = [[806, BERRY, SUN, 0, 1], [858, MINT, BLUE, 2, 2], [910, BLUE, BERRY, 3, 1], [1352, SUN, MINT, 1, 2], [1404, BERRY, BLUE, 4, 1], [1560, BLUE, SUN, 2, 1]];
  return party = `<svg class="by-scene" viewBox="0 0 1600 400" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="by-h-s" x2="0" y2="1"><stop stop-color="#2b45b8"/><stop offset=".5" stop-color="#7a86e0"/><stop offset=".78" stop-color="#ffc7a6"/></linearGradient><radialGradient id="by-h-l"><stop stop-color="#fff0c2" stop-opacity=".8"/><stop offset="1" stop-color="#fff0c2" stop-opacity="0"/></radialGradient></defs>
    <path d="M0 0H1600V400H0z" fill="url(#by-h-s)"/><circle cx="1130" cy="250" r="330" fill="url(#by-h-l)"/><circle cx="1290" cy="226" r="44" fill="#fff2cc"/>
    <g class="by-drift"><path d="M700 96C690 92 690 78 704 77 706 64 726 60 734 71 742 60 764 64 764 78 778 76 784 92 772 98z" fill="#fff" opacity=".9"/></g><g class="by-drift" style="animation-delay:-9s"><path d="M1420 120C1410 116 1410 102 1424 101 1426 88 1446 84 1454 95 1462 84 1484 88 1484 102 1498 100 1504 116 1492 122z" fill="#fff" opacity=".85"/></g>
    <g class="by-rise"><path d="M940 62C986 62 1006 96 1000 128 996 150 976 170 966 182H914C904 170 884 150 880 128 874 96 894 62 940 62z" fill="${BERRY[0]}"/><path d="M940 62C960 74 968 100 966 128 964 152 956 172 950 182H930C924 172 916 152 914 128 912 100 920 74 940 62z" fill="${CREAM[0]}"/><path d="M940 62C986 62 1006 96 1000 128 996 150 976 170 966 182H950C980 150 986 96 940 62z" fill="${BERRY[1]}"/>${bubble(940, 118, .8, CREAM, `<path d="M-13-6H13M-13 3H5" stroke="${BERRY[0]}" stroke-width="5"/>`)}<path d="M918 182L926 204M962 182L954 204" stroke="#8a5a34" stroke-width="2.400"/><path d="M924 204H956V222H924z" fill="#b9793c"/><path d="M924 209H956M924 215H956" stroke="#8a5a34" stroke-width="2"/></g>
    <path d="M0 312C160 262 330 300 520 280 700 262 860 300 1040 282 1230 262 1420 300 1600 270V400H0z" fill="#6d7fd0"/><path d="M0 330C200 296 380 326 600 308 830 290 1010 322 1230 306 1400 294 1500 312 1600 304V400H0z" fill="#4f9d74"/>
    ${[[590, 322, .86, 0, 0], [668, 318, .78, 1, 1], [742, 318, .9, 2, 2], [1392, 312, .8, 1, 3], [1466, 312, .92, 0, 0], [1546, 312, .82, 2, 1]].map(([x, y, s, w, t]) => home(x, y, s, W[w], T[t])).join('')}
    <path d="M0 330C300 312 620 336 900 324 1180 312 1400 330 1600 320V400H0z" fill="#63b76a"/><path d="M0 352C300 340 700 356 1000 348 1300 340 1460 352 1600 348V400H0z" fill="#58a860"/>
    <path d="M784 352V132M1476 352V132" stroke="#8a5a34" stroke-width="7"/><path d="M786 352V134M1478 352V134" stroke="#b9793c" stroke-width="2.500"/><g class="by-sag">${lamps(784, 138, 1130, 116, 34, 14, 1.150, 14, () => 'by-led')}${lamps(1130, 116, 1476, 138, 34, 14, 1.150, 14, () => 'by-led')}${bunting(784, 164, 1476, 164, 58, 25, 1.300)}${bunting(1476, 158, 1620, 128, 24, 6, 1.300)}${bunting(560, 132, 784, 158, 26, 9, 1.300, undefined, 2)}</g>
    ${[[812, 236, SUN, 0], [838, 254, BERRY, 1], [1446, 238, MINT, .5], [1424, 256, BLUE, 1.400]].map(([x, y, c, d]) => `<path d="M${x} ${y + 22}Q${x + 5} 310 ${x < 1100 ? 786 : 1476} 340" stroke="#fff" stroke-width="1.300" opacity=".7"/><g class="by-sway" style="transform-origin:${x}px ${y + 60}px;animation-delay:-${d}s">${balloon(x, y, 1, c, 0, '', 0)}</g>`).join('')}
    ${one(1530, 356, 1.35, BERRY)}<g class="by-crowd">${crowd.map(([x, c, h, sk, up], k) => `<g class="by-hop" style="animation-delay:-${r1(k * .27)}s">${person(x, 372 + k % 2 * 6, 1.150, c, { hat: h, skin: SKIN[sk], up, mark: k === 2, flip: x > 1130 })}</g>`).join('')}</g>
    <path d="M950 334H1310V386H950z" fill="#fff6e8"/><path d="${n(12, k => `M${950 + k * 30} 350q15 16 30 0`)}" stroke="${BLUE[0]}" stroke-width="5"/><path d="M944 326H1316V338H944z" fill="#fff"/><path d="M950 338H1310V342H950z" fill="#d9c9b0"/><ellipse cx="1130" cy="328" rx="104" ry="9" fill="#cfd4e4"/>
    <g transform="translate(1130 326)scale(.92)">${cake(135, { lit: 'by-flame' })}</g>${cupcake(980, 326, .9, BERRY, cherry(1, -41, .6))}${cupcake(1012, 327, .8, MINT, strawberry(0, -40, .55), SUN)}${slice(1252, 327, .8)}${cupcake(1288, 326, .86, SUN, cherry(1, -41, .6))}
    ${gift(700, 384, 46, 34, BLUE, SUN)}${gift(742, 390, 30, 40, BERRY, CREAM)}${gift(1346, 392, 40, 28, SUN, BERRY)}${gift(1376, 394, 24, 34, MINT, CREAM)}${paper}</svg>`.replace(/(\.\d)00/g, '$1');
}
export function hero(K, ev) {
  return `<div class="ev-hero is-birthday">${scene()}<div class="ev-main"><h2>${K.esc(ev.name)}</h2><p>Frixion launched on August 22, 2026. Walk through its first year, read what came out each month, and answer questions for Orbs and 3 limited items.</p><div class="ev-label">Ends in</div>${K.digits(ev.endsAt)}</div></div>`;
}

// ============================================================
// THE FIRST YEAR
// ============================================================
// at: the place you're at. x: how far the street is scrolled. log: the passes' own entries of the Update Log
const Y = { at: -1, x: null, log: null, asked: 0, flash: null, face: 1, walk: 0, hand: 0 };
let KIT = null, places = null;
const data = () => { const s = KIT && KIT.F.state(); return s && s.birthday; };
const waits = q => q.wait && q.wait > KIT.F.now();
const chev = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`, cross = '<svg viewBox="4 4 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

// what came out that month: the real Update Log and the passes' entries in it, from the first day on
function entries(month) {
  const own = typeof UPDATES !== 'undefined' && Array.isArray(UPDATES) ? UPDATES : [];
  return [...own, ...(Y.log || [])].filter(u => u && String(u.date).startsWith(month)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : own.indexOf(b) - own.indexOf(a)));
}
function loadLog() {
  if (Y.log || Date.now() - Y.asked < 20000) return;
  Y.asked = Date.now();
  const F = KIT.F;
  (F.testing() ? orbsCall('season', { action: 'log' }) : fetch(ADMIN_API + '/season-log').then(r => (r.ok ? r.json() : null))).then(j => { if (j && Array.isArray(j.log)) { Y.log = j.log; const el = document.querySelector('.by-year .by-log-l'), b = data(); if (el && b) el.innerHTML = logHTML(b.stops[Y.at].month); } }, () => {});
}
const logHTML = month => entries(month).map(u => `<article><header>${u.v ? `<b>v${KIT.esc(u.v)}</b>` : ''}<span>${KIT.esc(u.title)}</span><time>${dayOf(u.date)}</time></header><ul>${(u.notes || []).map(t => `<li>${KIT.esc(t)}</li>`).join('')}</ul></article>`).join('') || '<p class="by-none">Nothing new came out in this month.</p>';

function quizHTML(q, orbs) {
  const K = KIT, right = q.right !== undefined, wait = !right && waits(q), hot = Y.flash && Y.flash.i === q.i ? (Y.flash.right ? ' is-hit' : ' is-miss') : '';
  return `<div class="by-q${right ? ' is-right' : wait ? ' is-wrong' : ''}${hot}"><p>${K.esc(q.text)}</p><div class="by-as">${q.answers.map((a, k) => `<button type="button" data-by="pick" data-i="${q.i}" data-pick="${k}" class="${right && k === q.right ? 'is-yes' : wait && k === q.wrong ? 'is-no' : ''}"${right || wait || Y.busy ? ' disabled' : ''}>${right && k === q.right ? K.CHECK : wait && k === q.wrong ? cross : ''}<span>${K.esc(a)}</span></button>`).join('')}</div>${right ? `<div class="by-q-n">Right. You got ${orbs} Orbs.</div>` : wait ? `<div class="by-q-n">Not right. You can answer again in <b data-fx-until="${q.wait}">${K.F.left(q.wait - K.F.now())}</b></div>` : ''}</div>`;
}
function stopHTML(b) {
  const k = Y.at, s = b.stops[k], had = s.q.filter(q => q.right !== undefined).length;
  return `<div class="by-stop"><div class="by-stop-h"><button type="button" class="by-nav" data-by="go" data-k="${k - 1}" aria-label="The month before"${k ? '' : ' disabled'}>${chev(-1)}</button><div><h4>${KIT.esc(s.title)}</h4><span>${monthOf(s.month)}</span></div><button type="button" class="by-nav" data-by="go" data-k="${k + 1}" aria-label="The next month"${k < b.stops.length - 1 ? '' : ' disabled'}>${chev(1)}</button></div>
    <div class="by-cols"><section class="by-log"><h5>Update Log</h5><div class="by-log-l" tabindex="0" aria-label="Update Log of ${monthOf(s.month)}">${logHTML(s.month)}</div></section><section class="by-quiz"><h5>Questions<span>${had} of 3 right</span></h5>${s.q.map(q => quizHTML(q, b.orbs)).join('')}</section></div></div>`;
}
const signHTML = (s, k) => `<span class="by-sign${s.done ? ' is-done' : ''}"><b>${monthOf(s.month)}</b><i>${s.done ? KIT.CHECK : s.q.map(q => `<u class="${q.right !== undefined ? 'is-on' : ''}"></u>`).join('')}</i></span>`;
const at = (k, N) => `${((k + .5) / N * 100).toFixed(2)}%`;
function streetHTML(b) {
  const N = b.stops.length, col = i => SKY.map((s, k) => `${s[i]} ${at(k, N)}`).join(',');
  places = places || b.stops.map((_, k) => placeSvg(k));
  return `<div class="by-view" tabindex="-1"><div class="by-line" style="--n:${N}"><div class="by-sky" style="background:linear-gradient(90deg,${col(0)})"></div><div class="by-sky is-low" style="background:linear-gradient(90deg,${col(1)})"></div><div class="by-ground" style="background:linear-gradient(90deg,${GROUND.map((c, k) => `${c} ${at(k, N)}`).join(',')})"></div><div class="by-path"></div>
    ${b.stops.map((s, k) => `<button type="button" class="by-place${k === Y.at ? ' is-here' : ''}" data-by="go" data-k="${k}" aria-label="${monthOf(s.month)}, ${KIT.esc(s.title)}${s.done ? ', done' : ''}"${k === Y.at ? ' aria-current="true"' : ''}>${places[k] || ''}${signHTML(s, k)}</button>`).join('')}
    <div class="by-me${Y.face < 0 ? ' is-left' : ''}" style="left:calc(${Y.at + .5} * var(--w))" aria-hidden="true"><div class="by-me-in"><svg class="by-me-b" viewBox="-22 -34 44 36" fill="none"><ellipse rx="15" ry="2.600" fill="#000" opacity=".28"/><g class="by-leg"><path d="M-8.500-15H-.500V0H-8.500z" fill="#2c3048"/></g><g class="by-leg is-r"><path d="M.500-15H8.500V0H.500z" fill="#20243a"/></g><g class="by-arm"><path d="M-14.500-32H-9V-15H-14.500z" fill="${BERRY[0]}"/></g><path d="M-9-33H9V-13H-9z" fill="${BERRY[0]}"/><path d="M4-33H9V-13H4z" fill="${BERRY[1]}"/><g class="by-arm is-r"><path d="M9-32H14.500V-15H9z" fill="${BERRY[1]}"/></g></svg><span class="by-me-a">${avatarHTML(38, myProfile.avatarColor, initials(myProfile.username), null, myProfile.avatarUrl)}</span><svg class="by-me-h" viewBox="-16 -38 32 44" fill="none">${hat(0, 0, 1, BLUE)}</svg></div></div></div></div>`;
}
const rewardsHTML = b => `<div class="by-rw">${b.rewards.map(w => { const it = KIT.itemOf(w.r); return `<div class="by-rw-i${w.got || w.owned ? ' is-got' : ''}">${KIT.tileArt({ t: 'item', ...w.r })}<span><b>${KIT.esc(it ? it.name : 'Loading')}</b>${KIT.esc(KIT.kindOf(w.r.cat))}</span><em>${w.got || w.owned ? KIT.CHECK : `${b.done} / ${w.at}`}</em></div>`; }).join('')}</div>`;

export function box(K, s) {
  KIT = K; const b = s.birthday, p = b.present;
  if (Y.at < 0 || Y.at >= b.stops.length) { const k = b.stops.findIndex(x => !x.done); Y.at = k < 0 ? 0 : k; }
  loadLog();
  return `${p.yours && !p.opened ? `<section class="ev-box is-birthday by-wrapped"><div class="ev-box-l">${presentArt('is-small')}</div><div class="ev-box-r"><h3>Your birthday present</h3><p>For everyone who opened Frixion on August 22: a badge, a title and ${p.orbs.toLocaleString()} Orbs.</p><button type="button" class="sp-btn" data-by="present">Open it</button></div></section>` : ''}
    <section class="ev-box is-birthday by-year"><div class="by-h"><div><h3>The First Year</h3><p>One place for each month. A right answer gives ${b.orbs} Orbs, and a place is done when all 3 are right.</p></div><div class="by-h-n"><b>${b.done} / ${b.stops.length}</b><span>places done</span></div></div>${rewardsHTML(b)}${streetHTML(b)}${stopHTML(b)}</section>`;
}

// ---------- walking ----------
const wide = v => v.querySelector('.by-line').offsetWidth / Number(v.querySelector('.by-line').style.getPropertyValue('--n'));
const middle = (v, k) => Math.max(0, Math.min(v.scrollWidth - v.clientWidth, (k + .5) * wide(v) - v.clientWidth / 2));
function go(root, k) {
  const b = data(); if (!b || k < 0 || k >= b.stops.length) return;
  const v = root.querySelector('.by-view'), me = root.querySelector('.by-me'), far = Math.abs(k - Y.at), w = wide(v), m0 = me.offsetLeft, m1 = (k + .5) * w, x0 = v.scrollLeft, x1 = middle(v, k), ms = still() || !far ? 0 : Math.min(3400, 600 + far * 640);
  if (far) Y.face = k > Y.at ? 1 : -1;
  Y.at = k; Y.flash = null; Y.hand = 0;
  root.querySelectorAll('.by-place').forEach((e, i) => { e.classList.toggle('is-here', i === k); if (i === k) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
  me.classList.toggle('is-left', Y.face < 0); me.classList.toggle('is-walk', !!ms);
  // you walk, and the street comes along until somebody scrolls it by hand
  const id = ++Y.walk, t0 = performance.now(), ease = t => (t < .2 ? t * t / .32 : t > .8 ? 1 - (1 - t) * (1 - t) / .32 : (t - .1) / .8);
  const there = () => { me.classList.remove('is-walk'); me.style.left = `calc(${k + .5} * var(--w))`; if (!Y.hand) { v.scrollLeft = x1; Y.x = x1; } };
  if (!ms) there();
  else (function step() {
    if (id !== Y.walk || !v.isConnected) return;
    const t = Math.min(1, (performance.now() - t0) / ms), q = ease(t);
    me.style.left = `${m0 + (m1 - m0) * q}px`; if (!Y.hand) v.scrollLeft = x0 + (x1 - x0) * q;
    if (t < 1) requestAnimationFrame(step); else there();
  })();
  root.querySelector('.by-stop').outerHTML = stopHTML(b);
}
async function pick(root, btn) {
  if (Y.busy) return;
  const K = KIT, i = Number(btn.dataset.i), k = Y.at;
  Y.busy = true; btn.classList.add('is-busy');
  try {
    const j = await K.F.call('quiz', { i, pick: Number(btn.dataset.pick) }), q = j.quiz;
    Y.busy = false; Y.flash = q; repaint();
    if (q.right && q.item) { K.markOwned([q.item]); K.showGot([{ t: 'item', ...q.item }], `${j.birthday.done} ${j.birthday.done === 1 ? 'place' : 'places'} done`); }
    else if (q.right && j.birthday.stops[k].done) toast(j.birthday.done === j.birthday.stops.length ? 'You walked through the whole first year.' : `${monthOf(j.birthday.stops[k].month)} is done.`);
  } catch (e) { Y.busy = false; btn.classList.remove('is-busy'); toast((e && e.status && e.message) || 'That didn\'t work. Check your connection and try again.', 'error'); K.behind(e); }
}
// after an answer: the count, the rewards, the signs and the questions, while the street stays as it is
function repaint() {
  const root = document.querySelector('.by-year'), b = data(); if (!root || !b) return;
  root.querySelector('.by-h-n b').textContent = `${b.done} / ${b.stops.length}`; root.querySelector('.by-rw').outerHTML = rewardsHTML(b);
  root.querySelectorAll('.by-sign').forEach((e, k) => { e.outerHTML = signHTML(b.stops[k], k); });
  const l = root.querySelector('.by-log-l'), y = l ? l.scrollTop : 0; root.querySelector('.by-stop').outerHTML = stopHTML(b); root.querySelector('.by-log-l').scrollTop = y; later();
}
// when the hour after a wrong answer is over
let timer = 0;
function later() {
  clearTimeout(timer); const b = data(); if (!b || !b.stops[Y.at]) return;
  const w = Math.min(...b.stops.flatMap(s => s.q).filter(waits).map(q => q.wait)); if (Number.isFinite(w)) timer = setTimeout(() => { if (document.querySelector('.by-year') && !Y.busy) repaint(); }, Math.min(2e9, w - KIT.F.now() + 300));
}
export function mounted(el) {
  const root = el.querySelector('.by-year'); if (!root || root.dataset.on) return;
  root.dataset.on = 1;
  const v = root.querySelector('.by-view'); v.scrollLeft = Y.x === null ? middle(v, Y.at) : Y.x;
  v.addEventListener('scroll', () => { Y.x = v.scrollLeft; }, { passive: true });
  v.addEventListener('pointerdown', () => { Y.hand = 1; }); v.addEventListener('wheel', () => { Y.hand = 1; }, { passive: true });     // (whoever scrolls by hand looks where they want)
  v.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); go(root, Y.at + d); const p = root.querySelectorAll('.by-place')[Y.at]; if (p) p.focus({ preventScroll: true }); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (!b || b.disabled) return; if (b.dataset.by === 'go') go(root, Number(b.dataset.k)); else if (b.dataset.by === 'pick') pick(root, b); });
  later();
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-by="present"]')) openPresent(); });
