// Searching a chat (fdb.js, search): the page asks the message tables themselves, as the one who is signed in. Real supabase-js against a real
// Postgres 17 and the real PostgREST: who may read what, the words, the pages, and how long it takes in a long chat.
//   PG_SOCK=<socket folder> DB=<a database with supabase/sql> PGRST=<postgrest> NPM_FILES=.../node_modules node supabase/tests/t-search.mjs
import { spawn, execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { createClient } = require(process.env.NPM_FILES + '/@supabase/supabase-js'), createFdb = require('../../fdb.js'), { Timestamp } = createFdb;
const SOCK = process.env.PG_SOCK || '/var/tmp/frixion-pg17/sock', DB = process.env.DB || 'search', PORT = 3197, KEY = 'a-secret-for-this-test-only-0123456789', HOST = `http://127.0.0.1:${PORT}`;
let bad = 0, n = 0; const check = (name, got, want = true) => { n++; const good = JSON.stringify(got) === JSON.stringify(want); if (!good) { bad++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); } else console.log('ok  ', name); };
const rest = spawn(process.env.PGRST || '/tmp/frixion-lab/postgrest/postgrest', [], { stdio: 'ignore', env: { ...process.env, PGRST_DB_URI: `postgresql://postgres@/${DB}?host=${SOCK}&port=55417`, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: KEY, PGRST_SERVER_PORT: String(PORT), PGRST_DB_MAX_ROWS: '1000', PGRST_LOG_LEVEL: 'error' } });
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), jwt = c => { const t = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64(c); return t + '.' + createHmac('sha256', KEY).update(t).digest('base64url'); };
const uid = name => 'uid-' + name.toLowerCase(), SERVER = jwt({ role: 'service_role' }), now = Date.now(), T = m => ({ $t: now - m * 60000 });
const person = name => jwt({ role: 'authenticated', aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid(name), exp: Math.floor(now / 1000) + 3600, firebase: { sign_in_provider: 'custom' } });
for (let i = 0; i < 100; i++) { try { const r = await fetch(HOST + '/config?limit=1', { headers: { Authorization: 'Bearer ' + SERVER } }); if (r.ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
const put = async w => { for (let i = 0; i < w.length; i += 200) { const r = await fetch(HOST + '/rpc/fx_commit', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + SERVER }, body: JSON.stringify({ writes: w.slice(i, i + 200) }) }); if (!r.ok) throw new Error('not saved: ' + (await r.text()).slice(0, 300)); } };
const as = name => { const token = name ? person(name) : ''; let last = 0; const net = async (u, o) => { const h = new Headers(o.headers); if (token) h.set('Authorization', 'Bearer ' + token); else h.delete('Authorization'); h.delete('apikey'); const t = performance.now(), r = await fetch(String(u).replace('/rest/v1', ''), { ...o, headers: h }); last = performance.now() - t; return r; };
  const f = createFdb(createClient(HOST, 'local', { auth: { persistSession: false }, global: { fetch: net } }), { storage: null }); f.took = () => Math.round(last); return f; };
const EV = more => [{ id: 'everyone', name: '@everyone', color: null, permissions: ['viewChannels', 'sendMessages', 'readMessageHistory'], position: 0, permsV2: true, ...more }], user = u => [{ path: 'accounts/' + uid(u), set: { username: u } }, { path: 'users/' + u, set: { username: u, authUid: uid(u), orbs: 1 } }];
const C = 'servers/s1/channels/', msg = (text, i, more = {}) => ({ uid: 'Ann', username: 'Ann', text, createdAt: T(i), ...more }), words = ['forwarded.text', 'forwarded.from', 'poll.question', 'text'];
try {
  await put([...user('Ann'), ...user('Bob'), ...user('Eve'), { path: 'servers/s1', set: { name: 'S', ownerId: 'Ann', members: ['Ann', 'Bob'], createdAt: T(9e4), inviteCode: 'aaaa1111', roles: EV(), memberRoles: {} } },
    { path: C + 'open', set: { name: 'open', type: 'text', createdAt: T(9e4), position: 0 } }, { path: C + 'secret', set: { name: 'secret', type: 'text', createdAt: T(9e4), position: 1, overwrites: { everyone: { allow: [], deny: ['viewChannels'] } } } },
    ...[['a1', msg('A Zebra', 50)], ['a2', msg('100% sure', 49)], ['a3', msg('100 sure', 48)], ['a4', msg('under_score', 47)], ['a5', msg('underXscore', 46)], ['a6', msg('say "hi", (now) and\\or', 45)], ['a7', msg('a *star*', 44)], ['a8', msg('', 43, { forwarded: { from: 'Zebra Zed', text: 'x' } })], ['a9', msg('', 42, { poll: { question: 'zebra?', answers: [] } })], ['b1', msg('', 41, { forwarded: { from: 'Z', text: 'the ZEBRA' } })], ['b2', msg('zebra just now', 1)]].map(([id, set]) => ({ path: C + 'open/messages/' + id, set })),
    { path: C + 'secret/messages/x1', set: msg('zebra secret', 30) }, { path: 'dms/Ann_Bob', set: { participants: ['Ann', 'Bob'], createdAt: T(9e4) } }, { path: 'dms/Ann_Bob/messages/d1', set: msg('zebra dm', 30) },
    { path: 'groupDMs/g1', set: { participants: ['Ann', 'Bob'], name: 'G', createdAt: T(9e4), ownerId: 'Ann' } }, { path: 'groupDMs/g1/messages/g1', set: msg('zebra group', 30) },
    { path: 'servers/s1/threads/t1', set: { name: 'T', channelId: 'open', createdAt: T(9e4), createdBy: 'Ann' } }, { path: 'servers/s1/threads/t1/messages/t1', set: msg('zebra thread', 30) },
    ...Array.from({ length: 20000 }, (_, i) => ({ path: C + 'long/messages/' + String(i).padStart(6, '0'), set: msg('message ' + i + (i % 100 ? '' : ' lantern') + ' and some more words to read', 30000 - i) })).concat({ path: C + 'long', set: { name: 'long', type: 'text', createdAt: T(9e4), position: 2 } }).reverse()]);
  const find = async (who, path, q, o = {}) => (await as(who).collection(path).search(q, words, { before: Timestamp.fromMillis(now - (o.before || 5) * 60000), limit: o.limit || 50 }).catch(e => [{ id: 'refused: ' + e.message }])).map(m => m.id).join();
  check('text, forwarded messages and polls, newest first, only from before the time', await find('Bob', C + 'open/messages', 'zebra'), 'b1,a9,a8,a1');
  check('% is a sign, not "anything"', await find('Bob', C + 'open/messages', '100% s'), 'a2'); check('so is _', await find('Bob', C + 'open/messages', 'under_s'), 'a4');
  check('quotes, commas, brackets and a backslash', await find('Bob', C + 'open/messages', 'say "hi", (now) and\\or'), 'a6'); check('a star', await find('Bob', C + 'open/messages', '*star*'), 'a7');
  check('a try to add a condition is only words', await find('Bob', C + 'open/messages', '",id.not.is.null,data->>text.ilike."'), '');
  check('the owner finds what is in the secret channel', await find('Ann', C + 'secret/messages', 'zebra'), 'x1'); check('a member who may not see it does not', await find('Bob', C + 'secret/messages', 'zebra'), '');
  for (const [p, id] of [[C + 'open/messages', 'b1,a9,a8,a1'], ['servers/s1/threads/t1/messages', 't1'], ['dms/Ann_Bob/messages', 'd1'], ['groupDMs/g1/messages', 'g1']]) { check('Bob in ' + p, await find('Bob', p, 'zebra'), id); check('somebody who is not in it: ' + p, await find('Eve', p, 'zebra'), ''); }
  const out = await find('', C + 'open/messages', 'zebra'); check('signed out', /^refused|^$/.test(out));
  const bob = as('Bob'), long = bob.collection(C + 'long/messages'), one = await long.search('lantern', words, { before: Timestamp.fromMillis(now), limit: 50 }), t1 = bob.took(), two = await long.search('lantern', words, { before: one.at(-1).createdAt, limit: 50 });
  check('200 of 20,000: 50 at a time without a hole', [one.length, one[0].id, two[0].id, two.length], [50, '019900', '014900', 50]);
  const none = await long.search('nowhere in it', words, { before: Timestamp.fromMillis(now), limit: 50 }), t2 = bob.took(); check('nothing found', none.length, 0);
  console.log('20,000 messages: found in', t1, 'ms, read to the end in', t2, 'ms'); check('fast enough', t1 < 1500 && t2 < 1500);
} catch (e) { bad++; console.log('FAIL', e); }
rest.kill(); console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
