// SapphireAI: Code jobs that need more requests than one call of the server may send (50 on Cloudflare's free plan), and long
// Chat answers. The real server file with the real SQL in memory, a fake AI and a fake GitHub, and every call with its own
// limit. Run: node t-aijobs.mjs (see harness.mjs)
import { AsyncLocalStorage } from 'node:async_hooks';
import { makeDb, as, uidOf, section, check, summary } from './harness.mjs';

const SB = 'http://supabase.test', AI = 'http://ai.test/v1/chat/completions', GH = 'http://github.test', SELF = 'http://self.test/api/admin/ai';
const LIMIT = 48;   // (50, and two that a fresh copy of the server needs for Google)
const db = await makeDb();
const here = new AsyncLocalStorage(), calls = [];   // every call of the server: { action, n (requests), refused }
const S = { files: new Map(), commits: [], asked: 0, clock: 0, tick: 0, busyKeys: 0, self: 'ok', selfCalls: [], onPut: null, onAsk: null };
const now0 = Date.now.bind(Date);
Date.now = () => now0() + S.clock;   // (the tests move the clock)
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// ---------------- the database, GitHub and the AI ----------------
let line = Promise.resolve();
async function rpc(name, args) {
  const keys = Object.keys(args), vals = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  const p = line.then(() => as(db, 'server', `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, vals));
  line = p.catch(() => {});
  return p;
}
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const doc = async path => { const r = await rpc('fx_get', { path }); return r.rows[0].r && r.rows[0].r.exists ? r.rows[0].r.data : null; };
let shas = 0;
async function github(url, init) {
  const path = decodeURIComponent((/\/contents\/(.+)$/.exec(url.pathname) || [])[1] || ''), cur = S.files.get(path), method = init.method || 'GET';
  if (/\/git\/trees\//.test(url.pathname)) return J({ tree: [...S.files.keys()].map(p => ({ type: 'blob', path: p })) });
  if (method === 'GET') return cur ? J({ type: 'file', encoding: 'base64', size: cur.text.length, content: Buffer.from(cur.text).toString('base64'), sha: cur.sha }) : J({ message: 'Not Found' }, 404);
  const b = JSON.parse(init.body), sha = String(++shas).padStart(40, '0');
  if (cur && b.sha !== cur.sha) return J({ message: 'sha does not match' }, 409);
  if (method === 'DELETE') S.files.delete(path); else S.files.set(path, { text: Buffer.from(b.content, 'base64').toString(), sha });
  S.commits.push(path);
  if (S.onPut) await S.onPut(S.commits.length);
  return J({ content: { sha }, commit: { sha, html_url: `https://github.test/c/${sha}` } });
}
// The AI's answer depends only on what it is sent: "job:<plan>" in the message, and how many answers came after it. An answer
// that is asked for twice is the same one, and S.asked counts it.
const list = (n, from = 0) => Array.from({ length: n }, (_, i) => `src/f${from + i}.js`);
const read = (n, from) => ({ action: 'read_files', files: list(n, from), message: 'Reading' });
const write = (n, from) => ({ action: 'write_files', changes: list(n, from).map(path => ({ path, op: 'upsert', content: `new ${path}\n` })), commitMessage: 'Change', message: 'Writing' });
const done = { action: 'done', message: 'All done.' };
const PLANS = {
  small: [read(3), write(3), done],
  big: [...[0, 1, 2, 3, 4, 5, 6, 7].map(i => read(6, i * 6)), ...[0, 1, 2, 3, 4, 5].map(i => write(16, i * 16)), done],
  mid: [read(6), write(16), write(16, 16), write(16, 32), done],
  short: [read(3), write(5), done],
  medium: [read(6), write(8), done],
  endless: Array.from({ length: 40 }, (_, i) => read(1, i)),
  ask: [{ action: 'ask_question', question: { prompt: 'Which one?', options: ['A', 'B'] }, message: 'A question.' }, write(16), write(16, 16), done],
};
const SWARM = {
  Architect: { action: 'done', files: list(4), tasks: [{ role: 'Builder 1', focus: 'a' }, { role: 'Builder 2', focus: 'b' }], message: 'Plan' },
  'Builder 1': write(4), 'Builder 2': write(4),
  Reviewer: { ...write(4), changes: [...write(4).changes, ...Array.from({ length: 12 }, (_, i) => ({ path: `new/n${i}.js`, op: 'upsert', content: 'x' }))], message: 'Merged.' },
};
async function model(init) {
  const body = JSON.parse(init.body), key = String(new Headers(init.headers).get('authorization')), msgs = body.messages;
  if (Number((/k(\d)/.exec(key) || [])[1]) <= S.busyKeys) return J({ error: { message: 'Too many requests' } }, 429);
  S.clock += S.tick; S.asked++;
  const at = msgs.findLastIndex(m => m.role === 'user' && /job:\w+|chat:\d+/.test(m.content)), text = msgs[at].content;
  const chat = /chat:(\d+):(\d+)/.exec(text);
  if (chat) {   // an answer of <seconds>, written with <characters> a second
    let i = 0; const enc = new TextEncoder(), [, sec, per] = chat.map(Number);
    return new Response(new ReadableStream({ async pull(c) {
      if (i++ >= sec) { c.enqueue(enc.encode('data: [DONE]\n\n')); return c.close(); }
      S.clock += 1000; await new Promise(r => setTimeout(r, 3));
      c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: `w${i} `.padEnd(per, 'x') } }] })}\n\n`));
    } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  }
  const n = msgs.slice(at).filter(m => m.role === 'assistant').length, role = (/parallel swarm of .+ workers as "([^"]+)"/.exec(msgs[0].content) || [])[1];
  if (S.onAsk) await S.onAsk(n);
  return J({ choices: [{ message: { content: JSON.stringify(role ? SWARM[role] : PLANS[/job:(\w+)/.exec(text)[1]][n]) } }], usage: { total_tokens: 100 } });
}
globalThis.fetch = async (input, init = {}) => {
  const url = String(input.url || input), c = here.getStore();
  if (c && ++c.n > LIMIT) { c.refused++; throw new Error('Too many subrequests by single Worker invocation.'); }
  if (url.startsWith(SB)) { const r = await rpc(url.split('/').pop(), JSON.parse(init.body || '{}')); return r.ok ? J(r.rows[0].r) : J({ code: r.code, message: r.error }, 400); }
  if (url.startsWith(GH)) {
    const r = await github(new URL(url), init);
    if (!S.moved) return r;
    if (c && ++c.n > LIMIT) { c.refused++; throw new Error('Too many subrequests by single Worker invocation.'); }   // (a renamed repo: every request is sent on once, and that counts too)
    return Object.defineProperty(r, 'redirected', { value: true });
  }
  if (url.startsWith(AI)) return model(init);
  if (url === SELF) {   // the server calls itself: a call of its own (Cloudflare allows 16 in a row)
    S.selfCalls.push(init);
    const depth = ((c && c.depth) || 0) + 1;
    return S.self !== 'ok' || depth > 16 ? new Response('error code: 1019', { status: 500 }) : call(new Request(url, init), 1, depth);
  }
  throw new Error('no such address here: ' + url);
};

// ---------------- the server, and two pages ----------------
const ENV = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'test-secret', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', AI_TEST_URL: AI, AI_TEST_KEYS: 'k1,k2,k3,k4,k5,k6,k7,k8', GITHUB_API_URL: GH };
const FILE = '../../functions/api/admin/[[path]].js', COPIES = { 1: await import(FILE), 2: await import(FILE + '?2') };   // (two copies that don't share their memory, as on Cloudflare)
const open = new Set();
function call(request, copy = 1, depth = 0) {
  return request.clone().json().then(b => {
    const c = { action: b.action, n: 0, refused: 0, depth };
    calls.push(c);
    return here.run(c, () => COPIES[copy].onRequest({ request, env: ENV, params: { path: ['ai'] }, waitUntil(p) { const q = Promise.resolve(p).catch(() => {}).finally(() => open.delete(q)); open.add(q); } }));
  });
}
const quiet = async () => { while (open.size) await Promise.all([...open]); };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = name => { const t = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: t, exp: t + 3600 })}.x`; };
const post = (name, body, copy) => call(new Request(SELF, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ token: token(name), ...body }) }), copy);
const ai = async (name, body, copy) => { const r = await post(name, body, copy); return { status: r.status, ...(await r.json()) }; };
// One request of the page with its events; leave: the page is closed once it began
async function stream(name, body, { copy = 1, leave = false } = {}) {
  const r = await post(name, { stream: true, ...body }, copy);
  if (!/event-stream/.test(r.headers.get('content-type'))) return { status: r.status, json: await r.json() };
  const reader = r.body.getReader(), dec = new TextDecoder(), out = { status: r.status }; let buf = '';
  for (;;) {
    const { value, done: end } = await reader.read(); if (end) return out;
    buf += dec.decode(value, { stream: true });
    const frames = buf.split('\n\n'); buf = frames.pop();
    for (const f of frames) { const m = /^event: (.*)\ndata: (.*)$/.exec(f); if (m) out[m[1]] = JSON.parse(m[2]); }
    if (leave && out.start) { await reader.cancel(); return out; }
  }
}
// The new page asks for the next call as long as there is more
async function page(name, body, o) {
  for (let i = 0; i < 40; i++) {
    const r = await stream(name, body, o);
    if (!r.done || !r.done.more) return r;
    body = { action: 'continue', chatId: r.done.chatId, runId: r.done.runId };
  }
  return {};
}
// A page of v4.92 only polls while a chat is working
async function polls(name, times = 60, copy = 1) {
  for (let i = 0; i < times; i++) { S.clock += 1800; const p = await ai(name, { action: 'poll' }, copy); if (!p.chats.some(c => c.run && c.run.status === 'running')) return p; }
  return null;
}
const job = (key, extra) => ({ action: 'send', mode: 'code', env: 'cloud', repo: 'dev/app', branch: 'main', perm: 'turbo', prompt: `job:${key}`, ...extra });
const chatOf = async name => ((await doc('aiChats/' + name)) || { chats: [] }).chats[0];
const answer = c => (c ? c.messages[c.messages.length - 1] : {});
const used = async name => ((await doc('aiUsage/' + name)) || { used: 0 }).used;
async function person(name, extra = {}) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 0, ...extra }]);
  await put('aiUsage/!github_' + name, { connected: true, token: 'ghp_x', login: 'dev', scopeMode: 'all', selectedRepos: [], reposCache: [] });
}
let before = 0;
async function fresh(name) {
  await quiet(); await ai(name, { action: 'clear_chats' });
  S.files.clear(); list(120).forEach(p => S.files.set(p, { text: `old ${p}\n`, sha: 'a'.repeat(40) }));
  Object.assign(S, { commits: [], asked: 0, tick: 0, busyKeys: 0, moved: false, self: 'ok', selfCalls: [], onPut: null, onAsk: null });
  calls.length = 0; before = await used(name);
}
const most = () => Math.max(...calls.map(c => c.n)), total = () => calls.reduce((n, c) => n + c.n, 0), refused = () => calls.reduce((n, c) => n + c.refused, 0);
// Finished: every file saved exactly once and named in the chat, no call over its limit, every answer of the AI asked for and counted once
async function finished(what, name, files, answers, text = 'All done.') {
  await quiet();
  const c = await chatOf(name), a = answer(c), once = new Set(S.commits).size === S.commits.length;
  check(`${what}: done, ${files} files saved once and named`, c.run.status === 'done' && a.text === text && S.commits.length === files && once && (a.commits || []).length === files,
    { status: c.run.status, text: a.text, saved: S.commits.length, once, named: (a.commits || []).length, asked: S.asked });
  check(`${what}: ${total()} requests in ${calls.length} calls, ${most()} at most, none refused`, refused() === 0 && most() <= LIMIT, calls.map(x => `${x.action} ${x.n}`));
  check(`${what}: the AI was asked ${answers} times, and each answer counts once`, S.asked === answers && await used(name) - before === answers * 100 && a.tokens === answers * 100, { asked: S.asked, used: await used(name) - before, tokens: a.tokens });
}

await person('Ann'); await person('Ben'); await person('Cleo', { coowner: true }); await person('Dora'); await person('Eli');

section('One call is enough');
await fresh('Ann'); await page('Ann', job('small'));
await finished('small job', 'Ann', 3, 3);
check('in one call', calls.length === 1, calls);
await fresh('Ann'); S.files.get('src/f7.js').text = 'new src/f7.js\n';   // (it has that text already: it's still written, as always)
await page('Ann', job('medium'));
await finished('read 6, save 8', 'Ann', 8, 3);
check('in one call', calls.length === 1, calls);

section('A very large job, with the page open');
await fresh('Ann'); await page('Ann', job('big'));
await finished('large job', 'Ann', 96, 15);
check('it needed several hundred requests', total() > 300, total());

section('The same job on a page of v4.92 (it only polls)');
await fresh('Ann');
{ const r = await stream('Ann', job('big')); check('the first part ends with the chat still working', r.done && r.done.chats[0].run.status === 'running' && !('continuation' in r.done.chats[0].run), r.done); }
check('its polls bring the job to the end', await polls('Ann'));
await finished('large job', 'Ann', 96, 15);

section('With the page closed');
await fresh('Ann'); S.tick = 6000;
await stream('Ann', job('mid'), { leave: true });
await finished('closed page', 'Ann', 48, 5);
check('the server went on by itself, and the chat is marked as unread', S.selfCalls.length > 0 && (await chatOf('Ann')).unread === true, S.selfCalls.length);
{ const n = S.commits.length; await Promise.all([1, 2].map(() => call(new Request(SELF, S.selfCalls[0])))); await quiet(); check('the same call sent again does nothing', S.commits.length === n && S.asked === 5); }
await fresh('Ann'); S.tick = 6000; S.self = 'refused';
await stream('Ann', job('mid'), { leave: true }); await quiet();
{ const c = await chatOf('Ann'); check('if it can\'t call itself, the job waits', c.run.status === 'running' && c.run.waiting > 0 && S.commits.length < 48, c.run.status); }
S.tick = 0; await polls('Ann');
await finished('opened again', 'Ann', 48, 5);

section('Only one call has the job');
await fresh('Ann');
{
  const r = await stream('Ann', job('mid')), next = { action: 'continue', chatId: r.done.chatId, runId: r.done.runId };
  const other = await stream('Ben', next);
  check('someone else can\'t go on with it', other.json && other.json.skipped === true && !other.json.chats.length, other);
  const two = await Promise.all([page('Ann', next), page('Ann', next, { copy: 2 })]);
  check('of two at once one is told that it runs already', two.filter(x => x.json && x.json.skipped).length === 1, two.map(x => Object.keys(x)));
}
await finished('two at once', 'Ann', 48, 5);

section('A call that is gone without a word');
await fresh('Ann');
{   // it hangs in an answer of the AI; another copy takes the job over after 5 minutes, then the answer comes after all
  let go, hung = new Promise(res => { S.onAsk = n => { if (n !== 2) return; S.onAsk = null; res(); return new Promise(r => { go = r; }); }; });
  const first = stream('Ann', job('short')); await hung;
  S.clock += 60000; await ai('Ann', { action: 'poll' }, 2); check('not after a minute', (await chatOf('Ann')).run.status === 'running' && S.asked === 3, S.asked);
  S.clock += 5 * 60000; await ai('Ann', { action: 'poll' }, 2);
  const c = await chatOf('Ann'); check('after 5 minutes it goes on where it was', c.run.status === 'done' && S.commits.length === 5 && new Set(S.commits).size === 5, { status: c.run.status, saved: S.commits });
  go(); const late = await first; await quiet();
  check('the late one changes nothing', !late.done && (await chatOf('Ann')).messages.length === 2 && S.commits.length === 5, late);
  check('all four answers are counted', await used('Ann') - before === 400, await used('Ann') - before);
}
await fresh('Ann');
{   // it hangs right after the third file was saved
  let go, hung = new Promise(res => { S.onPut = n => { if (n !== 3) return; S.onPut = null; res(); return new Promise(r => { go = r; }); }; });
  const first = stream('Ann', job('short')); await hung;
  S.clock += 6 * 60000; await ai('Ann', { action: 'poll' }, 2); go(); await first; await quiet();
  const c = await chatOf('Ann'); check('files that were saved already aren\'t saved again', c.run.status === 'done' && S.commits.length === 5 && new Set(S.commits).size === 5 && answer(c).commits.length === 5, S.commits);
}

section('Stop');
await fresh('Ann');
{   // through another copy of the server, while files are being saved
  S.onPut = async n => { if (n === 4) { const c = await chatOf('Ann'); await ai('Ann', { action: 'stop', chatId: c.id }, 2); S.clock += 9000; } };
  await page('Ann', job('mid')); await quiet();
  const c = await chatOf('Ann'); check('no file after it, and the chat names the saved ones', c.run.status === 'stopped' && S.commits.length === 4 && answer(c).stopped && answer(c).commits.length === 4, { saved: S.commits.length, a: answer(c) });
}
await fresh('Ann');
{   // while it waits for the next call
  const r = await stream('Ann', job('mid')), n = S.commits.length;
  await ai('Ann', { action: 'stop', chatId: r.done.chatId, runId: r.done.runId });
  const c = await chatOf('Ann'); check('a waiting job stops at once and names its files', c.run.status === 'stopped' && n > 0 && answer(c).commits.length === n, answer(c));
  await stream('Ann', { action: 'continue', chatId: r.done.chatId, runId: r.done.runId }); await polls('Ann', 4); await quiet();
  check('nothing goes on after it', S.commits.length === n);
}

await fresh('Ann');
{   // through another copy, while the first answer of ULTRACODE is on its way
  S.onAsk = async () => { S.onAsk = null; await ai('Ann', { action: 'stop', chatId: (await chatOf('Ann')).id }, 2); };
  await page('Ann', job('swarm', { ultracode: true })); await quiet();
  check('ULTRACODE stopped during an answer: nothing is saved, and the answer counts', (await chatOf('Ann')).run.status === 'stopped' && S.asked === 1 && !S.commits.length && await used('Ann') - before === 100, { asked: S.asked, used: await used('Ann') - before });
}

section('ULTRACODE, Manual approval, questions');
await fresh('Ann'); await page('Ann', job('swarm', { ultracode: true }));
await finished('ULTRACODE', 'Ann', 16, 4, 'Merged.');
await fresh('Ann'); S.busyKeys = 5; await page('Ann', job('swarm', { ultracode: true }));
await finished('ULTRACODE with a busy AI', 'Ann', 16, 4, 'Merged.');
S.tick = 0; await fresh('Ann');
{
  const r = await page('Ann', job('mid', { perm: 'manual' }));
  check('asks before it saves anything', r.approval && r.approval.pendingApproval.changes.length === 16 && !S.commits.length, Object.keys(r));
  await page('Ann', { action: 'answer', chatId: r.approval.chatId, approved: true });
  await finished('approved', 'Ann', 16, 2, 'Applied 16 approved change(s).');
}
await fresh('Ann');
{
  const r = await page('Ann', job('ask')); check('a question stops the job', !!r.question && !S.commits.length, Object.keys(r));
  await page('Ann', { action: 'answer', chatId: r.question.chatId, answer: 'A' });
  await quiet(); const c = await chatOf('Ann'); check('the answer goes on with it', c.run.status === 'done' && S.commits.length === 32 && refused() === 0, { status: c.run.status, saved: S.commits.length });
}

await fresh('Ann'); S.tick = 9000;
await stream('Ann', job('swarm', { ultracode: true }), { leave: true });
await finished('ULTRACODE with the page closed', 'Ann', 16, 4, 'Merged.');
check('in more than one call', calls.length > 1, calls.length);

section('Limits');
await fresh('Ann'); S.moved = true;
await page('Ann', job('big'));
await finished('a renamed repo (every request to GitHub counts twice)', 'Ann', 96, 15);
await fresh('Ann'); S.busyKeys = 7; await page('Ann', job('mid'));
await finished('7 of 8 keys busy', 'Ann', 48, 5);
await fresh('Ann'); await page('Ann', job('endless')); await quiet();
{ const c = await chatOf('Ann'); check('16 answers for one message, then it says so', S.asked === 16 && c.run.status === 'done' && /^Stopped after 16 steps\./.test(answer(c).text), { asked: S.asked, text: answer(c).text }); }
await fresh('Ben');
{
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now()));
  await put('aiUsage/Ben', { day, used: 19850, totalAllTime: 19850 });
  await page('Ben', job('mid')); await quiet();
  const c = await chatOf('Ben'); check('the day\'s tokens end the job, and the saved files are named', c.run.status === 'error' && /token limit/.test(answer(c).text) && S.commits.length === 16 && answer(c).commits.length === 16 && await used('Ben') === 20000, { a: answer(c).text, used: await used('Ben') });
}
await fresh('Dora');
{
  const r = await stream('Dora', job('mid')), n = S.commits.length;
  await db.query(`update public.users set data = data || '{"banned": true}' where id = 'Dora'`);
  const no = await stream('Dora', { action: 'continue', chatId: r.done.chatId, runId: r.done.runId }); await quiet();
  check('a banned account can\'t go on with a job', no.status === 403 && S.commits.length === n, no);
}
await fresh('Eli'); S.tick = 6000;
{
  S.onPut = async n => { if (n === 3) await put('referralCodes/hack_user_Eli', { jail: { until: Date.now() + 600000 } }); };
  await stream('Eli', job('mid'), { leave: true }); await quiet();
  const n = S.commits.length, c = await chatOf('Eli'); S.clock += 5000; S.tick = 0;
  await ai('Eli', { action: 'poll' }); await quiet();
  const no = await stream('Eli', { action: 'continue', chatId: c.id, runId: c.run.id }); await quiet();
  check('in Jail nobody goes on with a job: not the server, not an older page, not a new one', S.selfCalls.length === 1 && no.status === 403 && n > 2 && n < 48 && S.commits.length === n && (await chatOf('Eli')).run.waiting > 0,
    { self: S.selfCalls.length, status: no.status, n, now: S.commits.length, run: (await chatOf('Eli')).run.status });
  S.clock += 600000; await polls('Eli');
}
await finished('after Jail', 'Eli', 48, 5);

section('Chat: long answers');
for (const [what, sec, per, model] of [['a minute with the smallest model', 60, 200, null], ['a minute with the largest one', 60, 200, 5], ['five minutes', 300, 40, null]]) {
  await fresh('Cleo');
  const m = model && (await ai('Cleo', { action: 'status' })).models.find(x => x.tokenMultiplier === model); calls.length = 0;
  const r = await stream('Cleo', { action: 'send', mode: 'chat', prompt: `chat:${sec}:${per}`, ...(m ? { model: m.id } : {}) }); await quiet();
  const c = await chatOf('Cleo'); check(`${what}: the whole answer is saved (${most()} requests)`, r.done && c.run.status === 'done' && answer(c).text.length === sec * per && refused() === 0 && await used('Cleo') - before === answer(c).tokens,
    { end: Object.keys(r), status: c.run.status, length: answer(c).text.length, refused: refused(), used: await used('Cleo') - before, tokens: answer(c).tokens });
}

section('The day\'s end');
{
  const at = async () => (await ai('Ann', { action: 'status' })).quota.resetsAt, a = await at(), t = Date.now();
  S.clock += 86400000; const b = await at();
  check('the time when the tokens come back is the next midnight, and moves on with the day', a > t && a - t <= 25 * 3600000 && b > Date.now() && Math.abs(b - a - 86400000) <= 3600000 && await at() === b, { t, a, b });
}

process.exit(summary() ? 1 : 0);
