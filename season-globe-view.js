// A snow globe somebody filled themselves (Your Globe, a Seasonal Pass's own part): how it looks, how it's shaken, and the editor.
// Loaded by the pass's page (season-globe.js) and by profiles (paintProfileKeep in script.js), once the server names this file.
// What may be in it is decided by the server (globeFrom in functions/_lib/frixion-season-extra.js).
import { MINI, SKIES, STANDS, SNOWS, FLOOR, GX, GY, GR, globe, things, sizeOf, starAt, n, r1 } from './season-art-14.js?v=1';

let sheet = null;
export const dress = () => sheet || (sheet = new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'season-globe-view.css?v=2'; l.onload = l.onerror = () => done(); document.head.appendChild(l); }));
const say = (m, type) => toast(m, type), TIMES = v => (v === 1 ? 'Shaken once' : v ? `Shaken ${v.toLocaleString()} times` : '');
const read = k => ({ t: k.t.map(v => { const [key, x, y, s, f] = v.split(','); return { k: key, x: +x, y: +y, s: +s, f: +f }; }).filter(t => MINI[t.k]), sky: k.k, stand: k.b, snow: k.w, on: k.on !== false });
const write = d => ({ t: d.t.map(t => [t.k, t.x, t.y, t.s, t.f].join()), k: d.sky, b: d.stand, w: d.snow, on: d.on });

// ---------- the snow that always falls in it, and what lies on its ground ----------
const bit = (kind, c, r) => (kind === 'party' ? `<path d="M${-r} ${-r * .6}h${r * 2}v${r * 1.2}h${-r * 2}z" fill="${c}"/>` : kind === 'stars' ? starAt(0, 0, r1(r * 1.7), [c, '#fff', c]) : kind === 'gold' ? `<path d="M0 ${r1(-r * 1.3)}L${r} 0 0 ${r1(r * 1.3)} ${-r} 0z" fill="${c}"/>` : `<circle r="${r}" fill="${c}"/>`);
function falling(d) {
  const [, colors] = SNOWS[d.snow] || SNOWS.snow, k = d.sky === 'storm' ? 34 : 15;
  const lies = d.snow === 'snow' ? '' : n(26, i => { const a = (i * 2.4) % 6.283, q = Math.sqrt((i + .5) / 26); return `<g transform="translate(${r1(150 + Math.cos(a) * q * 104)} ${r1(219 + Math.sin(a) * q * 30)})rotate(${i * 47})">${bit(d.snow, colors[i % colors.length], 1.3)}</g>`; });
  return lies + `<g class="gv-snow">${n(k, i => `<g class="gv-f" style="--t:${r1(9 + (i * 3.7) % 7)}s;--d:-${r1((i * 5.3) % 16)}s;--w:${i % 2 ? 9 : -9}px;--y:${r1((i * 67.3) % 210)}px"><g transform="translate(${r1(32 + (i * 83.7) % 236)} ${r1((i * 61) % 30)})rotate(${i * 31})">${bit(d.snow, colors[i % colors.length], r1(1.3 + (i * .7) % 1.3))}</g></g>`)}</g>`;
}
const picture = (d, id, more = {}) => globe({ sky: d.sky, stand: d.stand, t: d.t }, { id, attr: 'aria-hidden="true" focusable="false"', mid: falling(d), ...more });

// ---------- shaking it: the snow whirls up, turns with the water and sinks again ----------
const runs = new WeakMap();
export function shake(box, kind) {
  const cv = box.querySelector('canvas'), still = fxStill(), [, colors] = SNOWS[kind] || SNOWS.snow; if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), size = Math.round(cv.clientWidth * dpr) || 260, c = cv.getContext('2d'), old = runs.get(cv); cv.width = cv.height = size;
  const all = old ? old.all : Array.from({ length: cv.clientWidth < 200 ? 120 : 190 }, (_, i) => { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()); return { x: 130 + Math.cos(a) * q * 105, y: 214 + Math.sin(a) * q * 30, floor: 176 + Math.random() * 62, r: 1 + Math.random() * 1.7, c: colors[i % colors.length], vx: 0, vy: 0, a: Math.random() * 6, lie: 0, p: Math.random() * 6.3 }; });
  if (old) cancelAnimationFrame(old.id);
  const draw = () => {
    c.setTransform(size / 260, 0, 0, size / 260, 0, 0); c.clearRect(0, 0, 260, 260);
    for (const p of all) {
      const o = Math.max(0, 1 - p.lie); if (!o) continue; c.globalAlpha = o; c.fillStyle = p.c;
      if (kind === 'snow') { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.3); c.fill(); continue; }
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath();
      if (kind === 'party') { const h = Math.abs(Math.cos(p.a * 1.7 + p.p)) * p.r * 1.3 + .4; c.rect(-p.r * 1.3, -h / 2, p.r * 2.6, h); } else if (kind === 'gold') { c.moveTo(0, -p.r * 1.4); c.lineTo(p.r, 0); c.lineTo(0, p.r * 1.4); c.lineTo(-p.r, 0); } else for (let i = 0; i < 10; i++) { const q = p.r * (i % 2 ? .9 : 2.1), b = i * .6283; c.lineTo(Math.sin(b) * q, -Math.cos(b) * q); }
      c.fill(); c.restore();
    }
    c.globalAlpha = 1;
  };
  if (still) { all.forEach(p => { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * 122; p.x = 130 + Math.cos(a) * q; p.y = 130 + Math.sin(a) * q; p.lie = 0; }); draw(); const id = setTimeout(() => c.clearRect(0, 0, 260, 260), 2600); void id; return; }
  const g = cv.parentNode; g.classList.remove('is-shake'); void g.offsetWidth; g.classList.add('is-shake');
  const dir = Math.random() < .5 ? 1 : -1, R = { all, id: 0 }; let t = 0, last = performance.now();
  for (const p of all) { p.lie = 0; p.vx += (Math.random() - .5) * 240; p.vy = -60 - Math.random() * 250; }
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    const whirl = 3.1 * Math.exp(-t / 1.5) * dir; let busy = 0;
    for (const p of all) {
      if (p.lie > 0) { p.lie += dt * .7; if (p.lie < 1) busy++; continue; }
      busy++;
      const dx = p.x - 130, dy = p.y - 130, ease = Math.min(1, dt * 2.6), sink = 15 + p.r * 9;
      p.vx += (-dy * whirl + Math.sin(t * 1.3 + p.p) * 9 - p.vx) * ease; p.vy += (dx * whirl * .8 + sink * Math.min(1, t / 2.4) - p.vy) * ease;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += dt * (1.5 + whirl);
      const qx = p.x - 130, qy = p.y - 130, q = Math.hypot(qx, qy); if (q > 125) { p.x = 130 + qx / q * 125; p.y = 130 + qy / q * 125; const o = (p.vx * qx + p.vy * qy) / q; if (o > 0) { p.vx -= o * qx / q; p.vy -= o * qy / q; } }
      if (t > 2 && p.y > p.floor) p.lie = .01;
    }
    draw();
    if (busy && t < 22 && cv.isConnected) R.id = requestAnimationFrame(step); else { runs.delete(cv); c.clearRect(0, 0, 260, 260); }
  };
  R.id = requestAnimationFrame(step); runs.set(cv, R);
}

// ============================================================
// ON A PROFILE. keep: what the server sent. o: { own, name }
// ============================================================
export async function mount(box, keep, { own, name }) {
  const key = JSON.stringify([name, keep]); if (box.dataset.gv === key) return;
  box.dataset.gv = key; await dress(); if (box.dataset.gv !== key) return;
  const d = read(keep); let asked = own;
  box.innerHTML = `<h3>Snow Globe${own && !keep.on ? ' <span class="profile-orbs-note">Hidden from others</span>' : ''}</h3><div class="gv-p"><button type="button" class="gv-g" data-gv="shake" aria-label="Shake the snow globe">${picture(d, 'gp')}<canvas aria-hidden="true"></canvas></button><div class="gv-pr"><button type="button" class="pa-btn" data-gv="shake">Shake</button>${own ? '<button type="button" class="pa-btn" data-gv="edit">Edit</button>' : ''}<span class="gv-n" aria-live="polite">${TIMES(keep.n)}</span></div></div>`;
  box.onclick = async e => {
    const b = e.target.closest('[data-gv]'); if (!b) return;
    if (b.dataset.gv === 'edit') { openEditor(b); return; }
    shake(box, d.snow); if (asked) return; asked = true;     // (the server hears of it once, everything after that is only for the eyes)
    try { const j = await orbsCall('season', { action: 'shake', of: name }); if (box.dataset.gv === key) box.querySelector('.gv-n').textContent = TIMES(j.shaken); } catch (err) { asked = false; }
  };
}
// The editor in a window over the profile
async function openEditor(from) {
  from.disabled = true;
  try { const st = FxSeason.state(); if (!st || !st.globe) await FxSeason.call('globe', { open: true }); } catch (e) { say(e.message, 'error'); from.disabled = false; return; }
  from.disabled = false;
  const el = document.createElement('div'); el.className = 'gv-over'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Your Globe');
  el.innerHTML = '<div class="gv-win"><div class="gv-wh"><h3>Your Globe</h3><button type="button" class="gv-x" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div><div class="gv-ed"></div></div>';
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } else if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled), input, [tabindex="0"]')].filter(x => x.getClientRects().length), a = document.activeElement, end = e.shiftKey ? f[0] : f[f.length - 1]; if (!el.contains(a) || a === end) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); } } };
  const close = () => { document.removeEventListener('keydown', key, true); el.remove(); document.querySelectorAll('.gv-ed').forEach(b => edit(b)); const back = from.isConnected ? from : document.querySelector('#profile-keep [data-gv="edit"]'); if (back) back.focus({ preventScroll: true }); };     // (the page under it shows what was made in the window)
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.gv-x')) close(); }); document.addEventListener('keydown', key, true);
  document.body.appendChild(el); edit(el.querySelector('.gv-ed'), { saved: () => { const p = document.getElementById('profile-keep'); if (p && p.dataset.who === myUid) paintProfileKeep(myUid, true, FxSeason.state().keep); } }); el.querySelector('.gv-x').focus({ preventScroll: true });
}

// ============================================================
// THE EDITOR. What you're making stays here while the page is drawn again, until it's saved
// ============================================================
const FIRST = { t: [{ k: 'cabin', x: -38, y: 16, s: 1, f: 0 }, { k: 'spruce', x: 46, y: 10, s: 1, f: 0 }, { k: 'snowman', x: 18, y: 42, s: 1, f: 0 }], sky: 'night', stand: 'oak', snow: 'snow', on: true };
const TABS = [['t', 'Things'], ['k', 'Sky'], ['b', 'Stand'], ['w', 'Snow']], KIND = { k: ['sky', SKIES], b: ['stand', STANDS], w: ['snow', SNOWS] }, copy = d => ({ ...d, t: d.t.map(t => ({ ...t })) });
let M = null;
const same = (a, b) => JSON.stringify(write(a)) === JSON.stringify(write(b)), sky = t => !!MINI[t.k][4], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Where a thing may be: in the glass, on the snow or above it
function put(t, x, y) {
  const s = sizeOf(t), h = MINI[t.k][2] * s, w = MINI[t.k][1] * s / 2;
  t.y = Math.round(sky(t) ? clamp(y, Math.max(-148, GY - GR + h / 2 + 6 - FLOOR), -8) : clamp(y, 0, 60));
  const off = FLOOR + t.y - GY, half = Math.sqrt(Math.max(0, (GR - 4) ** 2 - off * off)); t.x = Math.round(clamp(x, -Math.min(112, half - w * .55), Math.min(112, half - w * .55)));
}
const frame = (t, grow = 0) => { const s = sizeOf(t), w = Math.max(26, MINI[t.k][1] * s) + grow, h = Math.max(26, MINI[t.k][2] * s) + grow; return `x="${r1(GX + t.x - w / 2)}" y="${r1(FLOOR + t.y - (sky(t) ? h / 2 : h - grow / 2))}" width="${r1(w)}" height="${r1(h)}"`; };
const name = k => MINI[k][0], ICON = { flip: 'M10 3v14M7.500 6L3 14h4.500zM12.500 6L17 14h-4.500z', less: 'M4 10h12', more: 'M4 10h12M10 4v12', gone: 'M4 6h12M8 6V4h4v2M5.500 6l.8 11h7.400l.8-11' }, ico = k => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
export function edit(box, { saved } = {}) {
  const st = FxSeason.state(), rules = st && st.globe; if (!rules) return;
  const keep = st.keep, base = JSON.stringify(keep ? write(read(keep)) : 0);
  if (M && M.busy && keep) { M.base = base; M.old = read(keep); }     // (being saved right now: what was changed meanwhile stays)
  else if (!M || M.base !== base) M = { base, old: keep ? read(keep) : null, d: keep ? read(keep) : copy(FIRST), tab: M ? M.tab : 't', sel: -1, at: 0 };
  const has = lv => lv <= rules.level, of = kind => rules.open.filter(([, k]) => (kind === 't' ? k === 't' || k === 's' : k === kind)), count = k => M.d.t.filter(t => t.k === k).length, $ = q => box.querySelector(q);
  box.classList.add('gv-ed');
  box.innerHTML = `<div class="gv-l"><div class="gv-g"></div><div class="gv-bar"></div></div><div class="gv-r"><div class="gv-tabs" role="tablist" aria-label="Your Globe">${TABS.map(([k, label]) => `<button type="button" role="tab" data-tab="${k}">${label}</button>`).join('')}</div><div class="gv-list" role="tabpanel"></div><div class="gv-foot"><label class="gv-on"><span class="toggle-switch"><input type="checkbox" role="switch"><span class="toggle-slider"></span></span>Show on my profile</label><div class="gv-save"></div></div></div>`;
  const hit = (h, t, i) => `<g class="gv-t${M.pop === i ? ' is-new' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${name(t.k)}"><rect ${frame(t)} fill="#fff" fill-opacity="0"/><g class="gv-d">${h}</g></g>`;
  const ring = () => { const t = M.d.t[M.sel]; return t ? `<rect ${frame(t, 8)} rx="5"/>` : ''; };
  const paintGlobe = () => { $('.gv-g').innerHTML = picture(M.d, 'ge', { thing: hit, attr: 'class="is-edit"', over: `<g class="gv-sel">${ring()}</g>` }) + '<canvas aria-hidden="true"></canvas>'; M.pop = -1; };
  const paintThings = () => { $('.gl-things').innerHTML = things(M.d, hit); $('.gv-sel').innerHTML = ring(); };
  const paintBar = () => {
    const t = M.d.t[M.sel], k = M.d.t.length;
    $('.gv-bar').innerHTML = t ? `<b>${name(t.k)}</b><div><button type="button" class="gv-b" data-do="flip">${ico('flip')}Flip</button><button type="button" class="gv-b" data-do="less"${t.s ? '' : ' disabled'}>${ico('less')}Smaller</button><button type="button" class="gv-b" data-do="more"${t.s < 2 ? '' : ' disabled'}>${ico('more')}Bigger</button><button type="button" class="gv-b" data-do="gone">${ico('gone')}Remove</button></div>` : `<b>${k ? `${k} of ${rules.most} things` : 'It is empty.'}</b><div><button type="button" class="gv-b" data-do="shake">Shake</button></div>`;
  };
  const tile = ([lv, kind, key]) => {
    const open = has(lv), thing = kind === 't' || kind === 's'; let art, label, on = false, off = !open, num = '';
    if (thing) { const [nm, w, h, pic] = MINI[key], z = Math.min(66 / w, 52 / h), c = count(key); label = nm; art = `<svg viewBox="0 0 72 56" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(36 ${kind === 's' ? 28 : r1(28 + h * z / 2)})scale(${r1(z * 100) / 100})">${pic()}</g></svg>`; if (c) num = `<i>${c}</i>`; if (c >= rules.same || M.d.t.length >= rules.most) off = true; }
    else {
      const [field, LIST] = KIND[kind]; label = LIST[key][0]; on = M.d[field] === key;
      art = kind === 'k' ? `<svg viewBox="0 0 72 56" aria-hidden="true" fill="none"><defs><clipPath id="gt${key}"><circle cx="150" cy="138" r="129"/></clipPath></defs><g transform="translate(6 -1)scale(.2)"><g clip-path="url(#gt${key})">${SKIES[key][1]('gt' + key + '_')}</g></g></svg>`
        : kind === 'b' ? `<svg viewBox="26 226 248 126" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${STANDS[key][1]()}</svg>`
          : `<svg viewBox="0 0 72 56" aria-hidden="true" fill="none"><circle cx="36" cy="28" r="26" fill="#234d73"/>${n(13, i => `<g transform="translate(${r1(36 + Math.cos(i * 2.4) * Math.sqrt((i + .6) / 13) * 21)} ${r1(28 + Math.sin(i * 2.4) * Math.sqrt((i + .6) / 13) * 21)})rotate(${i * 40})">${bit(key, SNOWS[key][1][i % SNOWS[key][1].length], r1(1.9 + i % 3 * .5))}</g>`)}</svg>`;
    }
    return `<button type="button" class="gv-i${open ? '' : ' is-shut'}${on ? ' is-on' : ''}" data-k="${kind}" data-key="${key}"${off ? ' disabled' : ''}${thing ? '' : ` aria-pressed="${on}"`}>${art}${num}<span>${open ? label.replace(': ', ':<br>') : `Level ${lv}`}</span></button>`;
  };
  const paintList = fresh => { const l = $('.gv-list'), x = l.scrollLeft, y = l.scrollTop; l.className = `gv-list is-${M.tab}`; l.innerHTML = of(M.tab).map(tile).join(''); if (fresh) { l.scrollLeft = l.scrollTop = M.at; } else { l.scrollLeft = x; l.scrollTop = y; } box.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === M.tab))); };
  const paintFoot = () => { const dirty = !M.old || !same(M.old, M.d); $('.gv-on input').checked = M.d.on; $('.gv-save').innerHTML = `${dirty && M.old ? '<button type="button" class="gv-b" data-do="undo">Undo Changes</button>' : ''}<button type="button" class="gv-b is-main" data-do="save"${dirty ? '' : ' disabled'}>${dirty ? 'Save' : 'Saved'}</button>`; };
  const all = () => { paintGlobe(); paintBar(); paintList(); paintFoot(); }, moved = () => { paintThings(); paintBar(); paintFoot(); };
  const hold = i => { M.hush = true; const g = $(`.gv-t[data-i="${i}"]`); if (g) g.focus({ preventScroll: true }); M.hush = false; };
  const choose = i => { if (M.sel === i) return; M.sel = i; $('.gv-sel').innerHTML = ring(); paintBar(); };
  const gone = () => { const k = M.d.t[M.sel].k; M.d.t.splice(M.sel, 1); M.sel = -1; all(); ($(`[data-key="${k}"]`) || $(`[data-tab="${M.tab}"]`)).focus({ preventScroll: true }); };
  const size = by => { const t = M.d.t[M.sel], s = clamp(t.s + by, 0, 2); if (s === t.s) return; t.s = s; put(t, t.x, t.y); moved(); };
  // A new thing goes where most room is
  const add = key => {
    const t = { k: key, x: 0, y: 30, s: 1, f: 0 }, up = sky(t), spots = (up ? [-96, -70, -118, -48] : [34, 18, 50, 4]).flatMap(y => [0, 36, -36, 70, -70, 16, -16].map(x => [x, y]));
    const room = ([x, y]) => Math.min(90, ...M.d.t.filter(o => sky(o) === up).map(o => Math.hypot(o.x - x, (o.y - y) * 1.6))); let best = spots[0]; for (const p of spots) if (room(p) > room(best) + 2) best = p;
    put(t, ...best); M.d.t.push(t); M.sel = M.pop = M.d.t.length - 1; all();
  };
  const act = async (b, how) => {
    const t = M.d.t[M.sel];
    if (how === 'shake') { shake($('.gv-g').parentNode, M.d.snow); return; }
    if (how === 'undo') { M.d = copy(M.old); M.sel = -1; all(); return; }
    if (how === 'save') {
      if (M.busy) return; M.busy = true; b.disabled = true; const sent = copy(M.d);
      try { await FxSeason.call('globe', write(sent)); } catch (e) { M.busy = false; if (b.isConnected) b.disabled = false; say(e.message, 'error'); return; }
      M.busy = false; const k = FxSeason.state().keep; M.old = k ? read(k) : sent; M.base = JSON.stringify(write(M.old)); if (box.isConnected) paintFoot(); say('Your globe is saved.'); if (saved) saved(); return;
    }
    if (!t) return;
    if (how === 'flip') { t.f = t.f ? 0 : 1; moved(); } else if (how === 'gone') gone(); else size(how === 'more' ? 1 : -1);
    if (box.isConnected && how !== 'gone') { const next = $(`[data-do="${how}"]`); if (next && !next.disabled) next.focus({ preventScroll: true }); }
  };
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
    if (b.dataset.tab) { M.tab = b.dataset.tab; M.at = 0; paintList(true); return; }
    if (b.dataset.do) { act(b, b.dataset.do); return; }
    if (b.dataset.key) { const { k, key } = b.dataset; if (k === 't' || k === 's') add(key); else { M.d[KIND[k][0]] = key; paintGlobe(); paintList(); paintFoot(); } const again = $(`[data-key="${key}"]`); if (again && !again.disabled) again.focus({ preventScroll: true }); else if (k === 't' || k === 's') hold(M.sel); }
  };
  box.onchange = e => { if (e.target.matches('.gv-on input')) { M.d.on = e.target.checked; paintFoot(); } };
  $('.gv-list').addEventListener('scroll', e => { M.at = e.target.scrollLeft || e.target.scrollTop; }, { passive: true });
  // dragging with the mouse or a finger, and the same with the arrow keys
  const g = $('.gv-g'); let drag = null;
  const spot = e => { const r = g.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 300, (e.clientY - r.top) / r.height * 352]; };
  g.onpointerdown = e => { if (e.button) return; const el = e.target.closest('.gv-t'); if (!el) { choose(-1); return; } e.preventDefault(); const i = Number(el.dataset.i), t = M.d.t[i], [x, y] = spot(e); choose(i); hold(i); drag = { i, x: x - t.x, y: y - t.y, id: e.pointerId }; g.setPointerCapture(e.pointerId); g.classList.add('is-drag'); };
  g.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const t = M.d.t[drag.i], [x, y] = spot(e), was = t.x + ',' + t.y; put(t, x - drag.x, y - drag.y); if (was !== t.x + ',' + t.y) { drag.moved = true; paintThings(); } };
  g.onpointerup = g.onpointercancel = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; g.classList.remove('is-drag'); hold(d.i); if (d.moved) { paintFoot(); } };
  g.addEventListener('focusin', e => { const el = e.target.closest('.gv-t'); if (el && !M.hush) choose(Number(el.dataset.i)); });
  g.onkeydown = e => {
    const t = M.d.t[M.sel], k = e.key, by = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[k]; if (!t || e.ctrlKey || e.metaKey || e.altKey) return;
    if (by) { put(t, t.x + by[0], t.y + by[1]); moved(); hold(M.sel); } else if (k === 'Delete' || k === 'Backspace') gone(); else if (k === 'f' || k === 'F') { t.f = t.f ? 0 : 1; moved(); hold(M.sel); } else if (k === '+' || k === '-') { size(k === '+' ? 1 : -1); hold(M.sel); } else return;
    e.preventDefault(); e.stopPropagation();
  };
  paintGlobe(); paintBar(); paintList(true); paintFoot();
}
