// Tests for 023_speed.sql: faster checks, the same answers. Two databases with the same made-up people and documents, one
// without 023 and one with it: every person reads every table, asks one by one and all together, and saves at random, and
// both must answer the same every time. SEED=n picks other random data.
import fs from 'node:fs';
import { makeDb, as, uidOf, FIREBASE, SQL_DIR, section, check, summary } from './harness.mjs';

const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
const OLD = await makeDb(files.filter(f => f < '023')), NEW = await makeDb(files.filter(f => f < '024'));
let seed = +(process.env.SEED || 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(rnd() * a.length)], some = (a, p) => a.filter(() => rnd() < p);
const T0 = Date.now(), ts = ms => ({ $t: ms });
const both = async (sql, params) => { await OLD.query(sql, params); await NEW.query(sql, params); };

// ---------- the people ----------
const extra = {
  Own: { owner: true }, Coo: { coowner: true }, Sta: { op: true }, Amy: { friends: ['Bob', 'Own'] }, Bob: { friends: ['Amy'] }, Cat: {}, Dan: { purgePerm: true },
  Ban: { banned: true }, Tmp: { banned: true, bannedUntil: ts(T0 - 5000) }, Bst: { op: true, banned: true }, Mut: { mutedUntil: ts(T0 + 9e6) }, Sfm: { owner: true, sfMode: true },
};
const people = Object.keys(extra);
for (const n of people) {
  await both('insert into public.users (id, data) values ($1, $2)', [n, JSON.stringify({ username: n, displayName: n, authUid: uidOf(n), orbs: 10, ownedThemes: ['a', 'b'], tb: { x: 1 }, createdAt: ts(T0 - 9e9), ...extra[n] })]);
  await both('insert into public.accounts (id, data) values ($1, $2)', [uidOf(n), JSON.stringify({ username: n, at: ts(T0) })]);
}
// a sign-in whose account belongs to someone else's profile, one without a profile, and one without an account
await both('insert into public.users (id, data) values ($1, $2)', ['Thief', JSON.stringify({ username: 'Thief', authUid: 'somebody-else', owner: true })]);
await both('insert into public.accounts (id, data) values ($1, $2), ($3, $4)', [uidOf('Thief'), JSON.stringify({ username: 'Thief' }), uidOf('Ghost'), JSON.stringify({ username: 'Ghost' })]);
const askers = [...people, 'Thief', 'Ghost', 'Stranger', null, { supabase: 'Own' }];
const nameOf = w => w === null ? 'signed out' : typeof w === 'object' ? 'Supabase token' : w;

// ---------- random documents ----------
const routes = (await NEW.query('select tbl, cols from fx.routes order by tbl')).rows;
const skip = new Set(['users', 'accounts']);
const names = [...people, 'Thief', 'Ghost', 'Stranger'];
const servers = ['s0', 's1', 's2', 's3'], channels = ['c0', 'c1', 'c2', 'c3'], threads = ['t0', 't1', 't2', 't3'], dms = ['Amy_Bob', 'Amy_Own', 'Bob_Sta', 'Ban_Cat', 'Own_Thief'], groups = ['g0', 'g1', 'g2'], roles = ['r0', 'r1', 'r2'];
const PERMS = ['viewChannels', 'sendMessages', 'manageThreads', 'manageMessages', 'administrator', 'manageChannels', 'manageWebhooks', 'mentionEveryone'];
const junk = () => pick([null, 5, 'Amy', { Amy: 1, Bob: 2 }, [], [1, null, 'Amy'], ['Amy', 'Amy', 'Bob'], true]);
const list = () => rnd() < 0.12 ? junk() : some(names, 0.45);
const ow = () => rnd() < 0.1 ? junk() : ({ allow: some(PERMS.slice(0, 4), 0.4), deny: some(PERMS.slice(0, 4), 0.4) });
function body(tbl) {
  const d = {};
  const put = (k, p, f) => { if (rnd() < p) d[k] = f(); };
  put('participants', 0.9, list); put('members', 0.9, list); put('players', 0.8, list); put('accounts', 0.7, list);
  put('uid', 0.8, () => rnd() < 0.1 ? junk() : pick(names)); put('from', 0.8, () => rnd() < 0.1 ? junk() : pick(names)); put('to', 0.8, () => rnd() < 0.1 ? junk() : pick(names));
  put('ownerId', 0.8, () => pick(names)); put('private', 0.5, () => pick([true, true, false, 'true', 1])); put('channelId', 0.85, () => rnd() < 0.1 ? junk() : pick([...channels, 'gone', '../x']));
  put('memberRoles', 0.8, () => rnd() < 0.1 ? junk() : Object.fromEntries(some(names, 0.6).map(n => [n, rnd() < 0.1 ? junk() : some(roles, 0.5)])));
  put('roles', 0.8, () => rnd() < 0.1 ? junk() : Object.fromEntries(some(roles, 0.8).map((r, i) => [r, { name: r, position: i, permissions: some(PERMS, 0.3) }])));
  put('everyonePermissions', 0.6, () => some(PERMS.slice(0, 2), 0.7)); put('defaultPermissions', 0.4, () => some(PERMS.slice(0, 3), 0.7));
  put('overwrites', 0.6, () => rnd() < 0.1 ? junk() : Object.fromEntries(some(['everyone', ...roles], 0.6).map(k => [k, ow()]))); put('visibleToRoles', 0.2, () => rnd() < 0.2 ? junk() : some(roles, 0.6));
  put('text', 0.9, () => 'hello ' + Math.floor(rnd() * 99)); put('createdAt', 0.9, () => ts(T0 - Math.floor(rnd() * 1e9))); put('blockedBy', 0.2, list);
  put('timeouts', 0.3, () => ({ [pick(names)]: ts(T0 + (rnd() < 0.5 ? 9e6 : -9e6)) })); put('username', 0.5, () => pick(names)); put('name', 0.5, () => 'n' + Math.floor(rnd() * 99));
  return d;
}
const idsFor = (tbl, c, i) => c === 'server_id' ? pick(servers) : c === 'channel_id' ? pick(channels) : c === 'thread_id' ? pick(threads) : c === 'user_id' || c === 'doc_id' ? pick(names)
  : c === 'conv_id' ? pick(/group/.test(tbl) ? groups : dms)
  : tbl === 'servers' ? servers[i % 4] : tbl === 'channels' ? channels[i % 4] : tbl === 'threads' ? threads[i % 4] : tbl === 'dms' ? dms[i % 5] : tbl === 'group_dms' ? groups[i % 3]
  : /typing|slow|notes|stats|saves|push|loans|devices/.test(tbl) && rnd() < 0.6 ? pick(names) : tbl === 'user_meta' ? pick(['read', 'blocks', 'bookmarks']) : 'x' + i;
const rows = {};
for (const { tbl, cols } of routes) {
  if (skip.has(tbl)) continue;
  rows[tbl] = [];
  const n = /messages|channels|threads/.test(tbl) ? 60 : 16;
  for (let i = 0; i < n; i++) {
    const ids = cols.map(c => idsFor(tbl, c, i)), d = body(tbl);
    const sql = `insert into public.${tbl} (${cols.join(', ')}, data) values (${cols.map((_, j) => '$' + (j + 1)).join(', ')}, $${cols.length + 1}) on conflict do nothing`;
    await both(sql, [...ids, JSON.stringify(d)]); rows[tbl].push(ids);
  }
}

// ---------- reading ----------
const seen = async (db, tbl) => (await db.query(`select coalesce(string_agg(x, E'\\n' order by x), '') v, count(*)::int n from (select (to_jsonb(t) - 'created_at' - 'updated_at')::text x from public.${tbl} t) q`)).rows[0];
section('every person reads every table');
const answers = {}; let read = 0, visible = 0, refused = 0;
for (const w of askers) {
  const diff = [];
  for (const { tbl } of routes) {
    const sql = `select coalesce(string_agg(x, E'\\n' order by x), '') v, count(*)::int n from (select (to_jsonb(t) - 'created_at' - 'updated_at')::text x from public.${tbl} t) q`;
    const a = await as(OLD, w, sql), b = await as(NEW, w, sql); read++;
    if (!a.ok) refused++; else visible += a.rows[0].n;
    if (a.ok !== b.ok || (a.ok ? a.rows[0].v !== b.rows[0].v : a.error !== b.error)) diff.push(`${tbl}: ${a.ok ? a.rows[0].n : a.error} -> ${b.ok ? b.rows[0].n : b.error}`);
    if (w && typeof w === 'string') answers[w + '|' + tbl] = b.ok ? b.rows[0].v : 'refused';
  }
  check(`${nameOf(w)}: the same rows as before`, !diff.length, diff);
}
check(`that compared something: ${read} looks, ${visible} rows seen, ${refused} tables refused`, read > 500 && visible > 2000 && refused > 5);

section('many people inside one transaction (as Realtime asks)');
{
  const who = [...people, 'Thief', 'Stranger', 'Amy', 'Ban', 'Own', 'Bob', 'Amy'], bad = [];
  const secret = ['dms', 'group_dms', 'servers', 'channels', 'categories', 'threads', 'server_events', 'dm_messages', 'group_messages', 'channel_messages', 'thread_messages', 'channel_typing', 'thread_typing', 'dm_typing', 'group_typing', 'user_meta', 'user_mentions', 'loans', 'devices', 'chess_games', 'garden_trades'];
  await NEW.exec('begin'); await NEW.exec('set local role authenticated');
  for (const tbl of secret) for (const w of who) {
    await NEW.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uidOf(w), role: 'authenticated', ...FIREBASE })]);
    if ((await seen(NEW, tbl)).v !== answers[w + '|' + tbl]) bad.push(w + ' ' + tbl);
  }
  // the same person asked again with the older way of handing over the sign-in, and nobody at all
  await NEW.query("select set_config('request.jwt.claims', '', true)");
  if ((await seen(NEW, 'dms')).n !== 0) bad.push('nobody still saw DMs');
  await NEW.exec('rollback');
  check('each one gets their own answer, never the last one\'s', !bad.length, bad.slice(0, 12));
}

section('one by one and all together');
{
  const paths = []; const pat = Object.fromEntries((await NEW.query('select tbl, pattern from fx.routes')).rows.map(r => [r.tbl, r.pattern]));
  const pathOf = (tbl, ids) => { let i = 0; return pat[tbl].replace(/\*/g, () => ids[i++]); };
  for (const tbl of Object.keys(rows)) for (const ids of rows[tbl].slice(0, 5)) if (ids.every(x => /^[\w-]+$/.test(x))) paths.push(pathOf(tbl, ids));
  paths.push('users/Amy', 'users/nobody', 'dms/none', 'servers/none', 'users/Amy/meta/none', 'nowhere/x', 'redeemCodes/none');
  const colls = [...new Set(paths.map(p => p.split('/').slice(0, -1).join('/')))];
  const clean = v => JSON.stringify(v).replace(/"updatedAt": ?"[^"]*"/g, '"updatedAt":0');
  const bad = [], badLoad = []; let n = 0;
  for (const w of ['Own', 'Sta', 'Amy', 'Bob', 'Ban', 'Stranger', null]) {
    const asks = [...some(paths, 0.5).map(path => ({ path })), ...some(colls, 0.7).map(coll => ({ coll, orders: rnd() < 0.5 ? [[['createdAt'], 'asc']] : [], ...(rnd() < 0.5 ? { lim: 5, last: rnd() < 0.5 } : {}) }))];
    const single = [];
    for (const a of asks) {
      const sql = a.path ? 'select public.fx_get($1) r' : 'select public.fx_query($1, $2, $3, $4, $5) r', params = a.path ? [a.path] : [a.coll, '[]', JSON.stringify(a.orders), a.lim ?? null, a.last ?? false];
      const o = await as(OLD, w, sql, params), x = await as(NEW, w, sql, params); n++;
      if (o.ok !== x.ok || (o.ok ? clean(o.rows[0].r) !== clean(x.rows[0].r) : o.error !== x.error)) bad.push(nameOf(w) + ' ' + JSON.stringify(a) + ' ' + (o.error || 'ok') + ' -> ' + (x.error || 'ok'));
      single.push(x.ok ? { ok: x.rows[0].r } : { error: { code: x.code, message: x.error } });
    }
    for (let i = 0; i < asks.length; i += 60) {
      const got = await as(NEW, w, 'select public.fx_load($1) r', [JSON.stringify(asks.slice(i, i + 60))]);
      if (!got.ok) { badLoad.push(nameOf(w) + ' ' + got.error); continue; }
      got.rows[0].r.forEach((r, j) => { if (clean(r) !== clean(single[i + j])) badLoad.push(nameOf(w) + ' ' + JSON.stringify(asks[i + j]) + ' ' + clean(r).slice(0, 90) + ' / ' + clean(single[i + j]).slice(0, 90)); });
    }
  }
  check(`${n} single reads and lists answer the same as before`, !bad.length, bad.slice(0, 6));
  check('fx_load gives exactly the same answers together, refusals included', !badLoad.length, badLoad.slice(0, 6));
  for (const [label, asks] of [['nothing', []], ['not a list', { path: 'users/Amy' }], ['too many', Array.from({ length: 101 }, () => ({ path: 'users/Amy' }))]])
    check('fx_load refuses ' + label, (await as(NEW, 'Amy', 'select public.fx_load($1)', [JSON.stringify(asks)])).code === 'FX400');
}

// ---------- saving ----------
section('random saves: the same ones pass, the same ones are refused, and the same things are stored');
{
  const norm = s => String(s).replace(/"\$t": ?(\d+)/g, (_, t) => +t > T0 - 60000 && +t < T0 + 6e5 ? '"$t":"now"' : '"$t":' + t).replace(/"updatedAt": ?"[^"]*"/g, '"updatedAt":0');
  const msg = w => ({ create: { uid: rnd() < 0.85 ? w : pick(names), username: w, text: 'hi', createdAt: null }, transforms: [{ field: 'createdAt', serverTime: true }] });
  const kinds = [
    w => ({ path: 'users/' + (rnd() < 0.7 ? w : pick(names)), update: pick([{ bio: 'x' }, { orbs: 5 }, { bannerColor: '#aabbcc' }, { bannerColor: 'red' }, { friends: ['Own'] }, { op: true }, { banned: true }, { displayName: 'New' }, { ownedThemes: ['z'] }, { mutedUntil: ts(T0 + 5e6) }, { nameGradient: ['#111111', '#222222'] }, { favorites: ['theme:a'] }]) }),
    w => ({ path: `dms/${pick(dms)}/messages/m${Math.floor(rnd() * 1e6)}`, ...msg(w) }),
    w => ({ path: `groupDMs/${pick(groups)}/messages/m${Math.floor(rnd() * 1e6)}`, ...msg(w) }),
    w => ({ path: `servers/${pick(servers)}/channels/${pick(channels)}/messages/m${Math.floor(rnd() * 1e6)}`, ...msg(w) }),
    w => ({ path: `servers/${pick(servers)}/threads/${pick(threads)}/messages/m${Math.floor(rnd() * 1e6)}`, ...msg(w) }),
    w => ({ path: 'dms/' + pick(dms), update: pick([{ lastMessage: { text: 'x', username: w } }, { blockedBy: [w] }, { participants: ['Amy', w] }]), transforms: rnd() < 0.5 ? [{ field: 'lastMessageAt', serverTime: true }] : [] }),
    w => ({ path: 'groupDMs/' + pick(groups), ...pick([{ update: {}, transforms: [{ field: 'participants', arrayRemove: [w] }] }, { update: {}, transforms: [{ field: 'participants', arrayUnion: [pick(names)] }] }, { update: { name: 'Pals' } }]) }),
    w => ({ path: 'servers/' + pick(servers), ...pick([{ update: {}, transforms: [{ field: 'members', arrayUnion: [w] }] }, { update: {}, transforms: [{ field: 'members', arrayRemove: [w] }] }, { update: { name: 'Renamed' } }, { update: { roles: {} } }]) }),
    w => ({ path: `servers/${pick(servers)}/channels/${pick(channels)}`, ...pick([{ update: { name: 'x' } }, { delete: true }, { update: { overwrites: {} } }]) }),
    w => ({ path: `servers/${pick(servers)}/threads/${pick(threads)}`, ...pick([{ update: { name: 'x' } }, { update: {}, transforms: [{ field: 'members', arrayUnion: [w] }] }, { delete: true }]) }),
    w => ({ path: `servers/${pick(servers)}/channels/${pick(channels)}/typing/${rnd() < 0.8 ? w : pick(names)}`, set: { username: w, at: ts(T0) } }),
    w => ({ path: `dms/${pick(dms)}/typing/${w}`, set: { username: w, at: ts(T0) } }),
    w => ({ path: `users/${rnd() < 0.8 ? w : pick(names)}/meta/${pick(['read', 'blocks', 'bookmarks'])}`, set: { list: some(names, 0.3) }, merge: rnd() < 0.5 }),
    w => ({ path: 'userNotes/' + pick(names), set: { text: 'n' } }),
    w => { const t = pick(Object.keys(rows)), ids = pick(rows[t]); return { path: 'zz:' + t + ':' + ids.join(':'), ...pick([{ update: { name: 'x' } }, { delete: true }, { set: body(t) }]) }; },
  ];
  const pat = Object.fromEntries((await NEW.query('select tbl, pattern from fx.routes')).rows.map(r => [r.tbl, r.pattern]));
  const fix = x => { if (!x.path.startsWith('zz:')) return x; const [, t, ...ids] = x.path.split(':'); let i = 0; return { ...x, path: pat[t].replace(/\*/g, () => ids[i++]) }; };
  const bad = []; let passed = 0, total = 0; const why = {};
  for (let i = 0; i < 1500; i++) {
    const w = pick([...people, ...people, 'Thief', 'Stranger', null, 'server']), name = typeof w === 'string' && w !== 'server' ? w : 'Amy';
    const writes = Array.from({ length: rnd() < 0.7 ? 1 : 2 + Math.floor(rnd() * 2) }, () => fix(pick(kinds)(name)));
    const p = [JSON.stringify(writes)];
    const a = await as(OLD, w, 'select public.fx_commit($1)::text r', p), b = await as(NEW, w, 'select public.fx_commit($1)::text r', p); total++;
    if (a.ok) passed++; else why[a.error.slice(0, 40)] = (why[a.error.slice(0, 40)] || 0) + 1;
    if (a.ok !== b.ok || (a.ok ? norm(a.rows[0].r) !== norm(b.rows[0].r) : a.error !== b.error)) bad.push(`${nameOf(w)} ${JSON.stringify(writes).slice(0, 260)} :: ${a.ok ? 'ok ' + norm(a.rows[0].r).slice(0, 120) : a.error} -> ${b.ok ? 'ok ' + norm(b.rows[0].r).slice(0, 120) : b.error}`);
  }
  check(`${total} random saves (${passed} allowed) end the same way`, !bad.length, bad.slice(0, 5));
  check('enough of them were allowed to mean something', passed > 200, { passed, why });
  const left = [];
  for (const { tbl } of routes) { const [a, b] = [await seen(OLD, tbl), await seen(NEW, tbl)]; if (norm(a.v) !== norm(b.v)) left.push(tbl + ' ' + a.n + '/' + b.n); }
  check('and every table holds the same things afterwards', !left.length, left);
}

section('loading it');
{
  let err = ''; try { await NEW.exec(fs.readFileSync(`${SQL_DIR}/023_speed.sql`, 'utf8')); } catch (e) { err = e.message; }
  check('running the file a second time is fine', !err, err);
}
process.exit(summary() ? 1 : 0);
