// The Realtime Database's rules outside Slapfall (database.rules.json): what they refuse, and that everything the page does
// still works, for every rank, with a computer's clock that is minutes off, and over what an older page left there.
// Needs the database emulator on port 9000 (firebase emulators:start --only database) and a node_modules folder with
// firebase@10.12.2. It has a database of its own there, so the local copy's isn't touched. About 45 seconds.
//   NPM_FILES=/.../node_modules node supabase/tests/t-rtdb.mjs [page|refused|left|marker|unusual|monthly ...]
// RULES, NET: another rules file or another games/ocrng/net.js, for an older page with these rules, or this one with older rules.
// OWN=1: the biomes and The Crawler by the computer's own clock, as pages before v4.92 have it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), need = createRequire(path.join(process.env.NPM_FILES || path.join(ROOT, 'node_modules'), 'x.js'));
const { createNet } = await import(process.env.NET ? pathToFileURL(path.resolve(process.env.NET)) : '../../games/ocrng/net.js');
const app0 = need('firebase/compat/app'), firebase = app0.default || app0; need('firebase/compat/database');
const RULES = fs.readFileSync(process.env.RULES || path.join(ROOT, 'database.rules.json'), 'utf8');
const ANYTIME = RULES.replace('* 21600000 + 1810000', '* 21600000 + 21610000');   // (____X____ comes in the first half hour of six: here at any time)
const NS = 'rtdb-test', H = 'http://127.0.0.1:9000', MIN = 60000, OWN = process.env.OWN === '1';

// the clock of the players' computers, `skew` ms off (the test itself knows the right time)
const RealDate = Date, right = RealDate.now.bind(RealDate); let skew = 0;
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(right() + skew); } static now() { return right() + skew; } };

const sleep = ms => new Promise(r => setTimeout(r, ms)), S = n => 'x'.repeat(n);
const adm = async (p, method = 'GET', body) => (await fetch(`${H}/${p}.json?ns=${NS}`, { method, headers: { Authorization: 'Bearer owner' }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const load = async text => { const r = await fetch(`${H}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: text }); if (!r.ok) throw new Error('The rules can\'t be read: ' + await r.text()); };
const refusals = [], warn = console.warn;
console.warn = (...a) => { const s = a.map(String).join(' '); if (!/permission_denied/i.test(s)) warn(...a); else if (!s.includes('/ocrng/announce failed')) refusals.push(s.replace(/^.*FIREBASE WARNING: /s, '').slice(0, 160)); };   // (clearing all announcements at once has always been refused)
process.on('unhandledRejection', () => {});
let made = 0;
const user = (n, r) => { const app = firebase.initializeApp({ apiKey: 'x', projectId: NS, databaseURL: `${H}/?ns=${NS}` }, n + ++made), db = app.database(); db.useEmulator('127.0.0.1', 9000, { mockUserToken: { sub: 'u_' + n, user_id: 'u_' + n, n, r } }); return { db, n, uid: 'u_' + n }; };
let pass = 0, fail = 0;
const section = t => console.log('\n' + t), check = (label, ok, info) => { if (ok) { pass++; return; } fail++; console.log('  FAIL ' + label + (info === undefined ? '' : ' ' + (typeof info === 'string' ? info : JSON.stringify(info)))); };

// the fights as the game makes them
const SLOT = 480000, X_SLOT = 6 * 60 * MIN, slotOf = n => Math.floor(n / SLOT), xSlotOf = n => Math.floor(n / X_SLOT);
const raidOf = (n, more) => ({ boss: 'crawler', hp: 6000, max: 6000, start: n, until: n + 8 * MIN, slot: slotOf(n), by: 'the sand', ...more });
const xOf = (host, n, more) => ({ id: n, slot: xSlotOf(n), by: 'the clock', start: n, until: n + 12 * MIN, host, hb: n, life: { hp: 1000, max: 1000, phase: 1, inv: n + 2600 }, ...more });

async function page(label, ranks, off = 0) {
  skew = off; await load(ANYTIME); await adm('', 'PUT', null); refusals.length = 0;
  const step = async (name, fn, ms = 60) => { let err; try { await fn(); } catch (e) { err = e; } await sleep(ms); check(`${label}: ${name}`, !refusals.length && !err, (err ? String(err.message || err) + ' ' : '') + refusals.splice(0).join(' | ')); };
  const see = (name, ok, info) => check(`${label}: ${name}`, ok, info);
  const A = user('Air', ranks[0]), B = user('Nova', ranks[1]), O = user('Tester', 3), TS = firebase.database.ServerValue.TIMESTAMP;
  // who is online
  const pr = A.db.ref('presence/' + A.uid), conn = pr.child('connections').push(), act = pr.child('activity');
  await step('online', async () => { await conn.onDisconnect().remove(); await conn.update({ idle: false, mobile: true, app: false, at: TS, seen: TS, idleSince: null }); await pr.update({ online: null, idle: null, mobile: null, lastChanged: TS }); });
  await step('idle', () => conn.update({ idle: true, mobile: false, app: true, at: TS, seen: TS, idleSince: Date.now() }));
  await step('online on an older page', async () => { const c = pr.child('connections').push(); await c.set({ idle: false, mobile: true, app: false, at: TS }); await c.remove(); });
  await step('an activity with a picture of its own', async () => { act.onDisconnect().remove(); await act.set({ type: 'competing', name: S(40), details: '', state: S(60), image: 'data:image/png;base64,' + S(24000), startedAt: Date.now(), source: 'desktop' }); });
  await step('a song, a game, none', async () => { await act.set({ type: 'listening', name: 'Song', details: 'on Frixion', state: '', image: 'https://' + S(300), startedAt: null, source: 'music' }); await act.set({ type: 'playing', name: 'Overcontrol RNG', details: '', state: '', image: null, startedAt: Date.now(), source: 'game' }); await act.remove(); });
  await step('a new look', () => pr.child('rev').set(TS));
  await step('typing', async () => { const p = `typingTo/${B.uid}/${A.uid}`; await A.db.ref(p).onDisconnect().remove(); await A.db.ref().update({ [p]: { c: 'dm:Air_Nova', n: 'Air', at: TS } }); await A.db.ref().update({ [p]: null }); await A.db.ref(p).onDisconnect().cancel(); });
  // into the lobby
  const got = { A: [], B: [], O: [] }, net = (u, k) => createNet(u.db, firebase, u.n, { joined() {}, changed() {}, left() {}, posGone() {}, pos: (n, p) => got[k].push(['pos', n, p]), hit: h => got[k].push(['hit', h]), fx: f => got[k].push(['fx', f]), announce: x => got[k].push(['ann', x]),
    world: w => { got[k].world = w; }, raid: r => { got[k].raid = r; }, xboss: v => { got[k].x = v; }, wiped: v => { got[k].wiped = v; }, gift: (g, done) => { got[k].push(['gift', g]); done(); }, denied: e => got[k].push(['denied', String(e)]) });
  const ses = u => u.db.ref('ocrng/session/' + u.n), sid = 'k3j5h2g' + right().toString(36);
  await step('the session', async () => { for (const u of [A, B]) { await ses(u).get(); await ses(u).set({ id: sid, t: Date.now() }); } });
  const a = net(A, 'A'), b = net(B, 'B'), o = net(O, 'O'), now = OWN ? () => Date.now() : () => a.serverNow();
  await step('joining', () => { a.join({ name: S(32), aura: 'celestialthrone:corrupted', shirt: '#aabbcc', look: 4294967295, pvp: false, rolls: 1e9, title: 'Equilibrium Incarnate', tot: 1 }); b.join({ name: 'Nova', aura: 'common', shirt: '#aabbcc', pvp: false, rolls: 0 }); o.join({ name: 'Tester', aura: 'equinox', shirt: '#aabbcc', look: 7, pvp: false, rolls: 0 }); }, 600);
  see('everyone is in', Object.keys(await adm('ocrng/roster') || {}).length === 3 && !got.A.some(x => x[0] === 'denied'));
  see('the clock is the database\'s', Math.abs(a.serverNow() - right()) < 1000, a.serverNow() - right());
  await step('what changes on a player', async () => { for (const p of [{ pvp: true }, { afk: true }, { afk: null }, { emote: S(20) }, { emote: null }, { cmd: 'Air' }, { cmd: null }, { blk: 1 }, { blk: null }, { ely: 1 }, { ely: null }, { tot: null }, { title: null }, { title: 'null' }, { look: 12 }, { aura: 'common' }, { rolls: 25 }]) { a.update(p); await sleep(10); } });
  await step('after a lost connection', async () => { await adm('ocrng/roster/Air', 'DELETE'); a.update({ rolls: 50 }); await A.db.ref('ocrng/roster/Air').set({ name: 'Air', aura: 'common', shirt: '#aabbcc', look: 7, pvp: true, rolls: 1, t: TS }); }, 150);
  await step('where a player is', async () => { a.sendPos({ x: -512.123, y: 88.5, z: 3.2, r: 3.14159, a: 2, hp: 99.5, ex: { gl: 1.55, bm: [1.1, 2.2, 3.3, 2], bt: [1, 2, 3, 0.5, 100, 4, 5, 6, 1.5, 0] } }); await sleep(120); a.sendPos({ x: 1, y: 2, z: 3, r: 0, a: 0, hp: -1 }); }, 150);
  see('the others see it', got.B.some(x => x[0] === 'pos' && x[2].bt && x[2].bt.length === 10));
  const by = S(32) + "'s Reflection", hits = [{ dmg: 45005, kx: 1.5, kz: 2, fx: 1, fz: 2, by, aura: 'Corrupted 『CELESTIAL THRONE』', move: 'Arcane Missiles', axe: 1 }, { dmg: 3, by: 'Air', aura: '『EQUINOX』', move: 'Equilized', reflect: 1 }, { dmg: 0, kx: 1, kz: 1, vy: 30, fx: 0, fz: 0, by: 'Air', aura: '____X____', move: 'Wind Charge', smash: 1 }, { dmg: 9, kx: 0, kz: 0, fx: 0, fz: 0, by: 'Air', aura: '『EQUINOX』', move: 'Clash', eq: 1, bot: 1 }, { ko: true, by: 'Air', aura: '『EQUINOX』', move: 'Equilized' }];
  await step('hits', async () => { for (const h of hits) { a.hit('Nova', h); await sleep(15); } }, 150);
  see('all of them arrived and were cleared', got.B.filter(x => x[0] === 'hit').length === hits.length && !(await adm('ocrng/hits/Nova')), got.B.filter(x => x[0] === 'hit').length);
  const p3 = { x: 1.12, y: 2, z: 3 }, cast = { r: 18, ...p3, yaw: 1.234, c: '#aabbcc', tier: 7, len: 34, w: 2.4, dist: 14, n: 7, range: 28, dur: 2.4, seed: 999999, x2: 1.234567, y2: 2, z2: 3 };
  const effects = [...['burst', 'orbs', 'beam', 'meteor', 'vortex', 'storm', 'nova', 'dash', 'blink', 'leap', 'flight'].map(kind => ({ kind, ...cast })), { kind: 'tp', ...p3, x2: 1, y2: 2, z2: 3, c: '#ffffff', tier: 0 }, { kind: 'equinox', ...p3 }, { kind: 'death', text: S(100) + ' was slain by ____X____ using [Netherite Sword]' }, { kind: 'mcsweep', ...p3, yaw: 1, axe: 1, w: 'sword' }, { kind: 'mcsmash', ...p3, power: 2, full: 1 }, { kind: 'eqend', ...p3, dark: 1, small: 1 }];
  await step('effects', async () => { for (const f of effects) { a.fx(f); await sleep(10); } }, 120);
  await step('an announcement and the chat', async () => { a.announce({ name: S(32), key: 'celestialthrone:corrupted', rarity: 5e13 }); const m = A.db.ref('ocrng/chat').push({ uid: 'Air', name: S(32), text: S(150), t: now() }); await m; await m.onDisconnect().remove(); }, 120);
  await step('entries with late keys', async () => { got.B.length = 0; for (let i = 0; i < 9; i++) await O.db.ref('ocrng/fx/zzzz' + i).set({ uid: 'Tester', kind: 'x', t: now() }); await O.db.ref('ocrng/announce/zzzz').set({ uid: 'Tester', key: 'common', t: now() });
    a.fx({ kind: 'burst', ...p3 }); a.announce({ name: 'Air', key: 'galaxy', rarity: 5 }); await sleep(120); for (let i = 0; i < 9; i++) await O.db.ref('ocrng/fx/zzzz' + i).remove(); await O.db.ref('ocrng/announce/zzzz').remove(); });
  see('hide nobody else\'s', got.B.some(x => x[0] === 'fx' && x[1].kind === 'burst') && got.B.some(x => x[0] === 'ann' && x[1].key === 'galaxy'), got.B);
  // runes, and the Owner's events
  const biome = (type, n, by = 'Air') => ({ weather: { type, until: n + 5 * MIN, by } });
  await step('a rune', () => a.setWorld(biome('sandstorm', now(), S(32))));
  see('it is there', got.B.world.weather.type === 'sandstorm');
  await step('the next one, once it is over', async () => { await adm('ocrng/world/weather/until', 'PUT', right() - 100); await sleep(40); for (const t of ['windy', 'rain', 'snow', 'hell', 'starfall', 'heaven', 'corruption', 'null', 'glitched']) { await b.setWorld(biome(t, now())); await adm('ocrng/world/weather/until', 'PUT', right() + 1000); await sleep(15); } });
  await step('the Owner: a biome, the time, luck, the Jester, all of it off', async () => { const n = now(); for (const w of [biome('pumpkinmoon', n, 'Tester'), { weather: null }, { time: { mode: 'night', until: n + 10 * MIN, by: 'Tester' } }, { time: null }, { luck: { mult: 10, until: n + 10 * MIN, by: 'Tester' } }, { luck: null }, { jesterUntil: n + 15 * MIN }, { jesterUntil: 0 }]) await o.setWorld(w); await o.clearWorld(); });
  // The Crawler
  let r1, r2; const start = (net, more) => net.raidStart(raidOf(now(), more));
  await step('The Crawler comes: two games at once', async () => { [r1, r2] = await Promise.all([start(a), start(b)]); }, 100);
  see('one of them started it', !!r1 && !!r2 && r1.committed !== r2.committed);
  await step('hits from two games', () => Promise.all([1, 2, 3, 4, 5].flatMap(() => [a.raidHit(150), b.raidHit(231)])), 100);
  see('all of them count', await adm('ocrng/raid/hp') === 6000 - 5 * 381, await adm('ocrng/raid/hp'));
  await step('a hit from very high up, and one after it', async () => { await a.raidHit(135015); await b.raidHit(20); });
  await step('beaten, both games say so', () => { for (const x of [a, b]) x.raidUpdate({ dead: true, killedAt: now() }); }, 100);
  see('it is', (await adm('ocrng/raid')).dead === true);
  await step('in the next slot again, until its time is up', async () => { await adm('ocrng/raid/slot', 'PUT', slotOf(now()) - 1); await sleep(40); r1 = await start(a, { hp: 25000, max: 25000 }); await adm('ocrng/raid/until', 'PUT', right() - 1000); await sleep(40); for (const x of [a, b]) x.raidUpdate({ gone: true }); }, 100);
  see('it came and left', r1.committed && (await adm('ocrng/raid')).gone === true);
  await step('nobody said that the last one is over', async () => { await adm('ocrng/raid', 'PUT', raidOf(right() - 9 * MIN)); await sleep(40); r1 = await start(b); });
  see('the next one came', r1.committed);
  await step('the Owner calls it and sends it away', async () => { o.raidUpdate({ gone: true }); await sleep(40); r1 = await start(o, { slot: -1, by: 'Tester' }); await a.raidHit(30); o.raidUpdate({ gone: true }); });
  see('it came for the Owner', r1.committed && (await adm('ocrng/raid')).hp === 5970);
  // ____X____ (always by the database's clock)
  const X = () => a.serverNow(), at = p => adm('ocrng/xboss' + (p ? '/' + p : ''));
  const hurt = (d, broke) => l => { if (!l || l.dead || (l.inv || 0) > X()) return l; if (broke) l.shieldOff = X() + 5000; l.hp -= d; if (l.hp <= 0) { if (l.phase === 1) { l.phase = 2; l.hp = 2500; l.max = 2500; l.totemAt = X(); l.inv = X() + 2400; } else { l.hp = 0; l.dead = true; l.deadAt = X(); } } return l; };
  const soldier = (d, who, broke) => m => { if (!m || m.dead) return m; if (broke) m.shieldOff = X() + 5000; m.hp -= d; if (m.hp <= 0) { m.hp = 0; m.dead = true; m.by = who; } return m; };
  const moves = n => [{ k: 'sweep', ...p3, yaw: 1, r: 6.8, dmg: 13, kb: 14, axe: 0 }, { k: 'axe', ...p3, yaw: 1, r: 7.2, dmg: 22, kb: 20, axe: 1 }, { k: 'lgo', ...p3 }, { k: 'lunge', ...p3, x2: 4, z2: 5, w: 4.4, dmg: 15, kb: 22 }, { k: 'throw', kind: 'pearl', ...p3, x2: 4, y2: 5, z2: 6, dur: 0.75, arc: 7 }, { k: 'throw', kind: 'wind', ...p3, x2: 4, y2: 5, z2: 6, dur: 3.4, arc: 0 }, { k: 'pearl', ...p3, x2: 4, y2: 65, z2: 6 },
    { k: 'gust', ...p3, r: 3.6, dmg: 3, vy: 34, self: 1 }, { k: 'smash', ...p3, dmg: 6006, r1: 5, r2: 9, power: 2 }, { k: 'totem', ...p3 }, { k: 'heal', ...p3 }, { k: 'mob', i: 4, ...p3, yaw: 1, r: 5, dmg: 12, kb: 12 }, { k: 'join', i: 0, ...p3 }, { k: 'poof', ...p3 }, { k: 'leave', i: 3 }, { k: 'portalbreak' }].map((e, i) => ({ ...e, id: 20000 + i, t: n }));
  const send = (net, m = {}) => net.xSet({ s: { t: X(), x: { p: [1.12, 2, 3], r: 1.234, a: 'charge', k: 0.55, w: 'spear', up: 1, ring: Object.keys(m).length ? [1.1, 2.2] : 0 }, m, ev: moves(X()) }, hb: X() });
  await step('____X____ comes: two games at once', async () => { [r1, r2] = await Promise.all([a.xStart(xOf('Air', X())), b.xStart(xOf('Nova', X()))]); }, 100);
  see('one of them runs him', r1.committed !== r2.committed);
  const [host, other, hostName, otherName] = r1.committed ? [a, b, 'Air', 'Nova'] : [b, a, 'Nova', 'Air'];
  await step('where he is, 8 times a second', async () => { for (let i = 0; i < 5; i++) { send(host); await sleep(25); } });
  see('the others get his 16 moves', (got.O.x || {}).s && got.O.x.s.ev.length === 16 && got.O.x.s.x.a === 'charge', (got.O.x || {}).s);
  await step('a hit while he can\'t be hurt yet', () => other.xLife(hurt(50))); await adm('ocrng/xboss/life/inv', 'PUT', right() - 1000); await sleep(40);
  await step('hits from two games, an axe on his shield, his own pearl', () => Promise.all([other.xLife(hurt(62, true)), host.xLife(hurt(12)), other.xLife(hurt(26)), host.xLife(l => (l && !l.dead && l.hp > 5 ? { ...l, hp: l.hp - 5 } : l))]), 100);
  see('all of them count', (await at('life/hp')) === 1000 - 105, await at('life'));
  await step('damage and deaths', async () => { await other.xDmg(88); await host.xDmg(12); await other.xDied(); await other.xDmg(0); await other.xDied(); await other.xDmg(135015); await Promise.all([0, 1, 2].map(() => other.xDied())); });
  see('five deaths', (await at('died/' + otherName)) === 5, await at('died'));
  const life1 = await at('life'); await step('the hit that uses up his totem', () => other.xLife(hurt(4505, true)), 100); see('his second life', (await at('life')).hp === 2500);
  await adm('ocrng/xboss/life', 'PUT', life1); await sleep(40); await step('the same hit and the next one in one go', () => other.xLife(l => { hurt(4505)(l); l.inv = X() - 1; return hurt(30)(l); }), 100); see('both of them count', (await at('life')).hp === 2470, await at('life')); await adm('ocrng/xboss/life/hp', 'PUT', 2500);
  const names = [0, 1, 2, 3, 4].map(i => ({ name: 'IhfmZqCcwsf5Rb', gen: i === 0, hp: i ? 100 : 250, max: i ? 100 : 250, dead: false, at: X() + 2300 + i * 1100 }));
  await step('the portal and team null', () => host.xSet({ portal: { x: 1.12, z: 3, yaw: 1.234, at: X() + 900, breakAt: X() + 11700 }, mobs: { ...names } }), 100);
  await step('where they are', () => send(host, { 0: { p: [1, 2, 3], r: 1.2, a: 'chase', k: 1, w: 'sword' }, 3: { p: [1, 2, 3], r: 1.2, a: 'block', k: 1, w: 'sword' } }));
  await step('hits on a soldier until he is down', async () => { await other.xMob('3', soldier(30, otherName, true)); await host.xMob('3', soldier(30, hostName)); await other.xMob('3', soldier(900, otherName)); await host.xMob('3', soldier(30, hostName)); }, 100);
  see('by the right one', (m => m.dead === true && m.by === otherName && m.hp === 0)(await at('mobs/3')), await at('mobs/3'));
  await adm('ocrng/xboss/life', 'PATCH', { inv: right() - 1000, hp: 1100 }); await sleep(40);
  await step('he eats twice', async () => { for (const g of [1, 2]) { await host.xSet({ gaps: g }); await host.xLife(l => (l && !l.dead ? { ...l, hp: Math.min(l.max, l.hp + 100) } : l)); } }); see('100 health each', (await at('life/hp')) === 1300, await at('life'));
  const alone = () => adm('ocrng/xboss', 'PATCH', { hb: right() - 3600, host: hostName }).then(() => sleep(40)); await alone();
  await step('the one who ran him is gone: the next one does', async () => { r1 = await other.xHost(otherName); }, 100);
  see('and everything is as it was', r1.committed && (x => x.host === otherName && x.life.hp === 1300 && x.mobs.length === 5 && x.dmg[hostName] === 12 && x.died[otherName] === 5 && !!x.portal && x.gaps === 2)(await at()), await at());
  await alone(); await step('the same, with a hit and a death on their way', async () => { r1 = await (otherName === 'Air' ? A : B).db.ref('ocrng/xboss').transaction(c => (c ? { ...c, host: otherName, hb: X(), life: hurt(20)(c.life), died: { ...c.died, [otherName]: c.died[otherName] + 1 } } : c)); }, 100);
  see('they count', r1.committed && (x => x.host === otherName && x.life.hp === 1280 && x.died[otherName] === 6)(await at()), await at());
  await step('it goes on', () => send(other, { 1: { p: [1, 2, 3], r: 1.2, a: 'swing', k: 1, w: 'sword' } }));
  await step('the last hit, and one after it', async () => { await host.xLife(hurt(13505)); await other.xLife(hurt(5)); await host.xDmg(13517); send(other); }, 100); see('he is beaten', (await at('life')).dead === true);
  await step('the Owner summons him and sends him away', async () => { r1 = await o.xStart(xOf('Tester', X(), { slot: -1, by: 'Tester' })); send(o); await a.xDmg(5); await o.xSet({ gone: true }); }); see('he came', r1.committed);
  await step('his 12 minutes are up', async () => { await adm('ocrng/xboss', 'PUT', xOf('Air', right() - 721000, { hb: right() })); await sleep(40); await a.xSet({ gone: true }); send(a); }); see('he left', (await at()).gone === true);
  // what the Owner gives and takes, and the Commander while the staff watch
  await step('gifts and a wipe', async () => { await o.gift('Air', { key: 'celestialthrone:corrupted', n: 1000000, by: S(32) }); await o.gift('Air', { rolls: 5, by: 'Tester' }); await o.wipe('Nova'); }, 150);
  see('they arrived and were cleared', got.A.filter(x => x[0] === 'gift').length === 2 && !(await adm('ocrng/gifts/Air')) && got.B.wiped > 0);
  await step('a clean-up that runs once', () => O.db.ref('ocrng/sweeps/equinox1').set({ at: Date.now(), players: 3 }));
  await step('the Commander, watched', async () => {
    const c = A.db.ref('ocrng/cmd/Air'), join = O.db.ref('ocrng/cmd/Air/join/Tester'), hitsIn = O.db.ref('ocrng/cmd/Air/hit'); join.onDisconnect().remove(); await join.set({ name: 'Tester', t: Date.now() }); await c.onDisconnect().remove();
    await c.child('s').set({ t: Date.now(), over: null, wave: 3, ring: [1.123, 2], c: [1, 2, 3, 0.5, 'rebound', 2, 'spear', 5000, 1.2], m: Array.from({ length: 52 }, (_, i) => [i, 1.12, 2, 3, 0.5, 'chase', 0, 0, 0, 100, 'IhfmZqCcwsf5Rb']) });
    for (const e of [{ k: 'jab', ...p3, yaw: 1, r: 6.2, dmg: 18, kb: 14 }, { k: 'mob', i: 51, ...p3, yaw: 1, r: 4.8, dmg: 9, kb: 12, crit: 1, name: 'IhfmZqCcwsf5Rb' }, { k: 'smash', ...p3, dmg: 300, r1: 6.5, r2: 11, splash: 30, power: 2.4, fx: 1, fz: 2 }, { k: 'joust', j: 4, ...p3, x2: 1, z2: 2, w: 3.4, dmg: 80 }, { k: 'join', x: 1, z: 2, name: 'null4' }]) { const r = c.child('ev').push({ ...e, id: 7, t: Date.now() }); await r; await r.remove(); }
    const hit = hitsIn.push({ id: 'm51', d: 4505, broke: 1, t: Date.now() }); await hit; await c.child('hit/' + hit.key).remove(); await hitsIn.push({ id: 'c', d: 12, t: Date.now() });
    await c.child('s').set({ t: Date.now(), over: 'win', wave: 5, ring: null, c: null, m: [] }); await c.remove(); await join.remove();
  });
  // leaving, and a connection that breaks
  await step('closing the game', async () => { b.leave(); await ses(B).transaction(v => (v && v.id === sid ? null : v)); await adm('ocrng/session/Air', 'PUT', { id: 'other', t: 1 }); await ses(A).transaction(v => (v && v.id === sid ? null : v)); });
  see('only the own session is gone', !(await adm('ocrng/session/Nova')) && (await adm('ocrng/session/Air')).id === 'other');
  await act.set({ type: 'playing', name: 'x', details: '', state: '', image: null, startedAt: null, source: 'game' }); await adm('ocrng/hits/Air/old', 'PUT', { from: 'Nova', t: 1 }); A.db.goOffline(); await sleep(350);
  const rest = {}; for (const p of ['ocrng/roster/Air', 'ocrng/pos/Air', 'ocrng/hits/Air', 'ocrng/chat', `presence/${A.uid}/connections`, `presence/${A.uid}/activity`]) { const v = await adm(p); if (v !== null) rest[p] = v; }
  see('the database cleared up after a lost connection', !Object.keys(rest).length, rest);
  await step('and nothing was refused later', () => sleep(20)); for (const u of [A, B, O]) u.db.goOffline(); skew = 0;
}

async function refused(rank) {
  await load(RULES); await adm('', 'PUT', null); const A = user('Air', rank), n0 = right(), slot = slotOf(n0), xs = xSlotOf(n0), taken = [];
  const raid = more => raidOf(n0 - MIN, { hp: 5000, slot, ...more }), fresh = more => () => { const n = right(), s = { ...raidOf(n), ...(typeof more === 'function' ? more(n) : more) }; return s; };
  const xb = more => ({ id: n0 - MIN, slot: xs, by: 'the clock', start: n0 - MIN, until: n0 + 10 * MIN, host: 'Nova', hb: right(), life: { hp: 1000, max: 2500, phase: 2, inv: n0 - 1000 }, dmg: { Nova: 300, Air: 10 }, died: { Nova: 1, Air: 1 }, gaps: 1, portal: { x: 1, z: 1, yaw: 1, at: 1, breakAt: 2 }, mobs: [0, 1].map(i => ({ name: 'abc', gen: !i, hp: 0, max: 100, dead: true, at: 5, by: 'Nova' })), s: { t: 1, x: { p: [1, 2, 3], a: 'chase' } }, ...more });
  const xNew = more => () => { const n = right(); return { ...xOf('Air', n), ...(typeof more === 'function' ? more(n) : more) }; };
  // (a fight's sign of life is from now: after 3 quiet seconds somebody else may run him)
  const tryIt = async (name, seed, fn) => { if (seed.xboss && seed.xboss.hb >= n0) seed = { xboss: { ...seed.xboss, hb: right() } }; await adm('ocrng', 'PUT', { roster: { Nova: { name: 'Nova' } }, ...seed }); await adm('presence', 'PUT', null); try { await fn(A.db); taken.push(name); } catch (e) {} check(name + ' is refused', taken.at(-1) !== name); };
  const val = v => (typeof v === 'function' ? v() : v), set = (p, v) => d => d.ref('ocrng/' + p).set(val(v)), upd = (p, v) => d => d.ref('ocrng/' + p).update(val(v)), rem = p => d => d.ref('ocrng/' + p).remove(), me = (p, v) => d => d.ref('presence/u_Air' + p).set(v);
  const R = { raid: raid() }, X = { xboss: xb() }, MINE = { xboss: xb({ host: 'Air' }) }, OLD = { xboss: xb({ hb: n0 - 9000 }) }, over = more => set('xboss', () => ({ ...OLD.xboss, host: 'Air', hb: right(), ...more })), body = { t: 1, x: { p: [1, 2, 3], a: 'air' } }, move = e => set('xboss/s', { ...body, ev: [{ id: 1, t: 1, x: 1, y: 1, z: 1, ...e }] });
  const hell = { world: { weather: { type: 'hell', until: n0 + 200000 } } };
  for (const [name, seed, fn] of [
    ['The Crawler: sent away before its time', R, upd('raid', { gone: true })], ['The Crawler: dead with health left', R, upd('raid', { dead: true, killedAt: n0 })], ['The Crawler: more health', R, set('raid/hp', 6000)], ['The Crawler: no health at all', R, rem('raid/hp')], ['The Crawler: health as text', R, set('raid/hp', '1')], ['The Crawler: more time', R, set('raid/until', n0 + 530000)],
    ['The Crawler: a second one during a fight', R, set('raid', fresh({ slot: slot + 1 }))], ['The Crawler: twice in one slot', { raid: raid({ dead: true }) }, set('raid', fresh())], ['The Crawler: of the last slot after this one\'s', { raid: raid({ dead: true }) }, set('raid', fresh({ slot: slot - 1, start: slot * SLOT - 1000, until: (slot + 1) * SLOT - 1000 }))], ['The Crawler: called like the Owner does', {}, set('raid', fresh({ slot: -1 }))], ['The Crawler: in a slot that isn\'t now', {}, set('raid', fresh({ slot: slot - 3 }))], ['The Crawler: in half a slot', {}, set('raid', fresh({ slot: slot + 0.5 }))],
    ['The Crawler: with half its health', {}, set('raid', fresh({ hp: 3000 }))], ['The Crawler: with a billion health', {}, set('raid', fresh({ hp: 1e9, max: 1e9 }))], ['The Crawler: for an hour', {}, set('raid', fresh(n => ({ until: n + 60 * MIN })))], ['The Crawler: dead from the start', {}, set('raid', fresh({ dead: true }))], ['The Crawler: with other fields', {}, set('raid', fresh({ junk: S(999) }))], ['The Crawler: hits after the end', { raid: raid({ gone: true }) }, set('raid/hp', 1)], ['The Crawler: another name', R, set('raid/boss', 'x')], ['The Crawler: another full health', R, set('raid/max', 7000)], ['The Crawler: alive again', { raid: raid({ hp: 0, dead: true }) }, rem('raid/dead')], ['The Crawler: all of it removed', R, rem('raid')],
    ['____X____: sent away before his time', X, upd('xboss', { gone: true })], ['____X____: run by a second game', X, upd('xboss', () => ({ host: 'Air', hb: right() }))], ['____X____: moved by another game', X, set('xboss/s', body)], ['____X____: a sign of life from another game', X, set('xboss/hb', n0)], ['____X____: more health', X, upd('xboss/life', { hp: 1100 })], ['____X____: can\'t be hurt', X, upd('xboss/life', { inv: n0 + 900000 })], ['____X____: dead with health left', X, upd('xboss/life', { dead: true })], ['____X____: a third life', X, upd('xboss/life', { phase: 3, hp: 2500 })], ['____X____: no life at all', X, rem('xboss/life')],
    ['____X____: another player\'s damage', X, set('xboss/dmg/Nova', 0)], ['____X____: another player\'s damage removed', X, rem('xboss/dmg/Nova')], ['____X____: another player\'s deaths', X, set('xboss/died/Nova', 9)], ['____X____: own deaths removed', X, rem('xboss/died/Air')], ['____X____: own deaths back to 0', X, set('xboss/died/Air', 0)], ['____X____: everyone\'s deaths removed', X, rem('xboss/died')], ['____X____: everyone\'s damage removed', X, rem('xboss/dmg')], ['____X____: all of it removed', X, rem('xboss')],
    ['Team null: alive again', X, set('xboss/mobs/0/dead', false)], ['Team null: alive again, removed', X, rem('xboss/mobs/0/dead')], ['Team null: more health', X, set('xboss/mobs/0/hp', 100)], ['Team null: beaten by someone else', X, set('xboss/mobs/0/by', 'Air')], ['Team null: another name', X, set('xboss/mobs/0/name', 'zzz')], ['Team null: one removed', X, rem('xboss/mobs/0')], ['Team null: a sixth', X, set('xboss/mobs/3', { name: 'a', hp: 1, max: 1, at: 1 })], ['Team null: a second time', MINE, set('xboss/mobs', [{ name: 'a', hp: 1, max: 1, at: 1 }])], ['Team null: a second portal', MINE, set('xboss/portal', { x: 1, z: 1, yaw: 1, at: 1, breakAt: 5 })],
    ['____X____: a second one during a fight', X, set('xboss', xNew())], ['____X____: twice in one slot', { xboss: xb({ gone: true }) }, set('xboss', xNew())], ['____X____: summoned like the Owner does', {}, set('xboss', xNew({ slot: -1 }))], ['____X____: with other health', {}, set('xboss', xNew(n => ({ life: { hp: 1, max: 1000, phase: 1, inv: n } })))], ['____X____: for an hour', {}, set('xboss', xNew(n => ({ until: n + 60 * MIN })))], ['____X____: with damage from the start', {}, set('xboss', xNew({ dmg: { Air: 5000 } }))], ['____X____: with other fields', {}, set('xboss', xNew({ junk: 1 }))],
    ...(n0 % X_SLOT < 1810000 ? [] : [['____X____: after his half hour', {}, set('xboss', xNew())]]),
    ['____X____: taken over with more health', OLD, over({ life: { hp: 1100, max: 2500, phase: 2, inv: n0 - 1000 } })], ['____X____: taken over in another life', OLD, over({ life: { hp: 900, max: 1000, phase: 1, inv: n0 - 1000 } })], ['____X____: taken over dead', OLD, over({ life: { hp: 0, max: 2500, phase: 2, inv: n0 - 1000, dead: true } })], ['____X____: taken over without team null', OLD, over({ mobs: null })], ['____X____: taken over with another player\'s damage changed', OLD, over({ dmg: { Nova: 9999, Air: 10 } })], ['____X____: taken over for someone else', OLD, over({ host: 'Zed' })], ['____X____: taken over with more time', OLD, over({ until: n0 + 12 * MIN })],
    ['____X____: 1,000 health at once', MINE, upd('xboss/life', { hp: 2000 })], ['____X____: health in his first life', { xboss: xb({ host: 'Air', life: { hp: 500, max: 1000, phase: 1, inv: 1 } }) }, upd('xboss/life', { hp: 600 })], ['____X____: a move as big as the island', MINE, move({ k: 'smash', dmg: 500, r1: 900, r2: 900 })], ['____X____: a move that lasts for years', MINE, move({ k: 'throw', kind: 'pearl', dur: 1e9 })], ['____X____: a move with a number that is none', MINE, move({ k: 'lgo', id: 1e300 })], ['____X____: 40 moves at once', MINE, set('xboss/s', { ...body, ev: Array.from({ length: 40 }, (_, i) => ({ k: 'lgo', id: i, t: 1 })) })], ['____X____: a megabyte', MINE, set('xboss/s', { t: 1, x: { p: [1, 2, 3], a: S(1e6) } })],
    ['Biomes: a word that is none', {}, set('world/weather', { type: 'limbo', until: n0 + 300000 })], ['Biomes: Halloween', {}, set('world/weather', { type: 'pumpkinmoon', until: n0 + 300000 })], ['Biomes: 15 minutes', {}, set('world/weather', { type: 'rain', until: n0 + 890000 })], ['Biomes: over one that runs', hell, set('world/weather', { type: 'rain', until: n0 + 300000 })], ['Biomes: a megabyte with it', {}, set('world/weather', { type: 'rain', until: n0 + 300000, by: S(1e6) })], ['Biomes: stopped', hell, rem('world/weather')], ['Night', {}, set('world/time', { mode: 'night', until: n0 + 300000 })], ['Server luck', {}, set('world/luck', { mult: 10, until: n0 + 300000 })], ['Every event ended', hell, rem('world')],
    ['Online: a field that is none', {}, me('/junk', 1)], ['Online: a megabyte', {}, me('/activity', { type: 'playing', name: S(1e6) })], ['Online: a picture that is too big', {}, me('/activity', { type: 'playing', name: 'a', image: S(30000) })], ['Online: text as a connection', {}, me('/connections/a', { idle: S(1e5) })], ['Online: only text', {}, me('', S(1e5))], ['Online: as someone else', {}, d => d.ref('presence/u_Nova/rev').set(1)],
    ['Lobby: a field that is none', {}, set('roster/Air', { name: 'a', junk: 1 })], ['Lobby: a megabyte as aura', {}, set('roster/Air', { name: 'a', aura: S(1e6) })], ['Lobby: only text', {}, set('roster/Air', S(1e5))], ['Lobby: as someone else', {}, set('roster/Nova/name', 'a')], ['Place: text', {}, set('pos/Air', { x: S(1e5), y: 1, z: 1 })], ['Place: other fields', {}, set('pos/Air', { x: 1, y: 1, z: 1, junk: S(1e5) })], ['Place: 10,000 numbers', {}, set('pos/Air', { x: 1, y: 1, z: 1, bt: Array(10000).fill(1) })], ['Session: a megabyte', {}, set('session/Air', { id: S(1e6), t: 1 })],
    ['Hits: on someone who isn\'t playing', {}, set('hits/Zed/a', () => ({ from: 'Air', t: right(), dmg: 1 }))], ['Hits: as someone else', {}, set('hits/Nova/a', () => ({ from: 'Zed', t: right(), dmg: 1 }))], ['Hits: a megabyte', {}, set('hits/Nova/a', () => ({ from: 'Air', t: right(), move: S(1e6) }))], ['Hits: from tomorrow', {}, set('hits/Nova/a', () => ({ from: 'Air', t: right() + 9e7 }))], ['Hits: other fields', {}, set('hits/Air', { a: S(1e5) })], ['Hits: another player\'s removed', { hits: { Nova: { a: { from: 'Air', t: n0 } } } }, rem('hits/Nova/a')],
    ['____X____: damage as text', OLD, over({ dmg: S(10) })], ['____X____: deaths as text', OLD, over({ died: S(10) })], ['Team null: as text', MINE, upd('xboss', { mobs: S(10) })], ['____X____: moves as text', MINE, set('xboss/s', { ...body, ev: S(10) })], ['____X____: soldiers\' moves as text', MINE, set('xboss/s', { ...body, m: S(10) })],
    ...[['roster/Air', () => ({ name: 'a' })], ['pos/Air', () => ({ x: 1, y: 1, z: 1, r: 1, a: 0, hp: 1, t: right() })], ['fx/a', () => ({ uid: 'Air', kind: 'burst', t: right() })], ['announce/a', () => ({ uid: 'Air', key: 'a', t: right() })], ['chat/a', () => ({ uid: 'Air', name: 'a', text: 'a', t: right() })]]
      .map(([p, v]) => ['A priority: ' + p, {}, d => d.ref('ocrng/' + p).setWithPriority(v(), S(10))]), ['A priority: online', {}, d => d.ref('presence/u_Air').setWithPriority({ rev: 1 }, S(10))], ['A priority: own damage', X, d => d.ref('ocrng/xboss/dmg/Air').setWithPriority(20, S(10))],
    ['Effects: a megabyte', {}, set('fx/a', () => ({ uid: 'Air', kind: 'death', text: S(1e6), t: right() }))], ['Effects: from tomorrow', {}, set('fx/a', () => ({ uid: 'Air', kind: 'burst', t: right() + 9e7 }))], ['Effects: as someone else', {}, set('fx/a', () => ({ uid: 'Nova', kind: 'burst', t: right() }))], ['Announcements: a megabyte', {}, set('announce/a', () => ({ uid: 'Air', key: S(1e6), t: right() }))], ['Chat: other fields', {}, set('chat/a', () => ({ uid: 'Air', name: 'a', text: 'a', t: right(), junk: S(1e5) }))], ['Chat: from next year', {}, set('chat/a', () => ({ uid: 'Air', name: 'a', text: 'a', t: right() + 3e10 }))],
    ['A gift to yourself', {}, set('gifts/Air/a', { key: 'equinox', n: 1, by: 'x', t: 1 })], ['A wipe', {}, set('wipe/Nova', n0)], ['Clean-ups: a new one', {}, set('sweeps/junk', S(1e5))], ['Clean-ups: the Owner\'s', {}, set('sweeps/equinox1', { at: 1 })], ['The Commander: a megabyte', {}, set('cmd/Air/s', { t: 1, over: S(1e6) })], ['The Commander: other fields', {}, set('cmd/Air/junk', S(1e5))], ['The Commander: another player\'s fight', {}, set('cmd/Nova/s', { t: 1 })], ['The Commander: watching without being staff', { cmd: { Nova: { s: { t: 1 } } } }, set('cmd/Nova/join/Air', { name: 'a', t: 1 })], ['The rules\' own number', {}, d => d.ref('rulesVersion/500').set(1)],
  ]) await tryIt(name, seed, fn);
  A.db.goOffline(); await sleep(50); refusals.length = 0; return taken;
}

// Whatever stands there from before, the next Crawler, ____X____ and rune come, and nobody's game trips over it.
async function left() {
  await load(ANYTIME); const n = right(), xs = xSlotOf(n), far = 9e15, x = more => ({ ...xOf('Zed', n - MIN), hb: n - 9000, ...more });
  const raids = { text: 'x', 'a number': 5, 'only gone': { gone: true }, 'without an end': { boss: 'crawler', hp: 5, max: 5, slot: slotOf(n) - 1 }, 'an end in the far future': { boss: 'crawler', hp: 5, max: 5, start: 1, until: far, slot: slotOf(n) - 1, junk: 1 }, 'a slot in the far future': raidOf(n - 9 * MIN, { slot: far }), 'a slot as text': raidOf(n - 9 * MIN, { slot: 'x' }), 'an end as text': { boss: 'x', hp: 'x', until: 'x' } };
  const fights = { text: 'x', 'a number': 5, 'only gone': { gone: true }, 'only a sign of life': { hb: n }, 'without an end': x({ until: null, slot: xs - 1 }), 'an end in the far future': x({ until: far, hb: far, slot: xs - 1 }), 'an end as text': x({ until: 'x', slot: xs - 1 }), 'without a life, long over': x({ life: null, until: n - MIN, slot: 'x' }), 'a life of text, over': x({ life: 'x', until: n - MIN, slot: -1 }) };
  const worlds = { text: 'x', 'text as biome': { weather: 'x' }, 'without an end': { weather: { type: 'hell' } }, 'an end in the far future': { weather: { type: 'hell', until: far, junk: 1 }, junk: { a: 1 }, time: 'x', luck: 5 }, 'an end as text': { weather: { type: 5, until: 'x' } } };
  for (const [what, seeds] of Object.entries({ raid: raids, xboss: fights, world: worlds })) for (const [name, seed] of Object.entries(seeds)) {
    await adm('', 'PUT', { ocrng: { [what]: seed, roster: { Air: { name: 'a', junk: S(999), pvp: 'x' }, Old: 'x', Old2: { name: 5, aura: { a: 1 } } }, pos: { Old: 'x', Old2: { x: 'x' } }, hits: { Air: { a: 'x', b: { t: 'x' } } }, fx: { a: 'x' }, announce: { a: { t: 'x' } }, gifts: { Air: 'x' }, session: { Air: 'x' }, cmd: { Air: 'x' } }, presence: { u_Air: { online: true, idle: 'x', connections: { old: 'x', old2: { idle: 5 } }, activity: 'x', junk: 1 } } });
    refusals.length = 0; const A = user('Air', 0), O = user('Tester', 3); let seen = 0, r = { committed: true };
    const on = { joined() {}, changed() {}, left() {}, pos() {}, posGone() {}, hit() {}, fx() {}, announce() {}, world() { seen++; }, raid() { seen++; }, xboss() { seen++; }, wiped() {}, gift() {} }, a = createNet(A.db, firebase, 'Air', on), o = createNet(O.db, firebase, 'Tester', on), TS = firebase.database.ServerValue.TIMESTAMP;
    a.join({ name: 'Air', aura: 'common', shirt: '#aabbcc', pvp: false, rolls: 0 }); o.join({ name: 'Tester', aura: 'common', shirt: '#aabbcc', pvp: false, rolls: 0 }); for (let i = 0; i < 60 && seen < 6; i++) await sleep(50); await sleep(50);
    const label = `${what}: ${name}`, conn = A.db.ref('presence/u_Air/connections').push();
    const does = async (t, fn) => { let e = null; try { const v = await fn(); if (v && v.committed === false) e = 'nothing happened'; } catch (x) { e = String(x.message || x); } check(`${label}: ${t}`, !e && !refusals.length, [e, ...refusals.splice(0)]); };
    check(`${label}: a game comes in`, seen >= 6 && !refusals.length, [seen, ...refusals.splice(0)]);
    await does('online', async () => { await conn.update({ idle: false, mobile: false, app: false, at: TS, seen: TS, idleSince: null }); await A.db.ref('presence/u_Air').update({ online: null, idle: null, mobile: null, lastChanged: TS }); await A.db.ref('presence/u_Air/activity').set({ type: 'playing', name: 'x' }); await A.db.ref('ocrng/session/Air').set({ id: 'x', t: 1 }); await A.db.ref('ocrng/cmd/Air/s').set({ t: 1, wave: 1 }); });
    if (what === 'raid') { if (Number(name.length) % 2) await does('the Owner sends it away', () => o.raidClear()); await does('the next Crawler', () => a.raidStart(raidOf(a.serverNow()))); await does('a hit', () => a.raidHit(10)); await does('the Owner sends it away', () => o.raidUpdate({ gone: true })); await does('and calls one', () => o.raidStart(raidOf(o.serverNow(), { slot: -1 }))); }
    if (what === 'xboss') { await does('the next ____X____', () => a.xStart(xOf('Air', a.serverNow()))); await does('the Owner sends him away', () => o.xSet({ gone: true })); await does('and summons him', () => o.xStart(xOf('Tester', o.serverNow(), { slot: -1 }))); }
    if (what === 'world') { await does('a rune', () => a.setWorld({ weather: { type: 'rain', until: a.serverNow() + 5 * MIN, by: 'Air' } })); await does('the Owner stops it', () => o.setWorld({ weather: null })); await does('and ends every event', () => o.clearWorld()); }
    await sleep(30); check(`${label}: nothing was refused`, !refusals.length, refusals.splice(0)); for (const u of [A, O]) u.db.goOffline();
  }
}

async function marker() {
  const A = user('Air', 0), out = app => app.db.ref('rulesVersion/500').get().then(s => s.val(), () => 'refused'); await load(RULES);
  check('signed in, the number of these rules answers (with nothing)', await out(A) === null, await out(A));
  for (const p of ['rulesVersion/496', 'rulesVersion', 'rulesVersion/5000']) check(p + ' doesn\'t', await A.db.ref(p).get().then(() => false, () => true));
  const r = await fetch(`${H}/rulesVersion/500.json?ns=${NS}`); check('signed out, nothing does', r.status === 401 || r.status === 403, r.status);
  // The Owner Panel's Database tab reads this place: it answers with these rules, and is refused with the ones before them
  const page = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8'), place = /NEWEST_RULES = '([^']+)'/.exec(page)[1], ask = () => A.db.ref(place).get().then(s => s.val(), () => 'refused');
  check(`the Database tab's place (${place}) answers with these rules`, await ask() === null, await ask());
  const older = JSON.parse(RULES.replace(/^\s*\/\/.*$/gm, '')); delete older.rules[place.split('/')[0]];
  await load(JSON.stringify(older)); check('... and not with the ones before them', await ask() === 'refused', await ask()); await load(RULES); A.db.goOffline();
  // (if this one fails, the rules have changed: raise rulesVersion in them, write it into NEWEST_RULES in script.js, then put the new sum here)
  const sum = crypto.createHash('md5').update(RULES).digest('hex'); if (!process.env.RULES) check('the rules are the ones that place was chosen for', sum === '7253099c6ba293b1c73be368cb6e15a7', sum);
}

// Unusual Events: who is there, where they are, and the chat (games/unusual/net.js, games/ocrng/chat.js)
async function unusual() {
  const A = user('Air', 0), B = user('Sumi', 0), T = firebase.database.ServerValue.TIMESTAMP; await load(RULES);
  const can = (u, path, how, v) => { const r = u.db.ref('unusual/' + path); return (how === 'get' ? r.get() : how === 'remove' ? r.remove() : r[how](v)).then(() => true, () => false); };
  const me = { name: 'Air', m: 'lobby', look: 12, s: 'abc', t: T }, pos = { m: 'lift', x: 1, y: 0, z: -4, r: 1.5, a: 1, hp: 80, t: right() }, says = { uid: 'Air', name: 'Air', text: 'hi', t: right() };
  check('your own entry, where you are, a message, and reading it all', (await Promise.all([can(A, 'roster/Air', 'set', me), can(A, 'roster/Air', 'update', { m: 'lift' }), can(A, 'roster/Air', 'update', { emote: 'dance' }), can(A, 'pos/Air', 'set', pos), can(A, 'chat/m1', 'set', says), can(B, 'roster', 'get'), can(B, 'pos', 'get'), can(B, 'chat', 'get')])).every(Boolean));
  const no = { 'somebody else\'s entry': can(B, 'roster/Air', 'set', { name: 'x', m: 'lift' }), 'taking it out': can(B, 'roster/Air', 'remove'), 'moving somebody': can(B, 'pos/Air', 'set', pos), 'a message in another name': can(B, 'chat/m2', 'set', says), 'changing a message': can(B, 'chat/m1', 'set', { ...says, uid: 'Sumi' }), 'taking out a new one': can(B, 'chat/m1', 'remove'),
    'everything at once': can(B, '', 'remove'), 'a whole list': can(B, 'roster', 'set', { Sumi: { name: 'Sumi', m: 'lift' } }), 'a long name': can(B, 'roster/Sumi', 'set', { name: S(65), m: 'lobby' }), 'a long message': can(B, 'chat/m3', 'set', { uid: 'Sumi', name: 'Sumi', text: S(151), t: right() }), 'more in a message': can(B, 'chat/m4', 'set', { uid: 'Sumi', name: 'Sumi', text: 'x', t: right(), more: 1 }),
    'a place far away': can(B, 'pos/Sumi', 'set', { ...pos, x: 1e9 }), 'text as a place': can(B, 'pos/Sumi', 'set', { ...pos, y: 'x' }), 'a tree inside': can(B, 'pos/Sumi', 'set', { ...pos, q: { a: { b: 1 } } }), 'another section': can(B, 'saves/Sumi', 'set', 1) };
  for (const k in no) check('refused: ' + k, !(await no[k])); const r = await fetch(`${H}/unusual.json?ns=${NS}`); check('signed out, nothing can be read', r.status === 401 || r.status === 403, r.status);
  check('and your own things can go again', (await Promise.all([can(A, 'chat/m1', 'remove'), can(A, 'pos/Air', 'remove'), can(A, 'roster/Air', 'remove')])).every(Boolean)); for (const u of [A, B]) u.db.goOffline();
}

const only = process.argv.slice(2), on = k => !only.length || only.includes(k), t0 = right();
if (on('page')) {
  section('1. What the page writes');
  await page('players', [0, 0]); await page('an Admin and a Co-Owner', [1, 2]);
  await page('clocks 5 hours ahead', [0, 1], 300 * MIN); await page('clocks 3 minutes behind', [2, 0], -3 * MIN);
}
if (on('refused')) { section('2. What it never writes'); for (const r of [0, 1]) await refused(r); }
if (on('left')) { section('3. What an older page left there'); await left(); }
if (on('marker')) { section('4. The number of these rules'); await marker(); }
// The limited games' rooms (games/monthly/room.js): a host, a friend, and somebody who tries things
async function monthly() {
  const { createRoom, MOST } = await import('../../games/monthly/room.js'), A = user('Air', 0), B = user('Nova', 0), C = user('Sumi', 0), got = { a: [], b: [] }; const on = l => ({ joined: n => l.push('joined ' + n), left: n => l.push('left ' + n), changed: n => l.push('changed ' + n), pos: (n, t) => l.push('pos ' + n + ' ' + t.split(',').slice(1, 3).join()), event: (n, t, d) => l.push('event ' + n + ' ' + t + ' ' + JSON.stringify(d)), state: (k, v) => l.push('state ' + k + ' ' + JSON.stringify(v)), over: w => l.push('over ' + w), roster() {} });
  await load(RULES); await adm('monthly', 'DELETE'); const a = createRoom(A.db, firebase, 'Air', 'freeze', on(got.a)), b = createRoom(B.db, firebase, 'Nova', 'freeze', on(got.b)); const has = (l, t) => l.some(x => x.startsWith(t));
  await a.open({ name: 'Air', look: 5 }, { name: 'Air', all: false }); const list = await b.list(); check('an open game is in the list', list.length === 1 && list[0].host === 'Air' && list[0].n === 1, list); await b.join('Air', { name: 'Nova', look: 7 }); await sleep(500); check('both see each other', has(got.a, 'joined Nova') && has(got.b, 'joined Air'), got);
  a.state('a', { n: 3, blob: 'y'.repeat(20000) }); a.send('m', [['fell', { i: 1 }]]); b.send('x', [['chop', { i: 1 }]]); a.pos('1,2,3'); b.pos('4,5,6'); b.update({ hold: 'axe1' }); await sleep(700); check('what the host says, what the friend asks, where they are', has(got.b, 'state a {"n":3') && has(got.b, 'event Air m') && has(got.a, 'event Nova x') && has(got.a, 'pos Nova 4,5') && has(got.b, 'pos Air 1,2') && has(got.a, 'changed Nova'), got);
  const at = 'monthly/rooms/Air/', T = right(), can = (u, p, how, v) => { const r = u.db.ref(p); return (how === 'get' ? r.get() : how === 'remove' ? r.remove() : r[how](v)).then(() => true, () => false); }, text = { uid: 'Nova', name: 'Nova', text: 'hi', t: T };
  check('the chat, for whoever is in', await can(B, at + 'chat/a1', 'set', text)); const no = {
    'the chat from outside': () => can(C, at + 'chat/a2', 'set', { ...text, uid: 'Sumi' }), 'the chat as somebody else': () => can(B, at + 'chat/a3', 'set', { ...text, uid: 'Air' }), 'a novel': () => can(B, at + 'chat/a4', 'set', { ...text, text: S(151) }), 'the world by a friend': () => can(B, at + 'st/a', 'set', '{}'), 'the world by a stranger': () => can(C, at + 'st/a', 'set', '{}'), 'a world of a megabyte': () => can(A, at + 'st/b', 'set', S(1e6)),
    'events from outside': () => can(C, at + 'ev/Sumi/1', 'set', '1|1||x|1'), 'events as somebody else': () => can(B, at + 'ev/Air/1', 'set', '1|1||m|1'), 'events of a megabyte': () => can(B, at + 'ev/Nova/1', 'set', S(1e6)), 'a hundred events more': () => can(B, at + 'ev/Nova/100', 'set', '1'), 'a place from outside': () => can(C, at + 'pos/Sumi', 'set', '1,1'), 'somebody else\'s place': () => can(B, at + 'pos/Air', 'set', '1,1'),
    'somebody else into the room': () => can(B, at + 'roster/Sumi', 'set', { name: 'Sumi', s: 'x' }), 'throwing somebody out': () => can(B, at + 'roster/Air', 'remove'), 'the whole room': () => can(B, 'monthly/rooms/Air', 'remove'), 'every room': () => can(A, 'monthly/rooms', 'remove'), 'everything': () => can(A, 'monthly', 'remove'), 'a room for somebody else': () => can(B, 'monthly/rooms/Sumi/info', 'set', { g: 'freeze', name: 'x', t: T }), 'somebody else\'s sign': () => can(B, 'monthly/open/Air', 'remove'), 'a room that isn\'t there': () => can(B, 'monthly/rooms/Sumi/roster/Nova', 'set', { name: 'Nova', s: 'x' }), 'something beside it': () => can(A, 'monthly/other', 'set', 1), 'something inside it': () => can(A, at + 'other', 'set', 1) };
  for (const k in no) check('refused: ' + k, !(await no[k]())); check('the host may throw somebody out', await can(A, at + 'roster/Nova', 'remove')); await sleep(400); check('...who is told', has(got.b, 'over'), got.b.slice(-3)); await b.leave?.(); await b.join('Air', { name: 'Nova', look: 7 }); await sleep(300); await a.leave(); await sleep(500); check('the host leaves: over for the friend, and nothing stays', got.b.filter(x => x.startsWith('over')).length >= 2 && !((await adm('monthly')) || {}).open, [got.b.slice(-3), await adm('monthly')]);
  const r = await fetch(`${H}/monthly.json?ns=${NS}`); check('signed out, nothing can be read', r.status === 401 || r.status === 403, r.status);
}
if (on('unusual')) { section('5. Unusual Events'); await unusual(); }
if (on('monthly')) { section('6. The limited games\' rooms'); await monthly(); }
await adm('', 'PUT', null); console.log(`\n${pass} passed, ${fail} failed (${Math.round((right() - t0) / 1000)} s)`); process.exit(fail ? 1 : 0);
