// Does the newest SQL file notice, name and repair whatever is missing or different, and does its try-out notice what doesn't work?
import fs from 'node:fs';
import { makeDb, SQL_DIR, as, section, check, summary, uidOf } from './harness.mjs';

const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort(), newest = files.at(-1), number = parseInt(newest, 10);
const text = f => fs.readFileSync(`${SQL_DIR}/${f}`, 'utf8');
const run = async db => (await db.exec(text(newest))).at(-1).rows.map(r => r.Result);
const wrong = async db => (await db.query("select what || ': ' || kind || ' ' || name as line from fx.parts_wrong() order by 1")).rows.map(r => r.line);
const good = lines => lines.length > 0 && lines[0].startsWith(`OK. SQL ${number} is in: all `) && / things tried out work\.$/.test(lines[0]) && !lines.some(l => /could/i.test(l));
const people = async db => (await db.query('select (select count(*) from public.users)::int + (select count(*) from public.servers)::int + (select count(*) from public.dms)::int + (select count(*) from public.channel_messages)::int as n')).rows[0].n;

section('on a database where every file was run once');
process.env.PICTURES = 'real';   // (nothing of the tests' own in the database)
const db = await makeDb();
check('nothing is missing or different', (await wrong(db)).length === 0, await wrong(db));
check('running it again changes nothing', await run(db).then(r => r.length === 1 && good(r)), await run(db));
check('nothing of what was tried out stays', (await people(db)) === 0, await people(db));

section('each kind of damage is named, and running the file again repairs it');
for (const [sql, named, stays] of [
  ['alter table public.users disable trigger rules', 'different: trigger public.users.rules'],
  ['drop trigger rules on public.dms', 'missing: trigger public.dms.rules'],
  ['alter table public.dm_messages disable trigger zz_pictures', 'different: trigger public.dm_messages.zz_pictures', 'own'],
  ['grant insert on public.picture_checks to service_role', 'different: table rights public.picture_checks', 'own'],
  ["create or replace function fx.is_staff(m fx.person) returns boolean language sql immutable as 'select true'", 'different: function fx.is_staff(m fx.person)', true],   // (only one file has it: see below)
  [text('021_v485.sql'), 'different: function fx.self_edit('],   // (an older file run again)
  ['alter policy users_read on public.users using (true)', 'different: rule public.users.users_read'],   // ('own' after it: the file's own lines set it again, so it isn't named)
  ['drop policy users_read on public.users', 'missing: rule public.users.users_read'],
  ['drop policy dms_read on public.dms', 'missing: rule public.dms.dms_read'],
  ['drop index public.channel_messages_chan_created_idx; create index channel_messages_chan_created_idx on public.channel_messages (id)', 'different: index public.channel_messages_chan_created_idx'],
  ['create policy extra on public.users for select to anon using (true)', 'not ours: rule public.users.extra', true],
  ['alter table public.dms disable row level security', 'different: table public.dms'],
  ['grant select on public.ips to anon', 'different: table rights public.ips'],
  ['grant execute on function public.fx_get_many(jsonb) to authenticated', 'different: function public.fx_get_many(paths jsonb)'],
  ['revoke usage on schema fx from authenticated', 'different: schema fx'],
  ['alter publication supabase_realtime drop table public.dms', 'missing: live table public.dms'],
  ['alter publication supabase_realtime add table public.loans', 'not ours: live table public.loans'],
  ["alter publication supabase_realtime set (publish = 'insert, update, delete')", 'different: live settings supabase_realtime'],
  ['alter table public.dms replica identity full', 'different: delete events public.dms'],
  ["update fx.routes set cols = '{id}' where tbl = 'dm_messages'", 'different: path dms/*/messages/*'],
  ["delete from fx.routes where tbl = 'dms'", 'missing: path dms/*'],
  ['create table public.notes (id int); grant select on public.notes to anon', 'without row level security: table public.notes', true],
]) {
  await db.exec(sql);
  const before = await wrong(db), after = await run(db);
  check(named.replace(/\($/, ''), before.some(l => l.startsWith(named)), before.slice(0, 5));
  if (stays !== true) check('... and it is repaired', good(after) && after.some(l => l.startsWith('Repaired: ')) === (stays !== 'own') && (await wrong(db)).length === 0, after.slice(0, 5));
  else check('... and the file says NOT OK with the same words', after[0].startsWith('NOT OK') && after.some(l => l.startsWith(named)) && !after.some(l => l.startsWith('Repaired: ') && l.includes(named.split(': ')[1])), after.slice(0, 5));
  if (/is_staff/.test(sql)) await db.exec(text(files.find(f => /function fx\.is_staff\(/.test(text(f)))).match(/create or replace function fx\.is_staff\([\s\S]*?\$\$;/)[0]);
  if (/policy extra/.test(sql)) await db.exec('drop policy extra on public.users');
  if (/public\.notes/.test(sql)) await db.exec('drop table public.notes');
}
check('in the end all is in place again', await run(db).then(r => r.length === 1 && good(r)));

section('what is tried out finds what does not work');
for (const [sql, step] of [
  ['alter table public.users disable trigger rules', 'Orbs out of nothing'],
  ['alter policy dm_messages_read on public.dm_messages using (true)', '...nobody else does'],
  ['alter policy servers_read on public.servers using (true)', 'the server, as a stranger'],
  ['revoke select on public.channels from authenticated', 'its channels, as a member'],
  ['revoke usage on schema fx from authenticated', 'someone signs up'],
  ['alter table public.dm_messages disable trigger zz_pictures', 'a picture nobody looked at'],
  ['alter table public.users disable trigger zz_pictures', '...a profile picture nobody looked at'],
]) {
  await db.exec('begin; ' + sql);
  const r = (await db.query('select unnest(fx.try_out()) as l')).rows.map(x => x.l);
  await db.exec('rollback');
  check(step + ': ' + sql.slice(0, 60), r.some(l => l.startsWith(step + ':')), r.slice(0, 4));
}

section('databases that came here another way');
const rest = files.slice(0, -1);
const other = async (label, list, first = '') => {
  const d = await makeDb([]);
  if (first) await d.exec(first);
  for (const f of list) await d.exec(text(f));
  const r = await run(d);
  check(label, good(r) && (await wrong(d)).length === 0, r.slice(0, 6));
  await d.close();
};
await other('SQL 16 was never run', rest.filter(f => !f.startsWith('016')));
await other('older files were run again after newer ones', [...rest, '021_v485.sql', '019_security.sql']);
await other('the file before this one was run again after it', [...files, rest.at(-1)]);
await other("Supabase's default rights for new tables", rest, `alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`);

section("who may ask for it (the Owner's Database tab)");
const d2 = await makeDb();
for (const [n, rank] of [['air', { owner: true, op: true }], ['sumi', { coowner: true, op: true }], ['nova', { op: true }], ['ann', {}]]) {
  await d2.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(n), { username: n }]);
  await d2.query('insert into public.users (id, data) values ($1, $2)', [n, { username: n, authUid: uidOf(n), ...rank }]);
}
const ask = who => as(d2, who, 'select public.fx_status() as s');
const s = (await ask('air')).rows?.[0].s;
check('the Owner sees which file is in, and that nothing is wrong', s && s.sql === number && s.parts > 1000 && s.wrong.length === 0, s);
for (const who of ['sumi', 'nova', 'ann', null]) check(`${who || 'signed out'}: refused`, !(await ask(who)).ok);
await d2.exec('drop trigger rules on public.dms');
check('...and what is missing', (await ask('air')).rows[0].s.wrong.join() === 'missing: trigger public.dms.rules', await ask('air'));

process.exit(summary() ? 1 : 0);
