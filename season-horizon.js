// July's Seasonal Pass (Event Horizon): the flight at the top of its page and the Growing Items, loaded by season-view.js only
// once the server says that July's pass is on. The colours are in season-horizon.css.
import { rnd, r1, pt, stars, glint, planet, saturn, hole, ship, rock, comet, satellite, HOT } from './season-art-9.js?v=1';
const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join(''), sec = v => Math.round(v * 100) / 100 + 's', I = 'hzc';

// ============================================================
// THE FLIGHT: a level is STEP wide. The ship stays where it is, and everything it passes comes from the right, the near things
// faster than the far ones. The black hole ahead gets a little bigger with every level, and at the last one the ship falls in
// ============================================================
const STEP = 20, X0 = 1010, Y0 = 196, LAST = 145;
// how big the black hole is, and where, at a level
const holeAt = lv => { const t = Math.min(1, lv / LAST), q = .06 + .94 * Math.pow(t, 2.300); return [1226 - 40 * t, 92 + 46 * t, q]; };
let world = null;
function places() {
  if (world) return world;
  const at = lv => X0 + lv * STEP, belt = n(26, k => { const R = rnd(k * 37 + 5); R(); return rock(at(48) + R() * 330, 40 + R() * 270, 2.500 + Math.pow(R(), 2) * 13, k + 1, R() * 360); }), ice = n(16, k => { const R = rnd(k * 59 + 11); R(); return rock(at(107) + R() * 260, 60 + R() * 240, 2 + Math.pow(R(), 2) * 9, k + 3, R() * 360, ['#f4fbff', '#a9d0ec', '#47719a']); });
  const fog = (id, x, y, w, h, c, o) => `<radialGradient id="${I}-${id}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * .45}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#${I}-${id})"/>`;
  // the way itself: a dot for each level, a longer line at every tenth
  const way = `<path d="${n(LAST, k => ((k + 1) % 10 ? `M${at(k + 1)} ${Y0 + 62}h.1` : ''))}" stroke="#fff" stroke-width="2.200" opacity=".4"/><path d="${n(14, k => `M${at((k + 1) * 10)} ${Y0 + 55}v14`)}" stroke="#ffb547" stroke-width="2.200" opacity=".75"/>`;
  return world = {
    far: fog('n1', at(38) * .5 + 500, 90, 300, 110, '#6a3a1c', .3) + fog('n2', at(92) * .5 + 500, 220, 340, 120, '#1d3a6a', .3) + fog('n3', at(132) * .5 + 470, 110, 360, 130, '#8a3006', .42),
    near: planet(I, 'earth', at(0), 326, 150, { turn: -18, halo: .9, lit: 1 }) + satellite(at(8), 74, .62, -18) + planet(I, 'moon', at(20), 108, 50, { halo: .3 }) + planet(I, 'mars', at(40), 226, 82, { turn: -8, halo: .7 }) + belt + planet(I, 'jupiter', at(61), 92, 138, { turn: -6, halo: .7, seed: 8 }) + planet(I + 'e', 'ember', at(70), 262, 13, { halo: .6 })
      + saturn(I, at(81), 206, 62, { tilt: .27, lean: -13 }) + comet(I + 'c', at(91), 78, .8, 12, 150) + planet(I, 'neptune', at(101), 150, 84, { turn: 16, halo: .8 }) + ice + planet(I + 'd', 'ember', at(122), 262, 66, { halo: .8, turn: 20 }) + way,
  };
}
// the other side: a light sky, a green world, and the white hole the ship came out of
function beyond() {
  const R = rnd(91);
  return `<defs><linearGradient id="${I}-y" x2="0" y2="1"><stop stop-color="#f4fff9"/><stop offset=".5" stop-color="#b9f0e2"/><stop offset="1" stop-color="#4fb3b8"/></linearGradient><radialGradient id="${I}-w"><stop stop-color="#fff"/><stop offset=".32" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff4d6" stop-opacity=".5"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></radialGradient></defs><linearGradient id="${I}-z" gradientUnits="userSpaceOnUse" x1="720" y1="0" x2="1080" y2="0"><stop stop-color="#06262c"/><stop offset=".45" stop-color="#0f5a62" stop-opacity=".85"/><stop offset="1" stop-color="#4fb3b8" stop-opacity="0"/></linearGradient><path d="M0 0H1600V340H0z" fill="url(#${I}-y)"/><path d="M0 0H1140V340H0z" fill="url(#${I}-z)"/>`
    + `<g stroke-linecap="round">${n(70, k => `<path d="M${pt(440 + R() * 1160, R() * 330)}h.1" stroke-width="${r1(1.200 + R() * 2.600)}" stroke="${['#fff', '#ff9ec4', '#fff', '#2f8f98'][k % 4]}"/>`)}</g><g class="hz-white"><circle cx="984" cy="76" r="112" fill="url(#${I}-w)"/><g class="hz-turn" fill="none" stroke-linecap="round" style="transform-origin:984px 76px">${n(18, k => { const q = r1(34 + k * 2.800), a = R() * 6.280, l = .5 + R(); return `<path d="M${pt(984 + q * Math.cos(a), 76 + q * Math.sin(a))}A${q} ${q} 0 0 1 ${pt(984 + q * Math.cos(a + l), 76 + q * Math.sin(a + l))}" stroke="${['#fff', '#ff9ec4', '#fff', '#8ff0d8'][k % 4]}" stroke-width="${r1(1 + R() * 1.400)}" opacity=".9"/>`; })}</g></g>`
    + planet(I + 'b', 'eden', 1210, 250, 128, { halo: .8, turn: -10, seed: 4 }) + planet(I + 'a', 'eden', 1146, 52, 17, { halo: .6, turn: 30 }) + glint(1088, 34, 1.100) + glint(1200, 84, .8) + glint(900, 250, .9, '#fff') + glint(1034, 296, .7, '#fff');
}

let opened = -1e9, seen = -1e9, shown = 0, from0 = 0;
function flight(s) {
  const now = performance.now(), lv = Math.min(LAST, s.xp.level), P = places();
  if (now - seen > 600000) { opened = now; from0 = 0; } else if (lv > shown) { opened = now; from0 = shown; }     // (looking again, or a new level: the ship flies on from there)
  seen = now; shown = lv;
  const ago = (now - opened) / 1000, T = Math.min(7, 1.600 + (lv - from0) * .05), done = lv >= LAST, go = ago < T + (done ? 2.600 : 0) && lv > from0, st = done ? LAST - 1 : lv;
  const [hx, hy, hq] = holeAt(done ? LAST : lv), [ax, ay, aq] = holeAt(from0), move = f => `--x0:${r1(-from0 * STEP * f)}px;--x1:${r1(-(done ? LAST : lv) * STEP * f)}px`;
  const hot = Math.max(0, (st - 112) / 32);
  // (while it falls in, the ship flies to the middle of the hole and gets small)
  const craft = `<g class="hz-ship"><g class="hz-bob">${ship(I, 0, 0, 1.250, -4, 'hz-fire')}</g></g>`, on = `transform:translate(${X0}px,${Y0}px)`;
  const space = done && !go ? '' : `<path d="M0 0H1600V340H0z" fill="#050508"/><path d="M0 0H1600V340H0z" fill="url(#${I}-k)"/>${stars(12, 190, 420, 0, 1600, 340)}
    <g class="hz-go" style="${move(.035)}"><g>${stars(27, 60, 420, 0, 1780, 340)}</g></g><g class="hz-go" style="${move(.5)}">${P.far}</g>
    <g class="hz-hole" style="--a:translate(${r1(ax)}px,${r1(ay)}px) scale(${aq.toFixed(3)});--b:translate(${r1(hx)}px,${r1(hy)}px) scale(${hq.toFixed(3)})">${hot ? `<g fill="none" stroke="${HOT[1]}" stroke-linecap="round" opacity="${r1(Math.min(1, hot))}">${n(16, k => { const R = rnd(k * 47 + 3); R(); const q = 92 + R() * 150, a = R() * 6.280, l = .08 + R() * .2; return `<path d="M${pt(q * Math.cos(a), q * Math.sin(a))}A${r1(q)} ${r1(q)} 0 0 1 ${pt(q * Math.cos(a + l), q * Math.sin(a + l))}" stroke-width="${r1(.9 + R() * 1.300)}" opacity="${r1(.3 + R() * .5)}"/>`; })}</g>` : ''}${hole(I, 0, 0, 58, { lean: -12, flat: .16, wide: 3.200, spin: 26, glow: .9 })}</g>
    <g class="hz-go" style="${move(1)}">${P.near}</g>`;
  const trail = done && !go ? '' : `<g class="hz-trail"><path d="M400 ${Y0 + 34}Q700 ${Y0 + 22} ${X0 - 52} ${Y0 + 5}" stroke="url(#${I}-t)" stroke-width="9" opacity=".35"/><path d="M400 ${Y0 + 34}Q700 ${Y0 + 22} ${X0 - 52} ${Y0 + 5}" stroke="url(#${I}-t)" stroke-width="2.400"/></g>`;
  return `<svg class="sv-scene${go ? ' is-go' : ''}${done ? ' is-done' : ''}" style="--T:${sec(T)};--og:${sec(ago)}" viewBox="0 0 1600 340" preserveAspectRatio="xMaxYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><defs><linearGradient id="${I}-t" gradientUnits="userSpaceOnUse" x1="400" y1="0" x2="${X0}" y2="0"><stop stop-color="#f57a16" stop-opacity="0"/><stop offset=".7" stop-color="#ff9c3f" stop-opacity=".7"/><stop offset="1" stop-color="#fff0cf"/></linearGradient><radialGradient id="${I}-k" gradientUnits="userSpaceOnUse" cx="1220" cy="120" r="700"><stop stop-color="#1a1012"/><stop offset=".5" stop-color="#0a0a12"/><stop offset="1" stop-color="#050508"/></radialGradient></defs>
    ${space}${trail}${done ? `<g class="hz-after">${beyond()}<g class="hz-out" style="transform:translate(1064px,186px)"><g class="hz-bob">${ship(I + 'o', 0, 0, 1.250, 6, 'hz-fire')}</g></g></g>` : ''}${done && !go ? '' : `<g class="hz-at" style="${on};--fx:${r1(hx - X0)}px;--fy:${r1(hy - Y0)}px">${craft}</g>`}</svg>`;
}

// ---------- the level: a black hole with the number in it ----------
const badge = `<svg viewBox="0 0 108 100" aria-hidden="true"><defs><radialGradient id="hzb-g"><stop offset=".6" stop-color="#ffe3ad"/><stop offset=".72" stop-color="#ffb547" stop-opacity=".9"/><stop offset=".84" stop-color="#f57a16" stop-opacity=".45"/><stop offset="1" stop-color="#b8430a" stop-opacity="0"/></radialGradient><linearGradient id="hzb-d"><stop stop-color="#f57a16" stop-opacity="0"/><stop offset=".18" stop-color="#ff9c3f"/><stop offset=".45" stop-color="#fffaf0"/><stop offset=".8" stop-color="#f57a16"/><stop offset="1" stop-color="#b8430a" stop-opacity="0"/></linearGradient></defs><circle cx="54" cy="47" r="50" fill="url(#hzb-g)"/><circle cx="54" cy="47" r="35.500" fill="#050308"/><circle cx="54" cy="47" r="35.500" fill="none" stroke="#fffaf0" stroke-width="2.200"/><path d="M0 60C14 86 94 86 108 60 96 76 12 76 0 60z" fill="url(#hzb-d)"/><path d="M12 72C32 84 76 84 96 72" stroke="#fffaf0" stroke-width="1.200" fill="none" opacity=".8" stroke-linecap="round"/></svg>`;
// a milestone: two lamps on the hatch and a handle between them
const lamp = x => `<path d="M${x - 8} 26V20Q${x - 8} 16 ${x - 4} 16H${x + 4}Q${x + 8} 16 ${x + 8} 20V26z" fill="#4a4640"/><path d="M${x - 5.500} 17V12A5.500 5.500 0 0 1 ${x + 5.500} 12V17z" fill="#ff8a1e"/><path d="M${x - 3} 15V12.500A3 3 0 0 1 ${x} 9.500" stroke="#fff0cf" stroke-width="1.600" fill="none" stroke-linecap="round"/>`;
const ms = `<svg class="sp-bow" viewBox="0 0 124 26" width="124" height="26" aria-hidden="true">${lamp(12)}${lamp(112)}<path d="M44 26V20Q44 15 49 15H75Q80 15 80 20V26" stroke="#4a4640" stroke-width="7" fill="none"/><path d="M44 26V20Q44 15 49 15H75Q80 15 80 20V26" stroke="#dedad2" stroke-width="3.500" fill="none"/></svg>`;

// ============================================================
// GROWING ITEMS: a banner and an avatar decoration from level 1 on. The server gives each new look and takes the old one away
// ============================================================
const cap = t => t[0].toUpperCase() + t.slice(1);
function growHTML(s, K) {
  const g = s.grow, own = K.own(), lv = s.xp.level, last = g.at.length;
  if (own.had !== g.look) { own.had = g.look; own.look = 0; }     // (a new look: that's the one to show)
  const look = own.look && own.look <= last ? own.look : Math.max(1, g.look), [bn, dc] = g.items.map(x => x.looks[look - 1]), have = look === g.look, next = g.at[g.look];
  const wear = (it, r) => { const on = K.wearing(r), what = K.kindOf(r.cat); return `<button type="button" class="sp-btn is-mini${on ? ' is-quiet' : ''}" data-sv="wear" data-cat="${K.esc(r.cat)}" data-id="${K.esc(r.id)}" data-off="${on ? 1 : ''}">${on ? 'Unequip' : 'Equip'} ${K.esc(what[0].toLowerCase() + what.slice(1))}</button>`; };
  const need = g.at[look - 1] - lv;
  const foot = have ? `<div class="gw-b">${g.items.map((x, k) => wear(x, [bn, dc][k])).join('')}</div>` : `<div class="gw-s">${look < g.look ? `${K.CHECK} You had this look from level ${g.at[look - 1]} to ${g.at[look] - 1}` : `${K.LOCK} ${K.plural(need, 'level')} to go`}</div>`;
  const stop = (at, k) => { const r = g.items[1].looks[k], st = k + 1 < g.look ? ' is-past' : k + 1 === g.look ? ' is-now' : ' is-next'; return `<button type="button" class="gw-t${st}${k + 1 === look ? ' is-sel' : ''}" data-look="${k + 1}" aria-pressed="${k + 1 === look}" aria-label="Level ${at}: ${K.esc(g.places[k])}"><span class="gw-tb">${K.tileArt(g.items[0].looks[k])}</span><span class="gw-td">${K.tileArt(r)}</span><b>${K.esc(cap(g.places[k].replace(/^the /, '')))}</b><i>Level ${at}</i></button>`; };
  // how far along the line between the nine looks you are
  const part = g.look >= last ? 1 : g.look ? (g.look - 1 + (lv - g.at[g.look - 1]) / (next - g.at[g.look - 1])) / (last - 1) : 0;
  return `<section class="sp-own gw" aria-label="Growing Items"><div class="sp-own-h"><div><h3>Growing Items</h3><p>${g.look >= last ? 'Your banner and avatar decoration have their last look. It stays yours.' : 'You get a banner and an avatar decoration at level 1. They change their look as you level up, and the last look you reach stays yours.'}</p></div><div class="sp-own-n"><b>${g.look} / ${last}</b><span>looks</span></div></div>
    <div class="gw-m"><div class="gw-p"><div class="gw-pb">${K.tileArt(bn)}</div><div class="gw-pa">${K.face(96, dc.id)}</div><div class="gw-pn">${K.esc(K.me())}</div></div>
      <div class="gw-i"><span class="gw-l">Level ${g.at[look - 1]}</span><h4>${K.esc(cap(g.places[look - 1]))}</h4><p>${K.esc((K.itemOf(bn) || {}).desc || '')}</p>${foot}${have && next ? `<div class="gw-s">Next look at level ${next}: ${K.esc(g.places[g.look])}</div>` : ''}</div></div>
    <div class="gw-w"><div class="gw-row" style="--n:${last};--p:${part.toFixed(4)}">${g.at.map(stop).join('')}</div></div></section>`;
}
function wireGrow(el, s, K) {
  const own = K.own(), box = el.querySelector('.gw-w');
  if (own.left !== undefined) box.scrollLeft = own.left; else { const b = el.querySelector('.gw-t.is-sel'); if (b) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.clientWidth) / 2; }
  box.addEventListener('scroll', () => { own.left = box.scrollLeft; }, { passive: true });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-look]');
    if (!b) return;
    own.look = Number(b.dataset.look); own.left = box.scrollLeft;
    const st = K.F.state();
    if (!st || !st.grow) return;
    // only this part again: the rest of the page stays as it is
    el.insertAdjacentHTML('afterend', growHTML(st, K));
    const now = el.nextElementSibling; el.remove(); now.classList.add('is-pick'); K.stills(now); wireGrow(now, st, K);
    const f = now.querySelector('.gw-t.is-sel'); if (f) f.focus({ preventScroll: true });
  });
}
export const LOOK = { scene: flight, air: '', badge, ms, extra: (s, K) => (s.grow ? growHTML(s, K) : ''), wire: (el, s, K) => { if (s.grow) wireGrow(el, s, K); } };
