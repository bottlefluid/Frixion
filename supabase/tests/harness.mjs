// A stand-in for a Supabase project on this PC: PGlite (real Postgres in Node) with Supabase's roles (anon,
// authenticated, service_role) and its auth.uid()/auth.jwt() functions, which read the request's JWT claims the same
// way Supabase does. Loads Frixion's SQL (supabase/sql in this checkout) in order, then the tests talk to it as a person.
// PGlite (@electric-sql/pglite 0.5.12, unpacked anywhere): set PGLITE to its package/dist/index.js as a file:// URL.
const { PGlite } = await import(process.env.PGLITE || 'file:///C:/Users/peter/AppData/Local/Temp/claude/5cb1245c0ba41c74/75275064-7605-4192-9d72-563121202775/scratchpad/pglite-dl/package/dist/index.js');
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const SQL_DIR = fileURLToPath(new URL('../sql', import.meta.url));   // (this checkout's own, not a fixed folder)
const BOOT = `
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.role() returns text language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
$$;
grant execute on all functions in schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
create publication supabase_realtime;
`;   // (the publication: what goes out live, empty at first like Supabase's)

// A made-up Firebase sign-in id per test name, as rules2.test.js makes them. Sign-in stays on Firebase: Supabase gets
// Firebase's token (Third-Party Auth), so a test person carries Firebase's claims for the liquidalt project.
export const uidOf = name => 'uid-' + String(name).toLowerCase();
export const FIREBASE = { iss: 'https://securetoken.google.com/liquidalt', aud: 'liquidalt' };
// (a token from Supabase's own sign-in, which Frixion doesn't use: it must count as nobody)
export const SUPABASE_TOKEN = { iss: 'https://qhiedomoxvmhamjflysa.supabase.co/auth/v1', aud: 'authenticated' };

export async function makeDb(files) {
  const db = new PGlite();
  await db.exec(BOOT);
  // (SQL_UPTO=24 leaves the newer files out: does the new page still work while the newest one hasn't been run yet?)
  const list = files || fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f) && parseInt(f, 10) <= (Number(process.env.SQL_UPTO) || 1e9)).sort();
  for (const f of list) {
    try { await db.exec(fs.readFileSync(`${SQL_DIR}/${f}`, 'utf8')); }
    catch (e) { throw new Error(`${f}: ${e.message}`); }
  }
  // The suites from before picture moderation (027) write made-up addresses. Here, and only in this database in memory, those count as
  // looked at. PICTURES=real leaves the lock as it is on the live site (t-pictures.mjs).
  if (!files && process.env.PICTURES !== 'real' && (await db.query("select to_regclass('public.picture_checks') t")).rows[0].t) {
    await db.exec(`create function fx.test_pictures() returns trigger language plpgsql security definer set search_path = '' as $$ begin
      insert into public.picture_checks (id, ok) select distinct fx.pic_id(p.x), true from fx.pics_of(tg_table_name, new.id, new.data) p where not fx.own_file(p.x) on conflict do nothing; return new; end $$;`);
    for (const r of (await db.query("select tgrelid::regclass::text t from pg_trigger where tgname = 'zz_pictures'")).rows) await db.exec(`create trigger zy_test before insert or update on ${r.t} for each row execute function fx.test_pictures()`);
  }
  return db;
}

// Runs one statement as someone: null = signed out (anon), 'server' = the secret key (service_role), a test name
// (signed in with Firebase as uidOf(name)), or { supabase: name } (a Supabase-issued token for that id). Each call is
// its own transaction, so a refused one changes nothing.
export async function as(db, who, sql, params = []) {
  await db.exec('begin');
  try {
    if (who === 'server') await db.exec('set local role service_role');
    else if (who) {
      const name = typeof who === 'object' ? who.supabase : who;
      const claims = { sub: uidOf(name), role: 'authenticated', ...(typeof who === 'object' ? SUPABASE_TOKEN : FIREBASE) };
      await db.exec('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    } else await db.exec('set local role anon');
    const r = await db.query(sql, params);
    await db.exec('commit');
    return { ok: true, rows: r.rows, count: Math.max(r.rows.length, r.affectedRows || 0) };
  } catch (e) {
    await db.exec('rollback');
    return { ok: false, error: e.message, code: e.code };
  }
}

// The checks, worded like rules2.test.js. A write counts as refused if it errors or touches no row; a read is
// checked by what it returns.
let pass = 0, fail = 0;
export function section(t) { console.log('\n' + t); }
export function check(label, ok, info) {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { fail++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 500) : '')); }
}
export const allow = async (label, p) => { const r = await p; check(label, r.ok && r.count > 0, r); return r; };
export const deny = async (label, p) => { const r = await p; check(label, !r.ok || r.count === 0, r); return r; };
export const sees = async (label, p, n) => { const r = await p; check(label, r.ok && r.rows.length === n, r); return r; };
export function summary() { console.log(`\n${pass} passed, ${fail} failed`); return fail; }
