// The Publish Rules button's server (functions/_lib/frixion-rules.js) through the real router and database rules (PGlite), with a
// stand-in for Google: who may press it, that only the site's own file goes out, and everything that has to stop it.
// Run: PGLITE=file:///D:/Downloads/pglite-0.5.12/package/dist/index.js node supabase/tests/t-rules.mjs
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), db = await makeDb(), SB = 'http://supabase.test', GOOGLE = 'http://rtdb.test/.settings/rules.json?ns=x';
const FILE = fs.readFileSync(ROOT + 'database.rules.json', 'utf8');
// Google: what is published now, what it was asked, and what it does wrong on purpose
const G = { live: FILE, asked: [], deny: 0, forgets: false };
let queue = Promise.resolve();
const serial = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
globalThis.fetch = async (url, init = {}) => {
  url = String(url && url.url ? url.url : url);
  if (url === GOOGLE) {
    const how = init.method || 'GET'; G.asked.push({ how, body: init.body, auth: init.headers.Authorization });
    if (G.deny && (how === 'PUT' || G.deny !== 400)) return new Response('{"error":"no"}', { status: G.deny });
    if (how === 'PUT') { if (!G.forgets) G.live = init.body; return new Response('{"status":"ok"}'); }
    return new Response(G.live);
  }
  const m = /^http:\/\/supabase\.test\/rest\/v1\/rpc\/(\w+)$/.exec(url); if (!m) throw new Error('this test has no network: ' + url);
  const args = JSON.parse(String(init.body || '{}')), keys = Object.keys(args);
  const r = await serial(() => as(db, 'server', `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))));
  return new Response(JSON.stringify(r.ok ? r.rows[0].r : { code: r.code, message: r.error }), { status: r.ok ? 200 : 400, headers: { 'Content-Type': 'application/json' } });
};
const rpc = async (name, args) => { const r = await globalThis.fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }); const j = await r.json(); if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j)); return j; };
let site = FILE;   // (the file on the site)
const ASSETS = { fetch: async r => { ASSETS.last = new URL(r.url).pathname; return new Response(site); } };
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', RTDB_RULES_URL: GOOGLE, ASSETS };
const admin = await import(pathToFileURL(ROOT + 'functions/api/admin/[[path]].js').href), R = await import(pathToFileURL(ROOT + 'functions/_lib/frixion-rules.js').href);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const tokenOf = name => { const now = Math.floor(Date.now() / 1000), uid = uidOf(name); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uid, n: name, iat: now, exp: now + 3600 })}.x`; };
const ask = async (body, env = ENV, method = 'POST') => { const res = await admin.onRequest({ request: new Request('http://x/api/admin/rules', method === 'POST' ? { method, body: JSON.stringify(body) } : { method }), env, params: { path: ['rules'] } }); return { status: res.status, ...(await res.json().catch(() => ({}))) }; };
const quiet = async fn => { const e = console.error, l = console.log; console.error = console.log = () => {}; try { return await fn(); } finally { console.error = e; console.log = l; } };
// each case starts with these live rules and nothing asked; at most 20 presses a minute count, so the clock moves on for each
const real = Date.now; let ahead = 0; Date.now = () => real() + ahead;
const run = (live, action, more = {}, env = ENV, who = 'Root') => { G.live = live; G.asked = []; ahead += 61000; return quiet(() => ask({ token: tokenOf(who), action, ...more }, env)); };
const puts = () => G.asked.filter(a => a.how === 'PUT');
const change = fn => { const r = JSON.parse(FILE); fn(r.rules); return JSON.stringify(r); };
const OLD = change(r => { delete r.hall; }), NUM = R.rulesState(JSON.parse(FILE).rules, JSON.parse(FILE).rules);

for (const [name, more] of [['Root', {}], ['Owen', { owner: true, ownerGrantedBy: 'Root' }], ['Cora', { coOwner: true }], ['Adam', { admin: true }], ['Mia', {}]])
  await rpc('fx_commit', { writes: [{ path: 'users/' + name, set: { username: name, displayName: name, authUid: uidOf(name), createdAt: 1, ...more } }, { path: 'accounts/' + uidOf(name), set: { username: name } }] });
await rpc('fx_commit', { writes: [{ path: 'config/ownerGrants', set: { list: { Owen: { by: 'Root' } } } }] }).catch(() => {});

section('1. The file itself');
check('Frixion\'s rules may go out', R.rulesProblem(JSON.parse(FILE).rules) === '' && NUM === 'published', R.rulesProblem(JSON.parse(FILE).rules));
const wrong = { 'no rules': null, 'no number': change(r => { delete r.rulesVersion; }), 'open to read': change(r => { r['.read'] = 'auth != null'; }), 'open to write': change(r => { r['.write'] = false; }),
  'true somewhere': change(r => { r.hall['.read'] = true; }), '"true" somewhere': change(r => { r.ocrng.x = { $y: { '.write': ' (true) ' } }; }) };
for (const k in wrong) check('refused: ' + k, R.rulesProblem(wrong[k] && JSON.parse(wrong[k]).rules) !== '');

section('2. Who may press it');
for (const who of ['Owen', 'Cora', 'Adam', 'Mia']) for (const action of ['check', 'publish']) { const r = await run(OLD, action, {}, ENV, who); check(`${who} can't ${action}`, r.status === 403 && !G.asked.length, r); }
{ G.asked = []; const r = await quiet(() => ask({ action: 'publish' })), t = await quiet(() => ask({ token: 'x.y.z', action: 'publish' })), g = await ask(null, ENV, 'GET'); check('nor anyone without a sign-in, nor a GET', [r, t].every(x => x.status >= 400 && x.status < 500) && g.status === 404 && !G.asked.length, [r, t, g]); }
await rpc('fx_commit', { writes: [{ path: 'users/Root', update: { sfMode: true } }] });
check('nor the Owner in Safe Mode', (await run(OLD, 'publish')).status === 403 && !G.asked.length); await rpc('fx_commit', { writes: [{ path: 'users/Root', update: { sfMode: false } }] });

section('3. Checking');
check('the same rules', (await run(FILE, 'check')).state === 'published' && !puts().length);
check('the same in another order and without spaces', (await run(JSON.stringify({ rules: Object.fromEntries(Object.entries(JSON.parse(FILE).rules).reverse()) }), 'check')).state === 'published');
for (const [n, live] of [['older ones', OLD], ['one word changed', FILE.replace('auth != null', 'auth == null')], ['comments and one word changed', '// mine\n' + FILE.replace('auth != null', 'auth == null')], ['open for everyone', '{"rules":{".read":true,".write":true}}'], ['none', 'null']]) check(n + ' are old', (await run(live, 'check')).state === 'old' && !puts().length);
const TYPED = '// from https://x.test, "mine"\n' + FILE.replace('"presence": {', '/* who is "online" */ "presence": {').replace(/\}\s*\}\s*$/, '},\n}'); check('the same with comments and a comma too many', (await run(TYPED, 'check')).state === 'published' && (() => { try { JSON.parse(TYPED); return false; } catch (_) { return true; } })());
const NEWER = change(r => { r.rulesVersion.$v['.read'] = "auth != null && $v === '9999'"; }); check('newer ones are newer', (await run(NEWER, 'check')).state === 'newer');
check('it asks as Frixion\'s server, for its own file', G.asked.every(a => a.auth === 'Bearer owner') && ASSETS.last === '/database.rules.json', [G.asked, ASSETS.last]);

section('4. Publishing');
{ const r = await run(OLD, 'publish'); check('the file goes out as it is', r.state === 'published' && r.done === true && puts().length === 1 && puts()[0].body === FILE && G.live === FILE, r); }
{ const r = await run(OLD, 'publish', { rules: '{"rules":{".read":true}}', text: 'x', body: 'x', file: 'x', url: 'http://evil.test', path: '/index.html' }); check('whatever the page sends along is ignored', r.done === true && puts()[0].body === FILE && ASSETS.last === '/database.rules.json', r); }
check('already published: nothing is sent', (await run(FILE, 'publish')).state === 'published' && !puts().length);
{ const r = await run(NEWER, 'publish'); check('never back to older rules', r.status === 409 && !puts().length && G.live === NEWER, r); }
{ const r = await run(change(r => { r.gavin = { '.read': 'auth != null' }; }), 'publish'); check('a part the file doesn\'t have stops it and is named', r.status === 409 && /gavin/.test(r.error) && !puts().length, r); }
{ const r = await run('// mine\n' + NEWER, 'publish'); check('nor with comments in the live ones', r.status === 409 && /newer/.test(r.error) && !puts().length, r); }
{ const r = await run(change(r => { r.hall.extra = { '.read': 'auth != null' }; }), 'publish'); check('the same number, but something deep inside is only live: stops, named', r.status === 409 && /hall\/extra/.test(r.error) && !puts().length, r); }
{ const r = await run(change(r => { r.hall.extra = { '.read': 'auth != null' }; r.rulesVersion.$v['.read'] = "auth != null && $v === '495'"; }), 'publish'); check('with a raised number a section may lose something', r.done === true && G.live === FILE, r); }
for (const [n, live] of [['nothing', 'null'], ['half a file', FILE.slice(0, 9000)]]) { const r = await run(live, 'publish'); check('live rules that can\'t be read stay: ' + n, r.status === 409 && !puts().length && G.live === live, r); }
check('only the two actions', (await run(OLD, 'delete')).status === 400 && !G.asked.length);

section('5. When something is wrong');
for (const k of Object.keys(wrong).filter(k => wrong[k])) { site = wrong[k]; const r = await run(OLD, 'publish'); check('not sent: ' + k, r.status === 500 && !G.asked.length, r); }
site = '<!DOCTYPE html><html></html>'; check('not sent: the start page instead of the file', (await run(OLD, 'publish')).status === 500 && !G.asked.length); site = FILE;
for (const d of [401, 403]) { G.deny = d; const r = await run(OLD, 'publish'); check(`Google says ${d}: by hand`, r.status === 502 && r.code === 'rules-key' && /by hand/.test(r.error), r); }
G.deny = 400; { const r = await run(OLD, 'publish'); check('Firebase refuses the file', r.status === 502 && /refused/.test(r.error) && G.live === OLD, r); }
G.deny = 503; check('Firebase is down', /didn't answer/.test((await run(OLD, 'publish')).error)); G.deny = 0;
G.forgets = true; check('it only says published once Firebase shows them', (await run(OLD, 'publish')).status === 502); G.forgets = false;
check('a copy without its own rules address asks nobody', (await run(OLD, 'publish', {}, { ...ENV, RTDB_RULES_URL: '' })).status === 503 && !G.asked.length);
check('nor one without the file', (await run(OLD, 'publish', {}, { ...ENV, ASSETS: undefined })).status === 503 && !G.asked.length);
{ await run(FILE, 'check'); let last; for (let i = 0; i < 21; i++) last = await quiet(() => ask({ token: tokenOf('Root'), action: 'check' })); check('too many presses in a minute', last.status === 429, last); }
Date.now = real; process.exit(summary() ? 1 : 0);
