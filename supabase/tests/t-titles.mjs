// Titles (2026-12-21): the list in script.js, which titles count as worn, buying them through the buy routes
// (functions/api/admin) and what a player can write themself, against a database of its own: PGlite with Frixion's SQL,
// with the routes called right here in this process. It opens no ports and needs no emulators.
// Run: set PGLITE (see harness.mjs), then node supabase/tests/t-titles.mjs
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeDb, as, section, check, allow, deny, summary } from './harness.mjs';
import { BUILTIN_BUNDLES } from '../../functions/_lib/frixion-bundles.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = f => fs.readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n');

// ---------------- the list (script.js) ----------------
section('The list of titles (script.js)');
const script = read('script.js');
const from = script.indexOf('const SHOP_TITLES = [];'), to = script.indexOf('// Says so when you earn one.');
check('the titles block is where this test looks for it', from > 0 && to > from, { from, to });
const LIMITED = new Map([['lim_d_ti_nutcracker', { id: 'lim_d_ti_nutcracker', cat: 'titles', name: 'Nutcracker', desc: 'x', colors: ['#b3223a', '#ffe9b0'], winter: true }],
  ['lim_d_bd_mitten', { id: 'lim_d_bd_mitten', cat: 'badges', name: 'Mitten' }]]);
const EGGS = Array.from({ length: 145 }, (_, i) => ({ id: 'e' + i }));
const T = new Function('EGGS', 'eggFoundSet', 'myProfile', 'hasCracker', 'winterItemOf', 'esc', script.slice(from, to)
  + '\nreturn { SHOP_TITLES, EARNED_TITLES, wornTitle, titleChipHTML, titleEarned };')(EGGS, new Set(), null, p => !!p && Number(p.cracker) >= EGGS.length,
  (cat, id) => { const i = typeof id === 'string' ? LIMITED.get(id) : null; return i && i.cat === cat ? i : null; }, s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));
const { SHOP_TITLES, EARNED_TITLES, wornTitle } = T, ORDER = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'];
const every = [...SHOP_TITLES, ...EARNED_TITLES], tier = s => SHOP_TITLES.filter(t => t.section === s).map(t => t.price);
check('every rarity has titles, and each one costs more than the one before', ORDER.every(s => tier(s).length > 2)
  && ORDER.slice(1).every((s, i) => Math.min(...tier(s)) > Math.max(...tier(ORDER[i]))), ORDER.map(s => [s, Math.min(...tier(s)), Math.max(...tier(s))]));
check('common ones cost a few hundred Orbs and the rarest millions', Math.max(...tier('Common')) < 1000 && Math.min(...tier('Mythic')) >= 1000000);
check('ids and names are only used once, and bought and earned ids can\'t be mixed up', new Set(every.map(t => t.id)).size === every.length && new Set(every.map(t => t.name.toLowerCase())).size === every.length
  && SHOP_TITLES.every(t => /^ttl_[a-z]+$/.test(t.id)) && EARNED_TITLES.every(t => /^ttl_e_[a-z]+$/.test(t.id)), every.length);
check('none of them reads like a staff rank or a bot', every.every(t => !/owner|admin|mod(erator)?$|staff|frixion|official|verified|premium|^app$|bot|support/i.test(t.name)));
check('each built-in bundle has its own title, which says which bundle it\'s in and has its look in style.css', (css => BUILTIN_BUNDLES.every(b => {
  const t = b.items.filter(k => k.startsWith('titles:')).map(k => SHOP_TITLES.find(x => 'titles:' + x.id === k));
  return t.length === 1 && t[0] && t[0].section === 'Bundles' && t[0].desc === `Part of the ${b.name}.` && css.includes(`.tt-${t[0].look} {`) && T.titleChipHTML(t[0]).includes(`tt-set tt-${t[0].look}"`);
}) && SHOP_TITLES.filter(t => t.section === 'Bundles').length === BUILTIN_BUNDLES.length)(read('style.css')));
check('every one has colors for its rarity in style.css', (css => ['common', 'uncommon', 'rare', 'epic', 'legendary'].every(k => css.includes('.tt-' + k) || k === 'common') && css.includes('.title-chip'))(read('style.css')));

section('Which title someone is wearing (wornTitle)');
check('a bought one you own', wornTitle({ equippedTitle: 'ttl_ninja', ownedBadges: ['ttl_ninja'] }).name === 'Ninja');
check('a bought one you don\'t own shows nothing', wornTitle({ equippedTitle: 'ttl_theone', ownedBadges: ['ttl_ninja'] }) === null && wornTitle({ equippedTitle: 'ttl_theone' }) === null);
check('a pass\'s one only if you own it', wornTitle({ equippedTitle: 'lim_d_ti_nutcracker', ownedBadges: ['lim_d_ti_nutcracker'] }).name === 'Nutcracker' && wornTitle({ equippedTitle: 'lim_d_ti_nutcracker', ownedBadges: [] }) === null);
check('something else you own isn\'t a title', wornTitle({ equippedTitle: 'lim_d_bd_mitten', ownedBadges: ['lim_d_bd_mitten'] }) === null && wornTitle({ equippedTitle: 'star', ownedBadges: ['star'] }) === null);
check('made-up values show nothing', ['Owner', '<b>x</b>', '__proto__', 'constructor', 7, true, {}, ['ttl_ninja'], null, ''].every(v => wornTitle({ equippedTitle: v, ownedBadges: [v, 'ttl_ninja'] }) === null) && wornTitle(null) === null);
check('earned ones by the numbers, also when the id was put in the owned list', wornTitle({ equippedTitle: 'ttl_e_checkmate', chess: { wins: 10 } }).name === 'Checkmate'
  && wornTitle({ equippedTitle: 'ttl_e_checkmate', chess: { wins: 9 }, ownedBadges: ['ttl_e_checkmate'] }) === null && wornTitle({ equippedTitle: 'ttl_e_checkmate' }) === null);
check('hours of games: 25, 100 and 500', [['dedicated', 25], ['veteran', 100], ['unstoppable', 500]].every(([id, h]) => wornTitle({ equippedTitle: 'ttl_e_' + id, stats: { gameMinutes: h * 60 } }) && !wornTitle({ equippedTitle: 'ttl_e_' + id, stats: { gameMinutes: h * 60 - 1 } })));
check('Cracker needs every egg there is now, so adding eggs takes it off', wornTitle({ equippedTitle: 'ttl_e_cracker', cracker: 145 }).name === 'Cracker' && wornTitle({ equippedTitle: 'ttl_e_cracker', cracker: 143 }) === null && wornTitle({ equippedTitle: 'ttl_e_cracker', cracker: true }) === null);
check('bots wear none', wornTitle({ bot: true, equippedTitle: 'ttl_ninja', ownedBadges: ['ttl_ninja'] }) === null);
check('the tag itself: escaped, one element (plus the picture, for a bundle\'s)', every.every(t => (t.look ? /^<span class="title-chip [^"]+"[^>]*>[^<]+<span class="tt-art" aria-hidden="true"><\/span><\/span>$/ : /^<span class="title-chip [^"]+"[^>]*>[^<]+<\/span>$/).test(T.titleChipHTML(t))) && T.titleChipHTML(null) === '');

// ---------------- buying ----------------
section('Buying titles (functions/api/admin)');
const db = await makeDb();
const SB = 'http://supabase.test';
let chain = Promise.resolve();
const locked = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const statusFor = code => (code === '42501' ? 403 : code === '23505' || code === '23503' ? 409 : code === 'P0001' ? 400 : /^(P0|XX)/.test(code) ? 500 : 400);
async function rpcHere(name, args) {
  const keys = Object.keys(args || {});
  const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})::text as r`;
  const params = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  return locked(async () => {
    await db.exec('begin');
    try {
      await db.exec('set local role service_role');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: 'service_role' })]);
      const r = await db.query(sql, params);
      await db.exec('commit');
      return { status: 200, text: r.rows[0].r == null ? 'null' : r.rows[0].r };
    } catch (e) {
      await db.exec('rollback').catch(() => {});
      return { status: statusFor(e.code || 'XX000'), text: JSON.stringify({ code: e.code || 'XX000', message: e.message }) };
    }
  });
}
globalThis.fetch = async (url, init) => {
  const u = String(url), pre = SB + '/rest/v1/rpc/';
  if (!u.startsWith(pre)) throw new Error('this test has no network: ' + u);
  const out = await rpcHere(u.slice(pre.length), init && init.body ? JSON.parse(init.body) : {});
  return new Response(out.text, { status: out.status, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await rpcHere(name, args); const j = JSON.parse(r.text); if (r.status !== 200) throw new Error(name + ': ' + r.text); return j; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const doc = async path => { const g = await rpc('fx_get', { path }); return g.exists ? g.data : null; };
const { onRequest } = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-key', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1' };
async function call(route, body) {
  const res = await onRequest({ request: new Request('https://frixion.test/api/admin/' + route, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }), env: ENV, params: { path: route.split('/') } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const t = Math.floor(Date.now() / 1000); return `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: 'uid-' + name.toLowerCase(), n: name, iat: t, exp: t + 3600 })}.x`; };
async function person(name, extra = {}) {   // (Instant Orders: no delivery to wait for)
  await put(`users/${name}`, { username: name, authUid: 'uid-' + name.toLowerCase(), avatarColor: '#5865f2', theme: 'dark', op: false, orbs: 50000, friends: [], banned: false, createdAt: { $t: Date.now() - 864e6 }, delivery: { upgrades: { instant: true } }, ...extra });
  await put(`accounts/uid-${name.toLowerCase()}`, { username: name, at: Date.now() });
  const tok = tokenOf(name), s = await call('bank', { token: tok, action: 'summary' }), main = s.cards && s.cards.find(c => c.isMain);
  if (main) await call('bank', { token: tok, action: 'set_default_method', cardId: main.id });
  return tok;
}
await put('shopPrices/builtin', { v: '9.9.9', p: { titles: Object.fromEntries(SHOP_TITLES.map(t => [t.id, t.price])), badges: { star: 100 } } });

const ann = await person('Ann', { ownedBadges: ['star'], equippedBadges: ['star'] });
let x = await call('buy', { token: ann, cat: 'titles', id: 'ttl_ninja' }), p = await doc('users/Ann');
check('a title costs its price (25,000 and 1% tax) and is yours', x.ok && x.price === 25000 && p.ownedBadges.join() === 'star,ttl_ninja' && p.orbs === 50000 - 25250, { x, p: p.ownedBadges });
check('...nothing gets equipped, and the badges on show stay as they were', p.equippedTitle == null && p.equippedBadges.join() === 'star', p);
x = await call('buy', { token: ann, cat: 'titles', id: 'ttl_ninja' });
check('not twice', x.status === 409, x);
x = await call('buy', { token: ann, cat: 'titles', id: 'ttl_theone' }); p = await doc('users/Ann');
check('without the Orbs for it you don\'t get it', x.status >= 400 && !p.ownedBadges.includes('ttl_theone') && p.orbs === 24750, x);
for (const [cat, id, why] of [['titles', 'ttl_e_checkmate', 'an earned title'], ['titles', 'ttl_e_cracker', 'the Cracker title'], ['titles', 'lim_d_ti_nutcracker', 'a pass\'s title'], ['titles', 'lim_j_ti_unfrozen', 'the next pass\'s title'],
  ['badges', 'ttl_rookie', 'a title sold as a badge'], ['titles', 'star', 'a badge sold as a title'], ['titles', 'ttl_nope', 'one that doesn\'t exist'], ['titles', '__proto__', 'a made-up id']]) {
  x = await call('buy', { token: ann, cat, id });
  check(`can't be bought: ${why}`, x.status === 404, x);
}
const bea = await person('Bea', { favorites: ['titles:ttl_rookie'] });
x = await call('giftshop', { token: ann, to: 'Bea', cat: 'titles', id: 'ttl_rookie' }); p = await doc('users/Bea');
check('a title on someone\'s wishlist can be bought for them', x.ok && p.ownedBadges.join() === 'ttl_rookie' && (await doc('users/Ann')).buffs.given === 250, x);
const rich = await person('Rich', { orbs: 100000000 });
x = await call('buyshop', { token: rich }); p = await doc('users/Rich');
check('Buy Entire Shop buys the titles that are for sale, and no earned ones', x.ok && SHOP_TITLES.every(t => p.ownedBadges.includes(t.id)) && !p.ownedBadges.some(id => /^(ttl_e_|lim_(?!m_))/.test(id))   // (lim_m_: the Main Hall's, always for sale)
 , x.error || x.count);

section('What players can write themselves');
const mine = (name, patch) => as(db, name, `update public.users set data = data || $1::jsonb where id = $2`, [JSON.stringify(patch), name]);
await allow('wearing a title', mine('Bea', { equippedTitle: 'ttl_rookie' }));
await deny('giving yourself a title', mine('Bea', { ownedBadges: ['ttl_rookie', 'ttl_theone'] }));
await deny('giving yourself chess wins', mine('Bea', { chess: { wins: 100, games: 100, losses: 0, draws: 0, pts: 900 } }));
await deny('giving yourself gifts given', mine('Bea', { buffs: { given: 1000000, gifts: 9 } }));
await deny('giving yourself Casino bets', mine('Bea', { casino: { wagered: 10000000 } }));
await deny('giving yourself every easter egg', mine('Bea', { cracker: 145 }));
await deny('giving yourself 500 hours of games', mine('Bea', { stats: { gameMinutes: 30000 } }));
await deny('putting a title on someone else', as(db, 'Bea', `update public.users set data = data || '{"equippedTitle":"ttl_ninja"}'::jsonb where id = 'Ann'`));
p = await doc('users/Bea');
check('...and none of it stuck', p.equippedTitle === 'ttl_rookie' && p.ownedBadges.join() === 'ttl_rookie' && !p.chess && !(p.stats && p.stats.gameMinutes) && !p.cracker, p);

process.exit(summary() ? 1 : 0);
