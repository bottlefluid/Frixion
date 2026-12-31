// August's Seasonal Pass (Frixion's 1st Anniversary): the drawings of its page and the Prize Counter, loaded by season-view.js
// only once the server says that August's pass is on. The colours are in season-anniversary.css.
import { rnd, r1, pt, BERRY, CREAM, CHOC, BLUE, SUN, MINT, SKY, PARTY, SKIN, flame, tier, plate, slice, cupcake, cherry, strawberry, balloon, bunting, lamps, TICKET, ticket, gift, person, CHEF, bag, ladder, sugar, cake, STOREYS, PER, CAKE_H } from './season-art-10.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), sec = v => Math.round(v * 100) / 100 + 's';

// ============================================================
// THE PARTY ROOM: the anniversary cake, one piece for each of the 135 levels. Two bakers work on the storey that is being
// built, a guest comes with every finished storey, and the presents pile up
// ============================================================
const CX = 1106, FLOOR = 306, K0 = 1.02, LAST = STOREYS.length * PER;
let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
const floorOf = k => -STOREYS.slice(0, k).reduce((a, t) => a + t.h, 0) * K0;
function room(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level);
  if (now - seen > 600000) { opened = now; from0 = 0; } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: only the new pieces land)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, at = Math.min(4, Math.floor((lv - 1) / PER)), done = lv >= LAST, first = Math.max(0, Math.floor(from0 / PER)), wait = Math.max(0, at - first) * .5, grow = ago < wait + 2.4;
  const pieces = cake(lv, { fresh: grow ? 'an-n' : '', lit: 'an-f', each: grow ? k => (k < first || (from0 && k === first) ? '' : ` class="an-t" style="--a:${sec(.2 + (k - first) * .5)}"`) : null });
  const w = STOREYS[at].w * K0 / 2, up = done ? 0 : floorOf(at), helper = (m, x, c, sk, d) => {     // m: -1 left, 1 right of the cake
    const X = CX + m * x, h = -up, top = X - m * h * .14;
    return done ? `<g class="an-h" style="animation-delay:${d}s">${person(CX + m * (STOREYS[0].w * K0 / 2 + 30), FLOOR + 12, 1.050, CREAM, { top: CHEF, up: 2, skin: SKIN[sk], flip: m > 0 })}</g>`
      : `${h > 30 ? ladder(X, FLOOR + 8, h + 14, 1, m * -8) : ''}<g class="an-w" style="animation-delay:${d}s">${person(h > 30 ? top : X, FLOOR + 6 - (h > 30 ? h : 0), 1, CREAM, { top: CHEF, up: 1, hold: bag(c), skin: SKIN[sk], flip: m > 0, air: h > 30 })}</g>`;
  };
  const guests = [[884, BERRY, SUN, 0, 1], [1398, BLUE, BERRY, 3, 2], [830, MINT, BLUE, 2, 2], [1452, SUN, MINT, 1, 1], [776, BLUE, SUN, 4, 1]].slice(0, Math.floor(lv / PER));
  const G = [[1520, 312, 50, 34, BERRY, CREAM], [1566, 316, 34, 44, BLUE, SUN], [1512, 274, 34, 24, SUN, BLUE], [700, 314, 44, 30, MINT, CREAM], [664, 318, 30, 40, CREAM, BERRY], [1552, 268, 26, 26, MINT, BERRY], [704, 281, 30, 24, BLUE, CREAM], [1488, 322, 26, 20, CREAM, BLUE], [628, 322, 30, 24, SUN, BERRY], [1514, 248, 22, 18, CREAM, BERRY], [736, 324, 24, 18, BERRY, SUN], [704, 255, 20, 18, SUN, MINT]].slice(0, Math.ceil(lv / 11.5));
  const R = rnd(41), stripes = n(27, k => `M${k * 60} 0h30v236h-30z`), fall = done ? n(5, j => { const c = [BERRY[0], SUN[0], BLUE[0], MINT[0], '#fff'][j]; let d = ''; for (let q = 0; q < 15; q++) { const x = 560 + R() * 1040, y = R() * 340, a = R() * 3.1, l = 2.6 + R() * 2.4, b = l * .5, C = Math.cos(a), S = Math.sin(a); d += `M${pt(x - C * l + S * b, y - S * l - C * b)}l${pt(2 * C * l, 2 * S * l)}l${pt(-2 * S * b, 2 * C * b)}l${pt(-2 * C * l, -2 * S * l)}z`; } return `<g class="an-c" style="animation-duration:${9 + j * 1.7}s;animation-delay:-${j * 3.1}s"><path d="${d}" fill="${c}"/><path d="${d}" fill="${c}" transform="translate(0 -340)"/></g>`; }) : '';
  return `<svg class="sv-scene${grow ? ' is-grow' : ''}${done ? ' is-done' : ''}" style="--og:${sec(ago)};--nw:${sec(.5 + wait)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="ann-w" x2="0" y2="1"><stop stop-color="#5a1f3e"/><stop offset="1" stop-color="#8f3654"/></linearGradient><linearGradient id="ann-g" x2="0" y2="1"><stop stop-color="#7c4a34"/><stop offset="1" stop-color="#4b2a22"/></linearGradient><radialGradient id="ann-l"><stop stop-color="#ffd98a" stop-opacity=".62"/><stop offset=".45" stop-color="#ffb37a" stop-opacity=".2"/><stop offset="1" stop-color="#ffb37a" stop-opacity="0"/></radialGradient></defs>
    <path d="M0 0H1600V250H0z" fill="url(#ann-w)"/><path d="${stripes}" fill="#fff" opacity=".045"/><path d="M0 206H1600V262H0z" fill="#fff1df"/><path d="M0 206H1600V212H0z" fill="#fff"/><path d="M0 212H1600V215H0z" fill="#c99a86" opacity=".6"/><path d="${n(20, k => `M${20 + k * 80} 222h52v30h-52z`)}" stroke="#dcb9a2" stroke-width="2.400"/>
    ${[[640, 1], [1446, 0]].map(([x, m]) => `<path d="M${x - 6} 40H${x + 134}V172H${x - 6}z" fill="#fff1df"/><path d="M${x} 46H${x + 128}V166H${x}z" fill="#141a3e"/><path d="M${x} 166V134C${x + 26} 122 ${x + 42} 138 ${x + 66} 128 ${x + 92} 118 ${x + 108} 134 ${x + 128} 124V166z" fill="#1f2a5e"/><path d="M${x + 16} 142h6v6h-6zM${x + 40} 146h6v6h-6zM${x + 84} 138h6v6h-6zM${x + 108} 146h6v6h-6z" fill="#ffcf4d"/>${m ? `<circle cx="${x + 96}" cy="72" r="13" fill="#fff4cf"/><circle cx="${x + 90}" cy="69" r="12" fill="#141a3e"/>` : ''}<path d="M${x + 18} 66h.1M${x + 44} 96h.1M${x + 52} 58h.1M${x + 78} 108h.1M${x + 112} 98h.1" stroke="#fff" stroke-width="2.600"/><path d="M${x + 64} 46V166M${x} 106H${x + 128}" stroke="#fff1df" stroke-width="5"/><path d="M${x - 12} 170H${x + 140}V178H${x - 12}z" fill="#fff"/>`).join('')}
    <path d="M0 256H1600V340H0z" fill="url(#ann-g)"/><path d="M0 256H1600V260H0z" fill="#2f1814" opacity=".5"/><path d="M0 282H1600M0 310H1600" stroke="#2f1814" stroke-width="1.600" opacity=".45"/><path d="${n(14, k => `M${60 + k * 116} 260V282M${10 + k * 122} 282V310M${80 + k * 118} 310V340`)}" stroke="#2f1814" stroke-width="1.600" opacity=".45"/>
    <circle class="an-l" cx="${CX}" cy="150" r="330" fill="url(#ann-l)"/>
    <g class="an-s">${lamps(520, 10, 860, 8, 15, 12, 1.150, 12, k => 'an-i', '')}${lamps(860, 8, 1240, 6, 13, 13, 1.150, 13, k => 'an-i', '')}${lamps(1240, 6, 1612, 12, 15, 13, 1.150, 13, k => 'an-i', '')}</g><g class="an-s is-b">${bunting(500, 40, 880, 26, 26, 14, 1.250, PARTY)}${bunting(1386, 26, 1620, 44, 18, 9, 1.250, PARTY, 2)}</g>
    ${[[590, 176, BERRY, 0], [560, 196, SUN, 1], [614, 204, BLUE, 2], [1582, 186, MINT, .6], [1556, 206, BERRY, 1.600]].map(([x, y, c, d]) => `<path d="M${x} ${y + 24}Q${x + 4} 260 ${x < 1000 ? 588 : 1578} 316" stroke="#fff" stroke-width="1.200" opacity=".6"/><g class="an-b" style="transform-origin:${x}px ${y + 90}px;animation-delay:-${d}s">${balloon(x, y, 1.050, c, 0, '', 0)}</g>`).join('')}
    ${G.map(([x, y, a, b, c, r], k) => `<g${grow && k >= Math.ceil(from0 / 11.5) ? ` class="an-p" style="--a:${sec(.4 + k * .09)}"` : ''}>${gift(x, y, a, b, c, r)}</g>`).join('')}
    <ellipse cx="${CX}" cy="${FLOOR + 17}" rx="232" ry="17" fill="#000" opacity=".28"/><path d="M${CX - 236} ${FLOOR + 4}H${CX + 236}L${CX + 228} ${FLOOR + 14}H${CX - 228}z" fill="#fff"/>${plate(CX, FLOOR + 4, 350)}<g transform="translate(${CX} ${FLOOR})scale(${K0})">${pieces}</g>
    ${helper(-1, w + 46, BERRY, 0, 0)}${helper(1, w + 46, SUN, 2, -.7)}
    ${guests.map(([x, c, h, sk, u], k) => `<g class="an-h" style="animation-delay:-${sec(k * .23)}">${person(x, 326 + (k % 2) * 5, 1.080, c, { hat: h, skin: SKIN[sk], up: u, mark: k === 1, flip: x > CX })}</g>`).join('')}${fall}</svg>`.replace(/(\.\d)00/g, '$1');
}

// ---------- the level: a balloon ----------
const badge = `<svg class="an-lv" viewBox="0 0 100 112" aria-hidden="true"><path d="M50 97C55 101 46 105 50 111" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/><path d="M50 3C77 3 92 22 91 46 89 71 68 90 50 93 32 90 11 71 9 46 8 22 23 3 50 3z" fill="${BERRY[0]}"/><path d="M62 5C82 11 92 27 91 46 89 71 68 90 50 93 72 74 80 34 62 5z" fill="${BERRY[1]}"/><path d="M43 99L50 91 57 99z" fill="${BERRY[1]}"/><path d="M20 40C20 27 27 18 37 14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".75"/><circle cx="20.500" cy="51" r="2.600" fill="#fff" opacity=".75"/></svg>`;
// a milestone: three candles stand on the slice
const cand = (x, c, h) => `<path d="M${x - 3.500} 32V${32 - h}h7V32z" fill="${c[0]}"/><path d="M${x + .8} 32V${32 - h}h2.700V32z" fill="${c[1]}"/><path d="M${x - 3.500} ${37 - h}l7-3.500v3l-7 3.500zM${x - 3.500} ${45 - h}l7-3.500v3l-7 3.500z" fill="#fff"/><path d="M${x} ${32 - h}v-2.500" stroke="#4a2a1a" stroke-width="1.200"/>${flame(x, 30 - h, .5)}`;
const ms = `<svg class="sp-bow" viewBox="0 0 104 32" aria-hidden="true">${cand(26, SUN, 16)}${cand(52, BLUE, 20)}${cand(78, MINT, 16)}</svg>`;

// ============================================================
// THE PRIZE COUNTER: every level pays tickets, each prize has its price. The server keeps the count and sells
// ============================================================
const tick = '<svg viewBox="-31 -17 62 36" aria-hidden="true"><path d="' + TICKET + '" fill="' + SUN[2] + '" transform="translate(0 1.500)"/><path d="' + TICKET + '" fill="' + SUN[0] + '"/></svg>';
const awning = (() => { const k = 26, w = 1000 / k; return `<svg class="pz-aw" viewBox="0 0 1000 46" preserveAspectRatio="none" aria-hidden="true">${n(k, j => `<path d="M${r1(j * w)} 0H${r1((j + 1) * w)}V30C${r1((j + .85) * w)} 46 ${r1((j + .15) * w)} 46 ${r1(j * w)} 30z" fill="${j % 2 ? CREAM[0] : BERRY[0]}"/><path d="M${r1((j + .72) * w)} 0H${r1((j + 1) * w)}V30C${r1((j + .92) * w)} 40 ${r1((j + .82) * w)} 42 ${r1((j + .72) * w)} 42z" fill="${j % 2 ? CREAM[1] : BERRY[1]}"/>`)}<path d="M0 0H1000V5H0z" fill="#000" opacity=".16"/></svg>`; })();
// the counter itself, with the clerk behind it. sold: a prize just went over it
const desk = sold => `<svg class="pz-dk${sold ? ' is-sold' : ''}" viewBox="-500 0 2000 150" preserveAspectRatio="xMidYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="pz-ck">${person(500, 116, 1.720, BERRY, { hair: '#54301a', up: sold ? 2 : 0 })}<path d="M491 74l7 5-7 5zM509 74l-7 5 7 5z" fill="${SUN[0]}"/></g><path d="M-500 78H1500V150H-500z" fill="${BLUE[1]}"/><path d="${n(26, j => `M${-493 + j * 78} 96h54v42h-54z`)}" stroke="${BLUE[0]}" stroke-width="3.500"/><path d="M-500 70H1500V84H-500z" fill="${CREAM[0]}"/><path d="M-500 81H1500V86H-500z" fill="${CREAM[2]}"/><path d="M-500 70H1500V72.500H-500z" fill="#fff"/>
  <path d="M640 70V38Q640 30 648 30H706Q714 30 714 38V70z" fill="${BERRY[1]}"/><path d="M640 70V38Q640 30 648 30H698Q706 30 706 38V70z" fill="${BERRY[0]}"/><path d="M650 38H696V50H650z" fill="#2b0a12"/><circle cx="660" cy="60" r="3" fill="${SUN[0]}"/><circle cx="673" cy="60" r="3" fill="${CREAM[0]}"/><circle cx="686" cy="60" r="3" fill="${MINT[0]}"/><g class="pz-rl"><path d="M664 45C652 54 636 52 628 62 620 72 602 66 592 74" stroke="${SUN[2]}" stroke-width="11" stroke-linecap="butt" transform="translate(0 1.800)"/><path d="M664 45C652 54 636 52 628 62 620 72 602 66 592 74" stroke="${SUN[0]}" stroke-width="11" stroke-linecap="butt"/><path d="M664 45C652 54 636 52 628 62 620 72 602 66 592 74" stroke="${SUN[2]}" stroke-width="11" stroke-dasharray="1.400 14" stroke-linecap="butt"/></g>
  <ellipse cx="382" cy="70" rx="17" ry="4" fill="${CHOC[2]}"/><path d="M367 69C367 48 397 48 397 69z" fill="${SUN[0]}"/><path d="M386 54C394 57 397 62 397 69H388C389 63 388 58 386 54z" fill="${SUN[1]}"/><circle cx="382" cy="51.500" r="2.600" fill="${SUN[2]}"/>
  <path d="M296 70V34H338V70z" fill="#dff1ff" opacity=".3"/><path d="M293 28H341V36H293z" fill="${BERRY[0]}"/>${n(11, j => `<circle cx="${302 + j % 5 * 7.500 + (j > 4 && j < 10 ? 2 : 0)}" cy="${65 - Math.floor(j / 5) * 7.500}" r="4.200" fill="${[BERRY, SUN, MINT, BLUE, CREAM][j * 3 % 5][0]}"/>`)}<path d="M301 40V58" stroke="#fff" stroke-width="3" opacity=".7"/>
  ${cupcake(228, 69, .82, MINT, cherry(1, -41, .6), BERRY)}${gift(766, 70, 34, 24, BLUE, SUN)}${gift(800, 70, 24, 32, SUN, BERRY)}${slice(858, 70, .72)}${sugar('bot', 170, 57, 1.050)}${gift(60, 70, 40, 30, MINT, CREAM)}${gift(98, 70, 26, 20, BERRY, SUN)}${sugar('heart', -30, 57, 1.050)}${cupcake(-120, 69, .82, BERRY, cherry(1, -41, .6), BLUE)}${sugar('note', 950, 57, 1.050)}${gift(1040, 70, 30, 38, CREAM, BLUE)}${gift(1080, 70, 38, 22, BERRY, SUN)}${slice(1170, 70, .72)}</svg>`;
// how many levels it takes until there are `need` more tickets
function levelsFor(s, need) { let k = 0, lv = s.xp.level; while (need > 0 && lv < s.season.levels.length - 1) { lv++; k++; need -= s.counter.per + (s.season.milestones.includes(lv) ? s.counter.more : 0); } return k; }
function prizesHTML(s, K) {
  const c = s.counter, own = K.own(), last = s.season.levels.length - 1, left = c.prizes.filter(p => !p.got).length, ids = c.prizes.map(p => p.r.id);
  if (!ids.includes(own.prize)) own.prize = (c.prizes.find(p => !p.got && p.cost <= c.tickets) || c.prizes.find(p => !p.got) || c.prizes[0]).r.id;
  const p = c.prizes.find(x => x.r.id === own.prize), it = K.itemOf(p.r), need = p.cost - c.tickets, go = levelsFor(s, need), on = p.got && K.wearing(p.r), what = K.kindOf(p.r.cat);
  const foot = p.got ? `<button type="button" class="sp-btn${on ? ' is-quiet' : ''}" data-sv="wear" data-cat="${K.esc(p.r.cat)}" data-id="${K.esc(p.r.id)}" data-off="${on ? 1 : ''}">${on ? 'Unequip' : 'Equip'}</button>`
    : need > 0 ? `<div class="sp-stage-need">${K.LOCK} ${K.plural(need, 'ticket')} to go${go ? `, ${K.plural(go, 'level')}` : ''}</div>` : `<button type="button" class="sp-btn" data-buy="${K.esc(p.r.id)}"${own.buying ? ' disabled' : ''}>Get it for ${K.plural(p.cost, 'ticket')}</button>`;
  const spot = x => { const me = x.r.id === own.prize, i = K.itemOf(x.r), st = x.got ? 'got' : x.cost <= c.tickets ? 'open' : 'far'; return `<button type="button" class="pz-i is-${st}${me ? ' is-sel' : ''}${own.sold === x.r.id ? ' is-new' : ''}" data-pz="${K.esc(x.r.id)}" aria-pressed="${me}" aria-label="${K.esc(i ? i.name : 'Prize')}, ${K.esc(K.kindOf(x.r.cat))}, ${x.got ? 'yours' : K.plural(x.cost, 'ticket')}"><span class="pz-t">${K.tileArt(x.r)}</span><span class="pz-n">${K.esc(i ? i.name : '')}</span><span class="pz-p">${x.got ? `${K.CHECK} Yours` : `${tick}${x.cost}`}</span></button>`; };
  return `<section class="sp-own pz" aria-label="Prize Counter"><div class="sp-own-h"><div><h3>Prize Counter</h3><p>${left ? `Every level pays ${c.per} tickets, and every milestone ${c.more} more. At level ${last} you have enough for all ${c.prizes.length} prizes.` : `All ${c.prizes.length} prizes are yours.`}</p></div><div class="sp-own-n pz-h"><b>${tick}<span data-tk>${c.tickets.toLocaleString()}</span></b><span>${c.tickets === 1 ? 'ticket' : 'tickets'}</span></div></div>
    <div class="pz-b"><div class="pz-w">${awning}<div class="pz-s">${c.prizes.map(spot).join('')}</div>${desk(own.sold)}</div>
      <aside class="pz-d" aria-live="polite"><div class="sp-stage-art is-${K.esc(p.r.cat)}">${it ? shopItemPreviewHTML(p.r.cat, it) : K.tileArt(p.r)}</div><div class="sp-stage-name">${K.esc(it ? it.name : '')}</div><div class="sp-stage-desc"><b>Limited ${K.esc(what)}.</b> ${K.esc(it ? it.desc : '')}</div>${foot}</aside></div>
    ${left ? '<p class="pz-f">When the pass ends, the tickets you still have buy the cheapest prizes you don\'t have yet.</p>' : ''}</section>`;
}
function wirePrizes(el, s, K) {
  const own = K.own();
  if (own.run) { own.run.stop(); own.run = null; }
  const cv = el.querySelector('.pz-d canvas[data-fx]');
  if (cv) own.run = fxRun(cv, cv.dataset.fx, { seed: 7, still: K.still() });
  // only this part again: the rest of the page stays as it is
  const redraw = sel => { const now = document.querySelector('.sp-own.pz'), st = K.F.state(); if (!now || !st || !st.counter) return null; now.insertAdjacentHTML('afterend', prizesHTML(st, K)); const next = now.nextElementSibling; now.remove(); K.stills(next.querySelector('.pz-s')); wirePrizes(next, st, K); if (sel) { const f = next.querySelector(sel); if (f) f.focus({ preventScroll: true }); } return next; };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-pz], [data-buy]');
    if (!b) return;
    if (b.dataset.pz) { own.prize = b.dataset.pz; own.sold = ''; const next = redraw('.pz-i.is-sel'), d = next && next.querySelector('.pz-d'); if (d && matchMedia('(max-width: 860px)').matches) d.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' }); return; }
    if (own.buying) return;
    K.once(b, async () => {
      const had = K.F.state().counter.tickets, id = b.dataset.buy;
      own.buying = true;
      let j;
      try { j = await K.call('prize', { id }); } catch (err) { own.buying = false; redraw(); K.say(err.message, 'error'); K.behind(err); return; }
      own.buying = false; own.sold = id;
      const next = redraw('.pz-d .sp-btn'), out = next && next.querySelector('[data-tk]'), to = K.F.state().counter.tickets;
      if (K.still()) { K.got(j.got, 'You got'); return; }
      // the tickets go over the counter, then the prize is yours
      const t0 = performance.now(); (function step() { const q = Math.min(1, (performance.now() - t0) / 700); if (out && out.isConnected) out.textContent = Math.round(had + (to - had) * q).toLocaleString(); if (q < 1) requestAnimationFrame(step); })();
      setTimeout(() => K.got(j.got, 'You got'), 1000);
      setTimeout(() => { if (own.sold !== id) return; own.sold = ''; const d = document.querySelector('.sp-own.pz .pz-dk.is-sold'); if (d) d.outerHTML = desk(false); }, 2600);
    });
  });
}

export const LOOK = {
  scene: room, air: '', badge, ms, extra: (s, K) => (s.counter ? prizesHTML(s, K) : ''), wire: (el, s, K) => { if (s.counter) wirePrizes(el, s, K); },
  // next to the Claim button, when the tickets are enough for a prize: down to the counter
  more: s => (s.counter && s.counter.prizes.some(p => !p.got && p.cost <= s.counter.tickets) ? { text: 'Prize Counter', to: '.sp-own.pz' } : null),
};
