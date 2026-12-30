// Easter eggs (findEgg in functions/api/admin/[[path]].js) through the real router and database rules (PGlite): what the server
// looks at before it pays one, the pace for the others and the ones that wait their turn, the time of day, and which
// actions note an egg themselves. SEASON_SHIFT_MS moves the clock.
// Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-eggs.mjs
import fs from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, deny, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const db = await makeDb();
const SB = 'http://supabase.test';
let queue = Promise.resolve(), trips = 0;
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(String(url && url.url ? url.url : url));
  if (!m) throw new Error('this test has no network: ' + url);
  trips++;
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  const head = { 'Content-Type': 'application/json' };
  return r.ok ? new Response(JSON.stringify(r.rows[0].r), { status: 200, headers: head }) : new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400, headers: head });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const upd = async (path, more) => put(path, { ...(await doc(path)), ...more });

const pem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', SEASON_SHIFT_MS: '0', SLAPFALL_SHIFT_MS: '0', VOICE_KEY: pem };
// (a few copies of the function, as on Cloudflare: each one counts its own "tries a minute")
const copies = [], used = new Map();
for (let i = 0; i < 9; i++) copies.push(await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href + '?' + i));
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const now = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: now, exp: now + 3600 })}.x`; };
async function call(route, name, body = {}) {
  const n = (used.get(name) || 0) + 1; used.set(name, n);
  const res = await copies[Math.floor(n / 35) % copies.length].onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify({ token: tokenOf(name), ...body }) }), env: ENV, params: { path: [route] } });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const claim = (name, egg, more = {}) => call('egg', name, { egg, ...more });
async function person(name, more = {}) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 1000, ...more }]);
}
const orbs = async name => (await doc('users/' + name)).orbs, eggs = async name => (await doc('eggs/' + name)) || {};
let shift = 0;
const later = ms => { shift += ms; ENV.SEASON_SHIFT_MS = String(shift); };
const MIN = 60000, HOUR = 60 * MIN;

// ---------------------------------------------------------------- 1
section('1. The lists');
const page = fs.readFileSync(ROOT + 'script.js', 'utf8'), router = fs.readFileSync(ROOT + 'functions/api/admin/[[path]].js', 'utf8');
const block = (text, a, b) => { const i = text.indexOf(a); return text.slice(i, text.indexOf(b, i)); };
const TIER = { e: 100, m: 250, h: 500, v: 1000, l: 2500 };
const LIST = [...block(page, 'const EGGS = [', 'const EGG_BY_ID').matchAll(/\{ id: '(\w+)', t: '(\w)'/g)].map(m => ({ id: m[1], orbs: TIER[m[2]] })), ORBS = Object.fromEntries(LIST.map(e => [e.id, e.orbs]));
const WORD = Object.fromEntries([...block(page, 'const EGGS = [', 'const EGG_BY_ID').matchAll(/\{ id: '(\w+)'.*?code: '([^']+)'/g)].map(m => [m[1], m[2]]));
const inPage = name => [...block(page, `const ${name} = [`, '\n]').matchAll(/^ +(?:\{ id: |\[)'([\w-]+)'/gm)].map(m => m[1]);
const inRouter = name => [...block(router, `const ${name} = `, '];').matchAll(/'([\w-]+)'/g)].map(m => m[1]);
for (const [a, b] of [['NAMEPLATES', 'EGG_PLATES'], ['PROFILE_FRAMES', 'EGG_FRAMES'], ['SHOP_BADGES', 'EGG_BADGES']]) check(`${b} has the same ids as ${a} in script.js`, inPage(a).length > 5 && inPage(a).join() === inRouter(b).join(), { page: inPage(a), router: inRouter(b) });
const NOTED = [...block(router, 'const PROVEN_EGGS = new Set([', ']').matchAll(/'(\w+)'/g)].map(m => m[1]);
const CHECKED = new Map([...block(router, 'const EGG_CHECKS = {', '\n};').matchAll(/^ {2}(\w+): \{ (.*)$/gm)].map(m => [m[1], { slow: /^slow: true/.test(m[2]), old: /\bat: |clock: true/.test(m[2]) }]));
check('every egg that is noted or looked at is one of the eggs, and none is both', [...NOTED, ...CHECKED.keys()].every(id => ORBS[id]) && !NOTED.some(id => CHECKED.has(id)) && NOTED.length === 24 && CHECKED.size > 40, { noted: NOTED.length, checked: CHECKED.size });
check('all the typed answers are here', Object.keys(WORD).length === 8, WORD);
const PACED = LIST.filter(e => e.id !== 'lastegg' && !NOTED.includes(e.id) && !(CHECKED.has(e.id) && !CHECKED.get(e.id).slow)).map(e => e.id);
const HAVE = [...CHECKED.keys()].filter(id => !CHECKED.get(id).slow), SLOW = [...CHECKED.keys()].filter(id => CHECKED.get(id).slow);

// ---------------------------------------------------------------- 2
section('2. Someone who found nothing and asks for all of them');
await person('Lou');
const by = {}, ask = async e => { by[e.id] = await claim('Lou', e.id, { answer: WORD[e.id], at: 'x', off: 7 }); };
await Promise.all(LIST.filter(e => CHECKED.has(e.id)).map(ask));   // (these take a second each)
for (const e of LIST) if (!CHECKED.has(e.id)) await ask(e);
check('the ones the server can look up: none is paid, and the page is told quietly (409)', [...NOTED, ...CHECKED.keys()].every(id => by[id].status === 409), [...NOTED, ...CHECKED.keys()].filter(id => by[id].status !== 409).map(id => [id, by[id]]));
check('the last one needs all the others', by.lastegg.status === 403);
let d = await eggs('Lou');
const sum = l => l.reduce((n, id) => n + ORBS[id], 0);
const rest = PACED.filter(id => !SLOW.includes(id) && !/^riddle[23]$/.test(id));
check('the others: 3,000 Orbs at once and not more', sum(d.found) <= 3000 && sum(d.found) > 2000 && await orbs('Lou') === 1000 + sum(d.found), { paid: sum(d.found), orbs: await orbs('Lou') });
check('...and every one that wasn\'t paid waits its turn, none is lost', rest.every(id => d.found.includes(id) || d.later.includes(id)) && new Set([...d.found, ...d.later]).size === d.found.length + d.later.length, { found: d.found.length, later: d.later.length, want: rest.length });
check('nobody saw an error', rest.every(id => by[id].status === 200), rest.filter(id => by[id].status !== 200).map(id => [id, by[id]]));
let x = await claim('Lou', 'later');
check('asked again at once: nothing more', x.status === 200 && x.already === true && !x.also && x.later.length === d.later.length && x.next > 0, x);
let hours = 0, paid = sum(d.found);
const steps = [];
while ((await eggs('Lou')).later.length && hours < 20) { later(HOUR); hours++; await claim('Lou', 'later'); const p = sum((await eggs('Lou')).found); steps.push(p - paid); paid = p; }
check('after that at most 3,000 Orbs an hour', steps.every(n => n <= 3999) && steps.slice(0, -1).reduce((a, b) => a + b, 0) <= 3000 * (steps.length - 1) + 1000 && hours >= 6 && hours <= 10, { hours, steps });
d = await eggs('Lou');
check('...until all of them are paid, each one once', d.later.length === 0 && new Set(d.found).size === d.found.length && await orbs('Lou') === 1000 + sum(d.found), { n: d.found.length, orbs: await orbs('Lou') });
check('no Cracker tag', !(await doc('users/Lou')).cracker);

// ---------------------------------------------------------------- 3
section('3. What the server looks at: refused without it, paid with it');
const KEYS = ['midnight_test', 'dawn_test', 'noon_test', 'dusk_test', 'eve_test', 'a', 'b', 'c', 'd', 'e'].map(k => 'themes:' + k), SET8 = Array(8).fill('#112233');
const HOLE = { equippedTheme: 'blackhole', equippedNameplate: 'blackhole', equippedProfileEffect: 'fx-blackhole', equippedProfileFrame: 'eventhorizon', equippedDecoration: 'pocket-blackhole' };
const wallet = n => `referralCodes/bank_user_${n}`, said = text => ({ chats: [{ id: 'c1', messages: [{ role: 'assistant', text: 'What is Frixion?' }, { role: 'user', text }] }] });
const mail = n => `dms/${n}_Zed/messages/m1`, mine = (n, more) => ({ uid: n, username: n, text: '', createdAt: { $t: Date.now() }, ...more });
// id: [what isn't enough, what is] as { u: on the profile, a path: a document }, and what the page sends with it
const F = {
  hideorbs: [{ u: { hideOrbs: false } }, { u: { hideOrbs: true } }],
  keepout: [{ u: { hideOrbs: true } }, { u: { hideGarden: true } }],
  glassphone: [{ u: { a11yLiquidGlass: false } }, { u: { a11yLiquidGlass: true } }],
  lightmode: [{ u: { theme: 'light', equippedTheme: 'lava' } }, { u: { theme: 'light', equippedTheme: null } }],
  displayegg: [{ u: { displayName: 'Eggs' } }, { u: { displayName: 'EGG' } }],
  rainbowname: [{ u: { nameGradient: SET8.slice(1) } }, { u: { nameGradient: SET8 } }],
  equilibrium: [{ u: { orbs: 0, infOrbs: true } }, { u: { orbs: 0, infOrbs: false } }],
  heartfelt: [{ u: { favorites: [] } }, { u: { favorites: ['themes:a'] } }],
  bigdreams: [{ u: { favorites: KEYS, ownedThemes: ['a'] } }, { u: { favorites: KEYS, ownedThemes: [] } }],
  quickopen: [{ u: { quickOpen: [] } }, { u: { quickOpen: [{ t: 'shop', b: { code: 'KeyS' } }] } }],
  quickflip: [{ u: { quickOpen: [] } }, { u: { quickOpen: [{ t: 'shop', b: { code: 'KeyS' } }] } }],
  seedcheck: [{ u: { casino: { games: 3 } } }, { u: { casino: { games: 3, fair: { e: 1, c: 'frixion', n: 0 } } } }],
  newface: [{ u: { ownedFonts: ['nunito'] } }, { u: { ownedFonts: ['nunito'], equippedFont: 'nunito' } }],
  smoothplate: [{ u: { equippedNameplate: 'gsr_np_0001' } }, { u: { equippedNameplate: 'lava' } }],
  matchingset: [{ u: { equippedNameplate: 'lava', equippedTheme: 'ocean' } }, { u: { equippedNameplate: 'lava', equippedTheme: 'lava' } }],
  cosmicwardrobe: [{ u: { equippedTheme: 'lava' } }, { u: { equippedTheme: 'nebula' } }],
  lostinspace: [{ u: { ...HOLE, equippedDecoration: 'cat-ears' } }, { u: HOLE }],
  prismframe: [{ u: { equippedProfileFrame: 'golden' } }, { u: { equippedProfileFrame: 'gsr_pf_0001' } }],
  makeover: [{ u: { ownedNameplates: ['a'], ownedDecorations: ['a'], ownedProfileEffects: ['a'] } }, { u: { ownedProfileFrames: ['a'] } }],
  allbadges: [{ u: { ownedBadges: inPage('SHOP_BADGES').slice(1) } }, { u: { ownedBadges: inPage('SHOP_BADGES') } }],
  freshpaint: [{ u: { ownedThemes: ['a', 'b'] } }, { u: { ownedThemes: ['a', 'b', 'c'] } }],
  bankrupt: [{ [wallet('*')]: { declines: 0, history: [{ kind: 'charge', title: 'Shop' }] } }, { [wallet('*')]: { declines: 0, history: [{ kind: 'decline', title: 'No Orbs' }] } }],
  taxseason: [{ [wallet('*')]: { history: [{ kind: 'charge', title: 'Shop •••• 1234' }] } }, { [wallet('*')]: { history: [{ kind: 'charge', title: 'Shop (+2% tax: 5) •••• 1234' }] } }],
  giftcard: [{ [wallet('*')]: { history: [{ kind: 'create', title: 'Issued Frixion DEBIT •••• 1234' }] } }, { [wallet('*')]: { history: [{ kind: 'create', title: 'Issued Frixion GIFT •••• 1234' }] } }],
  gubbyminer: [{ 'referralCodes/gubby_user_*': { totalMinedUnits: '0' } }, { 'referralCodes/gubby_user_*': { totalMinedUnits: '12' } }],
  gubbygift: [{ 'referralCodes/gubby_user_*': { history: [{ kind: 'give_in' }] } }, { 'referralCodes/gubby_user_*': { history: [{ kind: 'give_out' }] } }],
  blackmarket: [{ 'referralCodes/hack_user_*': { discovered: false } }, { 'referralCodes/hack_user_*': { discovered: true } }],
  sapphirehi: [{ 'aiChats/*': { chats: [{ id: 'c1', messages: [{ role: 'assistant', text: 'Hi' }] }] } }, { 'aiChats/*': said('hi') }],
  sapphirelore: [{ 'aiChats/*': said('hi') }, { 'aiChats/*': said('Who made Frixion?') }],
  sapphirechats: [{ 'aiChats/*': { chats: [{ id: 'a' }, { id: 'b' }] } }, { 'aiChats/*': { chats: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] } }],
  ringring: [{}, { 'referralCodes/voice_at_*': { s: 's', room: 'dm:x', at: 1 } }],
  micflick: [{ 'referralCodes/voice_at_*': { s: 's', room: 'dm:x', at: () => Date.now() + shift - 25 * HOUR } }, { 'referralCodes/voice_at_*': { s: 's', room: 'dm:x', at: () => Date.now() + shift } }],
  honestanswer: [{}, { 'referralCodes/job_user_*': { day: { talks: 1 } } }],
  youarefired: [{}, { 'referralCodes/job_user_*': { slips: [{ job: 'helper', ok: 1, of: 10, pay: 0, fired: true }] } }],
  wholemarket: [{}, { 'referralCodes/job_user_*': { own: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['c' + i, { n: 1, cost: 1 }])) } }],
  highfive: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  openshut: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  coldfeet: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  dinnerbell: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  humancannon: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  ownthrone: [{}, { 'referralCodes/slapfall_user_*': { seen: 1 } }],
  maxedout: [{ 'orbDays/*': { day: () => new Date(Date.now() + shift - 24 * HOUR).toISOString().slice(0, 10), got: 1e6 } }, { 'orbDays/*': { day: () => new Date(Date.now() + shift).toISOString().slice(0, 10), got: 1e6 } }],
  toprow: [{ 'users/*/meta/pinnedDMs': { list: ['dm:a', 'dm:b'] } }, { 'users/*/meta/pinnedDMs': { list: ['dm:a', 'dm:b', 'gdm:c'] } }],
  cleandms: [{ 'users/*/meta/closedDMs': { map: {} } }, { 'users/*/meta/closedDMs': { map: { x: 1 } } }],
  savedforlater: [{ 'users/*/meta/bookmarks': { items: [] } }, { 'users/*/meta/bookmarks': { items: [{ id: 'x' }] } }],
  eggmsg: [{ [mail('*')]: n => mine('Zed', { text: 'egg' }) }, { [mail('*')]: n => mine(n, { text: 'Egg' }) }, n => ({ at: mail(n) })],
  longwinded: [{ [mail('*')]: n => mine(n, { attachments: [{ voice: true, duration: 60 }] }) }, { [mail('*')]: n => mine(n, { attachments: [{ voice: true, duration: 179.6 }] }) }, n => ({ at: mail(n) })],
  passiton: [{ [mail('*')]: n => mine(n, { text: 'hi' }) }, { [mail('*')]: n => mine(n, { forwarded: { text: 'hi' } }) }, n => ({ at: mail(n) })],
  oldnews: [{ [mail('*')]: n => mine(n, { forwarded: { text: 'hi', at: { $t: Date.now() - 4 * 24 * HOUR } } }) }, { [mail('*')]: n => mine(n, { forwarded: { text: 'hi', at: { $t: Date.now() - 6 * 24 * HOUR } } }) }, n => ({ at: mail(n) })],
  secretclub: [{ 'servers/s_*/threads/t1': n => ({ private: true, members: ['a', 'b', 'c', 'd', 'e'] }) }, { 'servers/s_*/threads/t1': n => ({ private: true, members: ['a', 'b', 'c', 'd', n] }) }, n => ({ at: `servers/s_${n}/threads/t1` })],
  midnightevent: [{ 'servers/s_*/events/e1': n => ({ createdBy: n, startAt: Date.UTC(2027, 0, 3, 5, 15) }) }, { 'servers/s_*/events/e1': n => ({ createdBy: n, startAt: Date.UTC(2027, 0, 3, 5, 0) }) }, n => ({ at: `servers/s_${n}/events/e1`, off: -300 })],
};
const val = (v, n) => (typeof v === 'function' ? v(n) : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, typeof y === 'function' ? y(n) : y])) : v);
async function set(n, facts) { for (const [k, v] of Object.entries(facts)) if (k === 'u') await upd('users/' + n, v); else await put(k.replace('*', n), val(v, n)); }
const CLOCKS = ['threeam', 'eleveneleven', 'midnight'];
check('there is a case for each of them', [...CHECKED.keys()].every(id => F[id] || CLOCKS.includes(id)), [...CHECKED.keys()].filter(id => !F[id] && !CLOCKS.includes(id)));
await person('Zed');
await Promise.all(Object.entries(F).map(async ([id, [no, yes, more = () => ({})]]) => {
  const n = 'P_' + id;
  await person(n); await set(n, no);
  const a = await claim(n, id, more(n)), was = await orbs(n);
  await set(n, yes);
  const now = await orbs(n), b = await claim(n, id, more(n));
  check(`${id}: not without it, ${ORBS[id]} Orbs with it`, a.status === 409 && was === (id === 'equilibrium' ? 0 : 1000) && b.status === 200 && b.orbs === ORBS[id] && !b.already && b.found.join() === id && await orbs(n) === now + ORBS[id], { a, b });
}));
check('...and they don\'t count in the pace', !(await eggs('P_lostinspace')).pace && (await eggs('P_micflick')).pace > 0);
const n1 = trips; x = await claim('P_hideorbs', 'keepout', {}); check('keepout asked for by someone else\'s settings: refused after a second look', x.status === 409 && trips - n1 === 2, { x, trips: trips - n1 });
await person('Kim', { hideGarden: true }); const n2 = trips; await claim('Kim', 'keepout'); check('one that is paid: one read and one write, as before', trips - n2 === 2, trips - n2);
const slowSave = claim('Kim', 'hideorbs'); await new Promise(r => setTimeout(r, 400)); await upd('users/Kim', { hideOrbs: true });
check('a setting that is saved a moment after the question still counts', (await slowSave).orbs === 100, await slowSave);
x = await claim('P_eggmsg', 'passiton', { at: 'users/P_eggmsg' }); check('a path that isn\'t a message', x.status === 409, x);
x = await claim('P_passiton', 'eggmsg', { at: { x: 1 } }); check('...or isn\'t one at all', x.status === 409, x);
x = await claim('Zed', 'passiton', { at: mail('P_passiton') }); check('someone else\'s message', x.status === 409, x);

// ---------------------------------------------------------------- 4
section('4. The ones that wait');
await person('Mia');
for (const id of ['merge2048', 'simon67']) await claim('Mia', id);
let l; x = await claim('Mia', 'voidcrop'); check('three very hard ones are paid at once', x.orbs === 1000 && (await orbs('Mia')) === 4000, x);
x = await claim('Mia', 'pi');
check('the next one waits: found, but no Orbs yet, and it says how long', x.status === 200 && x.already === true && x.wait > 9 * MIN && x.wait <= 10 * MIN && x.later.join() === 'pi' && x.found.includes('pi') && (await orbs('Mia')) === 4000, x);
d = await eggs('Mia'); check('...kept with their eggs', d.later.join() === 'pi' && !d.found.includes('pi') && d.found.length === 3, d);
l = await as(db, 'Mia', "select public.fx_get(path => 'eggs/Mia') r"); check('...where they can see it', l.ok && l.rows[0].r.data.later.join() === 'pi', l);
await deny('...and can\'t write it', as(db, 'Mia', `update public.eggs set data = jsonb_set(data, '{later}', '["riddle3"]') where id = 'Mia'`));
await deny('...nor through fx_commit', as(db, 'Mia', `select public.fx_commit(writes => '[{"path":"eggs/Mia","update":{"pace":0}}]')`));
x = await claim('Mia', 'pi'); check('asked for again: the same, without a second message', x.already === true && !x.wait && x.later.join() === 'pi' && x.next > 0, x);
x = await claim('Mia', 'party'); check('a later one waits behind it, even a small one', x.already === true && x.later.join() === 'pi,party' && x.wait > x.next, x);
await upd('users/Mia', { hideOrbs: true });
x = await claim('Mia', 'hideorbs'); check('one the server can look up never waits', x.orbs === 100 && x.later.join() === 'pi,party' && (await orbs('Mia')) === 4100, x);
later(10 * MIN);
l = await Promise.all([claim('Mia', 'later'), claim('Mia', 'later'), claim('Mia', 'pi'), claim('Mia', 'later')]);
check('ten minutes later, four devices ask at once: it is paid once', (await orbs('Mia')) === 4600 && l.filter(r => (r.also || []).includes('pi') || r.orbs).length === 1 && l.every(r => r.status === 200 && r.found.includes('pi')), l);
x = await claim('Mia', 'later'); check('...and the small one is next', x.later.join() === 'party' && !x.also, x);
later(2 * MIN); x = await claim('Mia', 'frixion');
check('a new find pays the one that waited and waits itself', x.also.join() === 'party' && x.already === true && x.wait > 0 && x.later.join() === 'frixion' && (await orbs('Mia')) === 4700, x);
later(30 * HOUR); x = await claim('Mia', 'later');
check('the next day it comes by itself', x.also.join() === 'frixion' && !x.later && (await orbs('Mia')) === 4800, x);
l = await Promise.all(['hello', 'hello', 'hello', 'hello'].map(id => claim('Mia', id)));
check('the same egg on four devices at once: paid once', l.filter(r => r.orbs === 100).length === 1 && l.every(r => r.status === 200) && (await orbs('Mia')) === 4900, l);
l = await Promise.all(['letitsnow', 'shift10', 'version5', 'emptypins'].map(id => claim('Mia', id)));
check('four different ones at once: all four paid', l.every(r => r.orbs === 100) && (await orbs('Mia')) === 5300 && (await eggs('Mia')).found.length === 12, { l, n: (await eggs('Mia')).found.length });
const TEN = ['ctrlalto', 'typingclick', 'hiddendot', 'credits', 'hashegg', 'selfadd', 'dnd5', 'hohoho', 'golive', 'hawking', 'autopilot', 'beepboop'].filter(id => ORBS[id]);
await person('Max'); let left = [...TEN], rounds = 0, odd = [];
while (left.length && rounds < 9) { l = await Promise.all(left.map(id => claim('Max', id))); odd.push(...l.filter(r => r.status !== 200 && r.status !== 503)); left = left.filter((id, i) => l[i].status !== 200); rounds++; }
check('a dozen at once: whichever doesn\'t get through is told to come again, and none is lost or paid twice', !odd.length && !left.length && (await eggs('Max')).found.length === TEN.length && (await orbs('Max')) === 1000 + sum(TEN), { rounds, left, odd: odd.slice(0, 3), n: (await eggs('Max')).found });
await person('Rid'); await put('eggs/Rid', { found: [], later: ['merge2048'], pace: Date.now() + shift + HOUR });
x = await claim('Rid', 'riddle2', { answer: WORD.riddle2 }); check('the second riddle still needs the first', x.status === 403, x);
x = await claim('Rid', 'riddle1', { answer: 'wrong' }); check('...and the first its answer', x.status === 403, x);
await claim('Rid', 'riddle1', { answer: WORD.riddle1 }); x = await claim('Rid', 'riddle2', { answer: WORD.riddle2.toLowerCase() });
check('...which may be one that waits', x.already === true && x.later.join() === 'merge2048,riddle1,riddle2', x);

// ---------------------------------------------------------------- 5
section('5. The last egg and the Cracker tag');
const ALL = LIST.map(e => e.id), N = ALL.length;
await person('Cid'); await put('eggs/Cid', { found: ALL.filter(id => !['lastegg', 'party', 'pi'].includes(id)), pace: Date.now() + shift + HOUR });
x = await claim('Cid', 'lastegg'); check('not while two are missing', x.status === 403, x);
await claim('Cid', 'party'); x = await claim('Cid', 'pi'); check('both found, both wait', x.later.join() === 'party,pi' && !x.cracker, x);
x = await claim('Cid', 'lastegg'); check('the last egg waits for them', x.already === true && x.later.join() === 'party,pi,lastegg' && !x.cracker && !(await doc('users/Cid')).cracker, x);
later(12 * MIN); x = await claim('Cid', 'later');
check('...and comes with them, and the tag with it', x.also.join() === 'party,pi,lastegg' && x.cracker === true && x.found.length === N && (await doc('users/Cid')).cracker === N && (await orbs('Cid')) === 1000 + 100 + 500 + 2500, x);
await person('Dan'); await put('eggs/Dan', { found: ALL.filter(id => id !== 'lastegg') });
x = await claim('Dan', 'lastegg'); check('nothing waiting: at once', x.orbs === 2500 && x.cracker === true && (await doc('users/Dan')).cracker === N, x);
x = await claim('Dan', 'lastegg'); check('...and once', x.already === true && !x.cracker && (await orbs('Dan')) === 3500, x);

// ---------------------------------------------------------------- 6
section('6. The Owner');
await person('Root', { owner: true }); await person('Coo', { coowner: true });
await person('Adm', { op: true });
x = await claim('Adm', 'pi', { ownerGrant: true }); check('Obtain is for the Owner and Co-Owners only', x.status === 403, x);
x = await claim('Coo', 'pi', { ownerGrant: true }); check('...a Co-Owner may', x.ok === true && x.found.includes('pi'), x);
l = []; for (const id of ['merge2048', 'simon67', 'voidcrop', 'peekaboo', 'riddle3', 'threeam', 'jailall']) l.push(await claim('Root', id, { ownerGrant: true }));
check('Obtain pays any of them at once, without its word, its place or its hour', l.every(r => r.status === 200 && r.orbs > 0 && !r.later), l.map(r => [r.status, r.orbs]));
l = []; for (const id of ['oldcode', 'gravity', 'greencode', 'pi', 'typingclick', 'hiddendot', 'credits', 'snake67', 'mazehalf']) l.push(await claim('Root', id));
check('...and what the Owner finds never waits', l.every(r => r.orbs > 0 && !r.later), l.map(r => [r.status, r.orbs, r.later]));
await person('Coa', { coowner: true }); await put('eggs/Coa', { found: ['pi', 'party'], later: ['merge2048'], pace: Date.now() + shift + 5 * HOUR });
const had = await orbs('Coa');
for (const [who, body] of [['Adm', { ownerGrant: true }], ['Nob', { ownerGrant: true }], ['Coa', {}], ['Coa', { ownerGrant: 'true' }]]) { if (who === 'Nob') await person('Nob'); x = await claim(who, 'all', body); check(`Obtain all: not for ${who} with ${JSON.stringify(body)}`, x.status === (who === 'Coa' ? 404 : 403) && !x.found, x); }
check('...and none of these gave anything', (await orbs('Adm')) === (await orbs('Nob')) && (await orbs('Coa')) === had, had);
x = await claim('Coa', 'all', { ownerGrant: true });
check('Obtain all gives a Co-Owner every missing one, the waiting one too', x.ok === true && x.count === N - 2 && x.found.length === N && new Set(x.found).size === N && !x.later && x.cracker === true, { ...x, found: x.found && x.found.length });
{ const paid = (await orbs('Coa')) - had, d = await doc('eggs/Coa'), due = LIST.filter(e => !['pi', 'party'].includes(e.id)).reduce((n, e) => n + e.orbs, 0); check('...with the Orbs of each, once, and the Cracker tag', paid === x.orbs && paid === due && d.found.length === N && !(d.later || []).length && (await doc('users/Coa')).cracker === N, [paid, x.orbs, due, d.later]); }
x = await claim('Coa', 'all', { ownerGrant: true }); check('...a second time pays nothing', x.already === true && !x.cracker && (await orbs('Coa')) - had === LIST.filter(e => !['pi', 'party'].includes(e.id)).reduce((n, e) => n + e.orbs, 0), x);
await person('Coz', { coowner: true }); l = await Promise.all([1, 2, 3].map(() => claim('Coz', 'all', { ownerGrant: true }))); check('three presses at once pay once', l.filter(r => r.cracker).length === 1 && l.every(r => r.status === 200), l.map(r => [r.status, r.orbs, r.already]));

// ---------------------------------------------------------------- 7
section('7. The time of day');
const at = (y, mo, d2, h, m) => { shift = Date.UTC(y, mo - 1, d2, h, m) - Date.now(); ENV.SEASON_SHIFT_MS = String(shift); };
for (const n of ['Tim', 'Tia', 'Ted', 'Tom', 'Old1', 'Old2', 'Nep']) await person(n);
at(2027, 1, 20, 8, 5);
l = await Promise.all([undefined, null, 'x', '-300', 7, 1.5, 855, -735, 1e9, [-300], -360].map((off, i) => claim('Tom', 'threeam', { off })));
check('only a real offset counts, and none at all is an old page', l.slice(0, 10).every(r => r.status === 409), l.map(r => r.status));
check('3:05 in New York', (x = await claim('Tim', 'threeam', { off: -300 })).orbs === 500, x);
check('an egg that older pages don\'t have needs its proof from everyone', (x = await claim('Tim', 'oldnews')).status === 409, x);
check('...isn\'t 11:11, or midnight', (await claim('Tim', 'eleveneleven', { off: -300 })).status === 409 && (await claim('Tim', 'midnight', { off: -300 })).status === 409);
at(2027, 1, 20, 8, 11);
check('another place on the same day doesn\'t make it 11:11', (await claim('Tim', 'eleveneleven', { off: 180 })).status === 409);
check('...but it does for someone who lives there', (x = await claim('Tia', 'eleveneleven', { off: 180 })).orbs === 250, x);
at(2027, 1, 20, 16, 11); check('11:11 where they are', (await claim('Tim', 'eleveneleven', { off: -300 })).orbs === 250);
at(2027, 1, 21, 4, 0); check('an hour off is fine (the clocks change)', (await claim('Tim', 'midnight', { off: -240 })).orbs === 500);
at(2027, 1, 20, 8, 5); await claim('Ted', 'threeam', { off: -300 });
at(2027, 1, 22, 15, 0); check('Ted flies to Tokyo: not yet', (await claim('Ted', 'midnight', { off: 540 })).status === 409);
at(2027, 1, 23, 15, 0); check('...three days after the first one it counts', (await claim('Ted', 'midnight', { off: 540 })).orbs === 500);
at(2027, 1, 23, 21, 20); check('3:05 in Nepal, at 5:45 ahead', (await claim('Nep', 'threeam', { off: 345 })).orbs === 500);
at(2026, 12, 28, 12, 0); x = await claim('Old1', 'threeam');
check('a page from before v4.93 doesn\'t say: for now it counts in the pace', x.orbs === 500 && (await eggs('Old1')).pace > 0, x);
x = await claim('Old1', 'eggmsg'); check('...the same for a message', x.orbs === 100, x);
at(2027, 1, 16, 0, 0); check('...and not after January 15', (await claim('Old2', 'threeam')).status === 409 && (await claim('Old2', 'eggmsg')).status === 409);

// ---------------------------------------------------------------- 8
section('8. Who notes an egg');
shift = 0; ENV.SEASON_SHIFT_MS = '0';
for (const [n, more] of Object.entries({ Ann: { orbs: 100000 }, Ben: { orbs: 1000, favorites: ['themes:midnight_test'] }, Eve: {} })) await person(n, more);
await put('shopPrices/builtin', { p: { themes: { midnight_test: 100 } } });
for (const n of ['Ann', 'Ben']) { const s = await call('bank', n, { action: 'summary' }); await call('bank', n, { action: 'set_default_method', cardId: s.cards.find(c => c.isMain).id }); }
const noted = async n => ((await eggs(n)).earned || []).join();
await call('loan', 'Ann', { action: 'gift', to: 'Ben', amount: 66 }); check('a gift of 66 Orbs: nothing', await noted('Ann') === '');
x = await call('loan', 'Ann', { action: 'gift', to: 'Ben', amount: 67 }); check('a gift of 67 Orbs', x.ok && x.orbs === 100000 - 133 && await noted('Ann') === 'sixseven' && await noted('Ben') === '', { x, n: await noted('Ann') });
const before = await orbs('Ann'); x = await call('giftshop', 'Ann', { to: 'Ben', cat: 'themes', id: 'midnight_test' });
check('something off a wishlist', x.ok && x.orbs < before && x.orbs === await orbs('Ann') && await noted('Ann') === 'sixseven,wishgranted', { x, n: await noted('Ann') });
await upd('users/Ann', { tb: { ggBackpack: { seeds: { carrot: 5 }, sprinklers: {} } } }); await upd('users/Ben', { tb: { ggBackpack: { seeds: { carrot: 5 }, sprinklers: {} } } });
const offer = async (from, to) => (await call('gagtrade', from, { action: 'offer', to, give: { seeds: { carrot: 1 } }, want: {} })).trade.id;
let id = await offer('Ann', 'Ben'); x = await call('gagtrade', 'Ben', { action: 'counter', id, give: { seeds: { carrot: 1 } }, want: { seeds: { carrot: 2 } } });
check('a counter offer', x.ok && await noted('Ben') === 'haggler', { x, n: await noted('Ben') });
await call('gagtrade', 'Ann', { action: 'collect', id }); check('taking back what was declined isn\'t a trade', await noted('Ann') === 'sixseven,wishgranted');
x = await call('gagtrade', 'Ann', { action: 'accept', id: x.counter.id }); check('a yes: noted for whoever says it', x.ok && await noted('Ann') === 'sixseven,wishgranted,firsttrade', { x, n: await noted('Ann') });
await call('gagtrade', 'Ben', { action: 'collect', id: x.trade.id }); check('...and for the other one, who collects', await noted('Ben') === 'haggler,firsttrade');
await call('hack', 'Ben', { action: 'profile_vis_save', mode: 'blacklist', presets: { all: true }, users: [] });
let seen = 0; for (let i = 0; i < 3; i++) seen += (await call('hack', 'Eve', { action: 'profile_check', target: 'Ben' })).allowed ? 1 : 0;
x = await call('hack', 'Eve', { action: 'profile_check', target: 'Ben', forceBypass: true });
check('a profile that blocks them, opened anyway', x.bypassEgg === true && (await noted('Eve')) === 'peekaboo', { x, seen, n: await noted('Eve') });
const real = crypto.getRandomValues.bind(crypto), roll = v => { crypto.getRandomValues = a => (a instanceof Uint32Array && a.length === 1 ? a.fill(v) : real(a)); };
await call('slapfall', 'Ann', {}); const nut = palm => call('slapfall', 'Ann', { action: 'nut', palm });
roll(2 ** 28); x = await nut(0); check('a plain coconut: nothing', x.status === 200 && x.golden === false && !(await noted('Ann')).includes('goldencoco'), x);
ENV.SLAPFALL_SHIFT_MS = String(5 * MIN); roll(0); x = await nut(1); crypto.getRandomValues = real;
check('a golden one', x.golden === true && (await noted('Ann')).includes('goldencoco'), x);
await put('dms/Ann_Ben', { participants: ['Ann', 'Ben'] });
const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), key = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const join = (n, use) => call('voice', n, { action: 'join', room: 'dm:Ann_Ben', use, key, s: n.padEnd(16, 'x') });
x = await join('Ben', 'call'); check('joining a call isn\'t watching', x.status === 200 && !(await noted('Ben')).includes('watchparty'), x);
x = await join('Ben', 'screen'); check('a screenshare', x.status === 200 && (await noted('Ben')).endsWith('watchparty'), x);
const n3 = trips; await join('Ben', 'screen'); check('...noted once: the next time costs nothing more', trips - n3 === 1, trips - n3);
l = []; for (const [n, egg] of [['Ann', 'sixseven'], ['Ann', 'wishgranted'], ['Ann', 'firsttrade'], ['Ann', 'goldencoco'], ['Ben', 'haggler'], ['Ben', 'watchparty'], ['Ben', 'ringring'], ['Eve', 'peekaboo']]) l.push([egg, (await claim(n, egg)).orbs]);
check('all of them can be claimed now', l.every(([egg, o]) => o === ORBS[egg]), l);

// (and what the server's own actions leave behind is what findEgg looks for)
await person('Kai', { orbs: 2000000 }); await person('Poe', { orbs: 0 }); await put('shopPrices/builtin', { p: { themes: { midnight_test: 100, dawn_test: 100 } } }); await upd('users/Ben', { favorites: ['themes:dawn_test'] });
for (const n of ['Kai', 'Poe']) { const s = await call('bank', n, { action: 'summary' }); await call('bank', n, { action: 'set_default_method', cardId: s.cards.find(c => c.isMain).id }); }
const real8 = {
  giftcard: ['Kai', () => call('bank', 'Kai', { action: 'create', type: 'gift', brand: 'frixion_bank', amount: 500 })],
  taxseason: ['Kai', () => call('giftshop', 'Kai', { to: 'Ben', cat: 'themes', id: 'dawn_test' })],
  bankrupt: ['Poe', () => call('buy', 'Poe', { cat: 'themes', id: 'midnight_test' })],
  gubbyminer: ['Kai', () => call('bank', 'Kai', { action: 'gubby_mine', seconds: 3 })],
  gubbygift: ['Kai', () => call('bank', 'Kai', { action: 'gubby_give', to: 'Ben', amount: '0.00000000001' })],
  blackmarket: ['Kai', () => call('hack', 'Kai', { action: 'status', discover: true })],
  highfive: ['Kai', () => call('slapfall', 'Kai', {})],
  seedcheck: ['Kai', async () => { await call('casino', 'Kai', { game: 'coinflip', bet: 100, side: 'h' }); return call('casino', 'Kai', { game: 'fair', action: 'rotate', client: 'my-seed_1' }); }],
  maxedout: ['Kai', async () => { let r; for (let i = 0; i < 45; i++) { r = await call('earn', 'Kai', { n: 500 }); if (!(r.added > 0)) break; } return r; }],
};
for (const [egg, [n, act]] of Object.entries(real8)) {
  const a = await claim(n, egg), did = await act(), b = await claim(n, egg);
  check(`${egg}: after the real action`, a.status === 409 && b.status === 200 && b.orbs === ORBS[egg], { a, did: JSON.stringify(did).slice(0, 300), b });
}

// ---------------------------------------------------------------- 9
section('9. What someone has stays');
await person('Pat', { hideOrbs: false }); await put('eggs/Pat', { found: ['hideorbs', 'peekaboo', 'midnight', 'simon15'], at: { $t: 5 }, earned: ['allin'] });
x = await claim('Pat', 'hideorbs'); check('an egg found before stays found, whatever the profile says now', x.already === true && x.found.join() === 'hideorbs,peekaboo,midnight' && (await orbs('Pat')) === 1000, x);
x = await claim('Pat', 'allin'); check('a noted one is still there to claim', x.orbs === 250, x);
x = await claim('Pat', 'party'); check('and new ones are added', x.found.join() === 'hideorbs,peekaboo,midnight,allin,party', x);
x = await claim('Pat', 'later'); check('nothing waiting: nothing happens', x.status === 200 && x.already === true && !x.later && !x.also, x);
x = await claim('Pat', 'constructor'); check('not an egg', x.status === 404 && (await claim('Pat', ['pi'])).status === 404 && (await claim('Pat')).status === 404, x);
await upd('users/Pat', { banned: true }); check('a banned account', (await claim('Pat', 'later')).status === 403);

process.exit(summary() ? 1 : 0);
