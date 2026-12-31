// The Seasonal Pass, the three events (Christmas, Ball Drop, New Years), Christmas Day's gifts and New Years' party
// poppers, through the real router and database rules (PGlite), with the season clock moved around (SEASON_SHIFT_MS).
// Above all: nothing of New Years may come out before it's January 1, and nothing can be claimed twice.
// Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-season.mjs
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let lock = Promise.resolve();
const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url);
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(u);
  const read = m ? null : restRead(String(u));
  if (read) { const r = await serial(() => as(db, 'server', read.sql, read.params)); return new Response(JSON.stringify(r.ok ? r.rows : { message: r.error }), { status: r.ok ? 200 : 400 }); }
  if (!m) throw new Error('this test has no network: ' + u);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const sql = `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`;
  const r = await serial(() => as(db, 'server', sql, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  const head = { 'Content-Type': 'application/json' };
  if (!r.ok) return new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
  return new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = (path, data) => rpc('fx_commit', { writes: [{ path, update: data }] });

const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const S = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-season.js').href);
const NY = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-newyears.js').href);
const LF = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-lunarfest.js').href);
const LU = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-lunar.js').href);
const OG = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-overgrown.js').href);
const X = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-season-extra.js').href);
const H = await import(pathToFileURL(ROOT + 'holiday-data.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: now, exp: now + 3600 })}.x`; };
const raw = (route, body) => admin.onRequest({ request: new Request('http://x/api/admin/' + route, body ? { method: 'POST', body: JSON.stringify(body) } : { method: 'GET' }), env: ENV, params: { path: [route] } });
async function call(route, body) { const res = await raw(route, body); const j = await res.json().catch(() => ({})); return { status: res.status, ...j }; }
// what a month adds to the page (its items, effects and theme backgrounds)
const pack = m => admin.onRequest({ request: new Request('http://x/api/admin/season-items' + (m ? '?m=' + m : '')), env: ENV, params: { path: ['season-items'] } });
// what time the season thinks it is (Eastern, like the site's countdowns)
const ET = (y, m, d, h = 0, min = 0) => Date.UTC(y, m - 1, d, h + 5, min);
const at = ms => { ENV.SEASON_SHIFT_MS = String(ms - Date.now()); };
const HOUR = 3600000, DAY = 86400000;
const near = (a, b) => Math.abs(a - b) < 1e-6;

const PEOPLE = { Ann: {}, Bea: {}, Cal: { subPlan: 'pro', subUntil: Date.now() + 60 * DAY }, Dee: { subPlan: 'max', subUntil: Date.now() + 60 * DAY }, Eli: { subPlan: 'ultra', subUntil: Date.now() + 60 * DAY },
  Fay: { subPlan: 'plus', subUntil: Date.now() + 60 * DAY }, Root: {}, Coo: { coowner: true }, Ops: { op: true }, Fake: { owner: true }, Ned: {}, Oda: { subPlan: 'pro', subUntil: Date.now() + 60 * DAY }, Pam: {}, Xan: {}, Una: {}, Vic: {}, Gus: {}, Hal: {}, Ivy: {}, Jon: { orbs: 900000 }, Kim: { subPlan: 'pro', subUntil: Date.now() + 60 * DAY }, Lou: {}, Max: {}, Lia: {}, Moe: {} };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...extra }]);
}
const gone = async username => { let r, n = 0; do { r = await call('terminate', { token: T.Root, username }); if (r.hasMore && !r.cleaned) await new Promise(go => setTimeout(go, 1000)); } while (r.hasMore && ++n < 20); return r; };   // (in rounds, like the Admin panel)
const T = Object.fromEntries(Object.keys(PEOPLE).map(n => [n, tokenOf(n)]));
// (Jon buys things, so they need a card to pay with, like on the site)
const bank = await call('bank', { token: T.Jon, action: 'summary' });
await call('bank', { token: T.Jon, action: 'set_default_method', cardId: bank.cards.find(c => c.isMain).id });
const season = (name, action = 'status', more = {}) => call('season', { token: T[name], action, ...more });
const earn = (name, n) => call('earn', { token: T[name], n });
const path = name => `referralCodes/season_${name}`;
const setXp = async (name, id, xp, more = {}) => { const d = await doc(path(name)) || {}; await put(path(name), { ...d, s: { ...(d.s || {}), [id]: { f: [], p: [], ...((d.s || {})[id] || {}), xp, ...more } } }); };
const orbs = async name => (await doc('users/' + name)).orbs;

// ---------------------------------------------------------------- 1
section('1. The events and their dates');
{
  const id = ms => (H.eventAt(ms) || {}).id || null;
  check('Christmas Event through the end of December 26', id(ET(2026, 12, 21)) === 'christmas' && id(ET(2026, 12, 26, 23, 59)) === 'christmas');
  check('then the Ball Drop until midnight on New Year\'s', id(ET(2026, 12, 27)) === 'balldrop' && id(ET(2026, 12, 31, 23, 59)) === 'balldrop');
  check('then New Years for two weeks', id(ET(2027, 1, 1)) === 'newyears' && id(ET(2027, 1, 14, 23, 59)) === 'newyears' && id(ET(2027, 1, 15)) === null);
  check('nothing after that, until February', [ET(2027, 1, 15), ET(2027, 1, 31, 23, 59)].every(t => !H.holidayEventOn(t) && !H.limitedShop(t).length));
  const kinds = ms => ['daily', 'weekly'].map(k => H.dealsFor(k, ms).length).join();
  check('deals: 3 and 3, only daily ones in the Ball Drop, 3 and 3, then none', kinds(ET(2026, 12, 24)) === '3,3' && kinds(ET(2026, 12, 29)) === '3,0' && kinds(ET(2027, 1, 5)) === '3,3' && kinds(ET(2027, 1, 20)) === '0,0');
  check('the Ball Drop\'s deals never have a limited item', [0, 1, 2, 3, 4].every(d => H.dealsFor('daily', ET(2026, 12, 27, 12) + d * DAY, { more: true, better: true }).every(x => x.items.every(i => !H.LIMITED_ID.test(i.id)))));
  const names = new Set(); for (let t = ET(2027, 1, 1); t < ET(2027, 1, 15); t += DAY) for (const k of ['daily', 'weekly']) for (const x of H.dealsFor(k, t, { more: true })) for (const i of x.items) names.add(i.id);
  check('New Years deals use New Years items, never Christmas ones', [...names].some(i => i.startsWith('lim_n_')) && ![...names].some(i => /^(wtr_|lim_[xgd]_)/.test(i)));
  const ids = [ET(2026, 12, 26, 20), ET(2026, 12, 27, 1), ET(2026, 12, 31, 20), ET(2027, 1, 1, 1)].map(t => H.dealsFor('daily', t)[0].id);
  check('a deal\'s id is never the same in two events', new Set(ids).size === 4 && ids.every(i => H.DEAL_ID.test(i)), ids);
  check('sets end with their event', H.periodEnd('weekly', ET(2026, 12, 24)) === ET(2026, 12, 27) && H.periodEnd('daily', ET(2026, 12, 31, 23)) === ET(2027, 1, 1) && H.periodStart('weekly', ET(2027, 1, 2)) === ET(2027, 1, 1));
}

// ---------------------------------------------------------------- 2
section('2. What\'s in the passes');
{
  const all = new Set(H.LIMITED_ITEMS.map(i => i.id)), dec = S.SEASONS[0], jan = S.SEASONS[1], feb = S.SEASONS[2], mar = S.SEASONS[3];
  const items = s => ['f', 'p'].flatMap(r => Array.from({ length: s.levels + 2 }, (_, l) => [r, l, S.rewardOf(s, r, l)])).filter(x => x[2] && x[2].t === 'item');
  for (const [s, from, n] of [[dec, 'pass-2026-12', 16], [jan, 'pass-2027-01', 21], [feb, 'pass-2027-02', 27]]) {
    const got = items(s).map(x => x[2].id), own = X.extraItems(s), want = H.LIMITED_ITEMS.filter(i => i.from === from).map(i => i.id).filter(i => !own.includes(i));
    check(`${s.name}: all ${n} of its items are in it, once each`, got.length === n && new Set(got).size === n && want.length === n && want.every(i => got.includes(i)), { got: got.length, missing: want.filter(i => !got.includes(i)), odd: got.filter(i => !all.has(i)) });
    check(`${s.name}: every level has something on both rows, level 0 only on the plus row`, Array.from({ length: s.levels }, (_, l) => l + 1).every(l => S.rewardOf(s, 'f', l) && S.rewardOf(s, 'p', l)) && !S.rewardOf(s, 'f', 0) && S.rewardOf(s, 'p', 0).t === 'item');
    check(`${s.name}: milestones have a limited item on both rows`, S.MILESTONES.filter(m => m <= s.levels).every(m => S.rewardOf(s, 'f', m).t === 'item' && S.rewardOf(s, 'p', m).t === 'item'));
    const gaps = r => { const l = items(s).filter(x => x[0] === r && x[1] <= s.levels).map(x => x[1]); return l.slice(1).map((v, i) => v - l[i]); };
    check(`${s.name}: a limited item every 5 to 10 levels`, ['f', 'p'].every(r => gaps(r).every(g => g >= 5 && g <= 10)), { f: gaps('f'), p: gaps('p') });
    const gub = ['f', 'p'].map(r => Array.from({ length: s.levels }, (_, l) => S.rewardOf(s, r, l + 1)).filter(x => x.t === 'gubby').length);
    check(`${s.name}: not too much GubbyCoin`, gub.every(g => g <= s.levels * 0.16), gub);
    const end = S.rewardOf(s, 'f', s.levels + 1);
    check(`${s.name}: a title at the very end, on the free row only`, end && end.t === 'item' && H.limitedItemById(end.id).cat === 'titles' && !S.rewardOf(s, 'p', s.levels + 1) && !S.rewardOf(s, 'f', s.levels + 2), end);
  }
  // The user's rule (2026-12-21): every pass can be finished with any subscription, also the ones without an XP boost.
  // What games give in a day (300) and the quests that are always there (190 a day, 400 a week), and nothing else, has to
  // leave room to miss days. December opened late, on the 21st.
  for (const s of S.SEASONS) {
    const from = s.id === '2026-12' ? ET(2026, 12, 22) : s.from, days = Math.floor((s.until - from) / DAY), weeks = Math.ceil(days / 7);
    const need = Array.from({ length: s.levels }, (_, i) => S.xpNeed(i + 1, s)).reduce((a, b) => a + b, 0), can = (days * (300 + 190) + weeks * 400) * s.boost;
    check(`${s.name}: can be finished without an XP boost, with days to spare`, need <= can * 0.8, { need, can, part: Math.round(need / can * 100) + '%' });
  }
  check('50 levels in December, 75 in January, 100 in February and March', dec.levels === 50 && jan.levels === 75 && feb.levels === 100 && mar.levels === 100);
  const may = S.SEASONS[5]; check('105 levels in May: 11,250 XP', may.levels === 105 && Array.from({ length: 105 }, (_, i) => S.xpNeed(i + 1, may)).reduce((a, b) => a + b, 0) === 11250);
  check('a pass starts the moment the one before it ends', S.SEASONS.every((s, i) => !i || s.from === S.SEASONS[i - 1].until));
  check('XP: 50 each for the first 5, 100 for the next 5, then slowly more', [1, 5, 6, 10, 11, 15, 16, 50].map(l => S.xpNeed(l, dec)).join() === '50,50,100,100,115,115,130,220' && [11, 16, 75].map(l => S.xpNeed(l, jan)).join() === '110,120,230');
  const sum = s => Array.from({ length: s.levels }, (_, i) => S.xpNeed(i + 1, s)).reduce((a, b) => a + b, 0);
  check('7,450 XP for December, 11,800 for January, 11,000 for February and March', sum(dec) === 7450 && sum(jan) === 11800 && sum(feb) === 11000 && sum(mar) === 11000, [sum(dec), sum(jan), sum(feb), sum(mar)]);
  check('February\'s levels get longer the slowest: 125 XP at most', S.xpNeed(11, feb) === 105 && S.xpNeed(100, feb) === 125);
  check('levels from XP', [0, 49, 50, 250, 349, 350, 7449, 7450, 99999].map(x => S.levelOf(x, dec).level).join() === '0,0,1,5,5,6,49,50,50');
  const e = x => { const l = S.levelOf(x, dec); return [l.into, l.need, l.endless].join('/'); };
  check('past the last level: one more endless reward every 250 XP, with no end', e(7449) === '219/220/0' && e(7450) === '0/250/0' && e(7699) === '249/250/0' && e(7700) === '0/250/1' && e(7450 + 250 * 4000 + 7) === '7/250/4000', [e(7449), e(7450), e(7700)]);
  check('gift and popper items all exist', [...NY.POPPERS.items, NY.POPPERS.allDone, NY.POPPERS.welcome.item].every(i => all.has(i)) && H.LIMITED_ITEMS.filter(i => i.from === 'gift').length === 8 && H.LIMITED_ITEMS.filter(i => i.from === 'popper').length === 8);
  check('no limited item is in the regular Shop\'s deals list or has a price when it isn\'t sold', !H.DEAL_SHOP_ITEMS.some(i => H.LIMITED_ID.test(i.id)) && H.LIMITED_ITEMS.every(i => !!i.shop === Number.isInteger(i.price)));
}

// ---------------------------------------------------------------- 3
section('3. Nothing of New Years or a later pass comes out early');
{
  const SECRET = /lim_[ncjel]_|2027-0|Long Freeze|Unfrozen|Resolution|resolution|party popper|[Ll]unar|Dragonheart/;
  at(ET(2026, 12, 31, 23, 59));
  let r = await raw('season-items');
  check('its items: 404 one minute before midnight, and not kept by browsers', r.status === 404 && /no-store/.test(r.headers.get('Cache-Control')) && !SECRET.test(await r.text()));
  check('...also when asked for by month', (await pack('2027-01')).status === 404 && (await pack('2027-02')).status === 404 && (await pack('2026-12')).status === 404 && (await pack('constructor')).status === 404);
  check('no month is out yet', (await season('Hal')).months.length === 0);
  for (const [n, t] of [['Christmas', ET(2026, 12, 24, 12)], ['Christmas Day', ET(2026, 12, 25, 12)], ['the Ball Drop', ET(2026, 12, 31, 23, 59)]]) {
    at(t);
    const a = JSON.stringify(await season('Hal')), b = JSON.stringify(await call('holiday', { token: T.Hal, action: 'status' }));
    check(`neither status says anything about it during ${n}`, !SECRET.test(a.replace(/"popper":(null|\{[^}]*\})/, '')) && !SECRET.test(b), (a.match(SECRET) || b.match(SECRET) || [])[0]);
  }
  let x = await season('Hal', 'claim', { season: '2027-01', row: 'f', level: 1 });
  check('January\'s pass can\'t be claimed', x.status === 404, x);
  x = await season('Hal', 'welcome'); check('no welcome gift yet', x.status === 410, x);
  x = await call('holiday', { token: T.Jon, action: 'buy_winter', id: 'lim_n_th_glitters' });
  check('a New Years item can\'t be bought', x.status === 404, x);
  x = await call('holiday', { token: T.Jon, action: 'buy_winter', id: 'lim_j_pe_heart' }); check('nor a pass item, ever', x.status === 404, x);
  x = await call('buy', { token: T.Jon, cat: 'themes', id: 'lim_n_th_glitters' }); check('nor through the regular Shop', x.status >= 400, x);
  await upd('users/Bea', { favorites: ['themes:lim_n_th_glitters', 'badges:lim_g_bd_ornament', 'themes:lim_x_th_fireside'] });
  x = await call('giftshop', { token: T.Jon, to: 'Bea', cat: 'themes', id: 'lim_n_th_glitters' }); check('nor as a gift', x.status === 404, x);
  at(ET(2026, 12, 24, 12));
  x = await call('giftshop', { token: T.Jon, to: 'Bea', cat: 'badges', id: 'lim_g_bd_ornament' }); check('a gift-only item can\'t be bought for someone either', x.status === 404, x);
  x = await call('giftshop', { token: T.Jon, to: 'Bea', cat: 'themes', id: 'lim_x_th_fireside' }); check('...but a Christmas Shop one can while it\'s on', x.status === 200 && x.price === 2200, x);
  // every file a browser can get (server files under functions/ are never served)
  const served = fs.readdirSync(ROOT).filter(f => /\.(js|css|html|json|webmanifest)$/.test(f) && !['eaglecraft.html', 'trip-preview.html'].includes(f));
  const text = Object.fromEntries(served.map(f => [f, fs.readFileSync(ROOT + f, 'utf8')]));
  const leaks = served.filter(f => /lim_[njlo]_(th|np|pf|bn|pe|dc|mk|bd|ft|ti)_/.test(text[f]) || /The Long Freeze|Unfrozen|Dragonheart|Wildheart/.test(text[f]));
  check('no file on the site names one', leaks.length === 0, leaks);
  // (February's look and effects are files of their own, and only the server's answer says where they are)
  const own = ['season-lunar.js', 'season-lunar.css', 'season-fx-3.js', 'season-fx-8.js', 'season-art-8.js', 'event-6.js', 'event-6.css', 'event-6-view.js', 'event-6-games.js', 'event-6-tans.js'], tells = served.filter(f => !own.includes(f) && /season-lunar|(sp|is)-lunar|Lunar New Year|season-fx-3|shop-anim-lanterns/.test(text[f]));
  check('no page mentions February\'s files or its theme', own.every(f => served.includes(f)) && tells.length === 0, tells);
  const ownM = ['season-overgrown.js', 'season-overgrown.css', 'season-fx-4.js'], tellsM = served.filter(f => !ownM.includes(f) && /[Oo]vergrown|season-fx-4|shop-anim-(fireflies|leaves)\b/.test(text[f]));
  check('no page mentions March\'s files or its theme', ownM.every(f => served.includes(f)) && tellsM.length === 0, tellsM);
  const ownY = ['season-anniversary.js', 'season-anniversary.css', 'season-fx-10.js', 'season-art-10.js', 'event-7.js', 'event-7.css', 'event-7-view.js', 'event-7-street.js'];     // (August's)
  const ownV = ['season-heist.js', 'season-heist.css', 'season-fx-6.js', 'season-art-6.js'], tellsV = served.filter(f => ![...ownV, ...ownY, 'season-art-7.js', 'season-art-9.js'].includes(f) && /[Hh]eist|season-(fx|art)-6|lim_v_|shop-anim-(laserbeams|planlines|golddust)/.test(text[f]));
  check('no page mentions May\'s files or its theme', ownV.every(f => served.includes(f)) && tellsV.length === 0, tellsV);
  const ownB = ['season-sandcastle.js', 'season-sandcastle.css', 'season-fx-7.js', 'season-art-7.js'], tellsB = served.filter(f => ![...ownB, ...ownY].includes(f) && /season-sandcastle|sp-sandcastle|Treasure Dig|season-(fx|art)-7|lim_b_|shop-anim-(lagoonlight|eveningswell|glowtide)/.test(text[f]));
  check('no page mentions June\'s files or its part', ownB.every(f => served.includes(f)) && tellsB.length === 0, tellsB);
  const ownW = ['season-horizon.js', 'season-horizon.css', 'season-fx-9.js', 'season-art-9.js'], tellsW = served.filter(f => ![...ownW, ...ownY].includes(f) && /season-horizon|sp-horizon|Growing Items|season-(fx|art)-9|lim_w_|shop-anim-(slowstars|reddust|gasrings)/.test(text[f]));
  check('no page mentions July\'s files or its part', ownW.every(f => served.includes(f)) && tellsW.length === 0, tellsW);
  const anims = (S.PACKS['2027-08'].anims || []).join('|'), tellsY = served.filter(f => !ownY.includes(f) && new RegExp(`season-anniversary|sp-anniversary|1st (Anniversary|Birthday)|Prize Counter|event-7|season-(fx|art)-10|lim_y_|shop-anim-(${anims})\\b`).test(text[f]));
  check('no page mentions August\'s files, its part or the birthday', anims.length > 8 && ownY.every(f => served.includes(f)) && tellsY.length === 0, [anims, tellsY]);
  at(ET(2027, 1, 1));
  r = await raw('season-items'); const j = await r.json();
  check('at midnight they\'re all there', r.status === 200 && j.items.length === NY.NEWYEAR_ITEMS.length + 3 && j.items.length >= 70 && j.items.some(i => i.id === 'lim_x_ti_99nights') && /max-age=86400/.test(r.headers.get('Cache-Control')));
  const k = await (await pack('2027-01')).json();
  check('the same by month, with the file of their effects', JSON.stringify(k) === JSON.stringify(j) && k.fx === './season-fx-2.js?v=1');
  at(ET(2027, 1, 31, 23, 59));
  for (const [n, a] of [['the pass', await season('Hal')], ['the Shop', await call('holiday', { token: T.Hal, action: 'status' })]]) check(`the last minute of January: ${n} says nothing about February`, !/lim_l_|2027-02|[Ll]unar|Dragonheart|Goat/.test(JSON.stringify(a)));
  check('...and its items are still 404', (await pack('2027-02')).status === 404 && (await season('Hal', 'claim', { season: '2027-02', row: 'f', level: 1 })).status === 404);
}

// ---------------------------------------------------------------- 4
section('4. XP and quests');
{
  at(ET(2026, 12, 22, 9));
  let a = await season('Ann');
  check('the first look: December\'s pass, the "Open Frixion" quest pays by itself, all XP doubled', a.status === 200 && a.season.id === '2026-12' && a.season.levels.length === 51 && a.news.length === 1 && a.news[0].xp === 100 && a.xp.total === 100 && a.xp.level === 2, { xp: a.xp, news: a.news });
  check('5 daily quests and 5 weekly ones', a.daily.quests.length === 5 && a.weekly.quests.length === 5 && a.daily.quests.every(q => q.text && q.need > 0 && q.xp > 0));
  const again = await season('Ann');
  check('a second look pays nothing more', !again.news.length && again.xp.total === 100);
  let e = await earn('Ann', 1000);
  check('1,000 Orbs from games: 100 XP (50, doubled)', e.status === 200 && e.added === 1000 && e.xp === 100, e);
  a = await season('Ann');
  check('...plus the quest for it (60, doubled)', a.xp.total === 320 && a.news.some(n => n.xp === 120 && /1,000 Orbs/.test(n.text)), { xp: a.xp, news: a.news });
  const od = await doc('orbDays/Ann');
  check('the day\'s count keeps its fields next to the XP', od.got === 1000 && od.sk === '2026-12' && od.sx === 100 && od.tot === 1000, od);
  for (let i = 0; i < 7; i++) await earn('Ann', 1000);
  a = await season('Ann');
  check('games stop at 300 (600 doubled) XP a day', a.xp.games === 600 && (await doc('orbDays/Ann')).sx === 600, [a.xp.games, a.xp.gamesMax]);
  await earn('Dee', 1000); await earn('Eli', 1000); await earn('Cal', 1000);
  const sx = async n => (await doc('orbDays/' + n)).sx;
  check('Max earns 2x, Ultra 1.5x, Pro the same as everyone', await sx('Dee') === 200 && await sx('Eli') === 150 && await sx('Cal') === 100, [await sx('Dee'), await sx('Eli'), await sx('Cal')]);
  const d = await season('Dee');
  check('...on quests too', d.news.find(n => /Open Frixion/.test(n.text)).xp === 200 && d.plan.mult === 2 && d.plan.plus === true, d.news);
  // the next day: new quests, the same XP
  const before = (await season('Ann')).xp.total;
  at(ET(2026, 12, 23, 9));
  a = await season('Ann');
  check('the next day has new quests and keeps the XP', a.xp.total === before + 100 && a.daily.quests.filter(q => q.done).length === 1 && a.weekly.quests.length === 5, a.xp);
  check('games count from zero again', a.xp.games === 0);
  // counters: 25 minutes of games since yesterday's last look
  await upd('users/Ann', { stats: { gameMinutes: 25 } });
  a = await season('Ann');
  check('20 minutes of games: done', a.daily.quests.find(q => q.id === 'min20').done === true && a.news.some(n => /20 minutes/.test(n.text)), a.daily.quests);
  // a player's own page can't write any of it
  const own = await as(db, 'Ann', 'update public.referral_codes set data = $1 where id = $2 returning id', [{ s: {} }, 'season_Ann']).catch(err => ({ ok: false, error: String(err) }));
  check('players can\'t write their season document', !own.ok || !own.rows.length, own);
}

// ---------------------------------------------------------------- 5
section('5. Claiming');
{
  at(ET(2026, 12, 23, 9));
  await season('Bea');
  let x = await season('Bea', 'claim', { season: '2026-12', row: 'f', level: 9 });
  check('a level you haven\'t reached: no', x.status === 403, x);
  x = await season('Bea', 'claim', { season: '2026-12', row: 'p', level: 0 });
  check('the plus row needs Frixion Pro', x.status === 403 && /Pro/.test(x.error || x.message || JSON.stringify(x)), x);
  check('...Frixion+ isn\'t enough', (await season('Fay', 'claim', { season: '2026-12', row: 'p', level: 0 })).status === 403);
  let o = await orbs('Bea');
  x = await season('Bea', 'claim', { season: '2026-12', row: 'f', level: 1 });
  check('level 1 pays its Orbs', x.status === 200 && x.got.orbs === 350 && await orbs('Bea') === o + 350 && x.claimed.f.join() === '1', x.got);
  x = await season('Bea', 'claim', { season: '2026-12', row: 'f', level: 1 });
  check('only once', x.status === 409 && await orbs('Bea') === o + 350);
  o = await orbs('Bea');
  const both = await Promise.all([1, 2, 3, 4].map(() => season('Bea', 'claim', { season: '2026-12', row: 'f', level: 2 })));
  check('four clicks at the same time pay once', both.filter(r => r.status === 200).length === 1 && await orbs('Bea') === o + 350, both.map(r => r.status));
  for (const bad of [{ row: 'f', level: 0 }, { row: 'f', level: 52 }, { row: 'p', level: 51 }, { row: 'f', level: -1 }, { row: 'f', level: 1.5 }, { row: 'f', level: 'x' }, { season: 'nope', row: 'f', level: 1 }]) {
    const r = await season('Bea', 'claim', { season: '2026-12', ...bad });
    if (r.status !== 404) check('odd claims are refused: ' + JSON.stringify(bad), false, r);
  }
  x = await season('Cal', 'claim', { season: '2026-12', row: 'p', level: 0 });
  check('Pro: the golden antlers at level 0', x.status === 200 && x.got.items[0].id === 'lim_d_dc_goldantlers' && (await doc('users/Cal')).ownedDecorations.includes('lim_d_dc_goldantlers'), x.got);
  // level 25 at once, on both rows
  await setXp('Cal', '2026-12', 2650);
  x = await season('Cal');
  check('2,750 XP (with what games gave): level 25', x.xp.level === 25 && x.xp.total === 2750, x.xp);
  o = await orbs('Cal');
  const want = { orbs: 0, items: [] }, dec = S.SEASONS[0];
  for (let l = 1; l <= 25; l++) for (const r of ['f', 'p']) { const w = S.rewardOf(dec, r, l); if (w.t === 'orbs') want.orbs += w.n; if (w.t === 'item') want.items.push(w.id); }
  await setXp('Cal', '2026-12', 2650, { p: [0] });
  const all = await season('Cal', 'claim_all', { season: '2026-12' });
  const u = await doc('users/Cal');
  check('Claim All gives everything up to there', all.status === 200 && all.got.n === 50 && all.got.orbs === want.orbs && await orbs('Cal') === o + want.orbs && want.items.every(id => Object.values(u).some(v => Array.isArray(v) && v.includes(id))), { got: all.got, want });
  check('...with its GubbyCoin on the main card', (await doc('referralCodes/gubby_global')).minedUnits === '1500000000' && (await doc('referralCodes/gubby_user_Cal')).history[0].kind === 'season', [await doc('referralCodes/gubby_global'), all.got.gubby]);
  const w = await doc('referralCodes/bank_user_Cal'), card = await doc('referralCodes/bank_card_' + w.mainCardId);
  check('...exactly once', card.gubbyUnits === '1500000000' && all.got.gubby === '0.00000015', [card.gubbyUnits, all.got.gubby]);
  check('and nothing the second time', (await season('Cal', 'claim_all', { season: '2026-12' })).status === 409 && all.ready === 0);
  check('a badge from the pass shows right away', Array.isArray(u.ownedBadges) && u.ownedBadges.includes('lim_d_bd_mitten'));
  // buying Pro later opens what you already reached
  await setXp('Gus', '2026-12', 700);
  await upd('users/Gus', { subPlan: 'pro', subUntil: Date.now() + 30 * DAY });
  x = await season('Gus', 'claim', { season: '2026-12', row: 'p', level: 5 });
  check('getting Pro later opens the plus levels you already reached', x.status === 200, x);
  await upd('users/Gus', { subUntil: Date.now() - 1000 });
  check('...and they close again when it runs out', (await season('Gus', 'claim', { season: '2026-12', row: 'p', level: 4 })).status === 403);
  await upd('users/Gus', { bankBricked: true });
  check('not while your account is bricked', (await season('Gus', 'claim', { season: '2026-12', row: 'f', level: 3 })).status === 402);
  await upd('users/Gus', { bankBricked: false });
}

// ---------------------------------------------------------------- 5b
section('5b. The title at the end, and Orbs without end');
{
  at(ET(2026, 12, 23, 9));
  const id = '2026-12', claim = (n, more) => season(n, 'claim', { season: id, ...more });
  await season('Ned');
  await setXp('Ned', id, 7449);
  let x = await season('Ned');
  check('one XP short: level 49, no endless rewards', x.xp.level === 49 && x.xp.endless === 0 && x.season.end.id === 'lim_d_ti_nutcracker' && x.season.end.cat === 'titles' && x.season.endless.xp === 250 && x.season.endless.orbs === 2500, x.xp);
  check('...the title and the Orbs are both refused', (await claim('Ned', { row: 'f', level: 51 })).status === 403 && (await claim('Ned', { row: 'e' })).status === 409);
  await setXp('Ned', id, 7450);
  x = await claim('Ned', { row: 'f', level: 51 });
  check('finished: the title, without a subscription', x.status === 200 && x.got.items[0].id === 'lim_d_ti_nutcracker' && x.got.items[0].cat === 'titles' && (await doc('users/Ned')).ownedBadges.includes('lim_d_ti_nutcracker'), x.got || x);
  check('...once', (await claim('Ned', { row: 'f', level: 51 })).status === 409);
  check('...and no endless Orbs yet', (await claim('Ned', { row: 'e' })).status === 409);
  const ready = (await season('Ned')).ready;
  await setXp('Ned', id, 7450 + 760);
  x = await season('Ned');
  check('760 XP later: 3 endless rewards wait, 10 of 250 toward the next', x.xp.endless === 3 && x.xp.into === 10 && x.xp.need === 250 && x.xp.level === 50 && x.ready === ready + 3 && x.claimed.e === 0, { xp: x.xp, ready: [ready, x.ready] });
  let o = await orbs('Ned');
  const race = await Promise.all([1, 2, 3, 4].map(() => claim('Ned', { row: 'e' })));
  check('four clicks at the same time: 7,500 Orbs, once', race.filter(r => r.status === 200).length === 1 && race.find(r => r.status === 200).got.endless === 3 && await orbs('Ned') === o + 7500, race.map(r => r.status));
  x = await season('Ned');
  check('claimed ones stay claimed', x.claimed.e === 3 && x.ready === ready && (await claim('Ned', { row: 'e' })).status === 409, [x.claimed, x.ready]);
  await setXp('Ned', id, 7450 + 1000);
  o = await orbs('Ned');
  const all = await season('Ned', 'claim_all', { season: id });
  let want = 2500; for (let l = 1; l <= 50; l++) { const w = S.rewardOf(S.SEASONS[0], 'f', l); if (w.t === 'orbs') want += w.n; }
  check('Claim All takes the next one along with every level', all.status === 200 && all.got.endless === 1 && all.got.n === 51 && await orbs('Ned') === o + want && all.ready === 0, { got: all.got, want });
  check('...and a second time there\'s nothing', (await season('Ned', 'claim_all', { season: id })).status === 409);
  await season('Oda'); await setXp('Oda', id, 7450 + 500);
  o = await orbs('Oda'); x = await claim('Oda', { row: 'e' });
  check('Pro gets the same per step', x.status === 200 && x.got.orbs === 5000 && await orbs('Oda') === o + 5000, x.got);
  await setXp('Oda', id, 7450);
  x = await season('Oda'); check('less XP than what was claimed never turns negative', x.claimed.e === 2 && x.xp.endless === 0 && x.ready >= 0 && (await claim('Oda', { row: 'e' })).status === 409, x.ready);
}

// ---------------------------------------------------------------- 5c
section('5c. Giving XP: the Owner only');
{
  at(ET(2026, 12, 23, 9));
  const give = (n, to, xp) => season(n, 'owner_give', { to, xp }), look = (n, to) => season(n, 'owner_look', { to });
  const none = async () => ((await doc(path('Pam'))) || { s: {} }).s['2026-12'];
  for (const n of ['Coo', 'Ops', 'Ann', 'Fake']) {
    const r = await give(n, 'Pam', 500), l = await look(n, 'Pam');
    check(`${n === 'Coo' ? 'a Co-Owner' : n === 'Ops' ? 'an Admin' : n === 'Fake' ? 'someone who wrote owner on their own profile' : 'a player'} can't give it or look`, r.status === 403 && l.status === 403 && !(await none()), [r, l]);
  }
  check('nor themselves', (await give('Coo', 'Coo', 500)).status === 403);
  let r = await look('Root', 'Pam');
  check('the Owner sees where someone is', r.status === 200 && r.season.name === 'A Frixion Christmas' && r.xp.level === 0 && r.xp.total === 0 && !(await none()), r);
  r = await give('Root', 'Pam', 300);
  check('300 XP is exactly 300, not doubled', r.status === 200 && r.xp.total === 300 && r.xp.level === 5 && (await none()).xp === 300, r);
  let x = await season('Pam');
  check('...and it\'s there when they open Frixion, next to today\'s quest', x.xp.total === 400 && x.xp.level === 6 && x.daily.quests.length === 5 && x.news.length === 1, x.xp);
  check('...with the rewards to claim', x.ready === 6 && (await season('Pam', 'claim', { season: '2026-12', row: 'f', level: 6 })).status === 200, x.ready);
  await Promise.all([1, 2, 3, 4, 5].map(() => give('Root', 'Pam', 100)));
  x = await season('Pam'); check('five at the same time all count', x.xp.total === 900 && x.claimed.f.join() === '6', x.xp);
  r = await give('Root', 'Root', 50); check('the Owner can give it to themselves', r.status === 200 && r.xp.total === 50, r);
  for (const bad of [-5, 1.5, 'abc', '1e5', '', null]) { const q = await give('Root', 'Pam', bad); if (q.status !== 400) check('odd amounts are refused: ' + bad, false, q); }
  r = await give('Root', 'Pam', '0'); check('0 is fine and changes nothing', r.status === 200 && r.xp.total === 900, r.xp);
  check('unknown people and odd names are refused', (await give('Root', 'Nobody99', 50)).status === 404 && (await give('Root', 'a/b', 50)).status === 400 && (await give('Root', '', 50)).status === 400);
  x = await season('Pam'); check('...and nothing changed', x.xp.total === 900, x.xp);
  // any number (the user, 2026-12-23: "any number from 0 - infinite"), on someone else
  r = await give('Root', 'Una', '1,142,141,241,441'); check('1,142,141,241,441 XP is exactly that', r.status === 200 && r.xp.total === 1142141241441 && r.xp.level === 50 && !r.full, r);
  x = await season('Una'); const una0 = await orbs('Una'), left = x.xp.endless; let got = await season('Una', 'claim_all', { season: '2026-12' });
  check('...every reward after the last level is there and is claimed in one go', left > 4e9 && got.status === 200 && got.got.endless === left && await orbs('Una') === una0 + got.got.orbs && got.got.orbs >= left * 2500, [left, got.got, await orbs('Una')]);
  check('...once', (await season('Una', 'claim_all', { season: '2026-12' })).status === 409);
  for (const [say, n] of [['Inf', 'Inf'], ['a number with 400 digits', '9'.repeat(400)], ['more on top of it', '5']]) { r = await give('Root', 'Vic', n); check(`${say}: the pass is full, and still counts right`, r.status === 200 && r.full === true && r.xp.total === Number.MAX_SAFE_INTEGER && r.xp.level === 50, r); }
  x = await season('Vic'); check('...also with the XP of a quest on top', x.status === 200 && Number.isSafeInteger(x.xp.total) || x.xp.total >= Number.MAX_SAFE_INTEGER, x.xp);
  got = await season('Vic', 'claim_all', { season: '2026-12' }); check('...and it can be claimed', got.status === 200 && got.got.orbs > 9e16 - 1e13 && Number.isFinite(await orbs('Vic')), [got.got, await orbs('Vic')]);
  at(ET(2027, 9, 2)); r = await give('Root', 'Pam', 50); check('no pass, no XP', r.status === 409 && (await look('Root', 'Pam')).season === null, r);
  at(ET(2026, 12, 23, 9));
}

// ---------------------------------------------------------------- 6
section('6. Christmas Day');
{
  at(ET(2026, 12, 24, 23, 59));
  let x = await season('Ivy');
  check('no gifts the night before', x.box === null && (await season('Ivy', 'open')).status === 409);
  check('and the catching game is closed', (await season('Ivy', 'round_start')).status === 410);
  at(ET(2026, 12, 25, 8));
  x = await season('Ivy');
  check('Christmas morning: 2 gifts for showing up', x.box.kind === 'gift' && x.box.have === 2 && x.box.quests.length === 6 && x.box.items.length === 8 && x.box.nextItem === 3, x.box && { have: x.box.have });
  await earn('Ivy', 3500);
  x = await season('Ivy');
  check('3,500 Orbs from games: 3 more', x.box.have === 5 && x.box.games.got === 3, x.box);
  await earn('Ivy', 20000);
  x = await season('Ivy'); check('5 from games at most', x.box.games.got === 5 && x.box.have === 7, x.box.games);
  // the catching game
  const rs = await season('Ivy', 'round_start');
  let re = await season('Ivy', 'round_end', { round: rs.round, score: 50 });
  check('a round that ended too fast gives nothing', re.status === 200 && re.gave === 0, re);
  check('and can\'t be sent again', (await season('Ivy', 'round_end', { round: rs.round, score: 50 })).status === 409);
  const slow = await season('Ivy', 'round_start'); ENV.SEASON_SHIFT_MS = String(Number(ENV.SEASON_SHIFT_MS) + 180000);
  re = await season('Ivy', 'round_end', { round: slow.round, score: 25 }); check('one that took 3 minutes gives nothing, and says why', re.status === 200 && re.gave === 0 && re.late === true, re);
  let gave = 0, tt = ET(2026, 12, 25, 9);
  for (let i = 0; i < 6; i++) { at(tt); const s = await season('Ivy', 'round_start'); at(tt + 30500); const r = await season('Ivy', 'round_end', { round: s.round, score: 25 }); gave += r.gave; tt += 60000; }
  check('4 good rounds count, 2 gifts each', gave === 8, gave);
  x = await season('Ivy'); check('15 gifts waiting', x.box.have === 15, x.box.have);
  const before = await doc('users/Ivy');
  let op = await season('Ivy', 'open', { n: 10 });
  check('opening 10 at once', op.status === 200 && op.opened.length === 10 && op.box.have === 5 && op.box.opened === 10, op.opened);
  const items = op.opened.filter(o => o.item).map(o => o.item.id);
  check('every 3rd one has a limited item, never the same twice', items.length >= 3 && new Set(items).size === items.length && op.opened[2].item && op.opened[5].item && op.opened[8].item, op.opened);
  const after = await doc('users/Ivy');
  check('the Orbs and items really arrived', after.orbs === before.orbs + op.opened.reduce((s, o) => s + (o.orbs || 0), 0) && items.every(id => Object.values(after).some(v => Array.isArray(v) && v.includes(id))));
  const race = await Promise.all([1, 2, 3].map(() => season('Ivy', 'open', { n: 5 })));
  check('three windows opening the same 5 gifts: 5 opened', (await season('Ivy')).box.opened === 15 && race.reduce((s, r) => s + (r.opened ? r.opened.length : 0), 0) === 5, race.map(r => r.status));
  check('none left', (await season('Ivy', 'open')).status === 409);
  // the quest about claiming a reward is done by that claim itself, in its own answer, and paid once
  const pam = (await season('Pam')).box.have; x = await season('Pam', 'claim', { season: '2026-12', row: 'f', level: 5 });
  check('claiming a pass reward finishes its quest right away', x.status === 200 && x.box.have === pam + 1 && x.box.quests.find(q => q.id === 'pass').done && x.news.length === 1 && x.got.n === 1, { have: [pam, x.box && x.box.have], news: x.news });
  check('...once', (await season('Pam', 'claim', { season: '2026-12', row: 'f', level: 4 })).box.have === pam + 1 && (await season('Pam')).box.have === pam + 1);
  // a gift earned on the day can be opened later
  at(ET(2026, 12, 25, 20)); await season('Lou');
  at(ET(2027, 1, 3));
  x = await season('Lou'); check('in January, gifts you didn\'t open show next to the poppers', x.box.kind === 'popper' && x.leftover && x.leftover.kind === 'gift' && x.leftover.have === 2, x.leftover);
  x = await season('Lou', 'open', { kind: 'gift' }); check('...and still open', x.status === 200 && x.opened.length === 1 && x.leftover.have === 1 && x.box.have === 1, x);
  at(ET(2027, 1, 16)); check('...until the events are over', (await season('Lou', 'open', { kind: 'gift' })).status === 409 && (await season('Lou')).leftover === null);
  at(ET(2026, 12, 26, 1)); check('no new ones after Christmas Day', (await season('Max')).box === null);
}

// ---------------------------------------------------------------- 7
section('7. The Ball Drop');
{
  at(ET(2026, 12, 28, 12));
  let x = await season('Max');
  check('one little popper a day', x.event.id === 'balldrop' && x.popper.ready === true && x.box === null, x.popper);
  const o = await orbs('Max'), p = await season('Max', 'pop');
  check('it pays a few Orbs and some XP', p.status === 200 && p.popped.orbs >= 200 && p.popped.orbs <= 600 && p.popped.xp === 80 && await orbs('Max') === o + p.popped.orbs, p.popped);
  check('once a day', (await season('Max', 'pop')).status === 409 && (await season('Max')).popper.ready === false);
  at(ET(2026, 12, 29, 12)); check('and again tomorrow', (await season('Max', 'pop')).status === 200);
  const h = await call('holiday', { token: T.Max, action: 'status' });
  check('its tab: 3 daily deals, no weekly ones, no limited Shop, no upgrades for sale', h.event.id === 'balldrop' && h.daily.length === 3 && !h.weekly.length && !h.winter.length && h.event.upgrades === false, h.event);
  check('...and none can be bought', (await call('holiday', { token: T.Jon, action: 'upgrade', item: 'more' })).status === 410);
  check('Christmas items are gone from the Shop', (await call('holiday', { token: T.Jon, action: 'buy_winter', id: 'lim_x_th_fireside' })).status === 410);
}

// ---------------------------------------------------------------- 8
section('8. New Years');
{
  at(ET(2027, 1, 1, 0, 1));
  let x = await season('Max');
  check('January\'s pass is out, normal XP', x.season.id === '2027-01' && x.season.levels.length === 76 && x.season.boost === 1 && x.event.id === 'newyears', x.season && x.season.id);
  check('a free popper every day, 9 resolutions', x.box.kind === 'popper' && x.box.have === 1 && x.box.quests.length === 9 && x.box.welcome.taken === false && x.box.welcome.item === 'lim_e_bd_firstday', x.box);
  x = await season('Max', 'welcome');
  check('the welcome gift: Orbs, 2 poppers and the January 1 badge', x.status === 200 && x.welcomed.orbs === 2027 && x.box.have === 3 && (await doc('users/Max')).ownedBadges.includes('lim_e_bd_firstday'), x.welcomed);
  check('once', (await season('Max', 'welcome')).status === 409);
  at(ET(2027, 1, 2, 1));
  x = await season('Lou', 'welcome'); check('from January 2 it has no badge', x.status === 200 && x.welcomed.item === null && !((await doc('users/Lou')).ownedBadges || []).includes('lim_e_bd_firstday'), x.welcomed);
  x = await call('holiday', { token: T.Jon, action: 'status' });
  check('its Shop has its 45 items', x.event.id === 'newyears' && x.winter.length === 45 && x.winter.every(i => i.id.startsWith('lim_n_') && i.price > 0 && !('art' in i)), x.winter && x.winter.length);
  await upd('users/Jon', { buffs: {} });   // (the gift to Bea a moment ago started the Blessing of Giving)
  x = await call('holiday', { token: T.Jon, action: 'buy_winter', id: 'lim_n_th_glitters' }); check('and sells them', x.status === 200 && x.price === 2400, x.error);
  // keeping every resolution
  const base = await doc('users/Jon');
  await season('Jon');
  let d = await doc(path('Jon'));
  await put(path('Jon'), { ...d, y: { ...d.y, days: 7, o: 12, n: 14, claims: 15 } });
  await upd('users/Jon', { stats: { gameMinutes: 200 }, chess: { games: 9 }, buffs: { gifts: 9 }, ownedPings: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] });
  await put('referralCodes/gubby_user_Jon', { balanceUnits: '0', totalMinedUnits: String(306113 * 60 * 25), history: [] });
  const od = await doc('orbDays/Jon') || {}; await put('orbDays/Jon', { ...od, day: '2027-01-02', got: 0, tot: 40000 });
  x = await season('Jon');
  check('all 9 resolutions done: the Promise Keeper frame', x.box.quests.every(q => q.done) && x.box.allDone.owned === true && (await doc('users/Jon')).ownedProfileFrames.includes('lim_e_pf_promise') && x.news.some(n => n.item === 'lim_e_pf_promise'), x.box.quests.filter(q => !q.done));
  check('...with their Orbs', (await doc('users/Jon')).orbs >= base.orbs + 14500, [base.orbs, (await doc('users/Jon')).orbs]);
  const f = await season('Jon'); check('...once', !f.news.length);
  const op = await season('Jon', 'open', { n: 8 });
  check('poppers: every 4th has a limited item', op.status === 200 && op.opened[3].item && op.opened[7].item && op.opened.every(o => !o.item || o.item.id.startsWith('lim_c_')), op.opened);
  // December's rewards after it ended
  x = await season('Ann');
  const claimsOf = r => r.box.quests.find(q => q.id === 'pass').have, was = claimsOf(x);
  check('December\'s XP still counts, its rewards wait for a week', x.prev && x.prev.id === '2026-12' && x.prev.ready > 5 && x.xp.total < 200, x.prev);
  x = await season('Ann', 'claim_all', { season: '2026-12' });
  check('and can be claimed', x.status === 200 && x.got.items.some(i => i.id === 'lim_d_bd_mitten') && x.prev === null, x.got);
  check('they don\'t count for the resolution about January\'s pass', claimsOf(x) === was && claimsOf(await season('Ann')) === was, [was, claimsOf(x)]);
  x = await season('Oda');
  await setXp('Oda', '2026-12', 7450 + 750); x = await season('Oda');
  check('...endless ones too', x.prev && x.prev.id === '2026-12' && (await season('Oda', 'claim_all', { season: '2026-12' })).got.endless === 1, x.prev);
  at(ET(2027, 1, 8, 1)); check('...not after that', (await season('Bea', 'claim_all', { season: '2026-12' })).status === 410);
  await earn('Ann', 1000);
  const od2 = await doc('orbDays/Ann'); check('game XP now goes to January, December\'s is kept apart', od2.sk === '2027-01' && od2.sx === 50 && od2.pk === '2026-12' && od2.px >= 600, od2);
  at(ET(2027, 1, 16)); x = await season('Max');
  check('January 16: the event is over, the pass goes on', x.event === null && x.season.id === '2027-01' && x.daily.quests.length === 5 && !x.daily.quests.some(q => q.id === 'deal1'));
}

// ---------------------------------------------------------------- 9
section('9. February: Lunar New Year');
{
  at(ET(2027, 1, 31, 20));
  await season('Oda'); await setXp('Oda', '2027-01', 11800); await season('Ann');
  at(ET(2027, 2, 1));
  let x = await season('Oda');
  check('at midnight: 100 levels, normal XP, its own look, both months out', x.season.id === '2027-02' && x.season.levels.length === 101 && x.season.boost === 1 && x.season.theme === 'lunar' && x.months.join() === '2027-01,2027-02' && x.season.end.id === 'lim_l_ti_dragonheart', x.season && [x.season.id, x.months]);
  check('January\'s rewards wait for a week, its title too', x.prev && x.prev.id === '2027-01' && (await season('Oda', 'claim', { season: '2027-01', row: 'f', level: 76 })).got.items[0].id === 'lim_j_ti_unfrozen', x.prev);
  const file = s => ROOT + s.replace('./', '').split('?')[0], page = fs.readFileSync(ROOT + 'script.js', 'utf8');
  check('the files with its look exist', fs.existsSync(file(x.season.look.js)) && fs.existsSync(file(x.season.look.css)), x.season.look);
  const r = await pack('2027-02'), j = await r.json();
  check('its 28 items are out, and the event\'s 32, kept for a day', r.status === 200 && LU.LUNAR_PACK.items.length === 28 && LF.LUNARFEST_ITEMS.length === 32 && j.items.length === 60 && j.event.id === 'lunarfest' && /max-age=86400/.test(r.headers.get('Cache-Control')));
  globalThis.Image = globalThis.Image || class { decode() { return Promise.resolve(); } };     // (July's effects make their pictures while the file loads)
  for (const [m, p] of Object.entries(S.PACKS)) {
    if (!p.fx) { check(m + ': no effect and no moving theme in it', !p.items.some(i => i.fx || i.anim)); continue; }
    const fx = (await import(pathToFileURL(file(p.fx)).href)).FX, odd = p.items.filter(i => i.fx && !fx[i.fx]).map(i => i.id);
    check(m + ': every drawn effect is in its file', !odd.length, odd);
    const still = p.items.filter(i => i.anim && !page.includes("'shop-anim-" + i.anim + "'") && !((p.anims || []).includes(i.anim) && p.css.includes('shop-anim-' + i.anim) && p.css.includes('data-epilepsy'))).map(i => i.id);
    check(m + ': the page has every theme\'s moving background, or gets it with them', !still.length, still);
  }
  x = await season('Oda', 'claim', { season: '2027-02', row: 'p', level: 0 });
  check('Pass+: the Golden Dragon at level 0', x.status === 200 && x.got.items[0].id === 'lim_l_dc_golddragon', x.got);
  check('...not without Frixion Pro', (await season('Ann', 'claim', { season: '2027-02', row: 'p', level: 0 })).status === 403);
  await setXp('Oda', '2027-02', 10999);
  x = await season('Oda'); check('one XP short: level 99, no title', x.xp.level === 99 && (await season('Oda', 'claim', { season: '2027-02', row: 'f', level: 101 })).status === 403, x.xp);
  await setXp('Oda', '2027-02', 11250);
  x = await season('Oda', 'claim_all', { season: '2027-02' });
  const u = await doc('users/Oda'), have = new Set(Object.values(u).filter(Array.isArray).flat());
  check('finished: Claim All gives all 27 items and the first endless Orbs', x.status === 200 && x.got.endless === 1 && LU.LUNAR_PACK.items.every(i => have.has(i.id) || i.id === 'lim_l_bd_wishlantern') && x.ready === 0, { missing: LU.LUNAR_PACK.items.filter(i => !have.has(i.id)).map(i => i.id), got: x.got && x.got.endless });
  check('its items never count as new ones from the Shop', S.countersOf({ u: { ownedThemes: ['lim_l_th_nightmarket', 'x'] } }).items === 1);
  at(ET(2027, 2, 28, 23, 59));
  for (const [n, a] of [['the pass', await season('Kim')], ['the Shop', await call('holiday', { token: T.Kim, action: 'status' })]]) check(`the last minute of February: ${n} says nothing about March`, !/lim_o_|2027-03|[Oo]vergrown|Wildheart/.test(JSON.stringify(a)));
  check('...and its items are still 404', (await pack('2027-03')).status === 404 && (await season('Kim', 'claim', { season: '2027-03', row: 'f', level: 1 })).status === 404);
}

// ---------------------------------------------------------------- 9a
section('9a. February: the Lunar New Year Event');
{
  let x; const day = (d, h = 12, m = 0) => ET(2027, 2, d, h, m), have = async who => (await season(who)).box.have;
  at(ET(2027, 1, 31, 23, 59)); const before = [JSON.stringify(await season('Xan')), JSON.stringify(await call('holiday', { token: T.Xan, action: 'status' }))];
  check('not a word about it one minute before', !before.some(t => /lim_[qt]_|lunarfest|Night Market|lucky envelope|Dragon Dance/.test(t)), before.map(t => (t.match(/lim_[qt]_|lunarfest|Night Market|lucky envelope|Dragon Dance/) || [])[0]));
  at(day(1, 0)); x = await season('Xan'); check('at midnight on February 1 it is on, until the end of the month', x.event && x.event.id === 'lunarfest' && x.event.endsAt === ET(2027, 3, 1) && x.box.kind === 'envelope' && x.box.riddles.today.length === 0 && x.box.animals.open === 1 && !x.box.newyear, x.event);
  x = await season('Xan', 'welcome'); check('the welcome gift, once', x.status === 200 && x.box.have === 3 && (await season('Xan', 'welcome')).status === 409, x.box && x.box.have);
  // deals: the last week's are the first one's again, as deals of their own
  const deals = (k, ms) => H.dealsFor(k, ms), sig = l => l.map(d => JSON.stringify([d.kind, d.items.map(i => i.id)])).join('|');
  for (const k of ['daily', 'weekly']) { const d1 = deals(k, day(1)), d21 = deals(k, day(k === 'daily' ? 21 : 22)), d12 = deals(k, day(12)); check('the Last Nights bring February 1\'s ' + k + ' deals back', d1.length === 3 && sig(d1) === sig(d21) && sig(d1) !== sig(d12) && d1.every(d => !d21.some(e => e.id === d.id)), [sig(d1), sig(d21)]); }
  // the stalls
  const round = async (who, game, score, ms, from, more = {}) => { at(from); const s = await season(who, 'round_start', { game }); at(from + ms); return { s, e: s.round ? await season(who, 'round_end', { round: s.round, score, ...more }) : {} }; };
  let g = await round('Xan', 'tiles', 24, 90000, day(2)); check('a stall is shut before its day', g.s.status === 403 && !g.s.round, g.s);
  g = await round('Xan', 'dumpling', 9, 45500, day(2)); check('nine dumplings: a lucky envelope and a best score', g.e.status === 200 && g.e.gave === 1 && !g.e.best && g.e.box.rounds.find(r => r.id === 'dumpling').best === 9, g.e.gave);
  g = await round('Xan', 'dumpling', 11, 45500, day(2, 13)); check('...once a day, but a new best counts', g.e.gave === 0 && g.e.best === true);
  g = await round('Xan', 'dumpling', 999, 45500, day(2, 14)); check('...and never more than a hand can fold', g.e.box.rounds.find(r => r.id === 'dumpling').best <= 80, g.e.box && g.e.box.rounds.find(r => r.id === 'dumpling').best);
  g = await round('Xan', 'lion', 95, 45500, day(6)); check('the lion dances from the 5th', g.e.gave === 1, g.e.gave);
  g = await round('Xan', 'tiles', 24, 3000, day(6, 13)); check('a table can\'t be cleared in 3 seconds', g.e.gave === 0, g.e.gave);
  g = await round('Xan', 'dragon', 25, 60000, day(6, 14)); check('25 pearls with the dragon', g.e.gave === 1 && g.e.box.quests.some(q => q.have === 25), g.e.gave);
  // tangram: an animal every second day, each counts once
  g = await round('Xan', 'tangram', 1, 30000, day(3), { at: 1 }); check('the ox, from the 3rd', g.e.gave === 1 && g.e.box.animals.solved.join() === '1', g.e.box && g.e.box.animals);
  g = await round('Xan', 'tangram', 1, 30000, day(3, 13), { at: 1 }); check('...the second time it gives nothing', g.e.gave === 0 && g.e.again === true);
  g = await round('Xan', 'tangram', 1, 30000, day(3, 14), { at: 2 }); check('...and the tiger isn\'t there yet', !g.e.gave && (!g.e.box || g.e.box.animals.solved.length === 1), g.e.status);
  for (const i of [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) g = await round('Xan', 'tangram', 1, 30000, day(24, i + 1), { at: i });
  check('all twelve: the title', g.e.gave === 1 && g.e.box.animals.solved.length === 12 && g.e.box.animals.title.owned && (await doc('users/Xan')).ownedBadges.includes('lim_t_ti_zodiac'), g.e.box && g.e.box.animals);
  // riddles
  at(day(12)); check('no riddles before the 13th', (await season('Xan', 'riddle', { i: 0, pick: 0 })).status >= 400);
  at(day(13)); x = await season('Xan'); const today = x.box.riddles.today, n0 = x.box.have, right = today.map(q => LF.RIDDLES.find(r => r[0] === q.text)[1]);
  check('three riddles, and the page isn\'t told the answers', today.length === 3 && today.every(q => q.answers.length === 4 && q.right === undefined && q.picked === undefined), today);
  x = await season('Xan', 'riddle', { i: 0, pick: today[0].answers.indexOf(right[0]) }); check('a right answer is an envelope', x.riddle.right === true && x.box.have === n0 + 1 && x.box.riddles.solved === 1, x.riddle);
  x = await season('Xan', 'riddle', { i: 1, pick: (today[1].answers.indexOf(right[1]) + 1) % 4 }); check('a wrong one isn\'t, and shows the right one', x.riddle.right === false && x.box.have === n0 + 1 && x.box.riddles.today[1].right === today[1].answers.indexOf(right[1]), x.riddle);
  check('one try each', (await season('Xan', 'riddle', { i: 1, pick: today[1].answers.indexOf(right[1]) })).status === 409 && (await season('Xan', 'riddle', { i: 0, pick: 0 })).status === 409 && (await season('Xan', 'riddle', { i: 7, pick: 0 })).status >= 400 && (await season('Xan', 'riddle', { i: 2, pick: 9 })).status >= 400);
  at(day(14)); x = await season('Xan'); check('new ones the next day', x.box.riddles.today.length === 3 && !x.box.riddles.today.some(q => today.some(o => o.text === q.text)));
  check('48 different riddles, each with 4 different answers', LF.RIDDLES.length === 48 && new Set(LF.RIDDLES.map(r => r[0])).size === 48 && LF.RIDDLES.every(r => r.length === 5 && new Set(r).size === 5));
  // New Year's Day
  at(day(5)); check('no New Year\'s gift the day before', (await season('Bea', 'newyear')).status >= 400); at(day(6, 8)); const o0 = await orbs('Bea'), h0 = await have('Bea'); x = await season('Bea', 'newyear');
  check('New Year\'s Day: Orbs, two envelopes, the badge', x.status === 200 && (await orbs('Bea')) === o0 + 8888 && x.box.have === h0 + 2 && (await doc('users/Bea')).ownedBadges.includes('lim_t_bd_newyearsday') && x.box.newyear.taken, x.welcomed);
  check('...once, and only that day', (await season('Bea', 'newyear')).status === 409 && (at(day(7, 0)), (await season('Hal', 'newyear')).status >= 400));
  // envelopes: opened up to a week after the end
  at(ET(2027, 3, 3)); const left = await have('Xan'); x = await season('Xan', 'open', { n: 5 }); check('after the end: no more of them, but they can still be opened', left > 5 && x.status === 200 && x.box.have === left - 5 && x.box.earning === false, [left, x.status, x.message]);
  const buy = id => call('giftshop', { token: T.Jon, to: 'Bea', cat: 'badges', id }); g = [await buy('lim_t_bd_ingot'), await buy('lim_q_bd_kite')]; check('what is in envelopes can\'t be bought, and the Shop\'s items are gone in March', g.every(q => q.status >= 400), g);
  // Dragon Dance's Owner panel: only the real Owner, never a Co-Owner or a player
  {
    let m = 0; await round('Pam', 'dragon', 25, 60000, day(27, 10)); await round('Pam', 'dumpling', 9, 45500, day(27, 11)); const own = (who, more) => season(who, 'fest_owner', more), boxOf = async n => { at(day(27, 12 + ++m * .05)); return (await season(n)).box; }, had = (await boxOf('Pam')).have;
    for (const n of ['Coo', 'Ops', 'Pam', 'Fake']) { const r = await own(n, { username: 'Pam', what: 'give', n: 5 }); check(`${n} can't give lucky envelopes`, r.status === 403, r); }
    check('...and nothing came', (await boxOf('Pam')).have === had);
    let r = await own('Root', { username: 'Pam', what: 'give', n: 10 }), b = await boxOf('Pam'); check('the Owner gives Pam 10', r.status === 200 && /10 lucky envelopes/.test(r.done) && b.have === had + 10, [r, had, b.have]);
    r = await own('Root', { username: 'Pam', what: 'reset' }); b = await boxOf('Pam'); check('...and resets the record, nothing else', r.status === 200 && !b.rounds.find(q => q.id === 'dragon').best && b.rounds.find(q => q.id === 'dumpling').best > 0 && b.have === had + 10, r);
    r = await own('Root', { username: 'Root', what: 'give', n: 1 }); check('...and gives themselves one', r.status === 200 && /^You got a lucky envelope/.test(r.done), r);
    for (const more of [{ username: 'Pam', what: 'give', n: 0 }, { username: 'Pam', what: 'give', n: 1001 }, { username: 'Pam', what: 'give', n: 'x' }, { username: '../x', what: 'give', n: 1 }, { username: 'Pam' }]) { r = await own('Root', more); check('not ' + JSON.stringify(more), r.status === 400, r); }
    r = await own('Root', { username: 'Nobody_here', what: 'give', n: 1 }); check('nobody with that name', r.status === 404, r);
  }
}

// ---------------------------------------------------------------- 9b
section('9b. March: Overgrown');
{
  at(ET(2027, 3, 1));
  let x = await season('Oda');
  check('at midnight: 100 levels, normal XP, its own look, three months out', x.season.id === '2027-03' && x.season.levels.length === 101 && x.season.boost === 1 && x.season.theme === 'overgrown' && x.months.join() === '2027-01,2027-02,2027-03' && x.season.end.id === 'lim_o_ti_wildheart', x.season && [x.season.id, x.months]);
  const file = s => ROOT + s.replace('./', '').split('?')[0], r = await pack('2027-03'), j = await r.json(), I = OG.OVERGROWN_PACK.items;
  check('the files with its look exist', fs.existsSync(file(x.season.look.js)) && fs.existsSync(file(x.season.look.css)), x.season.look);
  check('its 29 items are out, kept for a day', r.status === 200 && j.items.length === 29 && I.length === 29 && /max-age=86400/.test(r.headers.get('Cache-Control')));
  const ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = I.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', I.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))), I.filter(i => /undefined|NaN/.test(JSON.stringify(i))).map(i => i.id));
  x = await season('Oda', 'claim', { season: '2027-03', row: 'p', level: 0 });
  check('Pass+: the Mossy Antlers at level 0', x.status === 200 && x.got.items[0].id === 'lim_o_dc_antlers', x.got);
  check('...not without Frixion Pro', (await season('Ann', 'claim', { season: '2027-03', row: 'p', level: 0 })).status === 403);
  await setXp('Oda', '2027-03', 11250);
  x = await season('Oda', 'claim_all', { season: '2027-03' });
  const u = await doc('users/Oda'), have = new Set(Object.values(u).filter(Array.isArray).flat());
  check('finished: Claim All gives all 27 items and the first endless Orbs, not those of the hidden path', x.status === 200 && x.got.endless === 1 && I.every(i => have.has(i.id) !== ['lim_o_np_hiddenpath', 'lim_o_dc_stoneowl'].includes(i.id)) && x.ready === 0, { missing: I.filter(i => !have.has(i.id)).map(i => i.id), got: x.got && x.got.endless });
  check('its items never count as new ones from the Shop', S.countersOf({ u: { ownedThemes: ['lim_o_th_deepmoss', 'x'] } }).items === 1);
  at(ET(2027, 3, 27, 22, 59)); check('the last minute of March 27 (summer time): still on', (await season('Kim')).season.id === '2027-03');
  at(ET(2027, 3, 27, 23)); x = await season('Kim');
  check('then April\'s, and what came out stays out', x.status === 200 && x.season.id === '2027-04' && x.months.length === 4 && (await earn('Kim', 500)).status === 200 && (await pack('2027-03')).status === 200, x.season && x.season.id);
}
// ---------------------------------------------------------------- 9c
section('9c. April: Easter Meadow, and the Easter Event');
{
  const MD = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-meadow.js').href), EA = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-easter.js').href);
  const SECRET = /lim_[ahr]_|2027-04|[Mm]eadow|Easter|"easter"|[Bb]unny|Glock/;
  at(ET(2027, 3, 27, 22, 59));
  const before = [JSON.stringify(await season('Hal')), JSON.stringify(await call('holiday', { token: T.Hal, action: 'status' })), await (await raw('season-log')).text()];
  check('not a word about any of it one minute before', !before.some(t => SECRET.test(t)) && (await pack('2027-04')).status === 404, before.map(t => (t.match(SECRET) || [])[0]));
  for (const [a, more] of [['round_start', { game: 'hop' }], ['gun', { id: 'ak47' }], ['find', { key: 'x' }], ['welcome', {}]]) { const r = await season('Hal', a, more); check(`...${a} is closed`, r.status >= 400 && !SECRET.test(JSON.stringify(r)), r); }
  at(ET(2027, 3, 27, 23));
  let x = await season('Oda');
  check('at midnight: 100 levels, its own look', x.season.id === '2027-04' && x.season.levels.length === 101 && x.season.theme === 'meadow', x.season && [x.season.id, x.season.theme]);
  const file = s => ROOT + s.replace('./', '').split('?')[0], r = await pack('2027-04'), j = await r.json(), I = MD.MEADOW_PACK.items;
  check('the files with its look exist', fs.existsSync(file(x.season.look.js)) && fs.existsSync(file(x.season.look.css)) && fs.existsSync(file(j.fx)), x.season.look);
  check('its items, the event\'s and the event itself are out', r.status === 200 && j.items.length === I.length + EA.EASTER_ITEMS.length && j.event.id === 'easter', j.items.length);
  const all = [...I, ...EA.EASTER_ITEMS], ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = all.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', all.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))), all.filter(i => !i.desc || !i.desc.endsWith('.') || /undefined|NaN/.test(JSON.stringify(i))).map(i => i.id));
  await setXp('Oda', '2027-04', 99999); x = await season('Oda', 'claim_all', { season: '2027-04' });
  const u = await doc('users/Oda'), have = new Set(Object.values(u).filter(Array.isArray).flat());
  check('finished: Claim All gives all its items but the one for Golden Hours', x.status === 200 && I.every(i => have.has(i.id) !== (i.id === 'lim_a_bd_sundial')) && x.ready === 0, I.filter(i => !have.has(i.id)).map(i => i.id));
  // the hunt
  at(ET(2027, 3, 29, 12)); x = await season('Kim'); const eggs = x.box.hunt.today, had = x.box.have;
  check('five eggs are hidden, each with a hint and a code', eggs.length === 5 && new Set(eggs.map(e => e.key)).size === 5 && eggs.every(e => e.hint && !e.found), eggs);
  check('someone else has other codes', (await season('Hal')).box.hunt.today.every(e => !eggs.some(k => k.key === e.key)));
  let f = await season('Kim', 'find', { key: eggs[0].key }); check('finding one gives an egg', f.status === 200 && f.box.have === had + 1 && f.box.hunt.today.filter(e => e.found).length === 1, f.found);
  check('...once', (await season('Kim', 'find', { key: eggs[0].key })).status === 409);
  check('...not with someone else\'s code or a made-up one', (await season('Kim', 'find', { key: 'zzz' })).status === 404 && (await season('Hal', 'find', { key: eggs[1].key })).status === 404);
  for (const e of eggs.slice(1)) f = await season('Kim', 'find', { key: e.key });
  check('all five: one more on top', f.found.all === true && f.box.have === had + 6, f.box.have);
  // the games
  const T0 = ET(2027, 3, 29, 13), round = async (who, game, score, ms, more = {}) => { at(T0); const s = await season(who, 'round_start', { game }); at(T0 + ms); return { s, e: await season(who, 'round_end', { round: s.round, score, ...more }) }; };
  let g = await round('Kim', 'hop', 25, 40500); check('a good round gives an egg', g.e.status === 200 && g.e.gave === 1, g.e.gave);
  g = await round('Kim', 'hop', 25, 40500); check('...once a day', g.e.gave === 0);
  g = await round('Kim', 'roll', 25, 5000); check('...not when it ended far too early', g.e.gave === 0);
  g = await round('Kim', 'roll', 3, 40500); check('...not with too few points', g.e.gave === 0);
  at(T0); check('a game that doesn\'t exist', (await season('Kim', 'round_start', { game: 'constructor' })).status === 404);
  // Bunny Shooter
  g = await round('Kim', 'shoot', 40, 60500, { carrots: 99999 }); check('carrots: never more than the best gun you own can bring', g.e.carrots === 400 && g.e.box.arms.carrots === 400, [g.e.carrots, g.e.box && g.e.box.arms.carrots]);
  g = await round('Kim', 'shoot', 2, 60500, { carrots: 140 }); check('...or than the bunnies are worth', g.e.carrots === 120, g.e.carrots);
  const guns = g.e.box.arms.guns; check('ten guns with their real names, the first one yours', guns.length === 10 && guns[0].owned && guns.slice(1).every(n => !n.owned) && guns.map(n => n.name).join() === 'Glock 17,Desert Eagle,Remington 870,MP5,AK-47,M4A1,Barrett M82,M249,RPG-7,M134 Minigun', guns.map(n => n.name));
  let b = await season('Kim', 'gun', { id: 'deagle' }); check('buying one takes its carrots', b.status === 200 && b.box.arms.carrots === 440 && b.box.arms.guns[1].owned, b.box && b.box.arms.carrots);
  check('...not twice, not one that\'s too expensive, not one that doesn\'t exist', (await season('Kim', 'gun', { id: 'deagle' })).status === 409 && (await season('Kim', 'gun', { id: 'minigun' })).status === 402 && (await season('Kim', 'gun', { id: 'glock17' })).status === 404 && (await season('Kim', 'gun', { id: 'nuke' })).status === 404);
  // the way out
  at(ET(2027, 5, 16, 22, 59)); check('the last minute: the event is on, next to May\'s pass', (await season('Kim')).event.id === 'easter' && (await season('Kim')).season.id === '2027-05');
  at(ET(2027, 5, 16, 23)); x = await season('Kim'); check('then it\'s over, and eggs can still be opened for a week', x.event === null && x.box && x.box.kind === 'egg' && !x.box.earning, x.box && x.box.have);
  const o = await season('Kim', 'open', { kind: 'egg', n: 3 }); check('...and they open', o.status === 200 && o.opened.length === 3, o);
  at(ET(2027, 5, 24)); check('a week later there\'s nothing left', (await season('Kim', 'open', { kind: 'egg', n: 1 })).status === 409);
}
// ---------------------------------------------------------------- 9d
section('9d. The Update Log: a pass is in it from the day it comes out');
{
  const log = async () => { const r = await raw('season-log'); return (await r.json()).log; };
  at(ET(2026, 12, 31, 23, 59)); check('nothing about January before New Year', (await log()).length === 0);
  at(ET(2027, 1, 1)); let l = await log();
  check('January is in it at midnight with its game, and nothing else', l.length === 2 && l[1].id === 'mg-freeze' && l[1].date === '2027-01-01' && l[0].id === '2027-01' && l[0].date === '2027-01-01' && l[0].title === 'The Long Freeze' && /75 levels/.test(l[0].notes[0]) && /January 31/.test(l[0].notes.join()), l);
  at(ET(2027, 2, 28, 23, 59)); l = await log(); check('no word about March on the last day of February', l.map(e => e.id).join() === '2027-02,2027-01,mg-freeze' && !/March|Overgrown/.test(JSON.stringify(l)), l);
  at(ET(2027, 3, 1)); l = await log(); check('March is on top on March 1, and it says March 27', l[0].id === '2027-03' && l.length === 4 && /29 limited items/.test(l[0].notes[0]) && /Hidden Path/.test(l[0].notes[1]) && /March 27\./.test(l[0].notes.join()), l[0]);
}
// ---------------------------------------------------------------- 9e
section('9e. A month\'s own part: lanterns for everyone, the hidden path, the Golden Hour');
{
  const all = async id => { const d = await doc(X.allPath(id)); return d ? d.n : 0; }, claimG = (who, n, id = '2027-02') => season(who, 'claim', { season: id, row: 'g', level: n });
  // February: everyone's levels, counted once each
  at(ET(2027, 2, 10, 12)); const start = await all('2027-02');
  await season('Lia'); await setXp('Lia', '2027-02', 250); let x = await season('Lia'), n1 = await all('2027-02');
  check('5 new levels count for everyone', x.xp.level === 5 && n1 === start + 5 && x.goal.total === n1, [start, n1, x.goal && x.goal.total]);
  await season('Lia'); await season('Lia'); check('...once, however often the page is opened', await all('2027-02') === n1);
  await Promise.all(Array.from({ length: 6 }, () => season('Moe'))); await setXp('Moe', '2027-02', 350); await Promise.all(Array.from({ length: 6 }, () => season('Moe')));
  check('...also when several pages open at the same moment', await all('2027-02') === n1 + 6, [n1, await all('2027-02')]);
  await put(X.allPath('2027-02'), { n: 49 }); check('one level short: no reward yet', (await claimG('Lia', 1)).status === 403 && (await season('Lia')).goal.got.length === 0);
  await put(X.allPath('2027-02'), { n: 260 }); let was = await orbs('Lia'); x = await claimG('Lia', 1);
  check('50 levels together: 1,500 Orbs', x.status === 200 && x.got.orbs === 1500 && await orbs('Lia') === was + 1500 && x.goal.got.join() === '1', x.error || x.got);
  check('...once', (await claimG('Lia', 1)).status === 409 && await orbs('Lia') === was + 1500);
  x = await claimG('Lia', 3); check('250: the Wishing Lantern', x.status === 200 && x.got.items[0].id === 'lim_l_bd_wishlantern' && (await doc('users/Lia')).ownedBadges.includes('lim_l_bd_wishlantern'));
  for (const bad of [0, 7, -1, 1.5, 'x', null, '__proto__']) check(`not a goal: ${bad}`, (await claimG('Lia', bad)).status >= 400);
  at(ET(2027, 3, 3)); x = await claimG('Lia', 2); check('it can still be claimed in the week after', x.status === 200 && x.got.orbs === 2500, x.error);
  // March: the path
  at(ET(2027, 3, 12, 12)); await season('Lia'); await setXp('Lia', '2027-03', 0); const solve = (who, step, answer) => season(who, 'solve', { step, answer });
  x = await season('Lia'); const mar = S.seasonAt(ET(2027, 3, 12, 12)), P = n => X.puzzleOf('Lia', mar, n), lvXp = lv => Array.from({ length: lv }, (_, i) => S.xpNeed(i + 1, mar)).reduce((a, b) => a + b, 0);
  check('below level 10 there\'s no puzzle, and its answer opens nothing', x.path.done === 0 && !x.path.puzzle && (await solve('Lia', 1, P(1).key)).status === 403, x.path && x.path.done);
  await setXp('Lia', '2027-03', lvXp(20)); x = await season('Lia');
  check('level 20: the first puzzle, without its answer', x.path.puzzle && x.path.puzzle.kind === 'runes' && !('key' in x.path.puzzle) && !JSON.stringify(x.path).includes('key'), x.path.puzzle);
  for (const bad of [[], [0], null, 'x', { length: 3 }, [99], [-1], ['constructor'], Array(5000).fill(0)]) if (JSON.stringify(bad) !== JSON.stringify(P(1).key)) check(`a wrong answer opens nothing: ${String(JSON.stringify(bad)).slice(0, 20)}`, (await solve('Lia', 1, bad)).status === 400);
  check('no step can be skipped', (await solve('Lia', 2, P(2).key)).status >= 400);
  was = await orbs('Lia'); x = await solve('Lia', 1, P(1).key); check('solved: 1,000 Orbs, and the next puzzle', x.status === 200 && x.got.orbs === 1000 && await orbs('Lia') === was + 1000 && x.path.done === 1 && x.path.puzzle.kind === 'vines', x.error || x.got);
  check('...once', (await solve('Lia', 1, P(1).key)).status >= 400 && await orbs('Lia') === was + 1000);
  const two = await Promise.all([1, 2, 3, 4].map(() => solve('Lia', 2, P(2).key))); check('the same answer from four pages: one reward', two.filter(r => r.status === 200).length === 1 && await orbs('Lia') === was + 2500, two.map(r => r.status));
  check('step 3 waits for level 30', (await solve('Lia', 3, P(3).key)).status === 403);
  await setXp('Lia', '2027-03', lvXp(100)); for (let i = 3; i <= 10; i++) x = await solve('Lia', i, P(i).key);
  const lia = await doc('users/Lia'); check('all ten steps: both items', x.status === 200 && x.path.done === 10 && !x.path.puzzle && lia.ownedNameplates.includes('lim_o_np_hiddenpath') && lia.ownedDecorations.includes('lim_o_dc_stoneowl'), x.error || x.path.done);
  check('someone else has another puzzle', JSON.stringify(X.puzzleOf('Moe', mar, 2).t) !== JSON.stringify(P(2).t));
  check('nothing to solve in another month', (at(ET(2027, 2, 12)), (await solve('Moe', 1, [1])).status >= 400));
  // April: the hour
  at(ET(2027, 4, 10, 1)); const apr = S.seasonAt(ET(2027, 4, 10, 1)), g = X.goldenAt(apr, ET(2027, 4, 10, 1)); x = await season('Moe');
  check('today\'s hour is known in advance', g.until - g.from === HOUR && x.golden.from === g.from && !x.golden.on && x.goal.total === 0, x.golden);
  const plain = (await earn('Moe', 500)).xp;
  await season('Vic'); at(g.from - 60000); await season('Vic'); check('a minute before it: nothing yet', (await season('Vic')).goal.total === 0);
  at(g.from + 60000); const gold = (await earn('Vic', 500)).xp; x = await season('Vic'); check('in it: games give twice the XP', x.golden.on === true && gold === plain * 2 && plain > 0, [plain, gold]);
  check('...and it counts as been there, once', x.goal.total === 1 && (await season('Vic')).goal.total === 1, x.goal);
  x = await claimG('Vic', 1, '2027-04'); check('1,000 Orbs for the first one', x.status === 200 && x.got.orbs === 1000 && (await claimG('Vic', 1, '2027-04')).status === 409 && (await claimG('Vic', 2, '2027-04')).status === 403, x.error);
  at(g.until + 1000); x = await season('Vic'); check('after it: the next one is named, XP is normal again', !x.golden.on && x.golden.from > g.until, x.golden);
  const hours = Array.from({ length: 34 }, (_, i) => X.goldenAt(apr, ET(2027, 3, 29, 1) + i * DAY)).filter(Boolean).map(v => (new Date(v.from).getUTCHours() + 20) % 24);
  check('it moves around, between noon and 9 PM Eastern', new Set(hours).size >= 4 && hours.every(h => h >= 12 && h <= 20), hours.join());
}
// ---------------------------------------------------------------- 9f
section('9f. May: The Heist, choose 1 of 3');
{
  const HE = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-heist.js').href), I = HE.HEIST_PACK.items, MIDNIGHT = ET(2027, 4, 30, 23), id = '2027-05';     // (summer time)
  const SECRET = /lim_v_|2027-05|[Hh]eist|[Vv]ault/;
  at(MIDNIGHT - 60000);
  const before = [JSON.stringify(await season('Hal')), JSON.stringify(await call('holiday', { token: T.Hal, action: 'status' })), await (await raw('season-log')).text()];
  check('not a word about any of it one minute before', !before.some(t => SECRET.test(t)) && (await pack(id)).status === 404 && (await season('Hal', 'claim', { season: id, row: 'f', level: 10, pick: 'lim_v_bd_hook' })).status === 404, before.map(t => (t.match(SECRET) || [])[0]));
  at(MIDNIGHT); let x = await season('Hal');
  check('at midnight: 105 levels, its own look, the Easter Event goes on', x.season.id === id && x.season.levels.length === 106 && x.season.theme === 'heist' && x.event.id === 'easter', x.season && [x.season.id, x.season.theme]);
  const file = s => ROOT + s.replace('./', '').split('?')[0], j = await (await pack(id)).json();
  check('the files with its look exist, and 46 items are out', [x.season.look.js, x.season.look.css, j.fx].every(f => fs.existsSync(file(f))) && j.items.filter(i => /^lim_v_/.test(i.id)).length === 46, x.season.look);
  const ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = I.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', I.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))));
  check('every effect has its drawing', I.filter(i => i.cat === 'effects').every(i => new RegExp(`'${i.fx}': \\{`).test(fs.readFileSync(file(j.fx), 'utf8'))), I.filter(i => i.cat === 'effects').map(i => i.fx));
  // choosing
  at(ET(2027, 5, 10, 12)); const may = S.seasonAt(ET(2027, 5, 10, 12)), C = may.choose, LV = Object.keys(C).map(Number), lvXp = lv => Array.from({ length: lv }, (_, i) => S.xpNeed(i + 1, may)).reduce((a, b) => a + b, 0);
  const choose = (who, level, pick) => season(who, 'claim', { season: id, row: 'f', level, pick }), has = async who => new Set(Object.values(await doc('users/' + who)).filter(Array.isArray).flat().filter(v => /^lim_v_/.test(v)));
  check('three different items at every 10th level, all of one kind', LV.length === 10 && LV.every((l, i) => l === (i + 1) * 10 && new Set(C[l]).size === 3 && new Set(C[l].map(v => H.limitedItemById(v) ? H.limitedItemById(v).cat : I.find(q => q.id === v).cat)).size === 1));
  await season('Hal'); await setXp('Hal', id, lvXp(9));
  check('level 9: nothing to choose yet', (await choose('Hal', 10, C[10][0])).status === 403);
  await setXp('Hal', id, lvXp(25)); let o = await orbs('Hal');
  for (const bad of [undefined, null, '', 'lim_v_np_blueprint', 'lim_v_dc_vaultdoor', '__proto__', 0, [C[10][0], C[10][1]], { 0: C[10][0] }]) { const r = await choose('Hal', 10, bad); if (r.status !== 400) check(`not one of the three: ${JSON.stringify(bad)}`, false, r); }
  check('something else than one of the three gives nothing', (await has('Hal')).size === 0 && !(await season('Hal')).claimed.f.includes(10));
  const race = await Promise.all(C[10].map(v => choose('Hal', 10, v))), won = race.filter(r => r.status === 200);
  check('all three at the same moment: one of them', won.length === 1 && (await has('Hal')).size === 1 && won[0].got.items.length === 1 && (await has('Hal')).has(won[0].got.items[0].id), race.map(r => r.status));
  check('...and no second one later', (await Promise.all(C[10].map(v => choose('Hal', 10, v)))).every(r => r.status === 409) && (await has('Hal')).size === 1);
  x = await season('Hal', 'claim_all', { season: id }); check('Claim All leaves what has to be chosen', x.status === 200 && !x.claimed.f.includes(20) && x.claimed.f.includes(21) && x.ready === 1 && (await has('Hal')).size === 1 && await orbs('Hal') > o, x.claimed && x.claimed.f.length);
  x = await choose('Hal', 20, C[20][2]); check('level 20: the third one', x.status === 200 && x.got.items[0].id === C[20][2] && x.ready === 0, x.error);
  // the end: the two left come with the endless rewards
  await setXp('Hal', id, lvXp(105)); for (const l of LV.slice(2, 9)) await choose('Hal', l, C[l][1]);
  x = await season('Hal', 'claim_all', { season: id }); let h = await has('Hal'), first = won[0].got.items[0].id;
  check('level 105: the Gold Stack and the title, still one item per choice', x.status === 200 && h.has('lim_v_dc_goldstack') && h.has('lim_v_ti_mastermind') && LV.slice(0, 9).every(l => C[l].filter(v => h.has(v)).length === 1) && h.size === 11, [...h].length);
  await setXp('Hal', id, lvXp(105) + 249); check('one XP short of the first endless reward', (await season('Hal', 'claim', { season: id, row: 'e' })).status === 409);
  await setXp('Hal', id, lvXp(105) + 250); o = await orbs('Hal'); x = await season('Hal', 'claim', { season: id, row: 'e' }); h = await has('Hal');
  check('the first one: 2,500 Orbs and the two left at level 10', x.status === 200 && await orbs('Hal') === o + 2500 && C[10].every(v => h.has(v)) && x.got.items.map(i => i.id).sort().join() === C[10].filter(v => v !== first).sort().join() && h.size === 13, x.got);
  await setXp('Hal', id, lvXp(105) + 2500); x = await season('Hal', 'claim_all', { season: id }); h = await has('Hal');
  check('ten of them: everything but level 100, where nothing was chosen', x.status === 200 && LV.slice(0, 9).every(l => C[l].every(v => h.has(v))) && !C[100].some(v => h.has(v)), [...h].length);
  x = await choose('Hal', 100, C[100][1]); h = await has('Hal'); check('chosen after that: all three at once', x.status === 200 && C[100].every(v => h.has(v)) && x.got.items.length === 3 && h.size === 32, x.got || x.error);
  await setXp('Hal', id, lvXp(105) + 2750); x = await season('Hal', 'claim', { season: id, row: 'e' }); check('the eleventh is only Orbs', x.status === 200 && x.got.items.length === 0 && x.got.orbs === 2500, x.got);
  // over: what was never chosen isn't lost
  await season('Ned'); await setXp('Ned', id, lvXp(12)); at(ET(2027, 6, 3)); x = await season('Ned', 'claim_all', { season: id });
  check('in the week after, Claim All takes the first of the three', x.status === 200 && (await has('Ned')).has(C[10][0]) && (await has('Ned')).size === 1, x.error);
  check('after that week it\'s closed', (at(ET(2027, 6, 9)), (await choose('Hal', 30, C[30][0])).status === 410));
}
// ---------------------------------------------------------------- 9g
section('9g. June: Sandcastle, Treasure Dig');
{
  const SA = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-sandcastle.js').href), I = SA.SAND_PACK.items, D = SA.JUNE.dig, MIDNIGHT = ET(2027, 5, 31, 23), id = '2027-06', ALL = D.w * D.h;     // (summer time)
  const SECRET = /lim_b_|2027-06|[Ss]andcastle|Treasure Dig/;
  at(MIDNIGHT - 60000);
  const before = [JSON.stringify(await season('Kim')), JSON.stringify(await call('holiday', { token: T.Kim, action: 'status' })), await (await raw('season-log')).text()];
  check('not a word about any of it one minute before', !before.some(t => SECRET.test(t)) && (await pack(id)).status === 404 && (await season('Kim', 'dig', { at: [0] })).status === 410, before.map(t => (t.match(SECRET) || [])[0]));
  at(MIDNIGHT); let x = await season('Kim');
  check('at midnight: 115 levels, its own look, a closed field', x.season.id === id && x.season.levels.length === 116 && x.season.theme === 'sandcastle' && x.dig.w * x.dig.h === 115 && x.dig.dug.length === 0 && x.dig.finds.every(f => f.have === 0), x.season && [x.season.id, x.season.theme]);
  check('...and the Update Log has it', /Sandcastle/.test(await (await raw('season-log')).text()));
  const file = s => ROOT + s.replace('./', '').split('?')[0], j = await (await pack(id)).json();
  check('the files with its look exist, and 48 items are out', [x.season.look.js, x.season.look.css, j.fx].every(f => fs.existsSync(file(f))) && j.items.filter(i => /^lim_b_/.test(i.id)).length === 48, x.season.look);
  const ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = I.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', I.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))));
  check('every effect has its drawing', I.filter(i => i.cat === 'profile_effects').length === 5 && I.filter(i => i.cat === 'profile_effects').every(i => fs.readFileSync(file(j.fx), 'utf8').includes(`'${i.fx}': {`)));
  check('the finds and the small rewards fill the field exactly', D.finds.reduce((a, f) => a + f.w * f.h, 0) + D.ones.reduce((a, o) => a + o.n, 0) === ALL && ALL === SA.JUNE.levels);
  // digging
  at(ET(2027, 6, 10, 12)); const june = S.seasonAt(ET(2027, 6, 10, 12)), lvXp = lv => Array.from({ length: lv }, (_, i) => S.xpNeed(i + 1, june)).reduce((a, b) => a + b, 0);
  const dig = (who, list) => season(who, 'dig', { at: list }), has = async who => Object.values(await doc('users/' + who)).filter(Array.isArray).flat().filter(v => /^lim_b_/.test(v)), kept = async who => (await doc('referralCodes/season_' + who)).s[id];
  const clock = Date.now, minute = () => { const by = Date.now() - clock() + 61000; Date.now = () => clock() + by; };   // (60 calls a minute are the most)
  await setXp('Oda', id, 0); x = await season('Oda'); const lv0 = x.xp.level; for (let i = 0; i < lv0; i++) await dig('Oda', [i]); check('one dig for each level, no more', lv0 < 3 && (await kept('Oda')).dg.length === lv0 && (await dig('Oda', [50])).status === 403, lv0);
  await setXp('Kim', id, lvXp(12)); x = await season('Kim'); check('level 12: 12 digs, and the number at the button counts them', x.dig.left === 12 && x.own === 12);
  const bad = []; for (const l of [undefined, null, [], 5, 'x', [-1], [115], [1.5], ['3'], [2, 2], [null], [[1]], { 0: 1, length: 1 }, [NaN], Array.from({ length: 11 }, (_, i) => i)]) { const r = await dig('Kim', l); if (r.status !== 400) bad.push([JSON.stringify(l), r.status]); }
  check('no square, one outside, half a one, twice the same, text, eleven: refused', !bad.length && !(await kept('Kim')).df, bad);
  let o = await orbs('Kim'); x = await dig('Kim', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  check('ten squares at once', x.status === 200 && x.dig.left === 2 && x.dig.dug.length === 10 && await orbs('Kim') === o + x.got.orbs, x.error);
  check('a page only learns about squares that are open', x.dig.dug.every(d => d.i < 10 && (d.r || d.k !== undefined)) && !/"(df|dg|at|o)":/.test(JSON.stringify(x.dig)), x.dig);
  check('the same square twice: refused', (await dig('Kim', [4])).status === 409 && (await dig('Kim', [20, 4])).status === 409 && (await season('Kim')).dig.left === 2);
  check('more than there are digs: refused, and none is used up', (await dig('Kim', [20, 21, 22])).status === 403 && (await season('Kim')).dig.left === 2);
  minute(); let race = await Promise.all(Array.from({ length: 6 }, () => dig('Kim', [30]))); check('one square, six tabs at once: once', race.filter(r => r.status === 200).length === 1 && (await season('Kim')).dig.left === 1, race.map(r => r.status));
  race = await Promise.all([40, 41, 42, 43].map(i => dig('Kim', [i]))); check('one dig left, four squares at once: one', race.filter(r => r.status === 200).length === 1 && (await season('Kim')).dig.left === 0, race.map(r => r.status));
  // the whole field: everything is found exactly once
  await setXp('Kim', id, lvXp(115)); o = await orbs('Kim'); let sum = 0, units = 0; const items = [], open = new Set((await season('Kim')).dig.dug.map(d => d.i)), gu = async () => Number((await doc('gubby_users/Kim') || {}).units || 0);
  const rest = Array.from({ length: ALL }, (_, i) => i).filter(i => !open.has(i)); while (rest.length) { x = await dig('Kim', rest.splice(0, 10)); if (x.status !== 200) break; sum += x.got.orbs; items.push(...x.got.items.map(i => i.id)); }
  const want = [...D.finds, ...D.ones].map(f => f.item).filter(Boolean).sort(), mine = await has('Kim');
  check('level 115: the whole field is open, every find is there', x.status === 200 && x.dig.left === 0 && x.dig.dug.length === ALL && x.dig.finds.every(f => f.have === f.w * f.h), x.error);
  check('all 10 items once, and the Orbs are what the field holds', mine.slice().sort().join() === want.join() && new Set(items).size === items.length && x.dig.dug.reduce((a, d) => a + (d.r && d.r.t === 'orbs' ? d.r.n : 0), 0) === D.ones.reduce((a, q) => a + (q.orbs || 0) * q.n, 0) && await orbs('Kim') === o + sum, [mine, sum]);
  check('and nothing is left to dig', (await dig('Kim', [0])).status === 409);
  x = await season('Kim', 'claim_all', { season: id }); const h = new Set(await has('Kim')); check('Claim All: the free row and the title', x.status === 200 && h.has('lim_b_dc_shells') && h.has('lim_b_ti_builder') && h.has('lim_b_dc_castle') === x.plan.plus, [x.error, x.plan, [...h].length]);
  // two players, two fields; and it never changes
  minute();   await setXp('Ned', id, lvXp(30)); await setXp('Hal', id, lvXp(30)); await dig('Ned', [0]); await dig('Hal', [0]); const a = await kept('Ned'), b = await kept('Hal');
  check('every player has another field', JSON.stringify(a.df) !== JSON.stringify(b.df)); await dig('Ned', [1, 2, 3]); check('...which stays as it is', JSON.stringify((await kept('Ned')).df) === JSON.stringify(a.df) && (await kept('Ned')).dg.length === 4);
  // over: digs that are left come along with Claim All
  o = await orbs('Ned'); at(ET(2027, 7, 3)); check('in July the field is closed', (await dig('Ned', [50])).status === 410);
  x = await season('Ned', 'claim_all', { season: id }); check('in the week after, Claim All digs up the 26 that were left', x.status === 200 && (await kept('Ned')).dg.length === 30 && await orbs('Ned') > o, x.error);
  check('after that week it\'s closed', (at(ET(2027, 7, 9)), (await season('Hal', 'claim_all', { season: id })).status === 410)); Date.now = clock;
}
// ---------------------------------------------------------------- 9h
section('9h. July: Event Horizon, Growing Items');
{
  const HO = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-horizon.js').href), I = HO.HORIZON_PACK.items, J = HO.JULY, G = J.grows, MIDNIGHT = ET(2027, 6, 30, 23), id = '2027-07', bn = n => 'lim_w_bn_voyage' + n, dc = n => 'lim_w_dc_voyage' + n;
  const SECRET = /lim_w_|2027-07|season-horizon|Event Horizon|Growing Items/;
  at(MIDNIGHT - 60000);
  const before = [JSON.stringify(await season('Kim')), JSON.stringify(await call('holiday', { token: T.Kim, action: 'status' })), await (await raw('season-log')).text()];
  check('not a word about any of it one minute before', !before.some(t => SECRET.test(t)) && (await pack(id)).status === 404, before.map(t => (t.match(SECRET) || [])[0]));
  const july = S.seasonAt(MIDNIGHT), lvXp = lv => Array.from({ length: lv }, (_, i) => S.xpNeed(i + 1, july)).reduce((a, b) => a + b, 0), up = async (who, lv) => { await setXp(who, id, lvXp(lv)); return season(who); };
  const prof = who => doc('users/' + who), looks = async who => { const p = await prof(who), w = l => (l || []).filter(i => /voyage/.test(i)).join(); return [w(p.ownedBanners), w(p.ownedDecorations), p.equippedBanner || '', p.equippedDecoration || '']; }, same = (a, ...b) => a.join('|') === b.join('|');
  at(MIDNIGHT); let x = await season('Kim');
  check('at midnight: 145 levels, its own look, no growing item yet', x.season.id === id && x.season.levels.length === 146 && x.season.theme === 'horizon' && x.grow.look === 0 && x.grow.items.length === 2 && x.grow.items.every(i => i.looks.length === 9), x.season && [x.season.id, x.season.theme, x.grow && x.grow.look]);
  check('...and the Update Log has it', /Event Horizon/.test(await (await raw('season-log')).text()));
  const file = s => ROOT + s.replace('./', '').split('?')[0], j = await (await pack(id)).json();
  check('the files with its look exist, and 64 items are out', [x.season.look.js, x.season.look.css, j.fx].every(f => fs.existsSync(file(f))) && j.items.filter(i => /^lim_w_/.test(i.id)).length === 64, x.season.look);
  const ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = I.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', I.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))));
  check('every effect has its drawing', I.filter(i => i.cat === 'profile_effects').length === 5 && I.filter(i => i.cat === 'profile_effects').every(i => fs.readFileSync(file(j.fx), 'utf8').includes(`'${i.fx}': {`)));
  check('12,575 XP for all of it', lvXp(145) === 12575 && J.levels === 145, lvXp(145));
  // the growing items
  const pic = G.items.flatMap(q => q.looks), names = new Map(I.map(i => [i.id, i]));
  check('nine looks each, the first at level 1 and the last at 145, all different pictures', G.at.length === 9 && G.at[0] === 1 && G.at[8] === 145 && G.at.every((v, i) => !i || v > G.at[i - 1]) && new Set(pic.map(q => names.get(q).art)).size === 18);
  const row = JSON.stringify([J.free, J.plus, J.choose || 0]); check('none of them is a reward of its own, for sale or a gift', !/voyage/.test(row) && pic.every(q => !names.get(q).shop && !names.get(q).price));
  at(ET(2027, 7, 10, 12));
  await upd('users/Oda', { ownedBanners: ['bnr_plain'], equippedBanner: 'bnr_plain', equippedDecoration: '' }); await setXp('Oda', id, 0); x = await season('Oda');
  if (x.xp.level < 1) x = await up('Oda', 1);
  check('level 1: both are there, and nothing is put on by itself', x.grow.look === 1 && x.news.some(n => /Level 1\. You got the Voyage banner and the Course decoration\./.test(n.note || '')) && same(await looks('Oda'), bn(1), dc(1), 'bnr_plain', ''), [await looks('Oda'), x.news]);
  x = await season('Oda'); check('looking again gives nothing more', !x.news.some(n => n.note) && same(await looks('Oda'), bn(1), dc(1), 'bnr_plain', ''));
  await upd('users/Oda', { equippedBanner: bn(1) }); x = await up('Oda', 20);
  check('level 20: the Moon, worn if it was worn before; the old look is gone, other items stay', x.grow.look === 2 && x.news.some(n => n.note === 'Level 20. Your Growing Items now show the Moon.') && same(await looks('Oda'), bn(2), dc(2), bn(2), '') && (await prof('Oda')).ownedBanners.includes('bnr_plain'), [await looks('Oda'), x.news]);
  x = await up('Oda', 39); check('level 39: still the Moon', x.grow.look === 2 && same(await looks('Oda'), bn(2), dc(2), bn(2), ''));
  await upd('users/Oda', { equippedDecoration: dc(2) }); x = await up('Oda', 101);
  check('three looks at once: only the newest one', x.grow.look === 6 && same(await looks('Oda'), bn(6), dc(6), bn(6), dc(6)), await looks('Oda'));
  await upd('users/Oda', { ownedBanners: ['bnr_plain'], equippedBanner: 'bnr_plain' }); x = await season('Oda');
  check('thrown away: it doesn\'t come back by itself', same(await looks('Oda'), '', dc(6), 'bnr_plain', dc(6)));
  x = await up('Oda', 120); check('...but the next look does', x.grow.look === 7 && same(await looks('Oda'), bn(7), dc(7), 'bnr_plain', dc(7)), await looks('Oda'));
  x = await up('Oda', 5); check('never backwards', same(await looks('Oda'), bn(7), dc(7), 'bnr_plain', dc(7)));
  await setXp('Oda', id, lvXp(140)); const race = await Promise.all(Array.from({ length: 6 }, () => season('Oda')));
  check('six tabs at once: one look, told once', race.every(r => r.status === 200 || r.status === 409) && race.filter(r => (r.news || []).some(n => n.note)).length === 1 && same(await looks('Oda'), bn(8), dc(8), 'bnr_plain', dc(8)), [race.map(r => r.status), await looks('Oda')]);
  x = await up('Oda', 145); check('level 145: the other side', x.grow.look === 9 && x.news.some(n => /the other side/.test(n.note || '')) && same(await looks('Oda'), bn(9), dc(9), 'bnr_plain', dc(9)), await looks('Oda'));
  x = await season('Oda', 'claim_all', { season: id }); const mine = Object.values(await prof('Oda')).filter(Array.isArray).flat().filter(v => /^lim_w_/.test(v));
  check('Claim All: the free row and the title, still one look of each', x.status === 200 && mine.includes('lim_w_ti_beyond') && mine.filter(v => /voyage/.test(v)).length === 2 && new Set(mine).size === mine.length, [x.error, mine.length]);
  check('a look can\'t be claimed or asked for', (await season('Oda', 'claim', { season: id, row: 'f', level: 146.5 })).status >= 400 && !/"v":/.test(JSON.stringify(x.grow)));
  // the last level came right before the end: the look is there when they come back
  await setXp('Ned', id, lvXp(60)); at(ET(2027, 7, 31, 12)); await season('Ned'); await setXp('Ned', id, lvXp(81)); at(ET(2027, 8, 20, 12)); x = await season('Ned');
  check('back after the end: the last look they reached', same((await looks('Ned')).slice(0, 2), bn(5), dc(5)), await looks('Ned'));
  x = await season('Hal'); check('and nobody gets one who wasn\'t there in July', !(await looks('Hal'))[0], await looks('Hal'));
}
// ---------------------------------------------------------------- 9i
section('9i. August: Frixion\'s 1st Anniversary, the Prize Counter and the birthday');
{
  const AN = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-anniversary.js').href), BD = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-birthday.js').href), clock = Date.now;
  const I = AN.ANNIVERSARY_PACK.items, A = AN.AUGUST, C = A.counter, MIDNIGHT = ET(2027, 7, 31, 23), BIRTHDAY = ET(2027, 8, 21, 23), END = ET(2027, 8, 31, 23), id = '2027-08', late = '2027-08-22';
  const minute = ms => { const by = Date.now() - clock() + 61000; Date.now = () => clock() + by; at(ms); };   // (60 calls a minute are the most)
  const all = async who => [JSON.stringify(await season(who)), JSON.stringify(await call('holiday', { token: T[who], action: 'status' })), await (await raw('season-log')).text(), JSON.stringify(await (await pack()).json().catch(() => 0))];
  const SECRET = /lim_y_|2027-08|season-anniversary|1st Anniversary|Prize Counter|event-7/, PARTY = /1st Birthday|First Year|lim_y_(bd_oneyear|ti_birthday|np_firstyear|dc_months|bn_street)|event-7|2027-08-22|"birthday"/;
  at(MIDNIGHT - 60000); let t = await all('Bea');
  check('not a word about any of it one minute before', !t.some(v => SECRET.test(v)) && (await pack(id)).status === 404 && (await pack(late)).status === 404, t.map(v => (v.match(SECRET) || [])[0]));
  check('...and no prize', (await season('Bea', 'prize', { id: C.prizes[0].item })).status === 410);
  const lvXp = lv => Array.from({ length: lv }, (_, i) => S.xpNeed(i + 1, A)).reduce((a, b) => a + b, 0), up = async (who, lv) => { await setXp(who, id, lvXp(lv)); return season(who); };
  const owns = async who => Object.values(await doc('users/' + who)).filter(Array.isArray).flat().filter(v => /^lim_y_/.test(v));
  minute(MIDNIGHT + 1000); t = await all('Bea'); let x = JSON.parse(t[0]); const j = await (await pack(id)).json(), file = s => ROOT + s.replace('./', '').split('?')[0];
  check('at midnight: 135 levels, its own look, the counter with all its prizes', x.season.id === id && x.season.levels.length === 136 && x.season.theme === 'anniversary' && x.counter.prizes.length === 16 && x.counter.prizes.every(q => !q.got), x.season && [x.season.id, x.season.levels.length, x.season.theme]);
  check('...and the Update Log has it', /1st Anniversary/.test(t[2]));
  check('nothing about the birthday yet, not even in the items', !t.some(v => PARTY.test(v)) && !PARTY.test(JSON.stringify(j)) && (await pack(late)).status === 404 && !x.birthday, [...t, JSON.stringify(j)].map(v => (v.match(PARTY) || [])[0]));
  check('...and neither the present nor the questions', (await season('Bea', 'present')).status === 410 && (await season('Bea', 'quiz', { i: 0, pick: 0 })).status === 410);
  check('the files with its look exist, and all its items are out', [x.season.look.js, x.season.look.css, j.fx].every(f => fs.existsSync(file(f))) && j.items.filter(i => /^lim_y_/.test(i.id)).length === I.length && I.length === 58 && BD.BIRTHDAY_ITEMS.length === 5, [I.length, j.items.length]);
  const both = [...I, ...BD.BIRTHDAY_ITEMS], ids = (s, re) => [...s.matchAll(re)].map(m => m[1]), loose = both.filter(i => i.art && (ids(i.art, / id="([^"]+)"/g).some(v => !v.startsWith(i.id)) || [...ids(i.art, /url\(#([^)]+)\)/g), ...ids(i.art, /href="#([^"]+)"/g)].some(v => !i.art.includes(' id="' + v + '"')))).map(i => i.id);
  check('every drawing brings its own parts, under its own name', !loose.length, loose);
  check('plain text: no emoji, no dash, no idea left open', both.every(i => i.name && i.desc && i.desc.endsWith('.') && !/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u2013\u2014]|undefined|NaN/u.test(JSON.stringify(i))));
  const fxs = I.filter(i => i.cat === 'profile_effects'); check('every effect has its drawing', fxs.length > 3 && fxs.every(i => fs.readFileSync(file(j.fx), 'utf8').includes(`'${i.fx}': {`)), fxs.map(i => i.fx));
  // the counter
  const names = new Set(I.map(i => i.id)), row = JSON.stringify([A.free, A.plus]), sum = C.prizes.reduce((a, q) => a + q.cost, 0);
  check('the prizes are its own items, none of them a reward as well', C.prizes.every(q => names.has(q.item) && !row.includes(q.item)) && new Set(C.prizes.map(q => q.item)).size === 16);
  at(ET(2027, 8, 10, 12));
  const n = {}; for (const lv of [9, 26, 27, 134, 135]) n[lv] = (await up('Bea', lv)).counter.tickets;
  check('tickets: 10 a level, 30 more at a milestone, and the last level brings exactly what all prizes cost', n[9] === 90 && n[26] === 260 && n[27] === 300 && n[135] === sum && n[134] < sum, [n, sum]);
  const cheap = C.prizes.reduce((a, q) => (q.cost < a.cost ? q : a)), dear = C.prizes.reduce((a, q) => (q.cost > a.cost ? q : a)), buy = (who, item) => season(who, 'prize', { id: item });
  minute(ET(2027, 8, 10, 12)); await up('Eli', 13); let o = await orbs('Eli'), r = await buy('Eli', dear.item);
  check('too dear: nothing happens, and it says how many are missing', r.status === 402 && r.error.includes(String(dear.cost - 130)) && !(await owns('Eli')).length && (await season('Eli')).counter.tickets === 130, r);
  for (const bad of ['', 'nope', 'constructor', null, { a: 1 }, I.find(i => row.includes(i.id)).id, 'lim_y_bd_oneyear', 'lim_w_bn_voyage9']) { const q = await buy('Eli', bad); if (q.status !== 404) check('not a prize: ' + JSON.stringify(bad), false, q); }
  r = await buy('Eli', cheap.item); check('a prize for its tickets, and only for them', r.status === 200 && r.got.items[0].id === cheap.item && r.counter.tickets === 130 - cheap.cost && (await owns('Eli')).join() === cheap.item && await orbs('Eli') === o, [r.error, r.counter && r.counter.tickets]);
  check('not twice', (await buy('Eli', cheap.item)).status === 409 && (await season('Eli')).counter.tickets === 130 - cheap.cost);
  await up('Fay', 13); const race = await Promise.all(Array.from({ length: 6 }, () => buy('Fay', cheap.item))); x = await season('Fay');
  check('six clicks at once: one prize, paid once', race.filter(q => q.status === 200).length === 1 && x.counter.tickets === 130 - cheap.cost && (await owns('Fay')).length === 1, race.map(q => q.status));
  const two = C.prizes.filter(q => q.cost > 65 && q.cost <= 130 - cheap.cost).slice(0, 2); if (two.length === 2) { const q = await Promise.all(two.map(p => buy('Fay', p.item))); x = await season('Fay'); check('two prizes at once, tickets for one: one', q.filter(v => v.status === 200).length === 1 && x.counter.tickets >= 0 && (await owns('Fay')).length === 2, q.map(v => v.status)); }
  minute(ET(2027, 8, 12, 12)); x = await up('Bea', 135); let good = 0; for (const q of [...C.prizes].reverse()) if ((await buy('Bea', q.item)).status === 200) good++;
  x = await season('Bea'); check('level 135: every prize in any order, no ticket left', good === 16 && x.counter.tickets === 0 && x.counter.prizes.every(q => q.got) && (await owns('Bea')).length === 16, [good, x.counter.tickets]);
  x = await season('Bea', 'claim_all', { season: id }); let mine = await owns('Bea'); check('Claim All adds the free row and the title, nothing twice', x.status === 200 && mine.length > 17 && new Set(mine).size === mine.length && mine.includes(S.rewardOf(A, 'f', 136).id), [x.error, mine.length]);
  // the birthday
  at(BIRTHDAY - 60000); t = await all('Ann'); check('August 21, one minute before: still not a word about the birthday', !t.some(v => PARTY.test(v)) && (await pack(late)).status === 404, t.map(v => (v.match(PARTY) || [])[0]));
  minute(BIRTHDAY + 1000); x = await season('Ann'); const p = await (await pack(late)).json();
  check('August 22: the event, its five items, and the present is there', x.event && x.event.id === 'birthday' && x.birthday.present.yours && !x.birthday.present.opened && x.birthday.present.today && p.items.length === 5 && p.event.id === 'birthday' && x.months.includes(late), [x.event && x.event.id, x.birthday && x.birthday.present, p.items && p.items.length]);
  check('its files exist', [p.event.page, p.event.view, p.event.css].every(f => fs.existsSync(file(f))));
  check('13 months with 3 questions each, and no answer in what the page gets', x.birthday.stops.length === 13 && x.birthday.stops.every(q => q.q.length === 3 && q.q.every(v => v.answers.length === 4 && new Set(v.answers).size === 4)) && !/"right":[0-3][,}]/.test(JSON.stringify(x.birthday.stops)));
  o = await orbs('Ann'); const open = await Promise.all(Array.from({ length: 6 }, () => season('Ann', 'present')));
  check('six clicks on the present: opened once', open.filter(q => q.status === 200).length === 1 && await orbs('Ann') === o + 8222 && ['lim_y_bd_oneyear', 'lim_y_ti_birthday'].every(v => p.items.some(i => i.id === v)) && (await owns('Ann')).join() === 'lim_y_bd_oneyear,lim_y_ti_birthday', [open.map(q => q.status), await orbs('Ann') - o, await owns('Ann')]);
  check('...and never again', (await season('Ann', 'present')).status === 409 && (await season('Ann')).birthday.present.opened);
  await season('Cal'); at(BIRTHDAY + DAY - 60000); await season('Dee');
  minute(BIRTHDAY + DAY + 1000); x = await season('Ops'); check('August 23: whoever wasn\'t here has none', !x.birthday.present.yours && !x.birthday.present.today && (await season('Ops', 'present')).status === 403 && !(await owns('Ops')).length, x.birthday.present);
  o = await orbs('Dee'); check('...and one of the last minute still opens', (await season('Dee')).birthday.present.yours && (await season('Dee', 'present')).status === 200 && await orbs('Dee') === o + 8222);
  // the questions
  const QS = BD.STOPS.flatMap(q => q[2]), view = async who => (await season(who)).birthday.stops.flatMap(q => q.q), rightOf = q => q.answers.indexOf(QS[q.i][1]), ask = (who, i, pick) => season(who, 'quiz', { i, pick });
  let v = await view('Ann'); const other = await view('Ops');
  check('the answers stand in another order for each player', v.filter((q, i) => rightOf(q) !== rightOf(other[i])).length > 15 && [0, 1, 2, 3].every(k => v.filter(q => rightOf(q) === k).length > 2), [0, 1, 2, 3].map(k => v.filter(q => rightOf(q) === k).length));
  for (const [i, k] of [[-1, 0], [39, 0], [1.5, 0], ['x', 0], [0, 4], [0, -1], [0, 'x'], [0, null === 0], [undefined, undefined]]) { const q = await ask('Ann', i, k); if (q.status !== 400 && !(k === false && q.status === 200)) check(`not an answer: ${i}, ${k}`, false, q); }
  await put(path('Ann'), { ...(await doc(path('Ann'))), bd: { on: 1, op: 1, r: [], w: {} } }); minute(BIRTHDAY + 2 * DAY); o = await orbs('Ann');
  const wrong = (rightOf(v[0]) + 1) % 4; r = await ask('Ann', 0, wrong);
  check('wrong: no Orbs, an hour to wait, and it doesn\'t tell the right one', r.status === 200 && r.quiz.right === false && Math.abs(r.quiz.wait - (BIRTHDAY + 2 * DAY + HOUR)) < 9000 && await orbs('Ann') === o && !/"right":[0-3]/.test(JSON.stringify(r.birthday.stops[0])), r.quiz);
  check('the right one right after it: wait', (await ask('Ann', 0, rightOf(v[0]))).status === 429 && await orbs('Ann') === o);
  const four = await Promise.all([0, 1, 2, 3].map(k => ask('Ann', 1, k))); check('all four answers at once: one counts', four.filter(q => q.status === 200).length === 1 && await orbs('Ann') - o <= 500, four.map(q => q.status));
  await put(path('Ann'), { ...(await doc(path('Ann'))), bd: { on: 1, op: 1, r: [], w: (await doc(path('Ann'))).bd.w } }); at(BIRTHDAY + 2 * DAY + HOUR + 60000); o = await orbs('Ann');
  const six = await Promise.all(Array.from({ length: 6 }, () => ask('Ann', 0, rightOf(v[0])))); check('an hour later: right, 500 Orbs, once', six.filter(q => q.status === 200 && q.quiz.right).length === 1 && await orbs('Ann') === o + 500 && (await ask('Ann', 0, rightOf(v[0]))).status === 409, [six.map(q => q.status), await orbs('Ann') - o]);
  const won = []; minute(BIRTHDAY + 3 * DAY);
  for (let i = 1; i < 39; i++) { if (i === 20) minute(BIRTHDAY + 3 * DAY); const q = await ask('Ann', i, rightOf(v[i])); if (q.status !== 200 || !q.quiz.right) check('question ' + i, false, q); if (q.quiz && q.quiz.item) won.push(q.birthday.done + ':' + q.quiz.item.id); }
  x = await season('Ann'); check('all 39: 19,500 Orbs, and an item at 4, 8 and 13 places', x.birthday.done === 13 && await orbs('Ann') === o + 19500 && won.join() === BD.WALK_REWARDS.map(([a, b]) => a + ':' + b).join() && (await owns('Ann')).length === 5 && x.birthday.rewards.every(q => q.got && q.owned), [x.birthday.done, await orbs('Ann') - o, won]);
  // after the end
  o = await orbs('Cal'); minute(END + HOUR); r = await season('Cal');
  check('the present left unopened opens by itself at the end', await orbs('Cal') === o + 8222 && (await owns('Cal')).join() === 'lim_y_bd_oneyear,lim_y_ti_birthday' && r.news.some(q => /Your birthday present from August 22/.test(q.note || '')) && !r.birthday, [await orbs('Cal') - o, r.news]);
  await season('Cal'); check('...once', await orbs('Cal') === o + 8222);
  o = await orbs('Ann'); await season('Ann'); await season('Ops'); check('...and nobody else gets one', await orbs('Ann') === o && !(await owns('Ops')).length);
  check('the birthday and the counter are closed', (await season('Ann', 'present')).status === 410 && (await ask('Ann', 0, 0)).status === 410 && (await buy('Eli', dear.item)).status === 410);
  // Eli had 130 tickets (level 13) less one prize: the rest comes with Claim All
  o = await orbs('Eli'); const had = (await owns('Eli')).length; r = await season('Eli', 'claim_all', { season: id }); mine = await owns('Eli'); const st = (await doc(path('Eli'))).s[id];
  check('Claim All after the end spends the tickets that are left', r.status === 200 && mine.length > had && new Set(mine).size === mine.length && (st.pz || []).length > 1 && (st.pz || []).reduce((a, q) => a + C.prizes.find(w => w.item === q).cost, 0) <= 130 && await orbs('Eli') > o, [r.error, st.pz, await orbs('Eli') - o]);
  check('...once', (await season('Eli', 'claim_all', { season: id })).status === 409 && (await owns('Eli')).length === mine.length);
  Date.now = clock;
}
// ---------------------------------------------------------------- 10
section('10. Found in the sweep (2026-12-23)');
{
  at(ET(2026, 12, 28, 12));
  const add = async (name, more = {}) => { await db.query('insert into public.accounts (id, data) values ($1, $2) on conflict do nothing', [uidOf(name), { username: name }]); await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1e6, ...more }]); T[name] = tokenOf(name); };
  for (const n of ['Zed', 'Yan', 'Xia', 'Wes', 'Tia', 'Rob', 'Sue', 'Pip', 'Qi']) await add(n);
  await upd('users/Wes', { delivery: { upgrades: { instant: true } } });
  // a broken value on someone's own profile doesn't stop the server from reading it
  await call('chess', { token: T.Zed, action: 'queue' });
  const write = (name, json) => as(db, name, 'select public.fx_commit($1) r', [`[{"path":"users/${name}","update":{"note1":${json}}}]`]);
  await write('Zed', '{"$t":1e300}'); await write('Yan', '['.repeat(3000) + ']'.repeat(3000));
  check('a broken value on a profile stops nobody', (await call('chess', { token: T.Xia, action: 'queue' })).status === 200 && (await season('Yan')).status === 200 && (await season('Zed')).status === 200);
  let x = await gone('Zed'); check('...and it can be deleted', x.status === 200 && !(await doc('users/Zed')), x);
  // a wish list gift paid with the other person's own Main card
  const cardOf = async name => (await call('bank', { token: T[name], action: 'summary' })).cards.find(c => c.isMain), sue = await cardOf('Sue');
  for (const [who, id] of [['Tia', 'gsr_th_0001'], ['Wes', 'gsr_th_0002']]) {
    await cardOf(who); await upd('users/Sue', { favorites: ['themes:' + id] });
    const was = await orbs('Sue'); x = await call('giftshop', { token: T[who], to: 'Sue', cat: 'themes', id, card: { number: sue.number, cvv: sue.cvv } });
    const u = await doc('users/Sue'); check(`a gift paid with their own Main card (${who === 'Wes' ? 'right away' : 'by delivery'})`, x.status === 200 && x.totalCharged > 0 && was - u.orbs === x.totalCharged && (who === 'Wes' ? u.ownedThemes.includes(id) : u.deliveries.length === 1), x);
  }
  // an event deal that gets cancelled was never used
  const hol = more => call('holiday', { token: T.Rob, action: 'status', ...more }), rob = await cardOf('Rob');
  await call('bank', { token: T.Rob, action: 'set_default_method', cardId: rob.id });
  const id = (await hol()).daily.find(d => d.ok).id, quest = async () => (await season('Rob')).daily.quests.find(q => q.id === 'deal1').done, ready = async () => (await hol()).daily.find(d => d.id === id).readyAt === 0;
  await season('Rob'); const sd = await doc(path('Rob')); await put(path('Rob'), { ...sd, d: { ...sd.d, q: ['show', 'deal1'], done: [] } });
  x = await hol({ action: 'buy_deal', id }); check('a deal on its way isn\'t the quest yet', x.status === 200 && !await ready() && !await quest(), x.error);
  x = await call('delivery', { token: T.Rob, action: 'freeze', cards: 'all' }); check('cancelled: all Orbs back, the deal can be used again, no quest', x.cancelled > 0 && await orbs('Rob') === 1e6 && await ready() && !await quest(), x);
  await hol({ action: 'buy_deal', id }); await upd('users/Rob', { deliveries: (await doc('users/Rob')).deliveries.map(e => ({ ...e, readyAt: Date.now() - 5000 })) });
  await call('delivery', { token: T.Rob, action: 'claim' }); check('arrived: the quest is done and the deal waits', await quest() && !await ready());
  // whoever takes a deleted player's name starts from nothing
  const old = await cardOf('Pip');
  await put('orbDays/Pip', { day: '2026-12-28', got: 0, tot: 5000, sk: '2026-12', sx: 7450 }); await put('eggs/Pip', { found: ['a'] }); await put('aiChats/Pip', { chats: [] }); await put('aiUsage/!github_Pip', { connected: true, token: 'x', login: 'pip' });
  await put('users/Pip/meta/bookmarks', { items: [1] }); await put('users/Pip/mentions/m1', { from: 'Ann', at: 1, text: 'hi' });
  await gone('Pip'); await add('Pip');
  const left = []; for (const p of ['orbDays/Pip', 'eggs/Pip', 'aiChats/Pip', 'aiUsage/!github_Pip', 'users/Pip/meta/bookmarks', 'users/Pip/mentions/m1', `referralCodes/bank_card_${old.number}`]) if (await doc(p)) left.push(p);
  check('a deleted player\'s XP, eggs, chats, sign-ins, bookmarks, mentions and Main card are gone', !left.length, left);
  x = await call('loan', { token: T.Tia, action: 'gift', to: 'Sue', amount: 1000, card: { number: old.number, cvv: old.cvv } }); check('...so the old card can\'t spend the new player\'s Orbs', x.status !== 200 && await orbs('Pip') === 1e6, x);
  // January
  at(ET(2027, 1, 2)); await setXp('Qi', '2026-12', 6000); const pass = async () => (await season('Qi')).box.quests.find(q => q.id === 'pass').have;
  await season('Qi', 'claim_all', { season: '2026-12' }); check('December\'s rewards don\'t count for the January resolution', await pass() === 0);
  await setXp('Qi', '2027-01', 3000); await season('Qi', 'claim_all', { season: '2027-01' }); check('...January\'s do', await pass() > 3);
  for (let i = 0, got = false; i < 60 && !got; i++) { const d = await doc(path('Qi')); await put(path('Qi'), { ...d, y: { ...d.y, n: 5000 } }); got = (await season('Qi', 'open', { n: 10, kind: 'popper' })).opened.some(o => o.gubby); }
  const h = (await doc('referralCodes/gubby_user_Qi')).history; check('GubbyCoin from a popper is listed as that', h[0].title === 'From a party popper', h[0]);
  at(Date.UTC(2027, 0, 15, 1)); const early = await season('Tia'); at(Date.UTC(2027, 0, 15, 12)); const late = await season('Xia'), ids = r => r.daily.quests.map(q => q.id).join();
  check('the day an event ends everyone has the same quests, none for a deal', ids(early) === ids(late) && !/deal1/.test(ids(early)), [ids(early), ids(late)]);
}
ENV.SEASON_SHIFT_MS = '';
// ---------------------------------------------------------------- 11
section('11. The Owner\'s test: any date, only for them, and nothing real');
{
  const clock = Date.now, minute = () => { const by = Date.now() - clock() + 61000; Date.now = () => clock() + by; };   // (60 calls a minute are the most)
  at(ET(2026, 12, 28, 14)); minute();
  const t = (name, action, more) => season(name, action, more), keep = async () => JSON.stringify([await doc('users/Root'), await doc(path('Root')), await doc('orbDays/Root'), await doc('referralCodes/recap_Root')]);
  for (const n of ['Ann', 'Ops', 'Coo', 'Fake']) for (const a of ['test', 'test_go', 'test_stop', 'test_xp', 'test_gifts', 'test_quests', 'test_plus', 'month', 'log']) { const r = await t(n, a, { at: ET(2027, 4, 1), xp: 5, m: '2027-04' }); if (r.status !== 403 || JSON.stringify(r).length > 60) check(`${n} can't use ${a}`, false, r); }
  check('nobody else can use any part of it, not even another Owner', !(await doc('referralCodes/seasontest_Fake')) && !(await doc('referralCodes/seasontest_Coo')));
  await season('Root'); const real = await keep();
  let x = await t('Root', 'test'); check('the list: 9 passes and every event, with dates', x.status === 200 && x.on === false && x.passes.length === 9 && x.events.map(e => e.id).join() === 'christmas,gifts,balldrop,newyears,lunarfest,easter,birthday' && x.events.every(e => e.until > e.from), x.events);
  check('nothing can be tried before a test runs', (await t('Root', 'test_xp', { xp: 5 })).status === 409 && (await t('Root', 'month', { m: '2027-04' })).status === 409);
  for (const bad of [0, NaN, 'x', ET(2030, 1, 1), ET(2020, 1, 1)]) check(`not a date it takes: ${bad}`, (await t('Root', 'test_go', { at: bad })).status === 400);
  x = await t('Root', 'test_go', { at: ET(2027, 4, 1, 12) }); check('it starts', x.status === 200 && x.on === true);
  x = await season('Root'); check('April\'s pass is on for the Owner', x.season.id === '2027-04' && x.event.id === 'easter' && x.test.on === true && Math.abs(x.now - ET(2027, 4, 1, 12)) < 5000 && x.months.length === 4, x.season && x.season.id);
  const other = await season('Ann'); check('...and for nobody else', other.season.id === '2026-12' && !other.test && (await pack('2027-04')).status === 404 && !/2027/.test(await (await raw('season-log')).text()));
  let m = await t('Root', 'month', { m: '2027-04' }); check('its hidden items come to the Owner', m.status === 200 && m.items.length > 40 && m.event.id === 'easter' && (await t('Root', 'month', { m: '2027-05' })).status === 404 && (await t('Root', 'month', { m: '2027-06' })).status === 404 && (await t('Root', 'month', { m: 'constructor' })).status === 404);
  m = await t('Root', 'log'); check('and what the Update Log will say', m.status === 200 && m.log[0].id === '2027-04');
  await t('Root', 'test_go', { at: ET(2027, 5, 9, 12) }); m = await t('Root', 'month', { m: '2027-05' }); check('May\'s items too, once the date is there', m.status === 200 && m.items.filter(i => /^lim_v_/.test(i.id)).length === 46 && (await pack('2027-05')).status === 404); await t('Root', 'test_go', { at: ET(2027, 4, 1, 12) }); x = await season('Root');
  const lv = x.xp.level; x = await t('Root', 'test_xp', { levels: 10 }); check('10 more levels', x.xp.level === lv + 10, x.xp);
  x = await t('Root', 'test_xp', { xp: 7 }); check('7 more XP', x.status === 200 && x.xp.level === lv + 10);
  x = await t('Root', 'test_xp', { levels: 1000 }); check('the whole pass', x.xp.level === 100, x.xp);
  x = await t('Root', 'test_plus', { on: true }); check('with Seasonal Pass+', x.status === 200 && x.plan.plus === true);
  x = await t('Root', 'test_plus', { on: false }); check('...and without', x.plan.plus === false);
  await t('Root', 'test_plus', { on: true });
  x = await t('Root', 'claim_all', { season: '2027-04' }); check('claiming works', x.status === 200 && x.got.items.length > 20 && x.ready === 0, x.got && x.got.items.length);
  check('...once', (await t('Root', 'claim_all', { season: '2027-04' })).status === 409);
  x = await t('Root', 'test_quests'); check('every quest done, with the reward for all of them', x.status === 200 && [...x.daily.quests, ...x.weekly.quests].every(q => q.done) && x.box.quests.every(q => q.done) && x.box.allDone.owned === true, x.box && x.box.allDone);
  const have = x.box.have; x = await t('Root', 'test_gifts'); check('10 more eggs and carrots', x.box.have === have + 10 && x.box.arms.carrots === 2500, x.box.have);
  x = await t('Root', 'open', { kind: 'egg', n: 10 }); check('they open', x.status === 200 && x.opened.length === 10);
  x = await t('Root', 'gun', { id: 'm82' }); check('a gun is bought', x.status === 200 && x.box.arms.carrots === 700);
  const f = (await season('Root')).box.hunt.today[0]; check('an egg is found', (await t('Root', 'find', { key: f.key })).status === 200);
  minute();
  let h = await call('holiday', { token: T.Root, action: 'status' }); check('the Shop has the event\'s items and deals', h.event.id === 'easter' && h.winter.length > 10 && h.daily.length === 3, [h.event, h.winter && h.winter.length]);
  const it = h.winter.find(i => !i.owned); h = await call('holiday', { token: T.Root, action: 'buy_winter', id: it.id }); check('an item can be bought', h.status === 200 && h.winter.find(i => i.id === it.id).owned === true, h);
  check('...once', (await call('holiday', { token: T.Root, action: 'buy_winter', id: it.id })).status === 409);
  h = await call('holiday', { token: T.Root, action: 'upgrade', item: 'more' }); check('more deals', h.status === 200 && h.daily.length === 6, h.error);
  const d = h.daily.find(q => q.ok); h = await call('holiday', { token: T.Root, action: 'buy_deal', id: d.id }); check('a deal is used', h.status === 200 && h.daily.find(q => q.id === d.id).readyAt > h.now, h.error);
  minute(); await t('Root', 'test_go', { at: ET(2027, 7, 10, 12) }); await season('Root'); await t('Root', 'test_xp', { levels: 25 }); x = await t('Root', 'test_xp', { levels: 60 });
  const grew = ((await doc('referralCodes/seasontest_Root')).items || []).filter(i => /voyage/.test(i)); check('July\'s growing items grow in the test too, one look of each', x.grow.look === 5 && grew.sort().join() === 'lim_w_bn_voyage5,lim_w_dc_voyage5', [x.grow && x.grow.look, grew]);
  await t('Root', 'test_go', { at: ET(2027, 4, 1, 12) }); await season('Root');
  check('none of it is real: the profile, the real pass and the Orbs are as before', await keep() === real);
  await earn('Root', 4000); x = await season('Root'); const day = await doc('orbDays/Root');
  check('Orbs from real games count in the test too', x.xp.games > 0 && x.box.games.got === 1, [x.xp.games, x.box.games]);
  const total = x.xp.total; x = await season('Root'); check('...once', x.xp.total === total && day.got >= 4000);
  x = await t('Root', 'test_go', { at: ET(2027, 1, 5, 12) }); x = await season('Root'); check('another date: January, and what was done stays', x.season.id === '2027-01' && x.event.id === 'newyears' && x.box.kind === 'popper' && x.recap === 2026, [x.season.id, x.recap]);
  const rec = await call('recap', { token: T.Root, year: 2026 }); check('the overview of 2026 opens for that date, without being kept', rec.status === 200 && rec.over === true && rec.year === 2026 && !(await doc('referralCodes/recap_Root')), rec.error);
  x = await t('Root', 'test_go', { at: ET(2027, 4, 1, 12), fresh: true }); x = await season('Root'); check('starting over: only today\'s first quest, nothing claimed', x.xp.total === 50 && !x.claimed.f.length && x.box.arms.carrots === 0, x.xp);
  const mine = await t('Root', 'owner_look', { to: 'Root' }); check('giving XP in System Hub stays on the real pass', mine.season.id === '2026-12');
  x = await t('Root', 'test_stop'); check('it ends, and leaves nothing behind', x.on === false && !(await doc('referralCodes/seasontest_Root')));
  x = await season('Root'); check('the Owner is back in December', x.season.id === '2026-12' && !x.test && x.event.id === 'balldrop');
  check('nothing of the test can be used after it', (await t('Root', 'test_xp', { xp: 5 })).status === 409 && (await t('Root', 'claim', { season: '2027-04', row: 'f', level: 1 })).status === 404);
  check('a page that still shows the test can\'t buy or claim for real', (await call('holiday', { token: T.Root, action: 'buy_deal', id: (await call('holiday', { token: T.Root, action: 'status' })).daily[0].id, tested: true })).status === 409 && (await t('Root', 'claim', { season: '2026-12', row: 'f', level: 1, tested: true })).status === 409 && (await t('Root', 'status', { tested: true })).status === 200);
  Date.now = clock;
}
// ----------------------------------------------------------------
section('Yearly Overviews: a year opens on its December 31, is counted when it is over and stays');
{
  const name = 'Ava', path = 'referralCodes/recap_Ava', since = ET(2026, 11, 20), stats = (messagesSent, gameMinutes, more = {}) => upd('users/Ava', { stats: { messagesSent, gameMinutes, reactionsGiven: 5 }, ...more });
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 0, createdAt: since, stats: { messagesSent: 100, gameMinutes: 300 }, friends: ['Ann'], chess: { games: 4, wins: 1, pts: 10 } }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', ['Newt', { username: 'Newt', authUid: uidOf('Newt'), orbs: 0, createdAt: ET(2027, 3, 1) }]); await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf('Newt'), { username: 'Newt' }]);
  const token = tokenOf(name), look = (year, more = {}) => call('recap', { token, year, ...more }); let r;
  at(ET(2026, 12, 30, 12)); r = await look(2026); check('not before December 31', r.status === 404 && r.error === 'Your 2026 overview opens on December 31.', r); r = await look(2027); check('...and a later year says which one', /December 31, 2027/.test(r.error || ''), r);
  r = await look(2025); check('no year before Frixion', r.status === 404 && /started in 2026/.test(r.error), r); for (const y of ['x', -1, 1e300, {}, [2026, 1], true]) { r = await look(y); check('a year that is none: ' + JSON.stringify(y), r.status === 404, r); }
  check('nothing kept so far, and the pass does not ask for it', !(await doc(path)) && (await season('Ann')).recap === 0);
  at(ET(2026, 12, 31, 9)); r = await look(2026); check('open on December 31', r.status === 200 && r.year === 2026 && r.messages === 100 && r.minutes === 300 && r.chess.games === 4 && !r.over && !r.early && r.days === 42 && !('sum' in r), r);
  await stats(130, 400); at(ET(2027, 1, 2, 9)); check('the page is told that 2026 is over', (await season('Ann')).recap === 2026);
  r = await look(2026, { keep: true }); let d = await doc(path); check('counted once for good, without a word about the numbers', r.ok && !('messages' in r) && d.years['2026'].final === true && d.years['2026'].n.messages === 130, [r, d]);
  await stats(500, 1000, { chess: { games: 9, wins: 3, pts: 10 } }); r = await look(2026); check('what comes after it stays out', r.messages === 130 && r.minutes === 400 && r.chess.games === 4 && r.over, r);
  r = await look(2027); check('the running year is not out', r.status === 404, r); const nw = await call('recap', { token: tokenOf('Newt'), year: 2026 }); check('nobody who joined later has one', nw.status === 404 && /weren't on Frixion in 2026/.test(nw.error), nw);
  at(ET(2027, 12, 31, 9)); r = await look(2027); check('2027 is only what 2027 added', r.year === 2027 && r.minutes === 600 && r.chess.games === 5 && r.chess.wins === 2 && r.reactions === 0 && r.days === 365, r);
  at(ET(2028, 1, 1, 1)); await look(2027, { keep: true }); await stats(900, 2000); r = await look(2027); const o = await look(2026); check('both years stay open, each with its own numbers', r.minutes === 600 && o.minutes === 400 && o.messages === 130 && Object.keys((await doc(path)).years).join() === '2026,2027', [r, o]);
  r = await look(undefined); check('without a year: the newest one that is out', r.year === 2027, r);
  at(ET(2030, 2, 1)); r = await look(2028); check('a year nobody counted in time has no made-up numbers', r.status === 200 && r.year === 2028 && !r.minutes && !r.chess && r.days === 366, r);
  // what was kept before there was more than one year
  await put(path, { auth: uidOf(name), year: 2026, at: ET(2027, 1, 1, 3), tz: 'America/New_York', final: true, talkFinal: true, n: { messages: 77, minutes: 60, since, days: 42 }, talk: { total: 5, months: [], hours: [] } });
  r = await look(2026); check('an older kept one still opens', r.messages === 77 && r.minutes === 60, r); r = await call('recap', { token: 'nobody', year: 2026 }); check('not without signing in', r.status === 401 || r.status === 403, r);
  at(ET(2026, 12, 21, 12));
}
// ----------------------------------------------------------------
section('Orbs from games: a page that never got its answer sends the same Orbs again');
{
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf('Rex'), { username: 'Rex' }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', ['Rex', { username: 'Rex', authUid: uidOf('Rex'), orbs: 1000 }]);
  const token = tokenOf('Rex'), id = 'a1b2c3d4-lost-answer', send = (n, more) => call('earn', { token, n, ...more });
  const a = await send(7, { id }), b = await send(7, { id });
  await send(1);   // (a page from before the update sends no id)
  const c = await send(7, { id }), d = await send(7, { id: id + '2' }), bad = await send(2, { id: { x: 1 } });
  check('added once, however often it\'s sent', a.added === 7 && b.added === 7 && c.added === 7 && d.added === 7 && bad.added === 2 && await orbs('Rex') === 1017 && (await doc('orbDays/Rex')).got === 17, { a, b, c, d, bad, orbs: await orbs('Rex') });
  const day = await doc('orbDays/Rex');
  await put('orbDays/Rex', { ...day, day: '2020-01-01' });
  const e = await send(7, { id }), f = await send(3, { id: id + '3' });
  check('also over midnight, and the new day counts from 0', e.added === 7 && f.added === 3 && await orbs('Rex') === 1020 && (await doc('orbDays/Rex')).got === 3, { e, f });
  const over = await call('gagtrade', { token, action: 'offer', to: 'Ann', give: { seeds: { carrot: 1000 } }, want: {} });
  check('a garden trade over the limit says what the limit is', over.status === 400 && /999/.test(over.error || ''), over);
}

process.exit(summary() ? 1 : 0);
