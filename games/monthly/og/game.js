// OG Frixion, August's limited game: Frixion itself, from the very first version to today's, with real people in it. Everybody starts at zero
// in 1.0; what they do there installs the next version, and the next one is the real old page again.
//   rules.js: the versions, their tasks and what they pay (the server checks them)   page.js: opens an old version in a closed frame
//   stand.js: what the old page talks to in there   old/: the versions themselves   seed.js: what lies in its database at the start
//   tasks.js: how a task is seen   chat.js: the channels everybody shares   places.js: DMs, groups, friends and everybody's own servers   panels.js: the windows of this game   kit.js: icons, sounds, windows
import { K, $, esc, wait, clamp, num, el, line, LOGO, sfx, sound, quiet, win, shut, shown, btn, toast, burst } from './kit.js';
import { VERSIONS, ALL, SKIP, has, ready, count, fresh, ended } from './rules.js';
import { openPage, ahead } from './page.js';
import { start, person as personDoc, num as vnum, CHANNELS, COLORS } from './seed.js';
import { createTasks, PROBE } from './tasks.js';
import { createChat } from './chat.js';
import { createPlaces, hexOf, emoOf, text, older, newer } from './places.js';
import { PANELS, panelAct } from './panels.js';
let G = null; const API = () => window.FrixionGameAPI, PAY = 250;   // (this game's own Orbs for a task)
const newS = () => ({ lines: 1, n: {}, sets: {}, docs: {}, store: {}, gift: 0, sound: true }), store = () => `monthly.og2${G.early ? '.e' : ''}.${G.name}`, ME = () => 'users/' + G.name;
export const game = () => G, V = i => VERSIONS[i].v;
let queue = Promise.resolve();
export function ask(action, body = {}, o) { const g = G, p = queue.then(() => API().monthlyCall(action, { ...body, game: 'og', early: g.early || undefined }, o)); queue = p.catch(() => {}).then(() => wait(150)); return p.then(a => { if (G === g && a && a.me && typeof a.me.g === 'string') { g.v = a.me; if (a.orbs) toast(`${num(a.orbs)} Orbs for your real Frixion account`, 'good'); gifts(); for (const i of a.items || []) toast(`New ${i.cat === 'titles' ? 'title' : 'badge'}: ${i.name}`, 'good'); } return a; }); }

export async function play({ early }) {
  if (G) return; const api = API(), me = api.me(), g = G = { early: !!early, name: me.uid, v: fresh(), S: newS(), skew: 0, room: early ? 'early' : 'all', view: 0, msgs: new Map(CHANNELS.map(c => [c, new Map()])), people: new Map(), here: new Map(), sent: new Set(), done: new Set(), todo: [], did: new Map(), said: {}, dirty: false, savedAt: Date.now(), color: (me.profile && /^#[0-9a-f]{6}$/i.test(me.profile.avatarColor || '') && me.profile.avatarColor) || COLORS[0] }; K.api = api; K.S = g.S; K.g = g;
  K.still = document.documentElement.dataset.epilepsy !== undefined && document.documentElement.dataset.epilepsy !== 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches; K.after = () => { if (G && G.page && matchMedia('(hover: hover)').matches) G.page.el.focus(); };
  if (!document.getElementById('og-css')) { const l = document.createElement('link'); l.id = 'og-css'; l.rel = 'stylesheet'; l.href = new URL('./og.css?v=3', import.meta.url).href; const p = new Promise(r => { l.onload = l.onerror = r; }); document.head.append(l); await p; if (G !== g) return; }
  K.root = el(`<div id="monthly" class="og" tabindex="-1"><header class="og-bar"></header><div class="og-page"><div class="og-hold"></div></div><div class="og-toasts" role="status"></div></div>`); document.body.append(K.root); K.root.classList.toggle('still', K.still); new ResizeObserver(fit).observe($('.og-hold')); boot('Loading'); K.root.addEventListener('click', click); K.root.addEventListener('pointerdown', sound, { capture: true }); K.root.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
  g.key = e => { if (!K.root || document.querySelector('.fg-overlay.fg-arcade:not([hidden])')) return; if (e.key === 'Escape') { e.stopPropagation(); if (shown() && !shown().box.querySelector('.keep')) shut(); } else if (K.root.contains(e.target) || e.target === document.body) e.stopPropagation(); }; window.addEventListener('keydown', g.key, true); g.hide = () => { if (document.visibilityState === 'hidden') save(true); }; document.addEventListener('visibilitychange', g.hide); window.addEventListener('pagehide', g.hide);
  try { const a = await ask('state'); if (G !== g) return; g.v = a.me; g.owner = !!a.owner; g.staff = !!(api.rank && api.rank() >= 2); g.skew = a.now - Date.now(); g.ends = a.ends; g.wiped = a.wiped || 0; load(a.blob); } catch (e) { if (e && e.status === 403) { stop(); throw e; } g.offline = true; load(null); }
  if (G !== g) return; if (!g.v.at) ask('play').catch(() => {}); if (api.playing && !early) api.playing('OG Frixion');
  g.log = new Map((api.updates ? api.updates() : []).map(u => [u.v, u])); g.tick = setInterval(tick, 1000); connect(); if (g.places) await Promise.race([g.places.ready, wait(3000)]); if (G !== g) return; await open(g.v.c || 0); if (G !== g) return; gifts(); if (!g.v.c && !g.S.in) { g.S.in = 1; PANELS.hello(); } check();
}
export function stop() {
  const g = G; if (!g) return; save(true); shut(true); clearInterval(g.tick); clearTimeout(g.crowdT); window.removeEventListener('keydown', g.key, true); document.removeEventListener('visibilitychange', g.hide); window.removeEventListener('pagehide', g.hide); if (g.chat) g.chat.stop(); if (g.places) g.places.stop(); if (g.page) g.page.close(); G = null; K.g = null; quiet(); if (K.root) K.root.remove(); K.root = null; if (!g.early && API().playing) API().playing('');
}
// ---------- the save: what the player made in the old versions, as the documents of their database ----------
function load(blob) { const g = G, l = []; for (const b of [blob, (() => { try { return localStorage.getItem(store()); } catch (e) { return null; } })()]) { try { const v = b && JSON.parse(b); if (v && v.w && v.w.docs && v.t > (g.wiped || 0) && (b === blob || (v.o || 0) === (g.wiped || 0))) l.push(v); } catch (e) {} } const v = l.sort((a, b) => b.t - a.t)[0]; if (v) Object.assign(g.S, newS(), v.w); if (g.S.c0 === undefined) g.S.c0 = g.color; tasksNew(); }
const tasksNew = () => { const g = G; g.tasks = createTasks({ S: g.S, me: g.name, ver: () => vnum(V(g.view)), up: () => { touch(); check(); } }); };
export function touch() { if (G) G.dirty = true; }
// the documents that fit: the account first, then the servers and what is in them, messages (new ones first) as long as there is room
function slim() {
  const g = G, w = p => (p === ME() ? 0 : /\/messages\//.test(p) ? 4 : /^servers\/[^/]+$|^(rngSaves|eggs|meta|loans|orbDays)\/|^referralCodes\/[a-z]+_(user|tx)_/.test(p) ? 1 : /^servers\//.test(p) ? 2 : 3), l = Object.entries(g.S.docs).map(([p, d]) => [p, d, JSON.stringify(d).length, w(p)]).sort((a, b) => a[3] - b[3] || (a[3] === 4 ? (b[0].split('/').pop() < a[0].split('/').pop() ? -1 : 1) : 0)); let left = 50000; const o = {};
  for (let [p, d, n, k] of l) { if (k === 0 && n > 30000) { d = { ...d, avatarUrl: null }; n = JSON.stringify(d).length; } if (n > left || k && n > 12000) continue; left -= n + p.length + 6; if (left < 0) break; o[p] = d; } const st = {}; let q = 5000; for (const [k, v] of Object.entries(g.S.store)) if (v.length < 1500 && (q -= k.length + v.length) > 0) st[k] = v; return { ...g.S, docs: o, store: st };
}
function save(now) { const g = G; if (!g || g.busy && !now || !g.dirty && !now || g.saving && !now) return; const blob = JSON.stringify({ v: 1, t: Date.now() + g.skew, o: g.wiped || 0, w: slim() }), sum = `Version ${V(g.v.c)}`; g.dirty = false; g.savedAt = Date.now(); try { localStorage.setItem(store(), blob); } catch (e) {} const body = { blob, sum, since: g.wiped }; if (now) { API().monthlyCall('save', { ...body, game: 'og', early: g.early || undefined }, blob.length < 60000 ? { keepalive: true } : undefined).catch(() => {}); return; } g.saving = true; ask('save', body).then(a => { if (G === g) { g.saving = false; if (a.gone) { g.wiped = a.wiped; wiped(); } } }, () => { if (G === g) { g.saving = false; g.dirty = true; } }); }
export function wiped() { const g = G; try { localStorage.removeItem(store()); } catch (e) {} g.S = K.S = { ...newS(), in: 1, c0: g.color }; g.v = fresh(); g.done = new Set(); g.todo = []; tasksNew(); if (g.places && g.places.live) g.places.reset(); shut(true); ask('play').catch(() => {}); toast('Your progress was reset.'); open(0); }
const leftText = () => { const s = Math.max(0, G.ends - Date.now() - G.skew) / 1000; return s > 172800 ? `${Math.floor(s / 86400)} days left` : s > 7200 ? `${Math.floor(s / 3600)} hours left` : `${Math.ceil(s / 60)} minutes left`; }; export const left = () => (G.ends && !G.early ? leftText() : '');
function tick() {
  const g = G; if (!g) return; if (g.dirty && Date.now() - g.savedAt > 15000) save(); if (g.ends && Date.now() + g.skew > g.ends + 60000 && !g.early) { g.ends = 0; toast('OG Frixion has ended. It comes back in December.'); }
  if (g.page && g.up && document.visibilityState === 'visible') run(PROBE).then(p => { if (G === g && p) { if (g.phone || Math.min(innerWidth, innerHeight) < 620) p.w = Math.min(p.w, 390); g.tasks.look(p); if (p.s && p.c) g.S.at = [p.s, p.c]; } });
}
// ---------- an old version on the screen ----------
export const run = (x, d) => { const g = G, id = 'a' + (g.runs = (g.runs || 0) + 1); if (!g.page) return Promise.resolve(null); return new Promise(r => { g.did.set(id, r); g.page.send('do', { x, d, id }); setTimeout(() => { if (g.did.delete(id)) r(null); }, 4000); }); };
function boot(text, i) { const o = $('.og-boot'); if (o) o.remove(); const b = el(`<div class="og-boot"><span class="og-logo">${LOGO}</span><b>Frixion${i === undefined ? '' : ' ' + V(i)}</b><small>${esc(text)}</small><span class="og-prog"><i></i></span></div>`); $('.og-page').append(b); return b; }
const ver = () => vnum(V(G.view)), chatDocs = () => { const o = {}; for (const [c, l] of G.msgs) for (const [id, m] of l) o[`servers/og/channels/${c}/messages/${id}`] = older(ver(), m); return o; }, folk = () => [...G.people].filter(([n]) => n !== G.name).map(([n, p]) => [n, p.color, n, p.pic, p.out]), placeDocs = () => (G.places && G.places.live ? G.places.docs() : {});
const alive = n => ({ online: true, lastChanged: Date.now(), connections: { a: { idle: false, mobile: false, at: Date.now(), seen: Date.now() } }, ...(n ? {} : {}) });
export async function open(i, quietly) {
  const g = G; if (!g || g.opening) return; g.opening = true; g.up = false; const gen = g.gen = (g.gen || 0) + 1; shut(true); const b = boot(quietly || 'Opening', i); if (g.page) { g.page.close(); g.page = null; } g.view = i; K.c = i; bar(); const v = V(i);
  const IN = start({ v, name: g.name, color: g.color, docs: { ...g.S.docs, ...chatDocs(), ...placeDocs() }, store: g.S.store, people: folk(), here: [...g.here.keys()] }); g.S.docs[ME()] = IN.docs[ME()]; IN.at = g.S.at || ['og']; { const t = g.S.on || (g.S.on = {}), d = x => new Date(x).setHours(0, 0, 0, 0); t[v] = t[v] || Date.now(); IN.days = Math.round((d(Date.now()) - d(t[v])) / 864e5); } IN.phone = innerWidth < 620 || g.phone; IN.places = !!(g.places && g.places.live);
  try { const up = new Promise(r => { g.upped = r; }); const pg = await openPage($('.og-hold'), v, IN, (k, d) => { if (G === g && g.gen === gen) hear(k, d); }); if (G !== g || g.gen !== gen) { pg.close(); return; } g.page = pg; await Promise.race([up, wait(20000)]); }
  catch (e) { if (G !== g) return; g.opening = false; console.error(e); b.querySelector('small').textContent = 'This version could not be loaded.'; b.querySelector('.og-prog').replaceWith(el(`<div class="og-line">${btn('Try again', 'again', 'main')}${btn('Leave', 'leave')}</div>`)); return; }
  if (g.page) { put({ ...chatDocs(), ...placeDocs() }); }   // (what others wrote while it was opening)
  fit(); if (g.fitted && !g.turn && innerHeight > innerWidth) { g.turn = 1; toast('There was no phone layout yet. Turn your phone sideways to see more.'); }
  if (G !== g) return; g.up = true; g.opening = false; await run(`(async () => { const w = n => new Promise(r => setTimeout(r, n)); for (let i = 0; i < 60; i++) { const a = document.getElementById('app'); if (myProfile && a && a.offsetParent !== null || a && getComputedStyle(a).display !== 'none' && myProfile) break; await w(50); } await w(120); for (const id of [__d[0], 'og']) { const s = await db.collection('servers').doc(id).get(); if (!s.exists) continue; await selectServer({ id, ...s.data() }); if (__d[1] && id === __d[0]) { const c = await db.collection('servers').doc(id).collection('channels').doc(__d[1]).get(); if (c.exists) { await new Promise(r => setTimeout(r, 60)); selectChannel({ id: c.id, ...c.data() }); } } return; } })()`, IN.at);
  crowd(); here(); bar(); await wait(K.still ? 0 : 250); if (G !== g) return; b.classList.add('out'); setTimeout(() => b.remove(), K.still ? 0 : 320); if (i + 1 < ALL) ahead(V(i + 1)); if (g.page && matchMedia('(hover: hover)').matches && !shown()) g.page.el.focus();
}
// up to 2.2 there was no layout for phones: on a narrow screen the page is laid out wider and made smaller
export function fit() {
  const g = G, h = $('.og-hold'), f = h && h.querySelector('iframe'); if (!g || !f) return; const w = h.clientWidth, W = 640; g.fitted = w < W && w > 0 && vnum(V(g.view)) < 107;
  f.style.cssText = g.fitted ? `width:${W}px;height:${Math.ceil(h.clientHeight * W / w)}px;transform:scale(${w / W});transform-origin:0 0` : '';
}
function hear(k, d) {
  const g = G; if (!g) return;
  if (k === 'up') g.upped && g.upped(); else if (k === 'did') { const r = g.did.get(d.id); if (r) { g.did.delete(d.id); r(d.r); } } else if (k === 'db') fromPage(Array.isArray(d.list) ? d.list : []); else if (k === 'store') { g.S.store = Object.fromEntries(Object.entries(d.v || {}).filter(([a, b]) => typeof b === 'string' && a.length < 80).slice(0, 200)); g.tasks.store(g.S.store); touch(); }
  else if (/^(see|who|code|join)$/.test(k)) serve(k, d); else if (k === 'srv') g.tasks.srv(d); else if (k === 'tap') { g.tasks.tap(Array.isArray(d.l) ? d.l.map(String) : []); if (shown()) shut(); } else if (k === 'out') { toast('You stay signed in here. Leave is at the top.'); open(g.view); } else if (k === 'again') open(g.view); else if (k === 'err' && K.debug) console.warn('old page:', d.m, d.at, d.s || '');
}
// what the old page wrote into its database: the shared channels go to everybody, the rest is the player's own
const OLD = /^(referralCodes|loans|orbDays|chessGames)\//;   // (what the old servers keep: cards, the job, what is on its way)
const KEEP = p => p === ME() || p.startsWith(ME() + '/meta/') || /^(servers|dms|groupDMs|customEmojis|stickers|redeemCodes)\//.test(p) || p === 'meta/earn' || p === 'eggs/' + G.name || p === 'rngSaves/' + G.name || p === 'gagSaves/' + G.name || OLD.test(p);
function fromPage(l) {
  const g = G, own = []; for (const w of l) { if (typeof w.p !== 'string' || w.p.length > 300) continue; const p = w.p.split('/'); if (p[0] === 'servers' && p[1] === 'og') { if (p[2] === 'channels' && p[4] === 'messages' && p.length === 6 && g.msgs.has(p[3]) && !shared(p[3], p[5], w)) continue; own.push(w); continue; } const all = !!g.places && g.places.local(w); if (!all && /^(dms|groupDMs)$/.test(p[0]) && p[2] === 'messages' && w.n && !/bot-/.test(p[1])) once('dm', 'Direct messages stay on your own screen right now. The others can\'t be reached.'); own.push(w); if (all) { if (g.S.docs[w.p]) { delete g.S.docs[w.p]; touch(); } continue; } if (!KEEP(w.p)) continue; if (w.v === null) delete g.S.docs[w.p]; else { g.S.docs[w.p] = w.v; lean(w.p); if (w.p === ME() && g.places) g.places.friends(w.v); } touch(); }
  g.tasks.db(own);
}
// what an old page asks for: a channel's messages before it shows them, somebody it doesn't know, a server's invite, and to join one
async function serve(k, d) { const g = G, pg = g.page, P = g.places; let v = null, e; try { if (k === 'see') await P.see(String(d.p)); else if (k === 'who') v = await who(String(d.n)); else if (k === 'code') await P.code(d.c); else await P.join(String(d.i)); } catch (x) { e = 1; } if (pg) pg.send('gave', { id: d.id, v, ...(e ? { e } : {}) }); }
async function who(n) { const g = G; if (g.people.has(n)) return true; if (!/^[\w.-]{1,40}$/.test(n) || !API().db) return false; const s = await API().db.collection('users').doc(n).get(); if (!s.exists || G !== g) return false; person(n, true); put({ ['users/' + n]: personDoc(n), ['accounts/u_' + n]: { username: n } }); return true; }
// Pictures are up to 70 KB in the old pages. What is kept of them is small, so that a server with a picture fits into the save
const tiny = new Map(), waits = new Map();   // (picture -> its small one; who waits for one that is being made)
const deep = (v, f) => (typeof v === 'string' ? (v.length > 9000 && v.startsWith('data:') ? f(v) : v) : Array.isArray(v) ? v.map(x => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v);
function lean(p) {
  const g = G, d = g.S.docs[p]; if (!d) return; let later = false, hit = false; const n = deep(d, u => { hit = true; if (!/^data:image\//.test(u)) return 'data:,'; const t = tiny.get(u); if (t) return t; later = true; if (waits.has(u)) waits.get(u).add(p); else small(u, p); return u; });
  if (!hit) return; g.S.docs[p] = n; if (!later) { if (p === ME()) put({ [p]: n }); touch(); }
}
function small(url, p) {
  const g = G; waits.set(url, new Set([p])); const end = u => { const l = waits.get(url); waits.delete(url); tiny.set(url, u); if (tiny.size > 60) tiny.delete(tiny.keys().next().value); if (G === g) for (const q of l) lean(q); }, i = new Image(); i.onerror = () => end('data:,');
  i.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 160 / Math.max(i.width, i.height, 1)); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); let u = c.toDataURL('image/webp', 0.8); if (u.length > 6000) u = c.toDataURL('image/webp', 0.4); if (u.length > 9000) u = c.toDataURL('image/jpeg', 0.3); end(u.length < 9000 ? u : 'data:,'); };
  i.src = url;
}
export const put = d => { if (G.page) G.page.send('put', d); };
export function earn(n) { const g = G, d = g.S.docs[ME()]; if (!d || !n) return; d.orbs = Math.max(0, Math.floor((+d.orbs || 0) + n)); put({ [ME()]: d }); touch(); }
export function gifts() { const g = G, n = (g.v.gift || 0) - (g.S.gift || 0); if (n > 0 && g.S.docs[ME()]) { g.S.gift = g.v.gift; earn(n); toast(`${num(n)} Orbs of OG Frixion`, 'good'); } }
// ---------- the channels everybody shares ----------
const raw = x => String(x || '').trim().slice(0, 500), clean = x => text(x || '', 500), chap = () => Math.min(40, Math.floor(G.v.c * 40 / (ALL - 1))), at = (c, id) => `servers/og/channels/${c}/messages/${id}`, once = (k, t) => { if (!G.said[k]) { G.said[k] = 1; toast(t); } };
// a message of a shared channel changed in the old page. Returns whether it counts for the tasks
function shared(c, id, w) {
  const g = G, l = g.msgs.get(c), was = l.get(id), back = () => put({ [at(c, id)]: older(ver(), was) || null }), live = g.chat && !g.lost;
  if (w.v === null) { if (!was) return false; if (was.uid !== g.name && !g.staff) { back(); once('del', 'Only your own messages can be deleted in the shared channels.'); return false; } l.delete(id); if (live) g.chat.remove(c, id).catch(() => { l.set(id, was); back(); }); return false; }
  if (!was) {
    if (w.v.uid !== g.name) return true; const x = raw(w.v.text); l.set(id, w.v); g.sent.add(id);
    if (!x) { once('pic', 'Pictures, stickers and polls stay on your own screen. The others see text.'); return true; } if (w.v.poll) once('pic', 'Polls stay on your own screen. The others see text.'); if (!live) { once('lost', 'The others can\'t be reached right now. Your messages stay on your own screen.'); return true; }
    const r = w.v.replyTo && String(w.v.replyTo.id || ''); g.chat.send(c, { v: chap(), x: api1(x), ...(r && r.length <= 24 ? { r } : {}) }, id).catch(() => { if (G !== g) return; l.delete(id); put({ [at(c, id)]: null }); sfx('bad'); toast('That was too fast. Wait a second and send it again.'); }); return true;
  }
  w = { ...w, v: newer(ver(), was, w.v) }; if (w.v.uid === g.name && w.v.text !== was.text) { const x = raw(w.v.text); if (x && live) g.chat.edit(c, id, api1(x)).catch(() => {}); } else if (w.v.uid !== g.name && w.v.text !== was.text) { back(); return false; }
  const my = d => Object.entries((d && d.reactions) || {}).filter(([, a]) => Array.isArray(a) && a.includes(g.name)).map(([e]) => e), a = my(was), b = my(w.v); if (live) for (const e of new Set([...a, ...b])) { const y = b.includes(e), k = hexOf(e); if (y !== a.includes(e) && k.length <= 24 && !/^:/.test(e)) g.chat.like(c, id, k, y).catch(() => {}); } l.set(id, w.v); return true;
}
const api1 = x => { try { return String(API().filterText(x) || x); } catch (e) { return x; } };
// (out: they were never seen in here, so they aren't in the server Frixion)
function person(n, out) { const g = G; if (!n || n === g.name) return; const was = g.people.get(n); if (was) { if (was.out && !out) { was.out = false; crowd(); } return; } g.people.set(n, { out: !!out }); API().personOf(n).then(p => { if (G !== g || !p) return; g.people.set(n, { out: (g.people.get(n) || {}).out, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '', pic: /^https:\/\/res\.cloudinary\.com\//.test(p.pic) ? p.pic : '', name: p.name }); crowd(); }).catch(() => {}); crowd(); }
// who is known and who is here, for the old page's member list
function crowd() { const g = G; clearTimeout(g.crowdT); g.crowdT = setTimeout(() => { if (G !== g || !g.page) return; const d = start({ v: V(g.view), name: g.name, color: g.color, docs: {}, people: folk() }).docs, o = { 'servers/og': d['servers/og'] }, p = {}; for (const [n] of g.people) { o['users/' + n] = d['users/' + n]; o['accounts/u_' + n] = d['accounts/u_' + n]; const v = g.here.has(n) ? alive() : null; p['presence/' + n] = v; p['presence/u_' + n] = v; } put(o); g.page.send('live', p); }, 400); }
function connect() {
  const g = G, { rtdb, firebase } = API(); if (!rtdb || !firebase) return; const doc = (c, id, m) => { const l = g.msgs.get(c), r = m.r && l.get(m.r), old = l.get(id); return { text: c === 'updates' ? `Installed Frixion ${/^[0-9.]+$/.test(m.x) ? m.x : ''}` : api1(clean(m.x)), uid: m.u, username: m.u, createdAt: { $t: m.t }, reactions: (old && old.reactions) || {}, ...(m.e ? { edited: true } : {}), ...(r ? { replyTo: { id: m.r, uid: r.uid, username: r.username, text: String(r.text).slice(0, 120) } } : {}) }; };
  const show = (c, id, m, news) => { if (!m || typeof m.u !== 'string' || !g.msgs.has(c) || g.blocked && g.blocked.has(m.u)) return; const l = g.msgs.get(c); if (news && g.sent.has(id) && l.has(id)) return; person(m.u); const d = doc(c, id, m); l.set(id, l.has(id) && m.u === g.name ? { ...l.get(id), ...d } : d); if (l.size > 80) { const k = l.keys().next().value; l.delete(k); } put({ [at(c, id)]: older(ver(), l.get(id)) }); };
  g.chat = createChat({ rtdb, firebase, room: g.room, name: g.name, on: {
    add: (c, id, m) => show(c, id, m, true), change: (c, id, m) => show(c, id, m), gone: (c, id) => { const l = g.msgs.get(c); if (l && l.delete(id)) put({ [at(c, id)]: null }); },
    likes: (c, id, o) => { const l = g.msgs.get(c), m = l && l.get(id); if (!m) { (g.early1 || (g.early1 = new Map())).set(c + id, o); return; } const r = {}; for (const [k, v] of Object.entries(o || {})) { const e = emoOf(k), n = Object.keys(v || {}); if (e && n.length) r[e] = n; } const own = Object.fromEntries(Object.entries(m.reactions || {}).filter(([e]) => /^:/.test(e))); m.reactions = { ...own, ...r }; put({ [at(c, id)]: older(ver(), m) }); },
    here: all => { g.here = new Map(all); g.here.delete(g.name); for (const n of g.here.keys()) person(n); crowd(); }, fx: d => fx(d), lost: () => { g.lost = true; }, line: y => { if (y) { g.lost = false; here(); } },
  } }); g.chat.show(CHANNELS); here();
  const under = id => Object.keys(g.S.docs).filter(p => p === 'servers/' + id || p.startsWith(`servers/${id}/`)), KIND = { channels: 'c_', categories: 'k_' };
  g.places = createPlaces({ rtdb, firebase, room: g.room, name: g.name, wiped: g.wiped || 0, on: {
    ver, put, person: (n, out) => person(n, out), filter: api1, doc: p => g.S.docs[p] || null, say: (t, bad) => { if (G !== g) return; if (bad) sfx('bad'); toast(t); }, keep: (p, v) => { g.S.docs[p] = v; touch(); }, forget: id => { for (const p of under(id)) delete g.S.docs[p]; touch(); },
    me: f => { const d = g.S.docs[ME()]; if (!d) return; Object.assign(d, f); put({ [ME()]: d }); touch(); },
    own: () => Object.entries(g.S.docs).filter(([p, d]) => /^servers\/[^/]+$/.test(p) && p !== 'servers/og' && d.ownerId === g.name).map(([p, d]) => [p.slice(8), d, under(p.slice(8)).map(q => q.split('/')).filter(q => q.length === 4 && KIND[q[2]]).map(q => [KIND[q[2]] + q[3], g.S.docs[q.join('/')]])]),
    blocked: async () => { const db = API().db; if (!db) return []; const s = await db.collection('users').doc(g.name).collection('meta').doc('blocks').get(), l = (s.exists && s.data().list) || []; g.blocked = new Set(l); return l; },
  } });
}
export function here() { const g = G; if (g && g.chat) g.chat.here({ v: chap(), n: Math.min(200, count(g.v)), s: V(g.v.c), c: V(g.view), ...(/^#[0-9a-f]{6}$/i.test(g.color) ? { p: g.color } : {}) }); }
// ---------- tasks and updates ----------
export const got = k => G.S.n[k] || 0, isDone = (i, k) => has(G.v, i, k) || G.done.has(i + '.' + k), all = i => VERSIONS[i].tasks.every((t, k) => t.x || isDone(i, k));
export function check() {
  const g = G; if (!g || !g.tasks) return; let n = 0; for (let i = 0; i <= g.v.c; i++) VERSIONS[i].tasks.forEach((t, k) => { const id = i + '.' + k; if (has(g.v, i, k) || g.done.has(id) || got(t.k) < t.n) return; g.done.add(id); g.todo.push([i, k]); n++; toast(i === g.v.c ? t.text : `${V(i)}: ${t.text}`, 'good'); }); if (n) { sfx('good'); earn(n * PAY); send(); } bar(); PANELS.redraw();
}
async function send() { const g = G; if (g.sending) return; g.sending = true; while (G === g && g.todo.length) { const [i, k] = g.todo[0]; try { await ask('task', { c: i, k }); g.todo.shift(); } catch (e) { if (G !== g) return; if (e && e.status && e.status !== 409 && e.status !== 429 && e.status < 500) g.todo.shift(); await wait(e && e.status === 409 ? 1500 : 4000); } if (G === g) { bar(); PANELS.redraw(); if (!g.todo.length) here(); } } g.sending = false; }
// somebody who can't or doesn't want to do a task can go on after 5 minutes in a version (the server checks it, too)
export const canSkip = () => { const g = G; return !ended(g.v) && g.v.c < ALL - 1 && !all(g.v.c) && g.v.at > 0 && Date.now() + g.skew - g.v.at > SKIP + 2000; };
export async function update(skip) {
  const g = G; if (g.busy || g.opening || ended(g.v)) return; if (!skip && !all(g.v.c)) { PANELS.tasks(); return; } if (g.todo.some(([i, k]) => i === g.v.c && !VERSIONS[i].tasks[k].x)) { toast('One moment, your last task is being saved.'); return; } g.busy = true; const from = g.v.c, fin = from === ALL - 1; shut(true); bar();
  const b = boot(fin ? 'Checking for updates' : 'Downloading', fin ? from : from + 1); let err = null, r = null; for (let i = 0; i < 6 && !r; i++) { try { r = await ask('next', { c: from, ...(skip ? { skip: true } : {}) }); } catch (e) { err = e; if (e && e.status === 409 && G === g && g.v.c > from) r = {}; else if (e && e.status === 409 && i) break; else await wait(1400); } if (G !== g) return; }
  g.busy = false; if (!r) { b.remove(); bar(); toast(err && err.message ? err.message : 'The update could not be installed. Try again.'); return; } touch(); if (fin) { b.remove(); bar(); PANELS.end(); return; }
  sfx('up'); await open(g.v.c, 'Installing'); if (G !== g) return; save(); if (g.chat && !g.lost) g.chat.send('updates', { v: chap(), k: 'up', x: V(g.v.c) }).catch(() => {}); PANELS.news(g.v.c); check();
}
// ---------- the bar over the old page ----------
export function bar() {
  const g = G, h = $('.og-bar'); if (!g || !h) return; const c = VERSIONS[g.v.c], look = g.view !== g.v.c, t = c.tasks.map((x, k) => ({ ...x, i: k })).find(x => !x.x && !isDone(g.v.c, x.i)), wait1 = g.todo.some(([i, k]) => i === g.v.c && !c.tasks[k].x), n = t ? Math.min(t.n, got(t.k)) : 0;
  const mid = look ? `<span class="og-now"><b>Frixion ${V(g.view)}</b></span>${btn(`Back to ${V(g.v.c)}`, 'view:' + g.v.c, 'main')}` : ended(g.v) ? '<span class="og-now"><b>This is today\'s Frixion</b></span>' : t ? `<button type="button" class="og-now" data-og="tasks"><b>${esc(t.text)}</b>${t.n > 1 ? `<span class="og-prog"><i style="width:${n / t.n * 100}%"></i></span><small>${num(n)} of ${num(t.n)}</small>` : ''}</button>` : `<span class="og-now"><b>${c.tasks.some(x => !x.x) ? 'All tasks done' : 'The next update is ready'}</b></span>${btn(g.v.c === ALL - 1 ? 'Finish' : wait1 ? 'Saving' : `Install ${V(g.v.c + 1)}`, 'update', 'main' + (wait1 || g.busy ? ' off' : ' go'))}`;
  const html = `<button type="button" class="og-ver" data-og="versions" title="All versions"><span class="og-logo">${LOGO}</span><b>${V(g.view)}</b></button><div class="og-mid">${mid}</div><nav><button type="button" class="og-ib" data-og="tasks" title="Tasks" aria-label="Tasks">${line('check', 19)}</button><button type="button" class="og-ib og-wide${g.phone ? ' on' : ''}" data-og="phone" title="Phone view" aria-label="Phone view">${PHONE}</button>${g.owner ? `<button type="button" class="og-ib" data-og="owner" title="Owner Panel" aria-label="Owner Panel">${line('shield', 19)}</button>` : ''}<button type="button" class="og-ib" data-og="leave" title="Leave OG Frixion" aria-label="Leave OG Frixion">${line('x', 20)}</button></nav>`; if (g.barWas !== html) { g.barWas = html; h.innerHTML = html; } K.root.classList.toggle('framed', !!g.phone);
}
const PHONE = '<svg class="og-i" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2"/></svg>';
function click(e) {
  const b = e.target.closest('[data-og]'); if (!b || b.disabled) return; const [k, ...r] = b.dataset.og.split(':'), v = r.join(':'), g = G; if (g.busy && k !== 'leave') return; e.preventDefault(); sfx('click');
  const A = { shut: () => shut(), leave: () => stop(), again: () => open(g.view), update: () => update(), view: () => { const i = +v; if (i >= 0 && i <= g.v.c) { shut(true); if (i !== g.view) open(i); } }, phone: () => { if (g.opening) return; g.phone = !g.phone; bar(); open(g.view, g.phone ? 'Phone view' : 'Opening'); } }; if (A[k]) A[k](); else if (PANELS[k]) { if (shown() && shown().is === k) shut(); else PANELS[k](v, b); } else panelAct(k, v, b);
}
// the Owner's effects, for everybody who is in
export function fx(d) {
  const g = G; if (!g || !K.root) return; const w = String(d.w || ''), p = $('.og-page'); if (w === 'say') { const e = el(`<div class="og-loud"><b>${esc(String(d.x || '').slice(0, 120))}</b></div>`); K.root.append(e); sfx('ping'); setTimeout(() => e.remove(), 6500); return; } if (w === 'confetti') { const r = K.root.getBoundingClientRect(); for (let i = 0; i < 7; i++) setTimeout(() => { if (G === g) burst(r.left + Math.random() * r.width, r.top + r.height * (0.2 + Math.random() * 0.4), 34); }, i * 260); sfx('up'); return; } if (w === 'orbs') { earn(clamp(+d.n || 0, 0, 100000)); toast(`${num(+d.n || 0)} Orbs for everybody`, 'good'); return; }
  if (K.still) return; const c = { shake: 'fx-shake', flip: 'fx-flip', big: 'fx-big', night: 'fx-night', party: 'fx-party', old: 'fx-old' }[w]; if (!c) return; p.classList.add(c); setTimeout(() => { if (K.root) p.classList.remove(c); }, w === 'shake' ? 1600 : 12000);
}
