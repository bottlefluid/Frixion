// Red Envelopes in chat (Lunar New Year Event), through the real router and database rules (PGlite): the Orbs always add up,
// one share each, only people of that chat, and what nobody took comes back.
// Run: PGLITE=file:///...pglite/dist/index.js node supabase/tests/t-envelopes.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';
import { restRead } from './rest-read.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), db = await makeDb(), SB = 'http://supabase.test';
let lock = Promise.resolve(); const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url && url.url ? url.url : url), m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(u), read = m ? null : restRead(u);
  if (read) { const r = await serial(() => as(db, 'server', read.sql, read.params)); return new Response(JSON.stringify(r.ok ? r.rows : { message: r.error }), { status: r.ok ? 200 : 400 }); }
  if (!m) throw new Error('this test has no network: ' + u);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args), sql = `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`;
  const r = await serial(() => as(db, 'server', sql, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  return r.ok ? new Response(JSON.stringify(r.rows[0].r), { status: 200 }) : new Response(JSON.stringify({ code: r.code, message: r.error }), { status: 400 });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }), j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
const doc = async path => { const g = await rpc('fx_get', { path }); return g && g.exists ? g.data : null; }, put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root' };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const tokenOf = name => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: now, exp: now + 3600, auth_time: now })}.x`;
const call = async (route, body) => { const res = await admin.onRequest({ request: new Request('http://x/api/admin/' + route, { method: 'POST', body: JSON.stringify(body) }), env: ENV, params: { path: [route] } }), j = await res.json().catch(() => ({})); return { status: res.status, ...j }; };
const at = ms => { ENV.SEASON_SHIFT_MS = String(ms - Date.now()); }, feb = (d, h = 12) => Date.UTC(2027, 1, d, h + 5), HOUR = 3600000;
const PEOPLE = ['Ann', 'Bea', 'Cal', 'Dee', 'Eli', 'Fay', 'Out', 'Mut', 'Root'];
for (const n of PEOPLE) { await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(n), { username: n }]); await db.query('insert into public.users (id, data) values ($1, $2)', [n, { username: n, authUid: uidOf(n), orbs: 10000 }]); }
for (const n of ['Bea', 'Cal', 'Eli', 'Mut', 'Out']) { const t = { token: tokenOf(n) }, bank = await call('bank', { ...t, action: 'summary' }); await call('bank', { ...t, action: 'set_default_method', cardId: bank.cards.find(c => c.isMain).id }); }     // (paying needs a card, like on the site)
const env = (who, action, more = {}) => call('envelope', { token: tokenOf(who), action, ...more }), orbs = async n => (await doc('users/' + n)).orbs, sum = async l => { let s = 0; for (const n of l) s += await orbs(n); return s; };
const IN = ['Ann', 'Bea', 'Cal', 'Dee', 'Eli', 'Fay', 'Mut'];
await put('servers/s1', { name: 'S', ownerId: 'Ann', members: IN, roles: [{ id: 'everyone', permissions: ['viewChannels', 'sendMessages'], permsV2: true, position: 0 }, { id: 'quiet', permissions: [], position: 1 }], memberRoles: { Mut: ['quiet'] } });
await put('servers/s1/channels/c1', { name: 'general', type: 'text', overwrites: { quiet: { deny: ['sendMessages'], allow: [] } } });
await put('servers/s1/channels/c2', { name: 'staff', type: 'text', overwrites: { everyone: { deny: ['viewChannels'], allow: [] } } });
await put('dms/d1', { participants: ['Bea', 'Cal'] }); await put('groupDMs/g1', { participants: ['Bea', 'Cal', 'Dee', 'Eli'], ownerId: 'Bea' });
const ch = 'ch:s1:c1';

section('1. Sending one');
at(feb(1, 0) - 60000); check('not before February', (await env('Bea', 'send', { room: ch, amount: 100, people: 2 })).status === 403);
at(Date.UTC(2027, 2, 1, 5)); check('not after it', (await env('Bea', 'send', { room: ch, amount: 100, people: 2 })).status === 403);
at(feb(7)); const all0 = await sum(PEOPLE);
let x = await env('Bea', 'send', { room: ch, amount: 5000, people: 4 }), id = x.id;
check('5,000 Orbs for 4: they leave the sender\'s Main', x.status === 200 && /^[B-DF-HJ-NP-TV-XZ2-9]{12}$/.test(id) && (await orbs('Bea')) === 5000, x);
const d = await doc('referralCodes/redenv_' + id); check('four shares that add up to it', d.shares.length === 4 && d.shares.reduce((a, b) => a + b) === 5000 && d.shares.every(s => s >= 1), d.shares);
check('nothing about the shares goes to the page', !JSON.stringify(x).includes('shares'));
for (const [what, b] of [['no Orbs', { amount: 0, people: 1 }], ['less than 10 each', { amount: 39, people: 4 }], ['half an Orb', { amount: 100.5, people: 2 }], ['minus', { amount: -500, people: 2 }], ['nobody', { amount: 500, people: 0 }], ['more people than are here', { amount: 500, people: 7 }], ['51 people', { amount: 5100, people: 51 }], ['more than you have', { amount: 5001, people: 4 }], ['text', { amount: 'all', people: 2 }]]) { x = await env('Bea', 'send', { room: ch, ...b }); check('refused: ' + what, x.status >= 400 && x.status < 500, x); }
check('refused: a chat they aren\'t in, one they can\'t see, one they can\'t write in, none', (await env('Out', 'send', { room: ch, amount: 100, people: 2 })).status === 403 && (await env('Bea', 'send', { room: 'ch:s1:c2', amount: 100, people: 2 })).status === 403 && (await env('Mut', 'send', { room: ch, amount: 100, people: 2 })).status === 403 && (await env('Bea', 'send', { room: 'x', amount: 100, people: 2 })).status === 400);
check('nothing was taken for any of it', (await orbs('Bea')) === 5000 && (await orbs('Out')) === 10000 && (await orbs('Mut')) === 10000);

section('2. Opening it');
x = await env('Cal', 'open', { id }); check('Cal gets the first share', x.status === 200 && x.got === d.shares[0] && (await orbs('Cal')) === 10000 + x.got && x.envelope.mine === x.got && !JSON.stringify(x).includes('shares'), x);
x = await env('Cal', 'open', { id }); check('...once', !x.got && (await orbs('Cal')) === 10000 + d.shares[0]);
check('not from outside the chat, not to look either', (await env('Out', 'open', { id })).status === 403 && (await env('Out', 'look', { id })).status === 403 && (await orbs('Out')) === 10000);
x = await env('Bea', 'open', { id }); check('the sender only sees who opened it', x.status === 200 && !x.got && x.envelope.opened.length === 1 && (await orbs('Bea')) === 5000);
check('made-up ones', (await env('Cal', 'open', { id: 'BBBBBBBBBBBB' })).status === 410 && (await env('Cal', 'open', { id: '../users/Ann' })).status === 404 && (await env('Cal', 'steal', { id })).status === 400);
await put('users/Bea/meta/blocks', { blocked: ['Dee'], blockedUsers: ['Dee'], list: ['Dee'], users: ['Dee'] }); x = await env('Dee', 'open', { id }); console.log('        (somebody the sender blocked: ' + x.status + ')');
await put('users/Bea/meta/blocks', {});
const many = await Promise.all(['Ann', 'Dee', 'Eli', 'Fay', 'Mut'].map(n => env(n, 'open', { id }))); const paid = many.filter(r => r.got).length;
x = await env('Bea', 'look', { id }); check('five at once for the last shares: nobody twice, never more than four', x.envelope.opened.length === 4 && x.envelope.opened.reduce((a, o) => a + o.n, 0) === 5000 && (await sum(PEOPLE)) === all0, [many.map(r => r.status + ':' + r.got), paid]);
const late = PEOPLE.find(n => IN.includes(n) && n !== 'Bea' && !x.envelope.opened.some(o => o.name === n)); x = await env(late, 'open', { id }); check('who comes too late gets nothing, and is told', x.late === true && !x.got && x.envelope.mine === 0, x);

section('3. What nobody took');
x = await env('Cal', 'send', { room: 'gdm:g1', amount: 900, people: 3 }); const g = x.id, cal = await orbs('Cal'); check('in a group', x.status === 200, x);
const e = await env('Dee', 'open', { id: g }); check('one of three opens it', e.got >= 1);
at(feb(8, 11)); await call('season', { token: tokenOf('Cal'), action: 'status' }); check('nothing comes back before 24 hours are over', (await orbs('Cal')) === cal);
at(feb(8, 13)); check('then it can\'t be opened anymore', (await env('Eli', 'open', { id: g })).status === 410);
x = await call('season', { token: tokenOf('Cal'), action: 'status' }); check('...and the rest is back with the next visit', x.envelopesBack === 900 - e.got && (await orbs('Cal')) === cal + 900 - e.got && !(await doc('referralCodes/redenv_' + g)), [x.envelopesBack, e.got]);
x = await call('season', { token: tokenOf('Cal'), action: 'status' }); check('...once', !x.envelopesBack && (await orbs('Cal')) === cal + 900 - e.got && (await sum(PEOPLE)) === all0, x.envelopesBack);
await call('season', { token: tokenOf('Bea'), action: 'status' }); check('an emptied one is cleaned up, with nothing to give back', !(await doc('referralCodes/redenv_' + id)) && (await sum(PEOPLE)) === all0);
at(feb(28, 23)); x = await env('Bea', 'send', { room: 'dm:d1', amount: 777, people: 1 }); const b0 = await orbs('Bea'); at(feb(28, 23) + 30 * HOUR); await call('season', { token: tokenOf('Bea'), action: 'status' }); check('one from the last evening comes back in March', x.status === 200 && (await orbs('Bea')) === b0 + 777);
at(feb(10)); x = await env('Bea', 'send', { room: 'dm:d1', amount: 500, people: 1 }); check('a DM: for one person', x.status === 200 && (await env('Bea', 'send', { room: 'dm:d1', amount: 500, people: 2 })).status === 400);
let c = await env('Cal', 'cancel', { id: x.id }); check('only the sender can take it back', c.status === 403); c = await env('Bea', 'cancel', { id: x.id }); check('...when its message didn\'t get out', c.status === 200 && c.back === 500 && (await sum(PEOPLE)) === all0, c);
x = await env('Bea', 'send', { room: 'dm:d1', amount: 500, people: 1 }); await env('Cal', 'open', { id: x.id }); check('...not once somebody opened it', (await env('Bea', 'cancel', { id: x.id })).status === 409 && (await sum(PEOPLE)) === all0);
// (somebody with infinite Orbs pays nothing, so nothing comes back either, also once they aren't infinite anymore)
{ const u = await doc('users/Cal'); await put('users/Cal', { ...u, infOrbs: true }); const f = await env('Cal', 'send', { room: ch, amount: 4000, people: 2 }); await put('users/Cal', { ...u, infOrbs: false }); const had = await orbs('Cal'); at(feb(12)); const j = await call('season', { token: tokenOf('Cal'), action: 'status' }); check('sent with infinite Orbs: nothing comes back later', f.status === 200 && !j.envelopesBack && (await orbs('Cal')) === had && !(await doc('referralCodes/redenv_' + f.id)), [f, j.envelopesBack, had, await orbs('Cal')]); at(feb(10)); }
const from = await env('Eli', 'send', { room: ch, amount: 100, people: 2 }); x = await call('terminate', { token: tokenOf('Root'), username: 'Eli' }); for (let i = 0; i < 6 && x.hasMore; i++) { await new Promise(r => setTimeout(r, 1000)); x = await call('terminate', { token: tokenOf('Root'), username: 'Eli' }); }
check('a deleted account\'s envelope is gone with it', !(await doc('users/Eli')) && !(await doc('referralCodes/redenv_' + from.id)), x);
summary();
