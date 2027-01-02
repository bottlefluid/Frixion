// A NEW FRIXION VERSION (an entry in UPDATES, script.js) also goes into OG Frixion, the game of every version there was: a line at the end
// of VERSIONS in games/monthly/og/rules.js and its files in games/monthly/og/old/. How: the top of that rules.js.
// The limited games of 2027: a new one every month from January to September, all of them together in December. The page knows
// nothing about a later one: which games are open, their names, pictures and files come from here, by the clock.
//   POST /api/admin/monthly { token, action, ... }
//     list { owner }        the games that are open now, and when that changes. owner: true also gives the Owner's own list
//                           (Early Access: every game, open or not)
//   and with game: 'freeze' (early: true is the Owner's Early Access, with a save of its own that counts nowhere):
//     state                 { me, blob, sum, wiped, ends, owner }: what stays (me) and the saved world (blob, the page's own words)
//     save { blob, sum, since }   the saved world (since: the last reset this page knows of; after a newer one an old world isn't taken). It is only that player's own world: nothing in it is worth anything outside of it
//     fresh                 throws the saved world away. What stays (me) stays
//     play                  somebody starts to play
//     board                 the 50 best and your own
//     news                  what the Owner did in your room
//     owner { what, ... }   the Owner's panel, only for the real Owner: give { to, id, n } | reset { to } | fx { host, fx }
//     anything else         one of the game's own actions, rules.js act: what a night, a bank or a track gives, once
// Kept in referralCodes/mg_<game>_<name> (what stays), mgs_... (the saved world), mge_ and mges_ (Early Access), mg_board_<game>
// and mg_news_<game>, which only the server can read or write. Something is only written if nobody changed it since it was read.
// Orbs: a game's goals pay once. They count as Orbs from games, so what is over the day's limit waits for the next day (due).
import { seasonNow, gameXpFields } from './frixion-season.js';
import { MONTHLY_ITEM } from './frixion-monthly-items.js';
import * as freeze from '../../games/monthly/freeze/rules.js';
import * as cruise from '../../games/monthly/cruise/rules.js';
import * as city from '../../games/monthly/city/rules.js';
import * as egg from '../../games/monthly/egg/rules.js';
import * as heist from '../../games/monthly/heist/rules.js';
import * as sand from '../../games/monthly/sand/rules.js';
import * as space from '../../games/monthly/space/rules.js';
import * as og from '../../games/monthly/og/rules.js';
import * as air from '../../games/monthly/air/rules.js';

const at = (month, day = 1, summer = month > 2 && month < 11) => Date.UTC(month > 12 ? 2028 : 2027, (month - 1) % 12, day, summer && !(month === 3 && day < 14) ? 4 : 5);   // midnight in New York
export const GAMES = [
  { id: 'freeze', month: 1, friends: 5, name: 'The Long Freeze', text: 'Survive 99 nights at a campfire in a frozen valley, alone or with up to 5 friends.', open: at(1), close: at(2), rules: freeze, files: ['freeze.js?v=1', 'lobby.js', 'windows.js', 'rules.js', 'map.js', 'sim.js', 'view.js', 'secrets.js', 'beasts.js', 'things.js', 'places.js', 'nature.js'] },
  { id: 'cruise', month: 2, friends: 5, name: 'The Jade Empress', text: 'Live on a huge cruise ship with a cabin of your own while a dragon attacks it day and night, alone or with up to 5 friends.', open: at(2), close: at(3), rules: cruise, files: ['cruise.js?v=1', 'windows.js', 'rules.js', 'ship.js', 'sim.js', 'view.js', 'dragon.js', 'folk.js', 'things.js', 'sea.js', 'harbour.js'] },
  { id: 'city', month: 3, name: 'Lost City', text: 'Explore a city the jungle has kept for four hundred years: open its five temples, find its treasures and wake its heart.', open: at(3), close: at(3, 28), rules: city, files: ['city.js?v=1', 'windows.js', 'rules.js', 'map.js', 'stones.js', 'nature.js', 'things.js', 'view.js', 'moves.js', 'folk.js', 'camp.js', 'rooms.js', 'temples.js'] },
  { id: 'egg', month: 4, name: 'Egg Roll', text: 'Roll an Easter egg down 40 tracks without breaking it, bring the chicks home and paint its shell.', open: at(3, 28), close: at(5), rules: egg, files: ['egg.js?v=1', 'windows.js', 'rules.js', 'tracks.js', 'course.js', 'roll.js', 'movers.js', 'way.js', 'shell.js', 'nature.js', 'props.js', 'scene.js', 'farm.js', 'long.js', 'sounds.js', 'egg.css?v=2'] },
  { id: 'heist', month: 5, friends: 5, name: 'Ten Vaults', text: 'Break into ten places at night, from a small bank to the Central Reserve, and fill your hideout, alone or with up to 5 friends.', open: at(5), close: at(6), rules: heist, files: ['heist.js?v=1', 'windows.js', 'rules.js', 'plan.js', 'banks.js', 'outs.js', 'build.js', 'things.js', 'fit.js', 'crew.js', 'sim.js', 'view.js', 'locks.js', 'hideout.js', 'gear.js', 'sounds.js', 'heist.css?v=2'] },
  { id: 'sand', month: 6, name: 'Sand Kingdom', text: 'Build a sandcastle on a real beach, as big as a toy yourself, and hold it every evening when the crabs come with the tide.', open: at(6), close: at(7), rules: sand, files: ['sand.js?v=1', 'windows.js', 'rules.js', 'beach.js', 'castle.js', 'machines.js', 'foes.js', 'props.js', 'finds.js', 'shore.js', 'pool.js', 'sim.js', 'view.js', 'gear.js', 'sounds.js', 'sand.css?v=2'] },
  { id: 'space', month: 7, friends: 5, name: 'Last Orbit', text: 'Fly your own ship through eight rings around a black hole, shoot down the aliens in your way and board the stations they took, alone or with up to 5 friends.', open: at(7), close: at(8), rules: space, files: ['space.js?v=1', 'rules.js', 'fight.js', 'foot.js', 'decks.js', 'places.js', 'view.js', 'sky.js', 'craft.js', 'bosses.js', 'walkers.js', 'seats.js', 'inside.js', 'windows.js', 'sounds.js', 'space.css?v=3'] },
  { id: 'og', month: 8, name: 'OG Frixion', text: 'Frixion starts over at version 1.0. These are the real old versions. Chat with everybody else in there, try what every update brought and install the next one, up to today.', open: at(8), close: at(9), rules: og, flat: true, pic: 2, files: ['og.js?v=1', 'game.js', 'rules.js', 'chat.js', 'kit.js', 'panels.js', 'tasks.js', 'page.js', 'seed.js', 'early.js', 'og.css?v=3'] },
  { id: 'air', month: 9, friends: 5, name: 'Squadron', text: 'Take off from an island base in an F-22 and fly 40 missions over sea and mountains, against enemy jets and the leaders they follow. 14 more planes wait in the hangar, and up to 5 friends can fly along.', open: at(9), close: at(10), rules: air, files: ['air.js?v=1', 'rules.js', 'map.js', 'fly.js', 'land.js', 'skyline.js', 'base.js', 'things.js', 'view.js', 'fight.js', 'mission.js', 'flight.js', 'hud.js', 'planes.js', 'windows.js', 'sfx.js', 'air.css?v=2', 'pics/f34.webp', 'pics/top.webp', 'pics/chart.webp'] },
];
const DECEMBER = at(12), END = at(13), GRACE = 3600000, MOST = 60000, TOP = 100, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September'];
const endOf = (g, now) => (now >= DECEMBER ? END : g.close), openAt = (g, now) => !!g.rules && ((now >= g.open && now < g.close) || (now >= DECEMBER && now < END));
const count = v => (Number.isFinite(v) && v > 0 ? v : 0), str = (v, n) => String(v == null ? '' : v).slice(0, n), pre = d => (d ? { updateTime: d.updateTime } : { exists: false }), wait = t => new Promise(done => setTimeout(done, Math.random() * 50 * t));
const statPath = (g, name, early) => `referralCodes/mg${early ? 'e' : ''}_${g.id}_${name}`, savePath = (g, name, early) => `referralCodes/mg${early ? 'e' : ''}s_${g.id}_${name}`, boardPath = g => `referralCodes/mg_board_${g.id}`, newsPath = g => `referralCodes/mg_news_${g.id}`;
// the name of a game that is open now and can be played together (for an invite)
export const gameTogether = (env, id) => { const g = GAMES.find(x => x.id === id && x.friends); return g && openAt(g, seasonNow(env)) ? g.name : ''; };
const pub = g => ({ id: g.id, name: g.name, text: g.text || '', file: `./games/monthly/${g.id}/${g.id}.js?v=1`, art: `games/monthly/${g.id}/banner.webp?v=${g.pic || 1}`, banner: `./games/monthly/${g.id}/banner.js?v=${g.pic || 1}`, friends: g.friends || 0, ...(g.flat ? { flat: true } : {}), files: (g.files || []).map(f => `games/monthly/${g.id}/${f}`) });

// What stays belongs to one sign-in: whoever takes a deleted account's name starts from nothing.
const statOf = (g, doc, uid) => { const d = doc && doc.data && doc.data.auth === uid ? doc.data : {}; return { auth: uid, v: { ...g.rules.fresh(), ...(d.v && typeof d.v === 'object' ? structuredClone(d.v) : {}) }, due: Math.floor(count(d.due)) }; };
const madeAt = blob => +(/^\{"v":1,"t":(\d{1,15})/.exec(blob || '') || [])[1] || 0;   // when a save was written, by its own clock
const saveOf = (doc, uid) => (doc && doc.data && doc.data.auth === uid ? doc.data : {});

export async function monthlyAccountGone(env, name, { fsGetMany, fsCommit, docName, setDocWrite }) {
  await fsCommit(env, GAMES.flatMap(g => [false, true].flatMap(e => [{ delete: docName(env, statPath(g, name, e)) }, { delete: docName(env, savePath(g, name, e)) }])));
  for (const g of GAMES) if (g.rules) await onBoard(env, g, name, null, { fsGetMany, fsCommit, setDocWrite });
}
// v: somebody's score now, or null to take them off
async function onBoard(env, g, name, v, { fsGetMany, fsCommit, setDocWrite }) {
  for (let t = 0; t < 6; t++) {
    if (t) await wait(t); const [doc] = await fsGetMany(env, [boardPath(g)]), top = (doc && Array.isArray(doc.data.top) ? doc.data.top : []).filter(x => x && typeof x.name === 'string'), old = top.find(x => x.name === name);
    if (v === null ? !old : old ? old.v >= v : top.length >= TOP && top[TOP - 1].v >= v) return; const next = top.filter(x => x !== old); if (v !== null) next.push({ name, v, at: Date.now() }); next.sort((a, b) => b.v - a.v || a.at - b.at);
    if (await fsCommit(env, [setDocWrite(env, boardPath(g), { top: next.slice(0, TOP) }, pre(doc))])) return;
  }
}

export async function monthlyRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, enc, encAny, setDocWrite, fail, slowDown, infinite, activeSubPlanOf, resolveEffectiveUser, assertNotBricked, jailCheck, walletPath, hackUserPath, hallPath, earnCapOf, utcDay, lateHalf, isOwner } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'list'), clock = seasonNow(env);
  if (action === 'list') {
    const open = GAMES.filter(g => openAt(g, clock)), times = [...GAMES.filter(g => g.rules).flatMap(g => [g.open, g.close]), DECEMBER, END].filter(t => t > clock), r = { ok: true, now: clock, games: open.map(g => ({ ...pub(g), until: endOf(g, clock) })), next: times.length ? Math.min(...times) : 0 };
    if (b.owner !== true) return r; const me = await caller(env, b.token), [prof] = await fsGetMany(env, [`users/${me.name}`]); if (isOwner(await resolveEffectiveUser(env, me.name, mine(prof, me)))) r.early = GAMES.map(g => ({ ...(g.rules ? pub(g) : { id: g.id, name: g.name }), ready: !!g.rules, month: MONTHS[g.month - 1], open: g.open, until: g.close })); return r;
  }
  const g = GAMES.find(x => x.id === b.game && x.rules); if (!g) fail(404, 'This game does not exist.'); const R = g.rules, early = b.early === true, me = await caller(env, b.token); slowDown('monthly:' + me.name, 100); if (action === 'owner') return owner(env, b, g, me, deps);
  const sp = statPath(g, me.name, early), wp = savePath(g, me.name, early), may = (prof, wallet, hack, u, now) => { if (early && !isOwner(u)) fail(403, 'You can not play this yet.'); if (!early && !openAt(g, now) && !(openAt(g, now - GRACE) && action !== 'state')) fail(403, now < g.open ? 'You can not play this yet.' : `${g.name} is over. It comes back in December.`); assertNotBricked(u, wallet && wallet.data); jailCheck(hack, u, env, me.name, `play ${g.name}`); };
  const who = async (...paths) => { const [prof, wallet, hack, ...more] = await fsGetMany(env, [`users/${me.name}`, walletPath(me.name), hackUserPath(me.name), ...paths]), u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = seasonNow(env); may(prof, wallet, hack, u, now); return { prof, u, now, more }; };

  if (action === 'state') { const { u, now, more: [stat, save] } = await who(sp, wp), s = saveOf(save, me.uid); return { ok: true, now, me: statOf(g, stat, me.uid).v, blob: typeof s.blob === 'string' ? s.blob : null, sum: str(s.sum, 80), wiped: count(s.wiped), ends: early ? g.close : endOf(g, now), owner: isOwner(u) }; }
  if (action === 'board') { const { more: [stat, board] } = await who(sp, boardPath(g)), top = board && Array.isArray(board.data.top) ? board.data.top : [], i = top.findIndex(x => x.name === me.name); return { ok: true, rows: early ? [] : top.slice(0, 50).map(x => ({ name: x.name, v: x.v })), me: { v: R.score(statOf(g, stat, me.uid).v), ...(i >= 0 && !early ? { place: i + 1 } : {}) } }; }
  if (action === 'save' || action === 'fresh') {
    const blob = b.blob; if (action === 'save') { if (typeof blob !== 'string' || !blob.startsWith('{"v":1,') || !blob.endsWith('}')) fail(400, 'That is not a save.'); if (blob.length > MOST) fail(413, 'This save is too big.'); }
    // page: one game window of this account. Whoever starts their world last has it (claim), and a window that is still open elsewhere doesn't write over what came after it read the save (saw)
    const page = str(b.page, 40); for (let t = 0; t < 8; t++) { if (t) await wait(t); const { now, more: [doc] } = await who(wp), old = saveOf(doc, me.uid); if (action === 'save' && count(old.wiped) > count(b.since)) return { ok: true, gone: true, wiped: old.wiped }; if (action === 'save' && page && b.claim !== true && old.page && old.page !== page && madeAt(old.blob) > count(b.saw)) return { ok: true, moved: true }; const next = action === 'save' ? { auth: me.uid, blob, sum: str(b.sum, 80), at: now, page, wiped: count(old.wiped) } : { auth: me.uid, blob: null, sum: '', at: now, wiped: Date.now() }; if (await fsCommit(env, [setDocWrite(env, wp, next, pre(doc))])) return { ok: true, ...(action === 'fresh' ? { wiped: next.wiped } : {}) }; } fail(409, 'Your game is being saved somewhere else. Try again.');
  }
  if (action === 'news') { for (let t = 0; t < 6; t++) { if (t) await wait(t); const { now, more: [doc] } = await who(newsPath(g)), all = doc && Array.isArray(doc.data.list) ? doc.data.list : [], fx = all.filter(x => x.host === me.name && x.until > now); if (!fx.length) return { ok: true, fx: [] }; if (await fsCommit(env, [setDocWrite(env, newsPath(g), { list: all.filter(x => x.host !== me.name && x.until > now) }, pre(doc))])) return { ok: true, fx: fx.map(x => x.fx) }; } return { ok: true, fx: [] }; }

  // one of the game's own actions
  if (action !== 'play' && !Object.hasOwn(R.act, action)) fail(400, 'Unknown action.');
  for (let t = 0; t < 10; t++) {
    if (t) await wait(t); const { prof, u, now, more: [stat, day, hall] } = await who(sp, `orbDays/${me.name}`, hallPath(me.name)), s = statOf(g, stat, me.uid), was = R.score(s.v), r = action === 'play' ? R.begin(s.v, now, b) || {} : R.act[action](s.v, b, now, fail) || {}, writes = [], { items = [], ...out } = r; let paid = 0, bank = 0, credit = 0;
    if (!early) {
      s.due += Math.floor(count(r.orbs)); const today = utcDay(now), used = day && day.data.day === today ? count(day.data.got) : 0, left = Math.max(0, earnCapOf(u) - used), rich = infinite(u); if (rich) s.due = 0; paid = Math.min(s.due, left); const give = items.filter(id => MONTHLY_ITEM[id] && !(Array.isArray(u.ownedBadges) && u.ownedBadges.includes(id)));
      if (paid) { s.due -= paid; const pass = gameXpFields(day && day.data, { got: used, add: paid, plan: activeSubPlanOf(u), now }), more = Object.entries(pass.fields), late = lateHalf(env, hall, me, u, paid); bank = late.take || 0; credit = late.credit || 0; writes.push({ update: { name: docName(env, `orbDays/${me.name}`), fields: { day: enc(today), got: enc(used + paid), at: enc(new Date()), ...Object.fromEntries(more.map(([k, v]) => [k, encAny(v)])) } }, updateMask: { fieldPaths: ['day', 'got', 'at', ...more.map(([k]) => k)] }, currentDocument: pre(day) }, ...(late.writes || [])); }
      if (give.length || paid - bank || credit) {   // (titles and badges both lie in ownedBadges. Whoever never picked their badges keeps showing the ones they had)
        const tf = [...(paid - bank ? [{ fieldPath: 'orbs', increment: enc(paid - bank) }] : []), ...(credit ? [{ fieldPath: 'credit', increment: enc(credit) }] : []), ...(give.length ? [{ fieldPath: 'ownedBadges', appendMissingElements: { values: give.map(id => enc(id)) } }] : [])], document = docName(env, `users/${me.name}`), currentDocument = { updateTime: prof.updateTime };
        writes.push(!give.length || Array.isArray(u.equippedBadges) ? { transform: { document, fieldTransforms: tf }, currentDocument } : { update: { name: document, fields: { equippedBadges: enc(Array.isArray(u.ownedBadges) ? u.ownedBadges : []) } }, updateMask: { fieldPaths: ['equippedBadges'] }, updateTransforms: tf, currentDocument });
      }
      out.items = give.map(id => ({ cat: MONTHLY_ITEM[id].cat, id, name: MONTHLY_ITEM[id].name }));
    }
    writes.push(setDocWrite(env, sp, s, pre(stat))); if (!await fsCommit(env, writes)) continue;
    const score = R.score(s.v); if (!early && score > was) await onBoard(env, g, me.name, score, deps).catch(() => {}); return { ok: true, now, ...out, orbs: paid, due: s.due, ...(bank ? { bank } : {}), me: s.v, owner: isOwner(u) };
  }
  return fail(409, `${g.name} is busy. Try again.`);
}

// ---------------- the Owner's panel ----------------
async function owner(env, b, g, me, deps) {
  const { mine, fsGetMany, fsCommit, setDocWrite, fail, resolveEffectiveUser, isOwner, USERNAME } = deps, what = String(b.what || ''), to = str(b.to, 40).trim(), n = Math.max(1, Math.min(1e6, Math.floor(Number(b.n)) || 1)), early = b.early === true && to === me.name;
  for (let t = 0; t < 8; t++) {
    if (t) await wait(t); const person = what === 'give' || what === 'reset'; if (person && !USERNAME.test(to)) fail(400, 'Enter a username.'); const [prof, news, them, stat, save] = await fsGetMany(env, [`users/${me.name}`, newsPath(g), ...(person ? [`users/${to}`, statPath(g, to, early), savePath(g, to, early)] : [])]); if (!isOwner(await resolveEffectiveUser(env, me.name, mine(prof, me)))) fail(403, 'Only the Owner can do that.');
    if (what === 'fx') { const host = str(b.host, 40), fx = b.fx && typeof b.fx === 'object' ? { what: str(b.fx.what, 10), id: str(b.fx.id, 30), to: str(b.fx.to, 40), n: Math.max(1, Math.min(1e6, Math.floor(Number(b.fx.n)) || 1)) } : null; if (!USERNAME.test(host) || !fx) fail(400, 'Unknown action.'); const now = seasonNow(env), all = news && Array.isArray(news.data.list) ? news.data.list.filter(x => x.until > now) : []; if (await fsCommit(env, [setDocWrite(env, newsPath(g), { list: [...all, { host, fx, until: now + 30000 }].slice(-40) }, pre(news))])) return { ok: true }; continue; }
    if (!person) fail(400, 'Unknown action.'); if (!them || them.data.terminated === true || !them.data.authUid) fail(404, 'No account has that username.'); const uid = them.data.authUid, s = statOf(g, stat, uid), mineNow = to === me.name && early === (b.early === true) ? { me: s.v } : {};
    if (what === 'give') { const f = g.rules.gift && Object.hasOwn(g.rules.gift, String(b.id)) ? g.rules.gift[b.id] : fail(400, 'That does not exist.'); f(s.v, n); if (await fsCommit(env, [setDocWrite(env, statPath(g, to, early), s, pre(stat))])) return { ok: true, ...mineNow }; continue; }
    if (await fsCommit(env, [setDocWrite(env, statPath(g, to, early), { auth: uid, v: g.rules.fresh(), due: s.due }, pre(stat)), setDocWrite(env, savePath(g, to, early), { auth: uid, blob: null, sum: '', at: Date.now(), wiped: Date.now() }, pre(save))])) { if (!early) await onBoard(env, g, to, null, deps).catch(() => {}); return { ok: true, ...(mineNow.me ? { me: g.rules.fresh() } : {}) }; }
  }
  return fail(409, `${g.name} is busy. Try again.`);
}
