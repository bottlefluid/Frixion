// Writes the end of the newest SQL file: the list of everything a finished database has (functions, triggers, rules, rights, tables,
// indexes, live tables, paths), each with a fingerprint and the statement that puts it back. When the file is run, what is missing or
// different is put back, a few things are tried out (fx.try_out), and the last line says whether everything is in place and works.
//   PGLITE=file:///.../pglite/dist/index.js node supabase/make-check.mjs      (after every change to the newest numbered file)
import fs from 'node:fs';
import { makeDb, SQL_DIR } from './tests/harness.mjs';

export const MARK = '-- ========== written by supabase/make-check.mjs, not by hand: everything a finished database has ==========\n';
const KINDS = ['schema', 'function', 'table', 'table rights', 'columns', 'constraint', 'index', 'trigger', 'rule', 'delete events', 'live settings', 'live table', 'path'];
const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort(), newest = files.pop(), file = `${SQL_DIR}/${newest}`;
const hand = fs.readFileSync(file, 'utf8').split(MARK)[0].trimEnd() + '\n\n';

// functions an older file has another version of: if that file was run again, or the newer one never, they are put back whole
const defs = f => [...f.matchAll(/create (?:or replace )?function\s+((?:fx|public)\.\w+)\s*\(/g)].map(m => m[1]), count = {};
for (const f of files) for (const n of defs(fs.readFileSync(`${SQL_DIR}/${f}`, 'utf8'))) count[n] = (count[n] || 0) + 1;
// ... and those whose text changed within one file after it was on GitHub
const edited = ['fx.active', 'fx.can_post', 'fx.get_exception', 'fx.now_ms', 'fx.purge_ok', 'fx.signed_in', 'fx.transform'];
const own = new Set(defs(hand)), older = Object.keys(count).filter(n => (count[n] > 1 || edited.includes(n)) && !own.has(n));

const db = await makeDb(files);
try { await db.exec(hand); } catch (e) { console.error(`${newest}: ${e.message}`, e.position ? `\n...${hand.slice(Math.max(0, e.position - 200), e.position)}<<< here` : e.where || ''); process.exit(1); }

const rows = (await db.query(`
  with n as (select * from fx.parts_now()),
  f as (select p.oid, format('%s.%s(%s)', s.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) as name from pg_proc p join pg_namespace s on s.oid = p.pronamespace),
  t as (select c.oid, format('%s.%s', s.nspname, c.relname) as name, c.relreplident from pg_class c join pg_namespace s on s.oid = c.relnamespace),
  roles as (select unnest(array['anon', 'authenticated', 'service_role']) r)
  select n.kind, n.name, n.print, case n.kind
    when 'schema' then 'grant usage on schema fx to anon, authenticated, service_role; revoke create on schema fx from public, anon, authenticated, service_role'
    when 'live settings' then (select format('alter publication supabase_realtime set (publish = %L)', concat_ws(', ', case when p.pubinsert then 'insert' end, case when p.pubupdate then 'update' end,
        case when p.pubdelete then 'delete' end, case when p.pubtruncate then 'truncate' end)) from pg_publication p where p.pubname = 'supabase_realtime')
    when 'function' then (select concat_ws('; ', case when split_part(n.name, '(', 1) = any($2::text[]) then pg_get_functiondef(f.oid) end,
        case when not (has_function_privilege('anon', f.oid, 'execute') and has_function_privilege('authenticated', f.oid, 'execute') and has_function_privilege('service_role', f.oid, 'execute'))
          then format('revoke all on function %s from public, anon, authenticated, service_role', f.name)
            || coalesce(format('; grant execute on function %s to %s', f.name, (select string_agg(r, ', ') from roles where has_function_privilege(r, f.oid, 'execute'))), '') end) from f where f.name = n.name)
    when 'table rights' then (select format('revoke all on table %s from public, anon, authenticated', n.name)
        || coalesce((select string_agg(format('; grant %s on table %s to %s', g.v, n.name, g.r), '' order by g.r)
                     from (select r, string_agg(v, ', ' order by v) v from roles, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) v where has_table_privilege(r, t.oid, v) group by r) g), '')
        from t where t.name = n.name)
    when 'index' then (select replace(replace(pg_get_indexdef(t.oid), 'CREATE UNIQUE INDEX ', 'create unique index if not exists '), 'CREATE INDEX ', 'create index if not exists ')
                       from t where t.name = n.name and not exists (select 1 from pg_constraint o where o.conindid = t.oid))
    when 'delete events' then (select case t.relreplident when 'd' then 'default' when 'f' then 'full' when 'n' then 'nothing'
        else 'using index ' || (select c.relname from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = t.oid and i.indisreplident) end from t where t.name = n.name)
    when 'trigger' then (select case when g.tgconstraint <> 0 then format('drop trigger if exists %I on %s; ', g.tgname, t.name) || pg_get_triggerdef(g.oid)
                                     else replace(pg_get_triggerdef(g.oid), 'CREATE TRIGGER', 'create or replace trigger') end || format('; alter table %s enable trigger %I', t.name, g.tgname)
                         from pg_trigger g join t on t.oid = g.tgrelid where not g.tgisinternal and t.name || '.' || g.tgname = n.name)
    when 'rule' then (select format('drop policy if exists %1$I on %2$s; create policy %1$I on %2$s as %3$s for %4$s to %5$s', p.polname, t.name,
                               case when p.polpermissive then 'permissive' else 'restrictive' end, case p.polcmd when 'r' then 'select' when 'a' then 'insert' when 'w' then 'update' when 'd' then 'delete' else 'all' end,
                               (select string_agg(coalesce(r.rolname, 'public'), ', ') from unnest(p.polroles) o left join pg_roles r on r.oid = o))
                             || coalesce(' using (' || pg_get_expr(p.polqual, p.polrelid) || ')', '') || coalesce(' with check (' || pg_get_expr(p.polwithcheck, p.polrelid) || ')', '')
                      from pg_policy p join t on t.oid = p.polrelid where t.name || '.' || p.polname = n.name)
    when 'path' then (select format('insert into fx.routes (pattern, tbl, cols, told) values (%L, %L, %L, %L) on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told',
                                    r.pattern, r.tbl, r.cols, r.told) from fx.routes r where r.pattern = n.name)
  end as def
  from n order by array_position($1::text[], n.kind), n.name`, [KINDS, older])).rows;
const without = rows.filter(r => !r.def && ['schema', 'table rights', 'trigger', 'rule', 'delete events', 'live settings', 'path'].includes(r.kind));
if (without.length) throw new Error('no statement for: ' + without.map(r => r.kind + ' ' + r.name).slice(0, 5).join(', '));
for (const k of KINDS) if (!rows.some(r => r.kind === k)) throw new Error('nothing of the kind ' + k);

const q = s => {
  if (s == null) return 'null';
  if (!/['\\\n]/.test(s)) return `'${s}'`;
  if (s.includes('$_$')) throw new Error('$_$ inside a statement');
  return `$_$${s}$_$`;
};
const number = parseInt(newest, 10);
const out = `${MARK}delete from fx.parts where true;
${KINDS.map(k => `insert into fx.parts (kind, name, print, def) select '${k}', * from (values\n${rows.filter(r => r.kind === k).map(r => `(${q(r.name)}, '${r.print}', ${q(r.def)}${r === rows.find(x => x.kind === k) ? '::text' : ''})`).join(',\n')}) v;`).join('\n')}

do $check$
declare w record; done text[] := '{}'; failed text[] := '{}';
begin
  perform set_config('check_function_bodies', 'off', true);
  set constraints all immediate;   -- (a table with checks still waiting can't be changed)
  -- (a part only differs where an older file was left out, or was run again after a newer one)
  for w in select a.kind, a.name, case a.kind when 'table' then format('alter table %s enable row level security', a.name) when 'live table' then format('alter publication supabase_realtime add table %s', a.name)
                                       when 'delete events' then format('alter table %s replica identity %s', a.name, a.def)
                                       when 'index' then 'drop index if exists ' || a.name || '; ' || nullif(a.def, '') else a.def end as def
           from fx.parts a left join fx.parts_now() n on n.kind = a.kind and n.name = a.name where n.print is distinct from a.print
           order by array_position(array[${KINDS.map(k => `'${k}'`).join(', ')}], a.kind), a.name loop
    continue when coalesce(w.def, '') = '';   -- (named below as missing or different)
    begin execute w.def; done := done || (w.kind || ' ' || w.name);
    exception when others then failed := failed || format('%s %s: %s', w.kind, w.name, sqlerrm); end;
  end loop;
  -- (one of our tables that sends live changes nobody listens to)
  for w in select n.name from fx.parts_now() n join fx.parts a on a.kind = 'table' and a.name = n.name
           where n.kind = 'live table' and not exists (select 1 from fx.parts b where b.kind = 'live table' and b.name = n.name) loop
    begin execute 'alter publication supabase_realtime drop table ' || w.name; done := done || ('live table ' || w.name);
    exception when others then failed := failed || format('live table %s: %s', w.name, sqlerrm); end;
  end loop;
  -- (repaired is only what is right now: a function's rights can be put back while its text stays wrong)
  if done <> '{}' then done := array(select d from unnest(done) d except all select x.kind || ' ' || x.name from fx.parts_wrong() x); end if;
  insert into fx.parts (kind, name, print) values ('version', 'sql', '${number}');
  perform set_config('fx.repaired', array_to_string(done, ', '), true), set_config('fx.not_repaired', array_to_string(failed, E'\\n'), true);
  perform set_config('fx.tried', to_json(fx.try_out())::text, true);
end $check$;

notify pgrst, 'reload schema';

-- The answer: one line if everything is in place and works, else a line for each thing that isn't or doesn't.
with t as (select current_setting('fx.tried', true)::json as j), bad (n, line) as (
  select 3, format('%s: %s %s', p.what, p.kind, p.name) from fx.parts_wrong() p
  union all select 4, d.what from fx.data_wrong() d
  union all select 5, 'Could not repair: ' || current_setting('fx.not_repaired', true) where coalesce(current_setting('fx.not_repaired', true), '') <> ''
  union all select 6, 'Tried out: ' || x.v from t, json_array_elements_text(t.j) with ordinality x (v, i) where x.i > 1 and t.j->>0 <> '0'
)
select s.line as "Result" from (
  select 1 as n, case when exists (select 1 from bad) then 'NOT OK. Copy all of these lines to Claude.' else
      format('OK. SQL ${number} is in: all %s parts are the same as tested%s.', (select count(*) from fx.parts p where p.kind <> 'version'), case when t.j->>0 <> '0' then format(', and all %s things tried out work', t.j->>0) else '' end) end as line from t
  union all select 2, 'Repaired: ' || current_setting('fx.repaired', true) where coalesce(current_setting('fx.repaired', true), '') <> ''
  union all select b.n, b.line from bad b
  union all select 7, 'Nothing could be tried out here: ' || (t.j->>1) from t where t.j->>0 = '0'
) s order by s.n, s.line;
`;
fs.writeFileSync(file, hand + out);
console.log(`${newest}: ${rows.length} parts, ${((hand.length + out.length) / 1024).toFixed(0)} KB (${(hand.length / 1024).toFixed(0)} KB by hand)`);
process.exit(0);
