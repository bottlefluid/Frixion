// Avatars (2026-12-22): supabase/sql/024_avatar.sql (what someone may wear, save and own, the items staff make, the first
// run and a second one) and buying avatar items through the server's routes (functions/api/admin), cheating included.
// Against a database of its own: PGlite with Frixion's SQL, first without 024, with the routes called right here in this
// process. It opens no ports and needs no emulators.
// Run: set PGLITE (see harness.mjs), then node supabase/tests/t-avatar.mjs
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeDb, as, section, check, allow, deny, sees, summary, SQL_DIR, uidOf } from './harness.mjs';
import { BUNDLE_OWNED } from '../../functions/_lib/frixion-bundles.js';
import { countersOf } from '../../functions/_lib/frixion-season.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = f => fs.readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n');
const SQL = '024_avatar.sql', sql024 = fs.readFileSync(`${SQL_DIR}/${SQL}`, 'utf8');
const GROUPS = 'head face hair shirt pants tshirt hat facewear neck shoulder front back waist idle walk run jump fall climb swim emote'.split(' ');
const FACE = 'av_shadowedface', same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------- the built-in items ----------------
section('The items built into Frixion');
const server = read('functions/api/admin/[[path]].js');
const AVATAR_ITEMS = new Function('return ' + /const AVATAR_ITEMS = (\{[^}]*\});/.exec(server)[1])();
check('the server knows the price of Shadowed Face, and every built-in id starts with av_', AVATAR_ITEMS[FACE] === 7500 && Object.keys(AVATAR_ITEMS).every(id => /^av_[a-z0-9_]+$/.test(id)), AVATAR_ITEMS);
if (fs.existsSync(ROOT + 'games/avatar/items.js')) {
  const { ITEMS, GROUPS: pageGroups, MAX_WEAR, MAX_EMOTES, MAX_SAVES } = await import(pathToFileURL(ROOT + 'games/avatar/items.js').href);
  const off = Object.entries(AVATAR_ITEMS).filter(([id, price]) => !ITEMS.some(i => i.id === id && i.price === price));
  check('...each with the price it has in games/avatar/items.js', !off.length, off);
  check('...which has the same groups as the database, and limits it takes', same(Object.keys(pageGroups).sort(), [...GROUPS].sort()) && MAX_WEAR <= 24 && MAX_EMOTES <= 10 && MAX_SAVES <= 20, Object.keys(pageGroups));
} else console.log('  (not checked: games/avatar/items.js isn\'t there yet)');
check('a bundle can hold avatar items, in the page\'s copy of the rules too', BUNDLE_OWNED.avatar === 'ownedAvatar' && /const BUNDLE_OWNED = \{[^}]*\bavatar: 'ownedAvatar'/.test(read('script.js')));

// ---------------- the server, on this test's own database ----------------
const db = await makeDb(fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f) && f < SQL).sort());
const SB = 'http://supabase.test';
let chain = Promise.resolve();
const locked = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const statusFor = code => (code === '42501' ? 403 : code === '23505' || code === '23503' ? 409 : code === 'P0001' ? 400 : /^(P0|XX)/.test(code) ? 500 : 400);
async function rpcHere(name, args) {
  const keys = Object.keys(args || {});
  const params = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  const r = await locked(() => as(db, 'server', `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})::text as r`, params));
  return r.ok ? { status: 200, text: r.rows[0].r == null ? 'null' : r.rows[0].r } : { status: statusFor(r.code || 'XX000'), text: JSON.stringify({ code: r.code || 'XX000', message: r.error }) };
}
globalThis.fetch = async (url, init) => {
  const u = String(url), pre = SB + '/rest/v1/rpc/';
  if (!u.startsWith(pre)) throw new Error('this test has no network: ' + u);
  const out = await rpcHere(u.slice(pre.length), init && init.body ? JSON.parse(init.body) : {});
  return new Response(out.text, { status: out.status, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await rpcHere(name, args); if (r.status !== 200) throw new Error(name + ': ' + r.text); return JSON.parse(r.text); };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = (path, data) => rpc('fx_commit', { writes: [{ path, update: data }] });
const doc = async path => { const g = await rpc('fx_get', { path }); return g.exists ? g.data : null; };
const { onRequest } = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-key', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1' };
async function call(route, body) {
  const res = await onRequest({ request: new Request('https://frixion.test/api/admin/' + route, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }), env: ENV, params: { path: route.split('/') } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const t = Math.floor(Date.now() / 1000); return `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: t, exp: t + 3600 })}.x`; };
async function person(name, extra = {}) {   // (Instant Orders: no delivery to wait for)
  await put(`users/${name}`, { username: name, authUid: uidOf(name), avatarColor: '#5865f2', theme: 'dark', op: false, orbs: 50000, friends: [], banned: false, createdAt: { $t: Date.now() - 864e6 }, delivery: { upgrades: { instant: true } }, ...extra });
  await put(`accounts/${uidOf(name)}`, { username: name, at: Date.now() });
  const tok = tokenOf(name), s = await call('bank', { token: tok, action: 'summary' }), main = s.cards && s.cards.find(c => c.isMain);
  if (main) await call('bank', { token: tok, action: 'set_default_method', cardId: main.id });
  return tok;
}
const fee = n => (n > 0 ? Math.max(1, Math.ceil(n / 100)) : 0);   // (Frixion Bank's main card: 1% Shop tax)

// What a page can send, as someone: their own profile's fields (null deletes one), or any write.
const commit = (who, ...writes) => as(db, who, 'select public.fx_commit($1::jsonb) as r', [JSON.stringify(writes)]);
const edit = (who, whose, fields) => commit(who, { path: 'users/' + whose, update: Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null)),
  transforms: Object.entries(fields).filter(([, v]) => v === null).map(([field]) => ({ field, delete: true })) });
const mine = (name, fields) => edit(name, name, fields);
const item = (extra = {}) => ({ name: 'Test Hat', desc: 'A hat.', price: 300, group: 'hat', createdBy: 'Adm', parts: [{ shape: 'box', size: [1, 0.5, 1], color: '#112233' }], ...extra });

await put('shopPrices/builtin', { v: '9.9.9', p: { themes: { plain: 200 }, nameplates: { wave: 100 } } });
await put('config/shopBundles', { looks: { name: 'Looks', items: ['themes:plain', 'avatar:' + FACE, 'avatar:hat1'], pct: 10 } });

// ---------------- before 024 ----------------
section('Before 024_avatar.sql has been run');
const amy = await person('Amy', { favorites: ['avatar:' + FACE] });
const ben = await person('Ben', { delivery: {} });   // (his purchases come by delivery)
const rich = await person('Rich', { orbs: 100000000 });
const people = async () => JSON.stringify((await db.query('select id, data from public.users order by id')).rows);
let before = await people(), x, p;
const NOT_YET = r => r.status === 503 && r.error === 'Avatar items aren\'t for sale yet. Nothing was charged.';
for (const [label, route, tok, body] of [
  ['Shadowed Face', 'buy', amy, { cat: 'avatar', id: FACE }], ['...by delivery', 'buy', ben, { cat: 'avatar', id: FACE }], ['a staff-made one', 'buy', amy, { cat: 'avatar', id: 'hat1' }],
  ['Buy All', 'buyall', amy, { cat: 'avatar', ids: [FACE, 'hat1'] }], ['a gift', 'giftshop', ben, { to: 'Amy', cat: 'avatar', id: FACE }],
  ['a bundle with one in it', 'buy', amy, { bundle: 'looks', price: 1e6 }]]) {
  x = await call(route, { token: tok, ...body });
  check(`not sold, and it says why: ${label}`, NOT_YET(x), x);
}
check('...and nobody\'s profile changed: nothing charged, nothing given', await people() === before);
x = await call('buyshop', { token: rich }); p = await doc('users/Rich');
check('Buy Entire Shop still sells the rest of the Shop', x.ok && x.count > 4000 && p.ownedThemes.includes('plain') && !p.ownedAvatar, { status: x.status, error: x.error, count: x.count });
x = await call('buy', { token: amy, cat: 'themes', id: 'plain' });
check('...and so does buying something else', x.ok && x.price === 200, x);
const dealsOf = async tok => { const h = await call('holiday', { token: tok, action: 'status' }); return ['daily', 'weekly', 'winter'].map(k => (Array.isArray(h[k]) ? h[k] : []).map(i => `${i.cat}:${i.id || i.item}`)); };
const dealsBefore = await dealsOf(amy);

// ---------------- the first run ----------------
section('The first run');
await person('Cheat', { ownedThemes: ['plain'] });
await person('Saver', { avatarSaves: [{ name: 'Red', avatar: { colors: { head: '#ff0000' }, wear: ['hat1'] } }] });
await allow('(before it, anyone can write an item onto their own profile)', mine('Cheat', { ownedAvatar: [FACE], avatarSaves: [{ name: 'x', avatar: {}, more: 1 }], bio: 'hi',
  avatar: { colors: { head: '#aabbcc' }, wear: [FACE], moves: { walk: 'w' }, emotes: ['e'], more: 1 } }));
await person('Mess'); await mine('Mess', { avatar: { colors: { head: 'url(//x.com)' }, wear: [FACE] } });
await person('Text'); await mine('Text', { avatar: 'colors', ownedAvatar: 'all' });
const others = async () => JSON.stringify((await db.query('select id, data, updated_at from public.users where id in (\'Amy\', \'Ben\', \'Rich\') order by id')).rows);
before = await others();
let ran = await db.exec(sql024).then(() => null, e => e.message);
check('it runs on a database that has everything up to 023', ran === null, ran);
p = await doc('users/Cheat');
check('items written by hand are gone, with what was worn and a saved list that isn\'t right', !('ownedAvatar' in p) && !('avatarSaves' in p) && same(p.avatar, { colors: { head: '#aabbcc' } }), p);
check('...saved avatars that are right stay', (l => l.length === 1 && l[0].name === 'Red' && l[0].avatar.colors.head === '#ff0000' && same(l[0].avatar.wear, ['hat1']))((await doc('users/Saver')).avatarSaves), await doc('users/Saver'));
check('...their own colors and everything else stay', p.bio === 'hi' && same(p.ownedThemes, ['plain']) && p.orbs === 50000, p);
check('an avatar that isn\'t a real one goes altogether', !('avatar' in await doc('users/Mess')) && !('avatar' in await doc('users/Text')) && !('ownedAvatar' in await doc('users/Text')));
check('profiles with none of that aren\'t touched', await others() === before);
check('its table gets live updates', (await db.query('select tablename from pg_publication_tables where pubname = \'supabase_realtime\'')).rows.some(r => r.tablename === 'shop_avatar'));

// ---------------- items ----------------
section('Making items: staff only');
await person('Adm', { op: true }); await person('Cow', { coowner: true }); await person('Own', { owner: true });
const make = (who, id, data) => commit(who, { path: 'shopAvatar/' + id, create: data });
const code = async (label, r, want, words) => { r = await r; check(label, !r.ok && r.code === want && (!words || r.error === words), r); };
await allow('an Admin makes one', make('Adm', 'hat1', item()));
await allow('...a Co-Owner', make('Cow', 'hat2', item({ name: 'Crown', price: 0, createdBy: 'Cow' })));
await allow('...and the Owner', make('Own', 'walk1', item({ name: 'March', group: 'walk', price: 1000000000, createdBy: 'Own', desc: null, move: { len: 1, loop: true, keys: [{ t: 0, pose: { armL: [30, 0, 0] } }] } })));
await code('someone who isn\'t staff can\'t', make('Amy', 'hat3', item({ createdBy: 'Amy' })), '42501', 'permission denied');
await code('...and isn\'t told what\'s wrong with it either', make('Amy', 'hat3', { price: -1 }), '42501', 'permission denied');
await deny('...nor past the page, in the table itself', as(db, 'Amy', 'insert into public.shop_avatar (id, data) values (\'hat3\', $1)', [JSON.stringify(item())]));
await deny('signed out: no', as(db, null, 'insert into public.shop_avatar (id, data) values (\'hat3\', $1)', [JSON.stringify(item())]));
await deny('making one cheaper (or free) without being staff', commit('Amy', { path: 'shopAvatar/hat1', update: { price: 0 } }));
await deny('...or deleting one', commit('Amy', { path: 'shopAvatar/hat1', delete: true }));
await allow('any staff can change one', commit('Cow', { path: 'shopAvatar/hat1', update: { price: 350 } }));
await allow('...and back', commit('Adm', { path: 'shopAvatar/hat1', update: { price: 300 } }));
await deny('a change has to leave it right too', commit('Adm', { path: 'shopAvatar/hat1', update: { price: -5 } }));
await sees('anyone signed in reads them', as(db, 'Amy', 'select id from public.shop_avatar'), 3);
await sees('signed out: nobody', as(db, null, 'select id from public.shop_avatar').then(r => (r.ok ? r : { ok: true, rows: [] })), 0);
await sees('...nor with a sign-in that isn\'t Frixion\'s own', as(db, { supabase: 'Adm' }, 'select id from public.shop_avatar'), 0);
await deny('...and that one makes nothing', as(db, { supabase: 'Adm' }, 'insert into public.shop_avatar (id, data) values (\'hat3\', $1)', [JSON.stringify(item())]));
x = await as(db, 'Amy', 'select public.fx_get(\'shopAvatar/nope\') as r');
check('asking for one that isn\'t there says so', x.ok && x.rows[0].r.exists === false, x);

section('Making items: what the database refuses');
const NAME = 'The name has to be 1 to 80 characters.', DESC = 'The description can be up to 400 characters.', PRICE = 'The price has to be a whole number from 0 to 1,000,000,000.',
  GROUP = 'Pick a group for the item.', BIG = 'This item is too big. The limit is 40,000 characters.', FILES = 'Files in an item have to be uploaded to Frixion.', ID = 'That item id can\'t be used.';
const without = k => { const i = item(); delete i[k]; return i; };
for (const [label, data, words] of [
  ['no name', without('name'), NAME], ['an empty name', item({ name: '' }), NAME], ['a name of 81 characters', item({ name: 'n'.repeat(81) }), NAME], ['a name that isn\'t text', item({ name: 7 }), NAME],
  ['a description of 401 characters', item({ desc: 'd'.repeat(401) }), DESC], ['a description that isn\'t text', item({ desc: ['x'] }), DESC],
  ['no price', without('price'), PRICE], ['a price below 0', item({ price: -1 }), PRICE], ['half an Orb', item({ price: 1.5 }), PRICE], ['a price over a billion', item({ price: 1000000001 }), PRICE], ['a price in quotes', item({ price: '300' }), PRICE],
  ['no group', without('group'), GROUP], ['a group that doesn\'t exist', item({ group: 'makeup' }), GROUP], ['a list of groups', item({ group: ['hat'] }), GROUP]]) await code(label, make('Adm', 'bad', data), '22023', words);
let ok = 0;
const MOVES = ['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim', 'emote'], POSE = { t: 0, pose: { head: [10, 0, 0] } };
for (const group of GROUPS) if ((await make('Adm', 'g_' + group, item({ group, name: 'n'.repeat(80), desc: 'd'.repeat(400), ...(MOVES.includes(group) ? { move: { len: 1, keys: [POSE] } } : {}) }))).ok) ok++;
check('every group works, with the longest name and description', ok === GROUPS.length, ok);
await commit('Adm', ...GROUPS.map(g => ({ path: 'shopAvatar/g_' + g, delete: true })));
for (const [label, move, words] of [['no move at all', undefined, 'An animation needs at least one pose.'], ['...none in it', { len: 1 }, 'An animation needs at least one pose.'], ['...a map of poses', { keys: { a: POSE } }, 'An animation needs at least one pose.'],
  ['...an empty list', { keys: [] }, 'An animation has 1 to 40 poses.'], ['...41 poses', { keys: Array(41).fill(POSE) }, 'An animation has 1 to 40 poses.']]) for (const group of ['walk', 'emote']) await code(`${group}: ${label}`, make('Adm', 'bad', item({ group, move })), '22023', words);
for (const disabled of ['yes', 1, 0, {}]) await code(`for sale or not has to be yes or no: ${JSON.stringify(disabled)}`, make('Adm', 'bad', item({ disabled })), '22023', 'An item is either for sale or not.');
await allow('...true, false and null are fine', commit('Adm', { path: 'shopAvatar/dis1', create: item({ disabled: true }) }, { path: 'shopAvatar/dis2', create: item({ disabled: false }) }, { path: 'shopAvatar/dis3', create: item({ disabled: null }) }));
await commit('Adm', ...[1, 2, 3].map(n => ({ path: 'shopAvatar/dis' + n, delete: true })));
// (the size is counted the way the page counts it: many small numbers, where Postgres's own text is a third longer)
const sized = n => { const i = item({ keys: Array.from({ length: 15000 }, (_, k) => k % 10), pad: '' }); i.pad = 'x'.repeat(n - JSON.stringify(i).length); return i; };
check('(the test item is exactly 40,000 characters)', JSON.stringify(sized(40000)).length === 40000);
await allow('40,000 characters fit', make('Adm', 'big', sized(40000)));
await commit('Adm', { path: 'shopAvatar/big', delete: true });
await code('40,001 don\'t', make('Adm', 'big', sized(40001)), '22023', BIG);
await code('...nor does a huge one', make('Adm', 'big', item({ mesh: 'x'.repeat(3000000) })), '22023', BIG);
const CLOUD = 'https://res.cloudinary.com/a97nqv9w/';
for (const url of ['https://evil.com/hat.glb', 'http://res.cloudinary.com/a97nqv9w/x.png', '//evil.com/x.png', 'data:image/png;base64,AAAA', 'javascript:alert(1)', 'blob:x', 'https://res.cloudinary.com/other/x.png',
  'https://res.cloudinary.com.evil.com/a97nqv9w/x.png', ' ' + CLOUD + 'x.png', CLOUD + '../other/x.png', CLOUD + '%2E%2e/other/x.png', CLOUD + 'x.png', CLOUD + 'image/fetch/https://evil.com/x.png', CLOUD + 'image/fetch/evil.com/x.png', CLOUD + 'image/upload/l_fetch:aHR0cHM6/x.png', CLOUD + 'image/youtube/x.jpg',
  CLOUD + 'image/upload/x.png"><b>', CLOUD + 'image/upload/a b.png', CLOUD + 'image/upload/%2e%2e/%2e%2e/%2e%2e/other/image/upload/x.png', CLOUD + 'image/upload/../../../other/x.png', CLOUD + 'x\\..\\y', '/\\evil.com/x.png', '\\\\evil.com/x.png', '/\t/evil.com/x.png', '/\n/evil.com']) {
  await code(`an address that isn't Frixion's: ${JSON.stringify(url)}`, make('Adm', 'bad', item({ model: url })), '22023', FILES);
}
await code('...also deep inside it', make('Adm', 'bad', item({ parts: [{ look: { layers: [{ picture: 'https://evil.com/x.png' }] } }] })), '22023', FILES);
await allow('a file on Frixion\'s Cloudinary is fine, and so are a colon in the name and description', make('Adm', 'glb1', item({ name: 'Hat: the return', desc: 'See https://example.com', section: 'New: hats',
  model: CLOUD + 'raw/upload/v1734890000/uploads/AbC_1/1734890000000/my-hat_2.glb', parts: [{ picture: CLOUD + 'image/upload/c_fill,w_200/v1/x.png', color: '#aabbcc', at: [0, 1.5, -2] }] })));
await allow('an animation, with the time it was made (the database\'s own)', commit('Adm', { path: 'shopAvatar/walk2', transforms: [{ field: 'createdAt', serverTime: true }],
  create: { name: 'Slow March', price: 400, group: 'walk', createdBy: 'Adm', move: { len: 1.2, loop: true, keys: [{ t: 0, pose: { armL: [30, 0, 0], legR: [-12.5, 0, 0] } }, { t: 0.6, e: 1, pose: { root: [0, 0, 0, 0, 0.1, 0] } }] } } }));
check('...which is a real time there', Math.abs((await doc('shopAvatar/walk2')).createdAt.$t - Date.now()) < 60000);
await commit('Adm', { path: 'shopAvatar/walk2', delete: true });
for (const id of [FACE, 'av_new', 'dance', 'wave', '__x', 'a b', 'x'.repeat(101)]) await code(`the id ${JSON.stringify(id.slice(0, 20))}: not for staff-made items`, make('Adm', id, item()), '22023', ID);

// ---------------- what someone may wear ----------------
section('Your own avatar');
const long = Array.from({ length: 40 }, (_, i) => ('long' + i + '_').padEnd(100, 'x'));   // (ids of 100 characters, the longest there are)
await upd('users/Amy', { ownedAvatar: [FACE, 'hat1', 'walk1', ...long] });
await upd('users/Ben', { ownedAvatar: ['hat1'] });
const FULL = { colors: { head: '#ffffff', torso: '#0a0b0c', armL: '#AABBCC', armR: '#AABBCC', legL: '#123456', legR: '#123456' }, wear: [FACE, 'hat1'], moves: { walk: 'walk1' }, emotes: ['hat1'] };
await allow('colors, items, moves and emotes together', mine('Amy', { avatar: FULL }));
await allow('nothing in it', mine('Amy', { avatar: {} }));
await allow('...or four empty parts', mine('Amy', { avatar: { colors: {}, wear: [], moves: {}, emotes: [] } }));
await allow('24 items', mine('Amy', { avatar: { wear: long.slice(0, 24) } }));
await allow('every move and 10 emotes', mine('Amy', { avatar: { moves: Object.fromEntries(['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim'].map((m, i) => [m, long[i]])), emotes: long.slice(0, 10) } }));
await allow('Dance and Wave are everyone\'s, wherever they are in the ring', mine('Cheat', { avatar: { emotes: ['wave', 'dance'] } }));
await allow('...also between your own', mine('Amy', { avatar: { emotes: ['dance', 'hat1', 'wave', ...long.slice(0, 7)] } }));
for (const [label, avatar] of [
  ['an item you don\'t own', { wear: ['hat2'] }], ['...as a move', { moves: { walk: 'hat2' } }], ['...as an emote', { emotes: ['hat2'] }], ['one that doesn\'t exist', { wear: ['nope'] }],
  ['25 items', { wear: long.slice(0, 25) }], ['the same item twice', { wear: [FACE, FACE] }], ['11 emotes', { emotes: long.slice(0, 11) }], ['...with Dance and Wave in them', { emotes: ['dance', 'wave', ...long.slice(0, 9)] }], ['the same emote twice', { emotes: ['hat1', 'hat1'] }], ['Dance twice', { emotes: ['dance', 'dance'] }],
  ['Dance as something to wear', { wear: ['dance'] }], ['Dance as a walk', { moves: { walk: 'dance' } }],
  ['a color that isn\'t one', { colors: { head: 'red' } }], ['...with something behind it', { colors: { head: '#ffffff;x' } }], ['a color for a part there isn\'t', { colors: { tail: '#ffffff' } }], ['a move there isn\'t', { moves: { fly: 'walk1' } }],
  ['something else in it', { wear: [], size: 9 }], ['a list where the colors go', { colors: ['#ffffff'] }], ['text where the items go', { wear: FACE }], ['a list where the moves go', { moves: ['walk1'] }], ['a map where the emotes go', { emotes: { a: 'hat1' } }],
  ['null inside', { wear: null }], ['an item inside a list', { wear: [[FACE]] }], ['a number for an item', { wear: [5] }], ['text', 'x'], ['a list', []],
  ['more than 4,000 characters, all of it owned', { colors: FULL.colors, wear: long.slice(0, 24), emotes: long.slice(24, 32), moves: Object.fromEntries(['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim'].map((m, i) => [m, long[32 + i]])) }]]) {
  await deny(`refused: ${label}`, mine('Amy', { avatar }));
}
await deny('giving yourself an item', mine('Ben', { ownedAvatar: ['hat1', FACE] }));
for (const [label, ownedAvatar] of [['text', FACE], ['a map', { [FACE]: true }], ['a number', 5], ['yes', true]]) await deny(`an owned list that is ${label}`, mine('Ben', { ownedAvatar }));
await deny('...while putting it on', mine('Ben', { ownedAvatar: ['hat1', FACE], avatar: { wear: [FACE] } }));
await deny('...or swapping one for another', mine('Ben', { ownedAvatar: [FACE] }));
await deny('...or as a delivery on its way', mine('Ben', { deliveries: [{ id: 'd1', cat: 'avatar', item: FACE, readyAt: 1 }] }));
await deny('writing yourself an invite to a game, which only the server does', mine('Ben', { slapIn: { from: 'Own', at: 1 } }));
{ // (024 brings its own copy of two checks from 022: everything those kept to the server has to be in it still)
  const words = (sql, fn) => { const i = sql.indexOf(`create or replace function ${fn}(`); return new Set(sql.slice(i, sql.indexOf('$$;', i)).match(/'[A-Za-z]+'/g)); }, was = read('supabase/sql/022_v487.sql'), now = sql024.replace(/\r\n/g, '\n');
  for (const fn of ['fx.self_edit', 'fx.user_create_ok']) { const a = words(was, fn), b = words(now, fn), gone = [...a].filter(x => !b.has(x)); check(`...and ${fn} still names all ${a.size} it named before`, a.size > 30 && !gone.length && b.has("'slapIn'"), gone); }
}
await deny('dressing someone else', edit('Ben', 'Amy', { avatar: { wear: ['hat1'] } }));
await deny('taking something from someone else', edit('Ben', 'Amy', { ownedAvatar: [] }));
await allow('wearing what you own', mine('Ben', { avatar: { wear: ['hat1'] } }));
await deny('letting go of an item and keeping it on, in one save', mine('Ben', { ownedAvatar: [], avatar: { colors: { head: '#ffffff' }, wear: ['hat1'] } }));
await allow('letting go of it and taking it off', mine('Ben', { ownedAvatar: [], avatar: { wear: [] } }));
await upd('users/Ben', { ownedAvatar: ['hat1'], avatar: { wear: ['hat1'] } });
await allow('just letting go of it, like any other item', mine('Ben', { ownedAvatar: [] }));
await allow('taking the whole avatar off always works', mine('Ben', { avatar: null }));
await allow('an empty list for someone who has none yet', mine('Cheat', { ownedAvatar: [] }));
p = await doc('users/Ben');
check('...and none of the refused ones stuck', same(p.ownedAvatar, []) && !('avatar' in p) && !p.deliveries, p);

section('Saved avatars');
const save = (name, avatar = {}) => ({ name, avatar });
await allow('20 of them, with items you don\'t own', mine('Amy', { avatarSaves: Array.from({ length: 20 }, (_, i) => save('Look ' + i, { colors: { head: '#ffffff' }, wear: ['hat2', 'nope'] })) }));
await allow('a name of 40 characters', mine('Amy', { avatarSaves: [save('n'.repeat(40), FULL)] }));
await allow('emptying the list', mine('Amy', { avatarSaves: [] }));
for (const [label, avatarSaves] of [['21 of them', Array.from({ length: 21 }, () => save('a'))], ['no name', [{ avatar: {} }]], ['an empty name', [save('')]], ['a name of 41 characters', [save('n'.repeat(41))]], ['a name that isn\'t text', [save(5)]],
  ['no avatar', [{ name: 'a' }]], ['an avatar that isn\'t right', [save('a', { wear: 'hat1' })]], ['...or has something else in it', [save('a', { size: 9 })]], ['something else next to it', [{ ...save('a'), note: 'x' }]], ['an id that can\'t be one', [save('a', { wear: ['<b>'] })]],
  ['a map', { a: save('a') }], ['text in the list', ['a']], ['more than 40,000 characters', Array.from({ length: 13 }, () => save('a', { wear: long.slice(0, 24), emotes: long.slice(0, 10) }))]]) await deny(`refused: ${label}`, mine('Amy', { avatarSaves }));
await allow('deleting them', mine('Amy', { avatarSaves: null }));

section('New profiles');
const signUp = (name, extra) => as(db, name, 'insert into public.users (id, data) values ($1, $2)', [name, JSON.stringify({ username: name, authUid: uidOf(name), createdAt: { $t: Date.now() }, orbs: 50, ...extra })]);
await deny('can\'t start with an item', signUp('Newa', { ownedAvatar: [FACE] }));
await deny('...an empty list of them', signUp('Newb', { ownedAvatar: [] }));
await deny('...an avatar', signUp('Newc', { avatar: { colors: { head: '#ffffff' } } }));
await deny('...or saved ones', signUp('Newd', { avatarSaves: [] }));
await deny('...or an invite', signUp('Newe', { slapIn: { from: 'Own', at: 1 } }));
await allow('without them it\'s made as before', signUp('Newe', {}));

section('Staff working on someone\'s profile');
await deny('an Admin can\'t give items (as with every other Shop item)', edit('Adm', 'Cheat', { ownedAvatar: ['hat1'] }));
await allow('a Co-Owner can', edit('Cow', 'Cheat', { ownedAvatar: ['hat1', 'hat2'] }));
await allow('...and can take one away', edit('Cow', 'Cheat', { ownedAvatar: ['hat1'] }));
await deny('...but not on the Owner', edit('Cow', 'Own', { ownedAvatar: ['hat1'] }));
await allow('the Owner can', edit('Own', 'Cow', { ownedAvatar: ['hat1'] }));
await deny('staff can\'t save a broken avatar for someone', edit('Own', 'Cheat', { avatar: { wear: 'x'.repeat(5000) } }));
await deny('...or put on what they don\'t own', edit('Own', 'Cheat', { avatar: { wear: ['hat2'] } }));
await deny('...on themselves neither', mine('Own', { avatar: { wear: ['hat1'] } }));
await allow('they can put on what that person owns', edit('Own', 'Cheat', { avatar: { wear: ['hat1'] } }));
await allow('...and an Admin\'s other tools still work', edit('Adm', 'Cheat', { mutedUntil: { $t: Date.now() + 1000 } }));

// ---------------- buying ----------------
section('Buying avatar items');
const cat = await person('Cat');
x = await call('buy', { token: cat, cat: 'avatar', id: FACE, price: 0 }); p = await doc('users/Cat');
check('Shadowed Face costs 7,500 (and 1% tax), whatever price the page sends', x.status === 200 && x.ok && x.price === 7500 && x.fee === 75 && x.totalCharged === 7575 && x.orbs === 42425 && p.orbs === 42425 && same(p.ownedAvatar, [FACE]), { x, p });
check('...and nothing is put on', !('avatar' in p));
await allow('it can be worn then', mine('Cat', { avatar: { wear: [FACE] } }));
x = await call('buy', { token: cat, cat: 'avatar', id: FACE });
check('not twice', x.status === 409 && x.error === 'You already own this.', x);
x = await call('buy', { token: cat, cat: 'avatar', id: 'hat1' }); p = await doc('users/Cat');
check('a staff-made one costs what its own document says', x.ok && x.price === 300 && same(p.ownedAvatar, [FACE, 'hat1']) && p.orbs === 42425 - 303, x);
x = await call('buy', { token: cat, cat: 'avatar', id: 'hat2' });
check('...also when that\'s nothing', x.ok && x.price === 0 && x.totalCharged === 0, x);
await commit('Adm', { path: 'shopAvatar/glb1', update: { disabled: true } });
for (const [label, c, id, status, words] of [['one that\'s switched off', 'avatar', 'glb1', 404, 'That item isn\'t for sale right now.'], ['one that doesn\'t exist', 'avatar', 'nope', 404, 'That item isn\'t for sale right now.'],
  ['a made-up id', 'avatar', '__proto__', 404, 'That item isn\'t in the Shop.'], ['an avatar item as a nameplate', 'nameplates', FACE, 404, 'That item isn\'t for sale right now.'], ['a nameplate as an avatar item', 'avatar', 'wave', 404, 'That item isn\'t for sale right now.'],
  ['a Great Shop Rush id', 'avatar', 'gsr_np_0001', 404, 'That item isn\'t for sale right now.']]) {
  x = await call('buy', { token: cat, cat: c, id });
  check(`can't be bought: ${label}`, x.status === status && x.error === words, x);
}
await upd('users/Cat', { ownedAvatar: [FACE, 'hat1', 'hat2', 'glb1'] });
await allow('whoever has one that\'s switched off keeps it, and can wear it', mine('Cat', { avatar: { wear: [FACE, 'glb1'] } }));
const poor = await person('Poor', { orbs: 7574 });
x = await call('buy', { token: poor, cat: 'avatar', id: FACE }); p = await doc('users/Poor');
check('one Orb short: declined, and nothing changes', x.status === 402 && /INSUFFICIENT FUNDS/.test(x.error) && p.orbs === 7574 && !p.ownedAvatar, x);

section('Prices can\'t be changed from a page');
for (const who of ['Cat', 'Adm']) await deny(`${who === 'Adm' ? 'an Admin' : 'a player'} can't write the built-in prices`, commit(who, { path: 'shopPrices/builtin', update: { 'p.avatar': { [FACE]: 0 } } }));
const dan = await person('Dan');
await put('shopAvatar/' + FACE, item({ name: 'Fake', price: 0 }));   // (only the server or the SQL Editor could make this one)
x = await call('buy', { token: dan, cat: 'avatar', id: FACE });
check('a staff-made item with a built-in one\'s id doesn\'t change its price', x.ok && x.price === 7500, x);
await db.query('alter table public.shop_avatar disable trigger forget_owned'); await rpc('fx_commit', { writes: [{ path: 'shopAvatar/' + FACE, delete: true }] }); await db.query('alter table public.shop_avatar enable trigger forget_owned');
await upd('shopPrices/builtin', { 'p.avatar': { [FACE]: 5000 } });
const eli = await person('Eli');
x = await call('buy', { token: eli, cat: 'avatar', id: FACE });
check('the saved price list goes first when it has the item (5,000)', x.ok && x.price === 5000, x);
await upd('shopPrices/builtin', { 'p.avatar': { [FACE]: -1 } });
x = await call('buy', { token: poor, cat: 'avatar', id: FACE });
check('...and -1 in it takes a built-in item off sale', x.status === 404, x);
await put('shopPrices/builtin', { v: '9.9.9', p: { themes: { plain: 200 }, nameplates: { wave: 100 } } });

section('Buy All, cards, discounts and gifts');
const fin = await person('Fin', { buffs: { given: 10000, got: 0, gifts: 3, gotGifts: 0, giving: { t: 2, until: Date.now() + 1e6 } } });   // (the Blessing of Giving II: 4% off)
x = await call('buyall', { token: fin, cat: 'avatar', ids: [FACE, 'hat1', 'glb1', 'nope'] }); p = await doc('users/Fin');
check('Buy All: the two that are for sale, 4% off each (7,200 + 288)', x.ok && x.total === 7488 && same(x.bought, [FACE, 'hat1']) && same(p.ownedAvatar, [FACE, 'hat1']) && p.orbs === 50000 - 7488 - fee(7488), x);
x = await call('buyall', { token: fin, cat: 'avatar', ids: [FACE, 'hat1'] });
check('...and once they\'re owned', x.status === 409 && x.error === 'You already own all of those.', x);
const gia = await person('Gia', { orbs: 9000 });
const card = (await call('bank', { token: gia, action: 'create', type: 'debit', brand: 'frixion_bank', amount: 1000 })).card;
x = await call('buy', { token: gia, cat: 'avatar', id: 'hat1', card: { number: card.number, cvv: card.cvv === '000' ? '001' : '000' } });
check('a wrong security code is declined', x.declined === true && x.code === '82' && !(await doc('users/Gia')).ownedAvatar, x);
x = await call('buy', { token: gia, cat: 'avatar', id: 'hat1', card: { number: card.number, cvv: card.cvv } }); p = await doc('users/Gia');
const left = (await doc('referralCodes/bank_card_' + card.id)).balance;
check('a Bank card pays for one, and the Orbs stay', x.ok && x.price === 300 && left === 1000 - x.totalCharged && p.orbs === 8000 && same(p.ownedAvatar, ['hat1']), { x, left, orbs: p.orbs });
x = await call('giftshop', { token: cat, to: 'Gia', cat: 'avatar', id: FACE });
check('a gift has to be on their wishlist', x.status === 409 && x.error === 'That is no longer on their wishlist.', x);
await allow('an avatar item goes on your wishlist like any other', mine('Gia', { favorites: ['avatar:' + FACE, 'avatar:hat1', 'avatar:glb1'] }));
const catOrbs = (await doc('users/Cat')).orbs;
x = await call('giftshop', { token: cat, to: 'Gia', cat: 'avatar', id: FACE }); p = await doc('users/Gia');
let c = await doc('users/Cat');
check('a gift from someone\'s wishlist is theirs, and they hear who it\'s from', x.ok && x.price === 7500 && same(p.ownedAvatar, ['hat1', FACE]) && p.shopGiftIn.from === 'Cat' && p.shopGiftIn.cat === 'avatar' && p.shopGiftIn.id === FACE, { x, gift: p.shopGiftIn });
check('...paid by the buyer, and it counts toward both people\'s buffs', c.orbs === catOrbs - 7575 && p.orbs === 8000 && c.buffs.given === 7500 && p.buffs.got === 7500, { cat: c.orbs, buffs: c.buffs });
x = await call('giftshop', { token: cat, to: 'Gia', cat: 'avatar', id: 'hat1' });
check('...not when they have it', x.status === 409 && x.error === 'They already have it.', x);
x = await call('giftshop', { token: cat, to: 'Gia', cat: 'avatar', id: 'glb1' });
check('...or when it\'s switched off', x.status === 404 && x.error === 'That item isn\'t for sale right now.', x);

section('Deliveries');
const hal = await person('Hal', { delivery: {}, favorites: ['avatar:' + FACE] });
x = await call('buy', { token: hal, cat: 'avatar', id: 'hat1' }); p = await doc('users/Hal');
check('without Instant Orders it\'s paid now and comes by delivery', x.ok && x.deliveries.length === 1 && x.deliveries[0].cat === 'avatar' && x.deliveries[0].item === 'hat1' && !p.ownedAvatar && p.orbs === 50000 - 303, x);
await deny('...and can\'t be worn yet', mine('Hal', { avatar: { wear: ['hat1'] } }));
x = await call('buy', { token: hal, cat: 'avatar', id: 'hat1' });
check('...or bought again meanwhile', x.status === 409 && x.error === 'That\'s already on its way.', x);
x = await call('buyall', { token: hal, cat: 'avatar', ids: ['hat1'] });
check('...with Buy All neither', x.status === 409 && x.error === 'You already have all of those, or they\'re on their way.', x);
const coming = countersOf({ u: await doc('users/Hal') }).items;   // (0: it isn't there yet)
const arrive = name => as(db, 'server', `update public.users set data = jsonb_set(data, '{deliveries}', (select jsonb_agg(jsonb_set(e, '{readyAt}', '1'::jsonb)) from jsonb_array_elements(data->'deliveries') e)) where id = $1`, [name]);
await arrive('Hal');
x = await call('delivery', { token: hal, action: 'claim' }); p = await doc('users/Hal');
check('when it arrives it\'s theirs', x.ok && same(p.ownedAvatar, ['hat1']) && !(p.deliveries || []).length, { x, p });
check('...and counts as a new item for quests once it\'s there, not on its way', coming === 0 && countersOf({ u: p }).items === 1 && countersOf({ u: { ...p, ownedAvatar: [FACE, FACE, FACE] } }).items === 1, coming);
const ivy = await person('Ivy', { delivery: {} });
x = await call('giftshop', { token: ivy, to: 'Hal', cat: 'avatar', id: FACE });
check('a gift comes by delivery too', x.ok && x.to === 'Hal' && (await doc('users/Hal')).deliveries.length === 1, x);
x = await call('giftshop', { token: cat, to: 'Hal', cat: 'avatar', id: FACE });
check('...and isn\'t bought twice', x.status === 409 && x.error === 'That\'s already on its way to them.', x);
await arrive('Hal');
await call('delivery', { token: hal, action: 'claim' }); p = await doc('users/Hal');
check('...and arrives with who it\'s from', same(p.ownedAvatar, ['hat1', FACE]) && p.shopGiftIn.from === 'Ivy' && p.shopGiftIn.cat === 'avatar', p);
x = await call('buy', { token: ivy, cat: 'avatar', id: 'hat1' });
const ivyOrbs = (await doc('users/Ivy')).orbs;
x = await call('delivery', { token: ivy, action: 'freeze', cards: 'all' }); p = await doc('users/Ivy');
check('the Transactions Freezer cancels one on its way and pays it back', x.ok && x.cancelled === 1 && !(p.deliveries || []).length && !p.ownedAvatar && p.orbs > ivyOrbs && p.orbs - ivyOrbs === x.refunded, { x, before: ivyOrbs, after: p.orbs });

section('Bundles and Buy Entire Shop');
const { GOODS } = await import('../../games/hall/rules.js'), HALL = Object.keys(GOODS).filter(i => GOODS[i].cat === 'avatar');   // (the Main Hall's own are in the Shop too)
const jo = await person('Jo');
x = await call('buy', { token: jo, bundle: 'looks', price: 7199 });
check('a bundle with avatar items isn\'t sold for less than it costs', x.status === 409 && x.error === 'This bundle has changed. Reload Frixion to see its new price. Nothing was charged.', x);
x = await call('buy', { token: jo, bundle: 'looks', price: 7200 }); p = await doc('users/Jo');
check('10% off 200 + 7,500 + 300 is 7,200, and each item goes in its own list', x.ok && x.price === 7200 && x.full === 8000 && same(p.ownedAvatar, [FACE, 'hat1']) && same(p.ownedThemes, ['plain']) && p.orbs === 50000 - 7272, { x, p });
const kit = await person('Kit', { delivery: {}, ownedAvatar: ['hat1'] });
x = await call('buy', { token: kit, bundle: 'looks', price: 1e6 }); p = await doc('users/Kit');
check('...owning one of them, only the rest is paid for (6,930), on one truck', x.ok && x.price === 6930 && x.deliveries.length === 2 && new Set(x.deliveries.map(d => d.order)).size === 1 && p.deliveries.reduce((a, d) => a + d.price, 0) === 6930, x);
await db.query('update public.users set data = data - \'ownedAvatar\' - \'ownedThemes\' || \'{"orbs": 100000000000}\' where id = \'Rich\'');
x = await call('buyshop', { token: rich, price: 1000 }); const real = x.total;
check('Buy Entire Shop never charges more than the page showed: it says the real price', x.status === 409 && x.error === 'The Shop has changed since you opened it. Nothing was charged.' && real > 1e9 && x.count > 4 && (await doc('users/Rich')).orbs === 100000000000, x);
x = await call('buyshop', { token: rich, price: real - 1 }); check('...not even 1 more', x.status === 409 && x.total === real, x);
const tab = await person('Tab', { orbs: 100000000000 }), all4 = (await call('buyshop', { token: tab, price: 1 })).total;
x = await call('buyshop', { token: tab }); p = await doc('users/Tab');
check('...and an old page, which sends no price, gets everything but the avatar items', x.ok && !p.ownedAvatar && p.ownedThemes.includes('plain') && x.total === all4 - 7500 - 300 - 1000000000 - HALL.reduce((n, i) => n + GOODS[i].price, 0), { total: x.total, all4, avatar: p.ownedAvatar });
x = await call('buyshop', { token: rich, price: real }); p = await doc('users/Rich');
check('Buy Entire Shop has the avatar items that are for sale, the built-in ones too', x.ok && same([...p.ownedAvatar].sort(), [FACE, 'hat1', 'hat2', 'walk1', ...HALL].sort()) && p.ownedThemes.includes('plain'), { status: x.status, error: x.error, avatar: p.ownedAvatar });
x = await call('buyshop', { token: rich });
check('...and once', x.status === 409 && x.error === 'You already own the entire Shop.', x);
const max = await person('Max', { orbs: 100000000000, delivery: {} });
x = await call('buyshop', { token: max, price: 1e12 }); p = await doc('users/Max');
const onTheWay = x.ok && x.deliveries.length === 1 && !p.ownedAvatar;
await arrive('Max');
await call('delivery', { token: max, action: 'claim' }); p = await doc('users/Max');
check('...by delivery it\'s one truck, with the avatar items on it', onTheWay && same([...(p.ownedAvatar || [])].sort(), [FACE, 'hat1', 'hat2', 'walk1', ...HALL].sort()) && p.ownedThemes.includes('plain'), { x: { ...x, added: 0 }, avatar: p.ownedAvatar });
check('the Holiday tab\'s deals are the same as before, with no avatar items', same(await dealsOf(amy), dealsBefore) && dealsBefore.flat().length > 0 && !dealsBefore.flat().some(k => k.startsWith('avatar:')), dealsBefore);

// ---------------- deleting an item, and running the SQL again ----------------
section('Deleting an item');
await upd('users/Amy', { ownedAvatar: ['hat1', FACE, 'hat2'], avatar: { colors: { head: '#ffffff' }, wear: ['hat1', FACE], moves: { walk: 'hat1', run: 'hat2' }, emotes: ['hat2', 'hat1'] }, avatarSaves: [save('Old', { wear: ['hat1'] })] });
await upd('users/Ben', { ownedAvatar: [], avatar: { moves: { idle: 'hat1' } } });   // (someone who only still has it on)
const bystander = await db.query('select data, updated_at from public.users where id = \'Eli\'');
await allow('staff delete one', commit('Adm', { path: 'shopAvatar/hat1', delete: true }));
p = await doc('users/Amy');
check('it leaves the owned list, and what\'s worn, moves and emotes', same(p.ownedAvatar, [FACE, 'hat2']) && same(p.avatar.wear, [FACE]) && same(p.avatar.moves, { run: 'hat2' }) && same(p.avatar.emotes, ['hat2']) && same(p.avatar.colors, { head: '#ffffff' }), p.avatar);
check('...a saved avatar keeps its id', same(p.avatarSaves, [{ name: 'Old', avatar: { wear: ['hat1'] } }]), p.avatarSaves);
check('...also for someone who only had it on', same((await doc('users/Ben')).avatar, { moves: {} }));
check('...nobody has it anymore, and nobody else\'s profile changed', (await db.query('select 1 from public.users where data->\'ownedAvatar\' ? \'hat1\' or (data->\'avatar\')::text like \'%"hat1"%\'')).rows.length === 0
  && same((await db.query('select data, updated_at from public.users where id = \'Eli\'')).rows, bystander.rows));
await allow('what\'s left can be saved again', mine('Amy', { avatar: { ...p.avatar, colors: { head: '#000000' } } }));
x = await call('buy', { token: eli, cat: 'avatar', id: 'hat1' });
check('...and it can\'t be bought', x.status === 404, x);

section('Running the SQL again');
const all = async () => JSON.stringify([(await db.query('select * from public.users order by id')).rows, (await db.query('select * from public.shop_avatar order by id')).rows]);
const shape = async () => JSON.stringify([(await db.query('select policyname, cmd, qual, with_check from pg_policies where tablename = \'shop_avatar\' order by 1')).rows,
  (await db.query('select tgname from pg_trigger where tgrelid = \'public.shop_avatar\'::regclass order by 1')).rows, (await db.query('select * from fx.routes order by pattern')).rows]);
const data1 = await all(), shape1 = await shape();
ran = await db.exec(sql024).then(() => null, e => e.message);
check('it runs', ran === null, ran);
check('what people bought, wear and saved is still there, to the letter', await all() === data1 && JSON.parse(data1)[0].filter(u => (u.data.ownedAvatar || []).length).length >= 8);
check('the table\'s policies, triggers and path are the same', await shape() === shape1 && JSON.parse(shape1)[0].length === 4, JSON.parse(shape1)[1]);
await deny('...and the rules still hold: no giving yourself an item', mine('Eli', { ownedAvatar: [FACE, 'hat2'] }));
await code('...no items from someone who isn\'t staff', make('Eli', 'x1', item()), '42501');

process.exit(summary() ? 1 : 0);
