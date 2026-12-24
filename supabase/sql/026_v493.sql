-- Frixion on Supabase, part 26 (v4.93). Run the whole file once in the SQL Editor, after 025. Safe to run twice, at any time.
-- It deletes nothing that is still in use. Supabase asks about "destructive operations" because rules are swapped for their new versions
-- (drop policy, then create policy).
-- The last lines compare every part of the database with how it was tested, put back what is missing, try out the most important things
-- (and take all of it back), and answer with one line: "OK. SQL 26 is in: ...".
-- "The database is busy right now": nothing was changed. Run it again in a few minutes. (Any other error: nothing was changed either.)

-- Whoever uses a table while this file changes it has to wait. So it first takes all it needs at once, in tries of 0.3 seconds,
-- and after that it waits for nobody, and nobody for long.
do $$
declare read text; written text;
begin
  select string_agg(t, ', ' order by o) into read from unnest(array['fx.routes', 'public.users', 'public.gone', 'public.server_private']) with ordinality x (t, o) where to_regclass(t) is not null;
  select string_agg(t, ', ' order by o) into written from unnest(array['public.categories', 'public.channel_messages', 'public.channels', 'public.config', 'public.dm_messages', 'public.dms', 'public.garden_pets', 'public.garden_seeds', 'public.garden_sprinklers', 'public.group_dms', 'public.group_messages', 'public.server_events', 'public.servers', 'public.shop_badges', 'public.thread_messages', 'public.threads']) with ordinality x (t, o) where to_regclass(t) is not null;
  for i in 1 .. 50 loop
    begin
      perform set_config('lock_timeout', case when i > 45 then '1500ms' else '300ms' end, true);
      execute format('lock table %s in access exclusive mode', read);
      execute format('lock table %s in share row exclusive mode', written);
      perform set_config('lock_timeout', '5s', true);
      return;
    exception when lock_not_available or deadlock_detected then perform pg_sleep(0.15);
    end;
  end loop;
  raise exception 'The database is busy right now (a backup, perhaps). Nothing was changed. Run this again in a few minutes.';
end $$;

-- ---------- live updates: what was deleted ----------
-- Live updates bring new and changed rows, and nothing about deleted ones. What was deleted stands here for an hour, for whoever may
-- read its place: the pages that show that place take it away.
create table if not exists public.gone (
  id uuid primary key default gen_random_uuid(),
  place text not null,                        -- the collection it was in: 'dms/<id>/messages'
  ids text[] not null,
  at timestamptz not null default now()
);
alter table public.gone enable row level security;
revoke all on public.gone from public, anon, authenticated;
grant select on public.gone to authenticated;
grant all on public.gone to service_role;
create index if not exists gone_at on public.gone (at);

create or replace function fx.gone_seen(place text) returns boolean language plpgsql stable set search_path = '' as $$
declare s text[] := string_to_array(place, '/');
begin
  if s[1] = 'users' then return s[2] = fx.me();   -- your own mentions
  elsif s[1] = 'dms' then return fx.place_seen('dm_messages', s[2]);
  elsif s[1] = 'groupDMs' then return fx.place_seen('group_messages', s[2]);
  elsif s[1] = 'servers' and s[3] = 'channels' then return fx.place_seen('channel_messages', s[2], s[4]);
  elsif s[1] = 'servers' and s[3] = 'threads' then return fx.place_seen('thread_messages', s[2], s[4]);
  end if;
  return cardinality(s) = 1 and fx.signed_in();   -- the Shop's lists, emojis and stickers: everyone reads those
end $$;
drop policy if exists gone_read on public.gone;
create policy gone_read on public.gone for select to authenticated using (fx.gone_seen(place));

-- The collections whose deletions are told there. (Typing signs run out by themselves. The lists of your servers, groups and DMs, and
-- what is in a server, are read again instead: fx.tell_removed and fx.channel_view_changed below.)
alter table fx.routes add column if not exists told boolean not null default false;
update fx.routes set told = true where not told and tbl in ('dm_messages', 'group_messages', 'channel_messages', 'thread_messages', 'user_mentions',
  'custom_emojis', 'stickers', 'shop_decorations', 'shop_themes', 'shop_nameplates', 'shop_banners', 'shop_profile_effects', 'shop_profile_frames', 'shop_avatar');
-- (010's public.fx_routes, plus told: only when public.gone is really sent live)
create or replace function public.fx_routes() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('pattern', pattern, 'tbl', tbl, 'cols', to_jsonb(cols), 'told', told and exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gone')) order by pattern), '[]'::jsonb) from fx.routes
$$;
-- (public.fx_commit calls this with the paths it deleted: one row for each place. Rows older than an hour go in passing.)
create or replace function fx.tell_gone(paths text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.gone (place, ids)
    select regexp_replace(p, '/[^/]*$', ''), array_agg(substring(p from '[^/]*$')) from unnest(paths) p group by 1;
  delete from public.gone where id in (select g.id from public.gone g where g.at < now() - interval '1 hour' limit 500 for update skip locked);
end $$;
revoke execute on function fx.tell_gone(text[]) from public, anon;
grant execute on function fx.tell_gone(text[]) to authenticated, service_role;

-- (025's fx.tell_removed) Whoever was in a server, group or DM that is deleted hears about it like someone who was taken out of it, on
-- all their devices.
create or replace function fx.tell_removed() returns trigger language plpgsql security definer set search_path = '' as $$
declare f text := case when tg_table_name = 'servers' then 'members' else 'participants' end; x text;
begin
  for x in select o from unnest(fx.list_of(old.data, f)) o where not o = any(fx.list_of(new.data, f)) and (tg_op = 'DELETE' or o is distinct from fx.me()) loop
    if exists (select 1 from public.users where id = x) then
      insert into public.user_meta (user_id, id, data) values (x, 'places', jsonb_build_object('at', fx.now_ms()))
        on conflict (user_id, id) do update set data = excluded.data;
    end if;
  end loop;
  return null;
end $$;
create or replace trigger told after delete on public.servers for each row execute function fx.tell_removed();
create or replace trigger told after delete on public.group_dms for each row execute function fx.tell_removed();
create or replace trigger told after delete on public.dms for each row execute function fx.tell_removed();

-- (025's fx.channel_view_changed) The same time on the server when a channel, category, thread or event was deleted. Not for what went
-- along with something else.
create or replace function fx.channel_view_changed() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.servers set data = data || jsonb_build_object('chv', fx.now_ms()) where id = coalesce(new.server_id, old.server_id);
  return null;
end $$;
create or replace trigger told after delete on public.channels for each row when (pg_trigger_depth() = 0) execute function fx.channel_view_changed();
create or replace trigger told after delete on public.categories for each row when (pg_trigger_depth() = 0) execute function fx.channel_view_changed();
create or replace trigger told after delete on public.threads for each row when (pg_trigger_depth() = 0) execute function fx.channel_view_changed();
create or replace trigger told after delete on public.server_events for each row when (pg_trigger_depth() = 0) execute function fx.channel_view_changed();

-- What is sent live: new and changed rows only, and not of the tables no page follows. (Each step by itself: one that is refused is named
-- in a notice, and the rest goes on.)
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'There is no publication supabase_realtime, so nothing is sent live.'; return;
  end if;
  begin
    alter publication supabase_realtime set (publish = 'insert, update');
  exception when others then raise notice 'Deletions are still sent live: %', sqlerrm;
  end;
  begin
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gone') then
      alter publication supabase_realtime add table public.gone;
    end if;
  exception when others then raise notice 'public.gone is not sent live: %', sqlerrm;
  end;
  begin
    select string_agg(format('public.%I', tablename), ', ') into t from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = any (
      '{accounts,ai_chats,ai_usage,banned_ips,channel_slow,discord_links,eggs,garden_pets,garden_seeds,garden_sprinklers,ips,loans,login_codes,orb_days,push_subs,
        redeem_codes,referral_codes,rng_codes,rng_saves,sac_saves,server_cards,server_webhooks,shop_badges,shop_prices,site_gavinperri_doc,site_gavinperri_history,
        site_gavinperri_images,user_notes}'::name[]);
    if t is not null then execute 'alter publication supabase_realtime drop table ' || t; end if;
  exception when others then raise notice 'Tables no page follows are still sent live: %', sqlerrm;
  end;
end $$;

-- ---------- servers: the audit log and the bans in documents of their own ----------
-- servers/{sid}/private/log = { auditLog: [{ at, by, action }] }, the last 100: for View Audit Log.
-- servers/{sid}/private/bans = { bannedUsers: [names], banInfo: { name: { by, at, reason } } }: for Ban Members.
-- Every member has the server's own document, so neither stays in there. Pages still write both into it: a trigger takes them
-- out again and adds them where they belong.
create table if not exists public.server_private (server_id text not null, id text not null, data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key (server_id, id));
alter table public.server_private enable row level security;
revoke all on public.server_private from anon, authenticated;
insert into fx.routes (pattern, tbl, cols) values ('servers/*/private/*', 'server_private', '{server_id,id}')
on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols;
grant all on public.server_private to service_role;
grant select, update on public.server_private to authenticated;

create or replace function fx.private_seen(sid text, doc text) returns boolean language plpgsql stable as $$
declare m fx.person := fx.who(); s jsonb := fx.srv(sid);
begin
  return fx.in_server(m, s) and fx.has_one(fx.perms_in(m, s), array[case doc when 'log' then 'viewAuditLog' when 'bans' then 'banMembers' else 'administrator' end]);
end $$;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'server_private') then
    create policy server_private_read on public.server_private for select to authenticated using (fx.private_seen(server_id, id));
    create policy server_private_update on public.server_private for update to authenticated using (fx.private_seen(server_id, id)) with check (fx.private_seen(server_id, id));
  end if;
end $$;

-- People only take names off the list of bans here, and what was noted about them goes along. The rest is written by the
-- database itself, below.
create or replace function fx.private_rules() returns trigger language plpgsql set search_path = '' as $$
declare gone text[]; still text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  if tg_op <> 'UPDATE' or old.id <> 'bans' or not coalesce(fx.private_seen(old.server_id, 'bans') and jsonb_typeof(new.data->'bannedUsers') = 'array'
     and fx.only_removed(old.data, new.data, 'bannedUsers'), false) then raise exception 'permission denied' using errcode = '42501'; end if;
  still := fx.set_of(new.data, 'bannedUsers');
  gone := array(select x from unnest(fx.set_of(old.data, 'bannedUsers')) x where x <> all(still));
  new.data := jsonb_build_object('bannedUsers', (old.data->'bannedUsers') - gone, 'banInfo', (old.data->'banInfo') - gone);
  return new;
end $$;
create or replace trigger rules before insert or update or delete on public.server_private for each row execute function fx.private_rules();
create or replace trigger stamp before insert or update on public.server_private for each row execute function fx.stamp();
drop trigger if exists rules_size on public.server_private;   -- (025 puts it on every table when it's run once more)

create or replace function fx.bans_of(sid text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce((select p.data from public.server_private p where p.server_id = sid and p.id = 'bans'), '{}'::jsonb);
end $$;
-- the last n entries of a list
create or replace function fx.newest(l jsonb, n int) returns jsonb language plpgsql immutable as $$
begin
  return coalesce((select jsonb_agg(x order by i) from jsonb_array_elements(l) with ordinality t(x, i) where i > jsonb_array_length(l) - n), '[]'::jsonb);
end $$;
create or replace function fx.log_add(sid text, lines jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.server_private as p (server_id, id, data) values (sid, 'log', jsonb_build_object('auditLog', fx.newest(lines, 100)))
  on conflict (server_id, id) do update set data = jsonb_build_object('auditLog', fx.newest(p.data->'auditLog' || lines, 100));
end $$;
revoke execute on function fx.log_add(text, jsonb) from public, anon, authenticated;

-- Runs after the rules (its name comes after theirs), so they still judge what was written. A field that isn't there means
-- nothing changed. Who banned someone and when is written here, not by the page.
create or replace function fx.servers_private() returns trigger language plpgsql security definer set search_path = '' as $$
declare me text; bans jsonb; info jsonb; names text[]; have text[];
begin
  if not new.data ?| array['auditLog', 'bannedUsers', 'banInfo'] then return new; end if;
  me := fx.me();   -- (null: the server or this file, which write what they were given)
  if fx.arr_len(new.data->'auditLog') > 0 and (tg_op = 'UPDATE' or me is null) then perform fx.log_add(new.id, new.data->'auditLog'); end if;   -- (a new server's log starts empty)
  if new.data ?| array['bannedUsers', 'banInfo'] then
    -- a page from before this file lifts a ban in a list it doesn't have any more
    if tg_op = 'UPDATE' and me is not null and new.data->'bannedUsers' = '[]'::jsonb then
      raise exception 'Reload Frixion to change bans.' using errcode = 'FX400';
    end if;
    bans := fx.bans_of(new.id); have := fx.set_of(bans, 'bannedUsers');
    names := array(select x from unnest(fx.list_of(new.data, 'bannedUsers')) with ordinality t(x, n)
                   where x is not null and x <> all(have) group by x order by min(n));
    info := case when jsonb_typeof(new.data->'banInfo') = 'object' then new.data->'banInfo' else '{}'::jsonb end;
    if me is not null then
      info := coalesce((select jsonb_object_agg(x, jsonb_build_object('by', me, 'at', fx.now_ms(), 'reason', left(coalesce(fx.str(info->x->'reason'), ''), 500))) from unnest(names) x), '{}'::jsonb);
    end if;
    if cardinality(names) > 0 or info <> '{}'::jsonb then
      bans := jsonb_build_object('bannedUsers', coalesce(bans->'bannedUsers', '[]'::jsonb) || to_jsonb(names), 'banInfo', coalesce(bans->'banInfo', '{}'::jsonb) || info);
      if me is not null and pg_column_size(bans) > 1500000 then raise exception 'too big' using errcode = '42501'; end if;   -- (as any other document, see 025)
      insert into public.server_private (server_id, id, data) values (new.id, 'bans', bans)
      on conflict (server_id, id) do update set data = excluded.data;
    end if;
  end if;
  new.data := new.data - array['auditLog', 'bannedUsers', 'banInfo'];
  return new;
end $$;
revoke execute on function fx.servers_private() from public;

-- (025's, with the bans from their own document)
create or replace function fx.servers_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; ok boolean; gone text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  if tg_op = 'INSERT' then ok := fx.server_create_ok(m, new.data);
  elsif tg_op = 'UPDATE' then ok := fx.server_update_ok(m, fx.changed(old.data, new.data), old.data || fx.bans_of(old.id), new.data);
  else ok := m.ok and (coalesce(fx.str(old.data->'ownerId') = m.name, false) or m.rank >= 2);
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  if tg_op = 'UPDATE' and (old.data->'members') is distinct from (new.data->'members') then
    gone := array(select x from unnest(fx.set_of(old.data, 'members')) x where x <> m.name and not x = any(fx.set_of(new.data, 'members')));
    if cardinality(gone) > 0 then
      if jsonb_typeof(new.data->'memberRoles') = 'object' then new.data := jsonb_set(new.data, '{memberRoles}', (new.data->'memberRoles') - gone); end if;
      if jsonb_typeof(new.data->'nicknames') = 'object' then new.data := jsonb_set(new.data, '{nicknames}', (new.data->'nicknames') - gone); end if;
    end if;
  end if;
  return coalesce(new, old);
end $$;
-- (025's, with the new table)
create or replace function fx.server_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.channels where server_id = old.id;
  delete from public.threads where server_id = old.id;
  delete from public.categories where server_id = old.id;
  delete from public.server_events where server_id = old.id;
  delete from public.server_webhooks where server_id = old.id;
  delete from public.server_private where server_id = old.id;
  delete from public.channel_messages where server_id = old.id;
  delete from public.thread_messages where server_id = old.id;
  delete from public.channel_slow where server_id = old.id;
  return null;
end $$;
create or replace trigger rules_private before insert or update on public.servers for each row execute function fx.servers_private();
-- What the server documents still hold moves over. (Running this again finds nothing.)
update public.servers set data = data where data ?| array['auditLog', 'bannedUsers', 'banInfo'];

-- ---------- servers: the role order ----------
-- Only the server's owner and Frixion staff stand above the order of the roles. Everyone else, Administrators too, changes, gives
-- and takes only the roles below their own highest one; the others stay as they are, in their order and above all of those.
create or replace function fx.role_order_ok(m fx.person, s jsonb, d jsonb) returns boolean language plpgsql stable as $$
declare top numeric; r0 jsonb; r1 jsonb; mr0 jsonb; mr1 jsonb; high text[]; low numeric;
begin
  if fx.is_server_boss(m, s) then return true; end if;
  top := fx.top_role_pos(s, m.name);
  r0 := case when jsonb_typeof(s->'roles') = 'array' then s->'roles' else '[]'::jsonb end;
  r1 := case when jsonb_typeof(d->'roles') = 'array' then d->'roles' else '[]'::jsonb end;
  high := array(select r->>'id' from jsonb_array_elements(r0) r where (r->>'id') is distinct from 'everyone' and coalesce(fx.num(r->'position'), 0) >= top);
  if r0 is distinct from r1 then
    -- each of them is still there once, with nothing but its position changed
    if (select count(*) from jsonb_array_elements(r1) r where (r->>'id') = any(high)) <> cardinality(high) then return false; end if;
    if exists (select 1 from jsonb_array_elements(r0) r where (r->>'id') = any(high)
               and not exists (select 1 from jsonb_array_elements(r1) n where n->>'id' = r->>'id' and (n - 'position') = (r - 'position'))) then return false; end if;
    -- in the same order (two that stood equal may go either way)
    if exists (select 1 from (select p0, p1, lag(p0) over w b0, lag(p1) over w b1
                              from (select coalesce(fx.num(r->'position'), 0) p0, coalesce(fx.num(n->'position'), 0) p1
                                    from jsonb_array_elements(r0) r, jsonb_array_elements(r1) n where (r->>'id') = any(high) and n->>'id' = r->>'id') h
                              window w as (order by p0 desc, p1 desc)) x where p0 < b0 and p1 >= b1) then return false; end if;
    -- above all others, and a position is a number
    low := (select min(coalesce(fx.num(r->'position'), 0)) from jsonb_array_elements(r1) r where (r->>'id') = any(high));
    if exists (select 1 from jsonb_array_elements(r1) r where jsonb_typeof(r->'position') <> 'number'
               or (not coalesce((r->>'id') = any(high), false) and coalesce(fx.num(r->'position'), 0) >= low)) then return false; end if;
  end if;
  mr0 := case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end;
  mr1 := case when jsonb_typeof(d->'memberRoles') = 'object' then d->'memberRoles' else '{}'::jsonb end;
  return not exists (   -- (nobody gets one, whether they're here yet or not. Whoever left loses theirs)
    select 1 from unnest(fx.changed(mr0, mr1)) t, unnest(high) h
    where case when h = any(fx.set_of(mr1, t)) then not h = any(fx.set_of(mr0, t))
               else h = any(fx.set_of(mr0, t)) and t = any(fx.set_of(d, 'members')) end);
end $$;
create or replace function fx.servers_order() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() or (new.data->'roles' is not distinct from old.data->'roles' and new.data->'memberRoles' is not distinct from old.data->'memberRoles') then return new; end if;
  if not coalesce(fx.role_order_ok(fx.who(), old.data, new.data), false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return new;
end $$;
create or replace trigger rules_order before update on public.servers for each row execute function fx.servers_order();

-- ---------- servers: a channel's own settings ----------
-- What a channel's settings give someone on top of the server's permissions. (Administrator only counts for a whole server.)
create or replace function fx.perms_here(m fx.person, s jsonb, ch jsonb) returns text[] language plpgsql stable as $$
declare p text[] := fx.perms_in(m, s);
begin
  if 'administrator' = any(p) or ch is null then return p; end if;
  return p || array_remove(fx.chan_perms(m, s, ch, p), 'administrator');
end $$;
-- Does someone have one of these in this channel: from the server, unless the channel takes it away, or from the channel itself?
create or replace function fx.has_here(m fx.person, s jsonb, ch jsonb, perms text[]) returns boolean language plpgsql stable as $$
begin
  return fx.keeps_one(m, s, ch, perms) or (ch is not null and perms && array_remove(fx.chan_perms(m, s, ch, fx.perms_in(m, s)), 'administrator'));
end $$;
-- Who changes a channel's permissions: whoever has Manage Channel and Manage Permissions there, and only permissions they have
-- themselves, in the server or there. ch: the channel before this save, which is what counts. (What was set for a role that's
-- gone may go.)
create or replace function fx.overwrites_ok(m fx.person, s jsonb, ch jsonb, was jsonb, d jsonb) returns boolean language plpgsql stable as $$
declare p text[]; have text[]; o0 jsonb; o1 jsonb;
begin
  if was->'overwrites' is not distinct from d->'overwrites' and was->'visibleToRoles' is not distinct from d->'visibleToRoles' then return true; end if;
  p := fx.perms_in(m, s);
  if 'administrator' = any(p) then return true; end if;
  if not fx.chan_perms(m, s, coalesce(ch, '{}'::jsonb), p) @> array['manageChannels', 'manageRoles'] then return false; end if;   -- (nobody has any without View Channels)
  have := fx.perms_here(m, s, coalesce(ch, '{}'::jsonb));
  o0 := case when jsonb_typeof(was->'overwrites') = 'object' then was->'overwrites' else '{}'::jsonb end;
  o1 := case when jsonb_typeof(d->'overwrites') = 'object' then d->'overwrites' else '{}'::jsonb end;
  return not exists (
    select 1 from jsonb_object_keys(o0 || o1) r, unnest(array['allow', 'deny']) w, unnest(fx.list_of(o0->r, w) || fx.list_of(o1->r, w)) x
    where (x = any(fx.list_of(o0->r, w))) <> (x = any(fx.list_of(o1->r, w))) and not x = any(have)
      and (o1 ? r or r = 'everyone' or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(s->'roles') = 'array' then s->'roles' else '[]'::jsonb end) e where e->>'id' = r)));
end $$;
-- (019's) Manage Channel in the channel's own settings: its name, topic, slow mode and permissions.
create or replace function fx.channel_update_ok(m fx.person, s jsonb, sid text, cid text, k text[], d jsonb) returns boolean language sql stable as $$
  select fx.in_server(m, s) and (
    (k <@ array['lastMessageAt', 'lastMessage'] and coalesce(fx.str(d->'lastMessage'->'uid') = m.name, false)
       and fx.ok_id(fx.str(d->'lastMessage'->'mid'))
       and coalesce((select fx.str(g->'uid') = m.name and fx.stamp_matches(d->'lastMessage', g)
                     from (select fx.got('servers/' || sid || '/channels/' || cid || '/messages/' || fx.str(d->'lastMessage'->'mid')) g) x), false))
    or fx.has_one(fx.perms_in(m, s), array['manageChannels'])
    or (k <@ array['name', 'topic', 'slowmode', 'overwrites', 'visibleToRoles'] and fx.has_here(m, s, fx.chan(sid, cid), array['manageChannels'])))
$$;
create or replace function fx.channels_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; ok boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who(); s := fx.srv(coalesce(new.server_id, old.server_id));
  if tg_op <> 'INSERT' then ch := fx.chan(old.server_id, old.id); end if;   -- (as it was before this save)
  if s is null or not fx.in_server(m, s) then ok := false;
  elsif tg_op = 'UPDATE' then ok := fx.channel_update_ok(m, s, new.server_id, new.id, fx.changed(old.data, new.data), new.data);
  elsif tg_op = 'DELETE' then ok := fx.has_here(m, s, ch, array['manageChannels']);
  else ok := fx.can_manage_channels(m, s);
  end if;
  if ok and tg_op <> 'DELETE' then ok := fx.overwrites_ok(m, s, ch, case when tg_op = 'UPDATE' then old.data else '{}'::jsonb end, new.data); end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
-- (025's, with the channel's own Manage Messages and Pin Messages)
create or replace function fx.ch_msgs_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; ok boolean; p text[]; k text[];
begin
  if fx.trusted() or tg_op = 'INSERT' then return coalesce(new, old); end if;   -- (new ones: fx.ch_msg_created)
  m := fx.who(); s := fx.srv(old.server_id); ch := fx.chan(old.server_id, old.channel_id);
  if s is null or ch is null then ok := false;
  elsif tg_op = 'UPDATE' then
    p := fx.perms_in(m, s); k := fx.changed(old.data, new.data);
    ok := fx.in_server(m, s) and fx.can_in_channel(m, s, ch, p, array['viewChannels'])
          and ((fx.own_edit(m, k, old.data, new.data)
                and (not fx.edit_says_more(k, old.data, new.data)
                     or (fx.can_post(m) and fx.not_timed_out(m, s) and ('administrator' = any(p) or fx.everyone_ok(fx.chan_perms(m, s, ch, p), new.data)))))
               or fx.server_others_edit(m, k, fx.perms_here(m, s, ch), old.data, new.data));
  else   -- your own; anyone's with Manage Messages; and old ones when the channel auto-deletes
    ok := m.ok and (fx.is_mine(m, old.data) or m.rank >= 1 or (fx.purge_ok(m) and fx.sees_channel(m, s, ch))
                    or (fx.is_member(m, s) and fx.active(m) and ((fx.is_old(old.data) and coalesce(ch->'autoDelete', 'true'::jsonb) <> 'false'::jsonb)
                                                                 or fx.has_one(fx.perms_in(m, s), array['manageChannels']) or fx.has_here(m, s, ch, array['manageMessages']))));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
create or replace function fx.th_msgs_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; t jsonb; ok boolean; p text[]; admin boolean; cp text[]; k text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who(); s := fx.srv(coalesce(new.server_id, old.server_id));
  if s is null then ok := false;
  elsif tg_op = 'DELETE' then
    ok := m.ok and (fx.is_mine(m, old.data) or m.rank >= 1
                    or (fx.is_member(m, s) and fx.active(m) and (fx.purge_ok(m) or fx.has_one(fx.perms_in(m, s), array['manageMessages', 'manageChannels'])
                        or (fx.thread_sees(m, s, old.server_id, fx.thread_of(old.server_id, old.thread_id)) and fx.has_here(m, s, fx.thread_chan(old.server_id, old.thread_id), array['manageMessages'])))));
  else
    t := fx.thread_of(new.server_id, new.thread_id);
    ch := fx.thread_chan(new.server_id, new.thread_id);
    p := fx.perms_in(m, s);
    if ch is null or not fx.thread_sees(m, s, new.server_id, t) then ok := false;
    elsif tg_op = 'INSERT' then
      admin := 'administrator' = any(p);
      cp := case when admin then '{}'::text[] else fx.chan_perms(m, s, ch, p) end;
      ok := fx.in_server(m, s) and fx.can_post(m) and fx.not_timed_out(m, s) and (admin or cp @> array['viewChannels', 'sendMessagesInThreads'])
            and (not fx.is_true(t->'locked') or admin or 'manageThreads' = any(cp))
            and ((fx.new_author_is_me(m, new.data) and (admin or fx.everyone_ok(cp, new.data))) or fx.new_bot_message(m, new.data, fx.purger(m)))
            and fx.reply_ok('servers/' || new.server_id || '/threads/' || new.thread_id || '/messages/', new.data);
    else
      k := fx.changed(old.data, new.data);
      ok := fx.in_server(m, s) and fx.can_in_channel(m, s, ch, p, array['viewChannels'])
            and ((fx.own_edit(m, k, old.data, new.data)
                  and (not fx.edit_says_more(k, old.data, new.data)
                       or (fx.can_post(m) and fx.not_timed_out(m, s) and ('administrator' = any(p) or fx.everyone_ok(fx.chan_perms(m, s, ch, p), new.data)))))
                 or fx.server_others_edit(m, k, fx.perms_here(m, s, ch), old.data, new.data));
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
create or replace function fx.msg_more() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; c jsonb; other text; in_server boolean := tg_table_name in ('channel_messages', 'thread_messages'); u text; k text[]; ok boolean := true;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    -- a game card starts empty and a bot's message has the bot's name; your own message brings no card, thread or pin
    u := fx.str(new.data->'uid');
    if u = 'bot-wordle' then
      ok := coalesce(fx.str(new.data->'username') = 'Wordle' and fx.is_int(new.data->'wordle'->'puzzle') and coalesce(new.data->'wordle'->'plays', '{}'::jsonb) = '{}'::jsonb, false);
    elsif u = 'bot-sapphire' then
      ok := coalesce(fx.str(new.data->'username') = 'Sapphire' and fx.is_int(coalesce(new.data->'purgeResult'->'count', '0'::jsonb)), false);
    elsif fx.keys(new.data) && array['wordle', 'purgeResult', 'thread'] or fx.is_true(new.data->'pinned') then ok := false;
    elsif tg_table_name = 'dm_messages' then   -- nobody writes to someone who blocked them, whichever DM of theirs it is
      m := fx.who(); c := fx.conv_of(tg_table_name, new.conv_id);
      other := (select x from unnest(fx.list_of(c, 'participants')) x where x <> m.name limit 1);
      ok := other is null or not coalesce(fx.blocks_me(m, other), false);
    elsif in_server and (jsonb_typeof(new.data->'poll') = 'object' or (jsonb_typeof(new.data->'attachments') = 'array' and new.data->'attachments' @> '[{"voice": true}]')) then
      m := fx.who(); s := fx.srv(new.server_id);
      if not 'administrator' = any(fx.perms_in(m, s)) then
        if tg_table_name = 'thread_messages' then ch := fx.thread_chan(new.server_id, new.thread_id); else ch := fx.chan(new.server_id, new.channel_id); end if;
        k := fx.chan_perms(m, s, ch, fx.perms_in(m, s));
        ok := (jsonb_typeof(new.data->'poll') is distinct from 'object' or 'createPolls' = any(k))
              and (not coalesce(new.data->'attachments' @> '[{"voice": true}]', false) or 'sendVoiceMessages' = any(k));
      end if;
    end if;
  elsif in_server then
    k := case when tg_op = 'UPDATE' then fx.changed(old.data, new.data) else '{}'::text[] end;
    if tg_op = 'DELETE' or k && array['pinned', 'text', 'edited', 'attachments', 'attachment'] then
      m := fx.who(); s := fx.srv(old.server_id);
      if tg_table_name = 'thread_messages' then ch := fx.thread_chan(old.server_id, old.thread_id); else ch := fx.chan(old.server_id, old.channel_id); end if;
      if tg_op = 'UPDATE' then   -- pinning needs the permission for your own messages as well
        ok := (not 'pinned' = any(k) or fx.has_here(m, s, ch, array['pinMessages', 'manageMessages']))
              and (fx.is_mine(m, old.data) or k <@ array['pinned'] or fx.has_here(m, s, ch, array['manageMessages']));
      elsif not fx.is_mine(m, old.data) and m.rank < 1 and not fx.purge_ok(m) then
        ok := fx.has_here(m, s, ch, array['manageMessages']) or fx.keeps_one(m, s, ch, array['manageChannels'])
              or (tg_table_name = 'channel_messages' and fx.is_old(old.data) and coalesce(ch->'autoDelete', 'true'::jsonb) <> 'false'::jsonb);
      end if;
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
-- (025's) Whoever manages only this channel can't write to the audit log, so the database notes it.
create or replace function fx.channel_gone() returns trigger language plpgsql security definer set search_path = '' as $$
declare m fx.person := fx.who(); s jsonb := fx.srv(old.server_id);
begin
  delete from public.channel_messages where server_id = old.server_id and channel_id = old.id;
  delete from public.channel_slow where server_id = old.server_id and channel_id = old.id;
  delete from public.channel_typing where server_id = old.server_id and channel_id = old.id;
  delete from public.threads where server_id = old.server_id and data->>'channelId' = old.id;
  if m.ok and s is not null and not fx.has_one(fx.perms_in(m, s), array['kickMembers', 'banMembers', 'timeoutMembers', 'manageMessages', 'manageServer', 'manageRoles', 'manageChannels', 'manageNicknames']) then
    perform fx.log_add(old.server_id, jsonb_build_array(jsonb_build_object('at', fx.now_ms(), 'by', m.name, 'action', 'deleted ' || case when fx.str(old.data->'type') = 'voice' then '' else '#' end || left(coalesce(fx.str(old.data->'name'), 'a channel'), 100))));
  end if;
  return null;
end $$;

-- ---------- Forwarded messages ----------
-- A forward says which message it is (forwarded.src, a path). The database looks that message up as the person who forwards it, so it has to be
-- there and they have to be able to read it now, writes the card from it (forwarded.at: when it was sent) and leaves src out.
create or replace function fx.shown_name(who text) returns text language plpgsql stable set search_path = '' as $$
declare u jsonb := fx.user_data(who);
begin
  return coalesce(nullif(btrim(fx.str(u->'displayName')), ''), nullif(fx.str(u->'username'), ''), nullif(who, ''), 'Unknown');
end $$;
create or replace function fx.forward_card(src text) returns jsonb language plpgsql stable set search_path = '' as $$
declare r_tbl text; r_cols text[]; r_ids text[]; o jsonb; i jsonb; x jsonb; who text; me text; place text; said text; card jsonb;
begin
  if coalesce(src, '') !~ '^((dms|groupDMs)/[^/]+|servers/[^/]+/(channels|threads)/[^/]+)/messages/[^/]+$' then return null; end if;
  select * into r_tbl, r_cols, r_ids from fx.route(src);
  execute format('select data from public.%I where %s', r_tbl, fx.key_where(r_cols)) into o using r_ids;   -- (under the read policies)
  if o is null or fx.keys(o) && array['system', 'purgeResult', 'wordle', 'terminal'] then return null; end if;
  i := case when jsonb_typeof(o->'forwarded') = 'object' then o->'forwarded' else '{}'::jsonb end;
  -- a forward passed on as it is keeps its card, if the database wrote it
  if i ? 'at' and coalesce(o->>'text', '') = '' and not fx.keys(o) && array['attachments', 'attachment', 'gifUrl', 'sticker', 'poll'] then return i; end if;

  who := coalesce(fx.str(o->'uid'), '');
  if r_tbl in ('dm_messages', 'group_messages') then   -- "@Name", the group's name or who else is in it
    me := (fx.who()).name; x := fx.conv_of(r_tbl, r_ids[1]);
    if r_tbl = 'dm_messages' then place := '@' || fx.shown_name((select p from unnest(fx.list_of(x, 'participants')) p where p <> me limit 1));
    else place := coalesce(nullif(fx.str(x->'name'), ''), nullif(array_to_string(array(select p from unnest(fx.list_of(x, 'participants')) with ordinality t(p, n)
                    where p <> me and p <> all (fx.list_of(x, 'vanished')) order by n), ', '), ''), 'Group');
    end if;
  else
    x := case when r_tbl = 'thread_messages' then fx.thread_of(r_ids[1], r_ids[2]) else fx.chan(r_ids[1], r_ids[2]) end;
    place := case when r_tbl = 'channel_messages' and x->>'type' is distinct from 'voice' then '#' else '' end || coalesce(fx.str(x->'name'), 'channel')
             || ' · ' || coalesce(fx.str(fx.srv(r_ids[1])->'name'), 'Server');
  end if;
  said := array_to_string(array[nullif(fx.str(o->'text'), ''),
    '[Forwarded from ' || coalesce(nullif(fx.str(i->'from'), ''), 'Unknown') || ']: ' || nullif(fx.str(i->'text'), ''),
    nullif(fx.str(o->'poll'->'question'), '')
      || coalesce((select string_agg(e'\n- ' || coalesce(fx.str(a->'text'), ''), '' order by n)
                   from jsonb_array_elements(case when jsonb_typeof(o->'poll'->'answers') = 'array' then o->'poll'->'answers' else '[]'::jsonb end) with ordinality t(a, n)), '')], e'\n');
  card := jsonb_build_object('uid', left(who, 100), 'where', left(place, 300), 'text', left(coalesce(said, ''), 10000),
    'at', coalesce(case when fx.ts(o->'createdAt') is not null then o->'createdAt' end, '{"$t": 0}'::jsonb),
    'from', left(case when who ~ '^(discord|webhook):' then coalesce(fx.str(o->'ext'->'name'), 'Unknown')
                      else fx.shown_name(who) end, 100));
  x := (select jsonb_agg(jsonb_build_object('url', a->'url', 'type', coalesce(fx.str(a->'type'), 'file'), 'name', coalesce(fx.str(a->'name'), 'File'),
                           'size', case when jsonb_typeof(a->'size') = 'number' then a->'size' else '0'::jsonb end)
                         || case when fx.is_true(a->'voice') then jsonb_build_object('voice', true, 'duration', case when jsonb_typeof(a->'duration') = 'number' then a->'duration' else '0'::jsonb end) else '{}'::jsonb end order by n)
        from (select * from jsonb_array_elements(
                case when jsonb_typeof(o->'attachments') = 'array' then o->'attachments' when jsonb_typeof(o->'attachment') = 'object' then jsonb_build_array(o->'attachment') else '[]'::jsonb end
                || case when jsonb_typeof(i->'attachments') = 'array' then i->'attachments' else '[]'::jsonb end) with ordinality t(a, n)
              where jsonb_typeof(a) = 'object' and coalesce(fx.str(a->'url'), '') <> '' order by n limit 10) f);
  if x is not null then card := card || jsonb_build_object('attachments', x); end if;
  x := to_jsonb(coalesce(nullif(fx.str(o->'gifUrl'), ''), nullif(fx.str(i->'gifUrl'), '')));
  if x is not null then card := card || jsonb_build_object('gifUrl', x); end if;
  x := case when jsonb_typeof(o->'sticker') = 'object' then o->'sticker' else i->'sticker' end;
  if coalesce(fx.str(x->'dataUrl'), '') <> '' then card := card || jsonb_build_object('sticker', jsonb_build_object('name', coalesce(fx.str(x->'name'), 'Sticker'), 'dataUrl', x->'dataUrl')); end if;
  return card;
end $$;
create or replace function fx.msg_forward() returns trigger language plpgsql set search_path = '' as $$
declare f jsonb := new.data->'forwarded'; card jsonb;
begin
  if fx.trusted() then return new; end if;
  if tg_op = 'UPDATE' then   -- (a card stays as it is)
    if f is distinct from old.data->'forwarded' then raise exception 'permission denied' using errcode = '42501'; end if;
    return new;
  end if;
  if f is null or jsonb_typeof(f) = 'null' then return new; end if;
  if coalesce(fx.str(f->'src'), '') = '' then raise exception 'Reload Frixion to forward messages.'; end if;   -- (a page from before v4.93)
  card := fx.forward_card(f->>'src');
  if card is null then raise exception 'That message can''t be forwarded any more.'; end if;
  new.data := jsonb_set(new.data, '{forwarded}', card);
  return new;
end $$;
-- (025's, plus: at)
create or replace function fx.forward_ok(m fx.person, f jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(f = 'null'::jsonb or (jsonb_typeof(f) = 'object' and fx.keys(f) <@ array['from', 'uid', 'where', 'text', 'attachments', 'gifUrl', 'sticker', 'at']
    and length(coalesce(f->>'from', '')) <= 100 and length(coalesce(f->>'uid', '')) <= 100 and length(coalesce(f->>'where', '')) <= 300
    and (not (f ? 'text') or fx.text_fits(f->'text', m)) and fx.arr_len(f->'attachments') <= 10 and length(f::text) <= 900000), false)
$$;
-- (rules_fwd: after "rules", before rules_more, rules_size and words, which then look at the real message)
create or replace trigger rules_fwd before insert or update on public.channel_messages for each row execute function fx.msg_forward();
create or replace trigger rules_fwd before insert or update on public.thread_messages for each row execute function fx.msg_forward();
create or replace trigger rules_fwd before insert or update on public.dm_messages for each row execute function fx.msg_forward();
create or replace trigger rules_fwd before insert or update on public.group_messages for each row execute function fx.msg_forward();

-- ---------- Built-in Shop items ----------
-- Built-in items are part of the site; what staff changed on them is in config/shopOverrides ("kind__id": { name, price, ... }).
-- An Admin changes what the Shop editor gives them: name, description, price, Featured, section and font. A song's files and
-- hiding an item are the Owner's and Co-Owners'. A song an Admin adds (config/customMusic) has an id like the page makes.
create or replace function fx.built_in_rules() returns trigger language plpgsql set search_path = '' as $$
declare doc text := coalesce(new.id, old.id); was jsonb := '{}'; now_is jsonb := '{}'; k text; ok boolean;
begin
  if fx.trusted() or doc not in ('shopOverrides', 'customMusic') or fx.is_owner_level(fx.who()) then return coalesce(new, old); end if;
  if tg_op <> 'INSERT' then was := old.data; end if;
  if tg_op <> 'DELETE' then now_is := new.data; end if;
  foreach k in array fx.changed(was, now_is) loop
    if doc = 'customMusic' then ok := was ? k or k ~ '^cm-[a-z0-9]{8,20}$';
    else ok := k ~ '^(decorations|themes|banners|nameplates|profile_effects|profile_frames|music)__'
               and (not now_is ? k or jsonb_typeof(now_is->k) = 'object')
               and fx.changed(was->k, now_is->k) <@ array['name', 'desc', 'price', 'featured', 'section', 'font'];
    end if;
    if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  end loop;
  return coalesce(new, old);
end $$;
create or replace trigger rules_shop before insert or update or delete on public.config for each row execute function fx.built_in_rules();

-- (025's fx.made_id_rules) Also for Shop badges, and for the seeds, sprinklers and pets staff make for Grow a Garden (their ids: "c_...").
create or replace function fx.made_id_rules() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() or new.id ~ '^[A-Za-z0-9]{20}$' or (starts_with(tg_table_name, 'garden_') and new.id ~ '^c_[a-z0-9]{6,20}$') then return new; end if;
  raise exception 'permission denied' using errcode = '42501';
end $$;
do $$
declare t text;
begin
  foreach t in array array['shop_badges', 'garden_seeds', 'garden_sprinklers', 'garden_pets'] loop
    execute format('create or replace trigger rules_db before insert on public.%I for each row execute function fx.made_id_rules()', t);
  end loop;
end $$;

-- ---------- whether a document is there ----------
-- A DM's id is the two names, a private note's the name it's about and its writer's. So whoever may not read one of these gets the same
-- answer whether it's there or not.

-- may you ask whether this DM is there? For one between you and somebody with an account, yes (the page looks before it starts one)
create or replace function fx.dm_mine(did text) returns boolean language plpgsql stable set search_path = '' as $$
declare m fx.person := fx.who(); n int; j text;
begin
  if not fx.active(m) then return false; end if;
  if m.rank >= 1 then return true; end if;
  n := length(m.name) + 1;
  foreach j in array array['_', '-'] loop
    if left(did, n) = m.name || j and fx.user_data(substr(did, n + 1)) is not null then return true; end if;
    if right(did, n) = j || m.name and fx.user_data(left(did, -n)) is not null then return true; end if;
  end loop;
  return false;
end $$;

-- Which writes ask first whether you may read it: a check that writes nothing (it is a read), DMs, what only the server or a server's staff
-- keeps, and what is somebody else's. (Whose it is stands first in the path. A typing sign's and a private note's writer stands second, and
-- whom the note is about isn't told either. A name can look like a DM's id: "Ann_Bob".)
create or replace function fx.asks_first(kind text, tbl text, ids text[]) returns boolean language sql stable set search_path = '' as $$
  select kind = 'verify' or tbl in ('dms', 'referral_codes', 'server_private') or (tbl in ('dm_typing', 'user_notes', 'user_meta', 'loans', 'orb_days', 'eggs')
    and fx.me() is distinct from ids[case when tbl in ('dm_typing', 'user_notes') then 2 else 1 end])
$$;

-- ---------- Profiles ----------
-- A profile is read whole by whose it is, and by the Owner and the Co-Owners. Everyone else signed in gets the part Frixion shows of it
-- (fx.public_profile); an Admin also gets what the Players tab needs (fx.admin_profile). Both are made when someone asks, so public.users
-- stays the only copy. A field that isn't named in them stays private.

create or replace function fx.as_map(d jsonb) returns jsonb language plpgsql immutable as $$ begin return case when jsonb_typeof(d) = 'object' then d else '{}'::jsonb end; end $$;
-- the named fields of a map, those it has
create or replace function fx.pick(d jsonb, names text[]) returns jsonb language plpgsql immutable as $$
begin
  if jsonb_typeof(d) is distinct from 'object' then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(n, d->n) from unnest(names) n where d ? n), '{}'::jsonb);
end $$;

create or replace function fx.public_profile(d jsonb) returns jsonb language plpgsql immutable as $$
declare
  no_orbs boolean := fx.is_true(d->'hideOrbs'); title text := fx.str(d->'equippedTitle'); res jsonb; part jsonb; coming text[];
  sent jsonb := case when jsonb_typeof(d->'deliveries') = 'array' then d->'deliveries' else '[]'::jsonb end;
  favs text[] := array(select k from unnest((fx.list_of(d, 'favorites'))[1:400]) with ordinality x(k, n) where length(k) <= 150 order by n);   -- (the page keeps 400)
  -- which list holds a Shop category's items (SHOP_CATEGORY_DEFS in script.js)
  lists constant jsonb := '{"decorations": "ownedDecorations", "masks": "ownedDecorations", "nameplates": "ownedNameplates", "profile_effects": "ownedProfileEffects",
    "profile_frames": "ownedProfileFrames", "badges": "ownedBadges", "titles": "ownedBadges", "themes": "ownedThemes", "banners": "ownedBanners",
    "music": "ownedMusic", "pings": "ownedPings", "fonts": "ownedFonts", "avatar": "ownedAvatar"}';
begin
  if jsonb_typeof(d) is distinct from 'object' then return null; end if;
  res := fx.pick(d, array['username', 'authUid', 'createdAt', 'displayName', 'pronouns', 'bio', 'nameGradient', 'avatarUrl', 'avatarColor', 'bannerColor', 'bannerImage',
    'owner', 'coowner', 'op', 'sfMode', 'customRank', 'staffBadges', 'cracker', 'premiumUntil', 'subPlan', 'subUntil', 'subMigrated', 'dnd', 'credit', 'hideOrbs', 'hideGarden',
    'equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedBanner', 'equippedBadges', 'equippedTitle', 'avatar']);
  -- (loans, none paid back yet: the profile shows 0)
  if jsonb_typeof(d->'credit') is distinct from 'number' and fx.arr_len(d->'loanWith') > 0 then res := res || '{"credit": 0}'; end if;
  if fx.is_true(d->'terminated') or d->'terminated'->>'mode' = 'real' then res := res || '{"terminated": true}'; end if;

  -- What badges and titles count. What was bet shows with the Orbs; a title that counts Orbs shows its goal, not the number.
  res := res || jsonb_build_object('stats', fx.pick(d->'stats', array['gameMinutes', 'giftsGiven']), 'chess', fx.pick(d->'chess', array['pts', 'wins']));
  if not no_orbs then res := res || fx.pick(d, array['orbs', 'infOrbs']) || jsonb_build_object('casino', fx.pick(d->'casino', array['wagered'])); end if;
  if no_orbs and title = 'ttl_e_highroller' and fx.num(d->'casino'->'wagered') >= 10000000 then res := res || '{"casino": {"wagered": 10000000}}';
  elsif title = 'ttl_e_philanthropist' and fx.num(d->'buffs'->'given') >= 1000000 then res := res || '{"buffs": {"given": 1000000}}';
  elsif title = 'ttl_e_generous' and fx.num(d->'buffs'->'given') >= 50000 then res := res || '{"buffs": {"given": 50000}}';
  end if;

  -- the garden, which anyone may visit and trade with
  if not fx.is_true(d->'hideGarden') then
    res := res || jsonb_build_object('tb', fx.pick(d->'tb', array['ggUnlocked', 'ggPlots', 'ggPets', 'ggSheckles', 'ggInfSheckles', 'ggBackpack']));
  end if;

  -- The wish list, and of what they own only what's on it or what they wear
  select coalesce(jsonb_object_agg(o.list, o.ids), '{}'::jsonb) into part from (
    select x.list, jsonb_agg(distinct x.id) ids from (
      select lists->>split_part(k, ':', 1) list, substr(k, strpos(k, ':') + 1) id from unnest(favs) k
      union all select 'ownedBadges', b from unnest(fx.list_of(d, case when jsonb_typeof(d->'equippedBadges') = 'array' then 'equippedBadges' else 'ownedBadges' end) || title) b
      union all select 'ownedAvatar', a #>> '{}' from jsonb_path_query(d->'avatar', '$.** ? (@.type() == "string")') a) x
    where jsonb_typeof(d->x.list) = 'array' and d->x.list ? x.id group by x.list) o;   -- (? alone also finds the keys of a map)
  res := res || jsonb_build_object('favorites', to_jsonb(favs)) || part;
  -- (what's on its way to them from it, so nobody buys that twice)
  coming := array(select concat(x->>'cat', ':', x->>'item') from jsonb_array_elements(sent) x
    union all select g.cat || ':' || i from jsonb_array_elements(sent) x, jsonb_each(fx.as_map(x->'grant')) g(cat, ids), unnest(fx.list_of(fx.as_map(x->'grant'), g.cat)) i);
  select jsonb_agg(jsonb_build_object('cat', split_part(k, ':', 1), 'item', substr(k, strpos(k, ':') + 1))) into part from unnest(favs) k where k = any(coming);
  if part is not null then res := res || jsonb_build_object('deliveries', part); end if;
  return res;
end $$;

-- An Admin: also what the Players tab shows and changes
create or replace function fx.admin_profile(d jsonb) returns jsonb language plpgsql immutable as $$
begin
  return fx.public_profile(d) || fx.pick(d, array['orbs', 'infOrbs', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason', 'cfOwner'])
    || case when jsonb_typeof(d->'terminated') = 'object' then jsonb_build_object('terminated', fx.pick(d->'terminated', array['mode'])) else '{}'::jsonb end;
end $$;
create or replace function fx.admin_people() returns table (id text, data jsonb, updated_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if (fx.who()).rank is distinct from 1 then return; end if;
  return query select u.id, fx.admin_profile(u.data || '{}'::jsonb), u.updated_at from public.users u;   -- (|| unpacks a big one once)
end $$;

-- (007's) Someone else's profile answers with that part; updatedAt is the real one. Anyone signed in may ask whether a name is taken.
create or replace function public.fx_get(path text) returns jsonb language plpgsql set search_path = '' as $$
declare r_tbl text; r_cols text[]; r_ids text[]; d jsonb; u text; p jsonb;
begin
  select * into r_tbl, r_cols, r_ids from fx.route(path);
  begin
    execute format('select data, updated_at::text from public.%I where %s', r_tbl, fx.key_where(r_cols)) into d, u using r_ids;
  exception when insufficient_privilege then d := null;   -- (signed out: most tables aren't readable at all)
  end;
  -- (updatedAt: what a transaction hands back to fx_commit to make sure nothing changed in between)
  if d is not null then return jsonb_build_object('exists', true, 'data', d, 'updatedAt', u); end if;
  p := fx.peek_any(r_tbl, r_cols, r_ids);
  if r_tbl = 'users' and current_user = 'authenticated' and fx.signed_in() then
    return jsonb_build_object('exists', p is not null, 'updatedAt', p->'updatedAt',
      'data', case when fx.me_rank() = 1 then fx.admin_profile(p->'data') else fx.public_profile(p->'data') end);
  end if;
  if p is null then
    -- Missing. Firestore answers "not found" only to someone its rules would let read a document there; anyone else
    -- gets "permission denied" (so nobody learns what other people don't have). A few rules let anyone fetch a
    -- missing one (codes, DMs and groups, banned-computer checks); otherwise a blank sample row tells.
    if fx.get_exception(r_tbl, r_ids, null)
       or (r_tbl = 'redeem_codes')
       or (r_tbl = 'group_dms' and fx.active(fx.who()))
       or (r_tbl = 'dms' and fx.dm_mine(r_ids[1]))
       or fx.probe_visible(r_tbl, r_cols, r_ids) then
      return jsonb_build_object('exists', false, 'data', null, 'updatedAt', null);
    end if;
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if fx.get_exception(r_tbl, r_ids, p->'data') then return jsonb_build_object('exists', true, 'data', p->'data', 'updatedAt', p->'updatedAt'); end if;
  raise exception 'permission denied' using errcode = '42501';
end $$;
-- (017's) An Admin's list of everyone (the Players tab) has that part of each.
create or replace function public.fx_query(coll text, filters jsonb default '[]'::jsonb, orders jsonb default '[]'::jsonb,
                                           lim int default null, last boolean default false) returns jsonb
language plpgsql set search_path = '' as $$
declare seg text[]; n int; pat text := ''; ids text[] := '{}'; r_tbl text; r_cols text[]; i int; j int := 0;
  conds text[] := '{}'; ords text[] := '{}'; f jsonb; o jsonb; fld text; op text; v text; vals jsonb := '[]'::jsonb;
  dir_last text := 'asc'; res jsonb;
begin
  seg := string_to_array(coll, '/');
  n := coalesce(array_length(seg, 1), 0);
  if n = 0 or n % 2 <> 1 or n > 19 then raise exception 'not a collection path: %', coll using errcode = 'FX400'; end if;
  for i in 1 .. n loop
    if seg[i] = '' then raise exception 'not a collection path: %', coll using errcode = 'FX400'; end if;
    if i % 2 = 1 then pat := pat || case when i > 1 then '/' else '' end || seg[i];
    else pat := pat || '/*'; ids := ids || seg[i]; end if;
  end loop;
  select r.tbl, r.cols into r_tbl, r_cols from fx.routes r where r.pattern = pat || '/*';
  if r_tbl is null then raise exception 'no table for %', pat || '/*' using errcode = 'FX400'; end if;
  for i in 1 .. coalesce(array_length(ids, 1), 0) loop conds := conds || format('%I = $1[%s]', r_cols[i], i); end loop;

  if jsonb_typeof(coalesce(filters, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(orders, '[]'::jsonb)) <> 'array' then
    raise exception 'filters and orders are lists' using errcode = 'FX400';
  end if;
  for f in select * from jsonb_array_elements(coalesce(filters, '[]'::jsonb)) loop
    fld := fx.q_field(f->0); op := f->>1; v := format('($2->%s)', j);
    conds := conds || case op
      when '==' then format('%s = %s', fld, v)
      when '!=' then format('(%s is not null and %s <> %s)', fld, fld, v)
      when '<' then format('(%s < %s and jsonb_typeof(%s) = jsonb_typeof(%s))', fld, v, fld, v)
      when '<=' then format('(%s <= %s and jsonb_typeof(%s) = jsonb_typeof(%s))', fld, v, fld, v)
      when '>' then format('(%s > %s and jsonb_typeof(%s) = jsonb_typeof(%s))', fld, v, fld, v)
      when '>=' then format('(%s >= %s and jsonb_typeof(%s) = jsonb_typeof(%s))', fld, v, fld, v)
      when 'array-contains' then format('(jsonb_typeof(%s) = ''array'' and (%s @> jsonb_build_array(%s)) and exists (select 1 from jsonb_array_elements(%s) x where x = %s))', fld, fld, v, fld, v)
      when 'array-contains-any' then format('(jsonb_typeof(%s) = ''array'' and exists (select 1 from jsonb_array_elements(%s) x, jsonb_array_elements(%s) y where x = y))', fld, fld, v)
      when 'in' then format('(jsonb_typeof(%s) = ''array'' and %s in (select jsonb_array_elements(%s)))', v, fld, v)
      when 'not-in' then format('(%s is not null and jsonb_typeof(%s) = ''array'' and not %s in (select jsonb_array_elements(%s)))', fld, v, fld, v)
      else null end;
    if op is null or op not in ('==', '!=', '<', '<=', '>', '>=', 'array-contains', 'array-contains-any', 'in', 'not-in') then
      raise exception 'unknown filter: %', op using errcode = 'FX400';
    end if;
    vals := vals || jsonb_build_array(f->2);
    j := j + 1;
  end loop;
  for o in select * from jsonb_array_elements(coalesce(orders, '[]'::jsonb)) loop
    fld := fx.q_field(o->0);
    dir_last := case when o->>1 = 'desc' then 'desc' else 'asc' end;
    if fld <> 'to_jsonb(id)' then conds := conds || format('%s is not null', fld); end if;
    ords := ords || format('%s %s', fld, case when (dir_last = 'desc') <> last then 'desc' else 'asc' end);
  end loop;
  ords := ords || format('id %s', case when (dir_last = 'desc') <> last then 'desc' else 'asc' end);
  if lim is not null and (lim < 0 or lim > 10000) then raise exception 'a limit is 0 to 10000' using errcode = 'FX400'; end if;

  execute format('select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''data'', data, ''updatedAt'', updated_at::text) order by o), ''[]''::jsonb)
                  from (select id, data, updated_at, row_number() over () o
                        from (select id, data, updated_at from %s %s order by %s %s) s) q',
                 case when r_tbl = 'users' and fx.me_rank() = 1 then 'fx.admin_people()' else format('public.%I', r_tbl) end,
                 case when cardinality(conds) > 0 then 'where ' || array_to_string(conds, ' and ') else '' end,
                 array_to_string(ords, ', '), case when lim is not null then 'limit ' || lim else '' end)
    into res using ids, vals;
  if last then
    select coalesce(jsonb_agg(x order by k desc), '[]'::jsonb) into res from jsonb_array_elements(res) with ordinality t(x, k);
  end if;
  return res;
end $$;

-- What may be asked of someone else's profile: your own name on or off its friends and friend requests; an Admin also the fields an Admin
-- sets. The Owner and Co-Owners ask anything (fx.staff_edit judges it). It goes by what's asked for, so the answer says nothing about the rest.
create or replace function fx.friend_write(w jsonb) returns boolean language plpgsql stable set search_path = '' as $$
declare m fx.person := fx.who();
begin
  if not m.ok then return false; end if;
  if m.rank >= 2 then return true; end if;
  return not (w ?| array['set', 'create', 'delete']) and not exists (
    select 1 from (
      select split_part(k, '.', 1) f, null::jsonb t from jsonb_object_keys(coalesce(w->'update', '{}'::jsonb)) k
      union all select p->0->>0, null from jsonb_array_elements(coalesce(w->'updatePaths', '[]'::jsonb)) p
      union all select case jsonb_typeof(x->'field') when 'array' then x->'field'->>0 else x->>'field' end, x from jsonb_array_elements(coalesce(w->'transforms', '[]'::jsonb)) x) a
    where not coalesce((m.rank = 1 and a.f = any(array['orbs', 'premiumUntil', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason']))
      or (a.f = any(array['friends', 'incomingRequests', 'outgoingRequests']) and a.t->'field' in (to_jsonb(a.f), jsonb_build_array(a.f))
          and a.t - 'field' in (jsonb_build_object('arrayUnion', jsonb_build_array(m.name)), jsonb_build_object('arrayRemove', jsonb_build_array(m.name)))), false));
end $$;

-- ---------- saving ----------
-- (025's) Friends' lists are the only part of someone else's profile a page may ask for (fx.friend_write), and what a batch deleted is told
-- once, after everything went through (fx.tell_gone).
create or replace function public.fx_commit(writes jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare
  w jsonb; t jsonb; k text; v jsonb; kind text; n int := 0; codes boolean;
  r_tbl text; r_cols text[]; r_ids text[];
  old jsonb; old_at text; new jsonb; new_at text;
  res jsonb := '[]'::jsonb; before jsonb := '{}'::jsonb;
  gone text[] := '{}';
begin
  if jsonb_typeof(writes) is distinct from 'array' or jsonb_array_length(writes) not between 1 and 500 then
    raise exception 'a commit has 1 to 500 writes' using errcode = 'FX400';
  end if;
  -- what each document looked like before the batch, for the rules (the server skips them, so it needs none of it)
  if not fx.trusted() then
    codes := exists (select 1 from jsonb_array_elements(writes) x where x->>'path' like 'redeemCodes/%');
    for w in select * from jsonb_array_elements(writes) loop
      select * into r_tbl, r_cols, r_ids from fx.route(w->>'path');
      if not before ? (w->>'path') then
        n := n + 1;
        before := before || jsonb_build_object(w->>'path', n);
        if r_tbl = 'users' and not codes then v := null; k := 'not kept';
        else select x.data into v from fx.peek_row(r_tbl, r_cols, r_ids, r_tbl = 'users') x; k := coalesce(v::text, ''); end if;
        perform set_config('fx.before_' || n, k, true);
      end if;
    end loop;
    perform set_config('fx.before', before::text, true);
  end if;

  for w in select * from jsonb_array_elements(writes) loop
    select * into r_tbl, r_cols, r_ids from fx.route(w->>'path');
    select x.data, x.updated_at into old, old_at from fx.peek_row(r_tbl, r_cols, r_ids, true) x;
    kind := case when w ? 'delete' then 'delete' when w ? 'verify' then 'verify' when w ? 'create' then 'create'
                 when w ? 'update' or w ? 'updatePaths' then 'update' when w ? 'set' then 'set' end;
    if kind is null then raise exception 'a write needs set, update, create, delete or verify' using errcode = 'FX400'; end if;
    -- (whoever may not read it is refused right here, so the answer doesn't say whether it's there)
    if not fx.trusted() and fx.asks_first(kind, r_tbl, r_ids) then perform public.fx_get(w->>'path'); end if;
    if r_tbl = 'users' and old is not null and kind <> 'verify' and not fx.trusted() and old->>'authUid' is distinct from fx.sub() and not fx.friend_write(w) then
      raise exception 'permission denied' using errcode = '42501';
    end if;

    if kind in ('delete', 'verify') then new := null;
    elsif kind = 'create' then new := w -> 'create';
    elsif kind = 'update' then
      if (w ? 'update' and jsonb_typeof(w -> 'update') <> 'object') or (w ? 'updatePaths' and jsonb_typeof(w -> 'updatePaths') <> 'array') then
        raise exception 'update needs fields' using errcode = 'FX400';
      end if;
      new := coalesce(old, case when fx.is_true(w -> 'upsert') then '{}'::jsonb end);
      for k, v in select * from jsonb_each(coalesce(w -> 'update', '{}'::jsonb)) loop new := fx.set_path(new, string_to_array(k, '.'), v); end loop;
      for t in select * from jsonb_array_elements(coalesce(w -> 'updatePaths', '[]'::jsonb)) loop
        if jsonb_typeof(t -> 0) <> 'array' or jsonb_array_length(t -> 0) = 0 then raise exception 'a field path is a list of names' using errcode = 'FX400'; end if;
        new := fx.set_path(new, array(select jsonb_array_elements_text(t -> 0)), t -> 1);
      end loop;
    elsif fx.is_true(w -> 'merge') then new := fx.deep_merge(old, w -> 'set');
    else new := w -> 'set';
    end if;
    if kind not in ('delete', 'verify') then
      if jsonb_typeof(new) is distinct from 'object' then raise exception 'a document is a map' using errcode = 'FX400'; end if;
      for t in select * from jsonb_array_elements(coalesce(w -> 'transforms', '[]'::jsonb)) loop new := fx.transform(new, t); end loop;
      -- (nor does a change that changes nothing tell who is in a server or group you can't see)
      if r_tbl in ('servers', 'group_dms') and new = old and not fx.trusted() then perform public.fx_get(w->>'path'); end if;
    end if;

    -- The write itself: the table's policies and triggers decide. Postgres also wants an UPDATE or DELETE to be able
    -- to read its row, which Firestore never asked (anyone may join a server they can't see yet), so the read policies
    -- let this one row through while it's being written (fx.is_writing), and only then.
    -- (A save made from an older version of the document is tried again, not judged: two entries written to a server's audit log at
    -- the same moment both stay. The answer is the same whether the document is gone, hidden or newer.)
    if (w ->> 'updatedAt') is not null and old_at is distinct from (w ->> 'updatedAt') then
      raise exception 'precondition failed: %', w->>'path' using errcode = 'FX409';
    end if;
    perform set_config('fx.writing', r_tbl || ':' || array_to_string(r_ids, '/'), true);
    if kind = 'verify' then
      null;   -- (nothing written: only the preconditions below)
    elsif kind = 'delete' then
      if old is not null then
        execute format('delete from public.%I where %s', r_tbl, fx.key_where(r_cols)) using r_ids;
        get diagnostics n = row_count;
        if n = 0 then raise exception 'permission denied' using errcode = '42501'; end if;
        if exists (select 1 from fx.routes r where r.tbl = r_tbl and r.told) then gone := gone || (w->>'path'); end if;
      end if;
    elsif old is null then
      gone := array_remove(gone, w->>'path');   -- (deleted and made again in one batch)
      if kind = 'update' and not fx.is_true(w -> 'upsert') then raise exception 'no document at %', w->>'path' using errcode = 'P0002'; end if;
      execute format('insert into public.%I (%s, data) values (%s, $2)', r_tbl,
                     (select string_agg(quote_ident(c), ', ') from unnest(r_cols) c),
                     (select string_agg(format('$1[%s]', i), ', ') from generate_subscripts(r_cols, 1) i)) using r_ids, new;
    else
      if kind = 'create' then raise exception 'already exists: %', w->>'path' using errcode = '23505'; end if;
      execute format('update public.%I set data = $2 where %s', r_tbl, fx.key_where(r_cols)) using r_ids, new;
      get diagnostics n = row_count;
      if n = 0 then raise exception 'permission denied' using errcode = '42501'; end if;
    end if;
    perform set_config('fx.writing', '', true);

    -- preconditions come after the write, so a refused write never tells whether the document was there
    if w ? 'exists' and fx.is_true(w -> 'exists') <> (old is not null) then
      raise exception 'precondition failed: %', w->>'path' using errcode = 'FX409';
    end if;
    if w ? 'updatedAt' and old_at is distinct from (w ->> 'updatedAt') then
      raise exception 'precondition failed: %', w->>'path' using errcode = 'FX409';
    end if;

    -- what comes back: the document as the person may read it now (null if they can't, or after a delete)
    v := null; new_at := null;
    if kind not in ('delete', 'verify') then
      execute format('select data, updated_at::text from public.%I where %s', r_tbl, fx.key_where(r_cols)) into v, new_at using r_ids;
    end if;
    if kind <> 'delete' and new_at is null then select x.updated_at into new_at from fx.peek_row(r_tbl, r_cols, r_ids, false) x; end if;
    res := res || jsonb_build_array(jsonb_build_object('path', w->>'path', 'updatedAt', new_at, 'data', v));
  end loop;
  if cardinality(gone) > 0 then perform fx.tell_gone(gone); end if;
  return res;
end $$;

-- (last, so the profiles are only locked for a moment)
drop policy if exists users_read on public.users;
create policy users_read on public.users for select to authenticated
  using (fx.is_writing('users', array[id]) or data->>'authUid' = (select fx.sub()) or (select fx.me_rank()) >= 2);

-- ---------- is everything in place? ----------
-- fx.parts holds what a finished database has: every function, trigger, read and write rule, right, table, index and live table, each
-- with a fingerprint of how it was tested and the statement that puts it back. fx.parts_now() is the same list made from this database,
-- fx.parts_wrong() what differs. The list itself is written into the end of this file by supabase/make-check.mjs.
create table if not exists fx.parts (kind text not null, name text not null, print text not null, def text, primary key (kind, name));
alter table fx.parts enable row level security;
revoke all on table fx.parts from public, anon, authenticated;

create or replace function fx.parts_now() returns table (kind text, name text, print text) language sql stable set search_path = '' as $$
  with f as (
    select p.oid, format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) as name, p.prosrc as src,
           concat_ws('|', l.lanname, p.provolatile, p.prosecdef, p.proisstrict, p.proleakproof, p.proparallel, p.proretset,
                     pg_get_function_result(p.oid), pg_get_function_arguments(p.oid), array_to_string(p.proconfig, ',')) as how
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
    where n.nspname = 'fx' or (n.nspname = 'public' and p.proname like 'fx\_%')
  ), t as (
    select c.oid, format('%s.%s', n.nspname, c.relname) as name, n.nspname as space, c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.relreplident
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('fx', 'public') and c.relkind in ('r', 'p', 'v', 'm', 'c')
  ), roles as (
    select r.rolname::text as r from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role')
  ), x (kind, name, says) as (
    select 'schema', 'fx', (select string_agg(r || ':' || v, ',' order by r, v) from roles, unnest(array['USAGE', 'CREATE']) v where has_schema_privilege(r, 'fx', v))
    union all select 'function', f.name, concat_ws('|', f.how, (select string_agg(r, ',' order by r) from roles where has_function_privilege(r, f.oid, 'execute')), f.src) from f
    union all select 'table', t.name, concat_ws('|', t.relkind, t.relrowsecurity, t.relforcerowsecurity) from t where t.relkind <> 'c'
    union all select 'table rights', t.name, (select string_agg(r || ':' || v, ',' order by r, v) from roles, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) v
                                              where (r <> 'service_role' or v in ('SELECT', 'INSERT', 'UPDATE', 'DELETE'))
                                                and (has_table_privilege(r, t.oid, v) or (v in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') and has_any_column_privilege(r, t.oid, v)))) from t where t.relkind <> 'c'
    union all select 'columns', t.name, (select string_agg(concat_ws('|', a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attgenerated, a.attidentity, pg_get_expr(d.adbin, d.adrelid)), ', ' order by a.attname)
                                         from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped) from t
    union all select 'constraint', t.name || '.' || o.conname, pg_get_constraintdef(o.oid) from t join pg_constraint o on o.conrelid = t.oid where o.contype in ('p', 'u', 'c', 'f')
    union all select 'index', format('%s.%s', n.nspname, c.relname), concat_ws('|', pg_get_indexdef(c.oid), i.indisvalid)
              from pg_index i join pg_class c on c.oid = i.indexrelid join pg_namespace n on n.oid = c.relnamespace join t on t.oid = i.indrelid
    union all select 'delete events', t.name, concat_ws('|', t.relreplident, (select pg_get_indexdef(i.indexrelid) from pg_index i where i.indrelid = t.oid and i.indisreplident))
              from t where t.relkind = 'r' and t.space = 'public'
    union all select 'trigger', t.name || '.' || g.tgname, concat_ws('|', pg_get_triggerdef(g.oid), g.tgenabled) from t join pg_trigger g on g.tgrelid = t.oid where not g.tgisinternal
    union all select 'rule', t.name || '.' || p.polname,
                     concat_ws('|', p.polcmd, p.polpermissive, (select string_agg(coalesce(r.rolname, 'public'), ',' order by r.rolname) from unnest(p.polroles) o left join pg_roles r on r.oid = o),
                               'using ' || pg_get_expr(p.polqual, p.polrelid), 'check ' || pg_get_expr(p.polwithcheck, p.polrelid))
              from t join pg_policy p on p.polrelid = t.oid
    union all select 'live table', format('%s.%s', p.schemaname, p.tablename), 'yes' from pg_publication_tables p where p.pubname = 'supabase_realtime'
    union all select 'live settings', p.pubname, concat_ws('|', p.pubinsert, p.pubupdate, p.pubdelete, p.pubtruncate, p.puballtables) from pg_publication p where p.pubname = 'supabase_realtime'
    union all select 'path', r.pattern, concat_ws('|', r.tbl, array_to_string(r.cols, ','), r.told) from fx.routes r
  )
  select x.kind, x.name, left(md5(regexp_replace(coalesce(x.says, '-'), '\s+', '', 'g')), 12) from x
$$;
revoke execute on function fx.parts_now() from public, anon, authenticated;

create or replace function fx.parts_wrong() returns table (kind text, name text, what text) language sql stable set search_path = '' as $$
  select coalesce(w.kind, n.kind), coalesce(w.name, n.name), case when n.name is null then 'missing' when w.name is null then 'not ours' else 'different' end
  from (select * from fx.parts p where p.kind <> 'version') w full join fx.parts_now() n on n.kind = w.kind and n.name = w.name
  where n.print is distinct from w.print
    -- (what somebody added next to ours is no concern, unless it's a function, trigger or rule on something of ours)
    and not (w.name is null and (n.kind in ('table', 'table rights', 'columns', 'constraint', 'index', 'delete events')
      or (n.kind in ('trigger', 'rule', 'live table') and not exists (select 1 from fx.parts t where t.kind = 'table' and (n.name = t.name or starts_with(n.name, t.name || '.'))))))
  union all
  select 'table', format('public.%s', c.relname), 'without row level security' from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
    and not exists (select 1 from fx.parts w where w.kind = 'table' and w.name = format('public.%s', c.relname))
    and (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE') or has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE'))
$$;
revoke execute on function fx.parts_wrong() from public, anon, authenticated;

-- Data this file moved, and documents left over from something that is gone.
create or replace function fx.data_wrong() returns table (what text) language sql stable set search_path = '' as $$
  select format('%s servers still hold their audit log or bans themselves', count(*)) from public.servers where data ?| array['auditLog', 'bannedUsers', 'banInfo'] having count(*) > 0
  union all select format('%s documents belong to a server that is gone', count(*)) from public.server_private p where not exists (select 1 from public.servers s where s.id = p.server_id) having count(*) > 0
$$;
revoke execute on function fx.data_wrong() from public, anon, authenticated;

-- ---------- and does it work? ----------
-- fx.try_out() does what people do every day (sign up, make a server, write, read, delete) and what has to be refused, as a page would
-- ask for it, with three made-up accounts, and takes all of it back again. It answers how many things it tried, and what went wrong.
create or replace function fx.try_as(who text, call text, arg jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare r jsonb; was text := coalesce(nullif(current_setting('role', true), ''), 'none');
begin
  -- (a page's every request is a transaction of its own: nothing the rules remembered for the one before may stay)
  perform set_config(s, '', true) from unnest(array['fx.asked', 'fx.asker', 'fx.before', 'fx.mine', 'fx.mine_for', 'fx.old', 'fx.probing', 'fx.saw', 'fx.writing']) s;
  perform set_config('request.jwt.claims', case when who <> '' then jsonb_build_object('sub', 'try-' || who, 'role', 'authenticated',
    'iss', 'https://securetoken.google.com/liquidalt', 'aud', 'liquidalt')::text else '' end, true);
  begin
    perform set_config('role', case when who <> '' then 'authenticated' else 'anon' end, true);
    if call = 'save' then r := public.fx_commit(arg);
    elsif call = 'get' then r := public.fx_get(arg #>> '{}');
    elsif call = 'gone' then select coalesce(jsonb_agg(g.ids), '[]') into r from public.gone g where g.place = arg #>> '{}';
    else r := public.fx_query(arg #>> '{}', '[]'); end if;
    set constraints all immediate;   -- (what the rules check at the end of a request)
    set constraints all deferred;
    r := jsonb_build_object('ok', true, 'is', r);
  exception when others then r := jsonb_build_object('ok', false, 'why', sqlerrm);
  end;
  perform set_config('role', was, true);
  return r;
end $$;
revoke execute on function fx.try_as(text, text, jsonb) from public, anon, authenticated;

create or replace function fx.try_out() returns text[] language plpgsql set search_path = '' as $$
declare
  a text := 'try_' || substr(md5(random()::text), 1, 12); b text := 'try_' || substr(md5(random()::text), 1, 12); c text := 'try_' || substr(md5(random()::text), 1, 12);
  steps jsonb := '[]'; s jsonb; r jsonb; u text; n int := 0; wrong text[] := '{}'; good boolean;
begin
  foreach u in array array[a, b, c] loop
    steps := steps || jsonb_build_array(jsonb_build_array('someone signs up', u, 'save', jsonb_build_array(
      jsonb_build_object('path', 'users/' || u, 'transforms', '[{"field": "createdAt", "serverTime": true}]'::jsonb, 'set', jsonb_build_object(
        'username', u, 'authUid', 'try-' || u, 'avatarColor', '#5865f2', 'bannerColor', '#5865f2', 'status', 'online', 'premiumUntil', null, 'theme', 'dark', 'op', false,
        'orbs', 50, 'stats', '{"messagesSent": 0, "reactionsGiven": 0, "dmsStarted": 0, "serversCount": 0}'::jsonb, 'questsDate', '2026-01-01',
        'dailyStats', '{"messagesSent": 0, "reactionsGiven": 0, "dmsMessaged": 0, "channelsMessaged": 0}'::jsonb, 'claimedQuestsToday', '[]'::jsonb,
        'bio', '', 'pronouns', '', 'friends', '[]'::jsonb, 'incomingRequests', '[]'::jsonb, 'outgoingRequests', '[]'::jsonb, 'banned', false, 'banReason', '', 'bannedUntil', null)),
      jsonb_build_object('path', 'accounts/try-' || u, 'set', jsonb_build_object('username', u))), true));
  end loop;
  -- what, who, how, what exactly, and what has to come of it: true (it goes through), false (refused, or nothing to be seen), or a question the answer has to pass
  steps := steps || replace(replace(replace(replace(replace(replace($steps$[
    ["a new display name", "$A", "save", [{"path": "users/$A", "update": {"displayName": "Check"}}], true],
    ["Orbs out of nothing", "$A", "save", [{"path": "users/$A", "update": {"orbs": 999999}}], false],
    ["making yourself the Owner", "$A", "save", [{"path": "users/$A", "update": {"owner": true}}], false],
    ["...or an Admin", "$A", "save", [{"path": "users/$A", "update": {"op": true}}], false],
    ["someone else's display name", "$B", "save", [{"path": "users/$A", "update": {"displayName": "x"}}], false],
    ["a friend request", "$B", "save", [{"path": "users/$B", "transforms": [{"field": "outgoingRequests", "arrayUnion": ["$A"]}], "update": {}}, {"path": "users/$A", "transforms": [{"field": "incomingRequests", "arrayUnion": ["$B"]}], "update": {}}], true],
    ["your own profile", "$A", "get", "users/$A", "$.data.displayName == \"Check\" && $.data.incomingRequests[*] == \"$B\""],
    ["someone else's profile", "$C", "get", "users/$A", "$.data.displayName == \"Check\""],
    ["...without what is private", "$C", "get", "users/$A", "!exists($.data.friends) && !exists($.data.incomingRequests) && !exists($.data.claimedQuestsToday) && !exists($.data.theme)"],
    ["changing it with a guess at what's in it", "$C", "save", [{"path": "users/$A", "update": {"displayName": "Check"}}], false],
    ["someone else's sign-in", "$C", "get", "accounts/try-$A", false],
    ["the easter eggs somebody found", "$C", "get", "eggs/$A", false],
    ["the server's own documents", "$C", "get", "referralCodes/bank_user_$A", false],
    ["a profile without signing in", "", "get", "users/$A", false],
    ["all profiles without signing in", "", "list", "users", false],
    ["a new server", "$A", "save", [{"path": "servers/$S", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"name": "Check", "ownerId": "$A", "members": ["$A"], "inviteCode": "$S", "roles": [{"id": "everyone", "name": "@everyone", "color": null, "position": 0, "permsV2": true,
      "permissions": ["viewChannels", "sendMessages", "sendMessagesInThreads", "createPublicThreads", "embedLinks", "attachFiles", "addReactions", "readMessageHistory"]}], "memberRoles": {}, "bannedUsers": []}}], true],
    ["its first channels", "$A", "save", [{"path": "servers/$S/channels/c1", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"name": "general", "categoryId": null, "autoDelete": true}},
      {"path": "servers/$S/channels/c2", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"name": "hidden", "categoryId": null, "overwrites": {"everyone": {"deny": ["viewChannels"]}}}}], true],
    ["joining it", "$B", "save", [{"path": "servers/$S", "update": {}, "transforms": [{"field": "members", "arrayUnion": ["$B"]}]}], true],
    ["bringing someone else in", "$C", "save", [{"path": "servers/$S", "update": {}, "transforms": [{"field": "members", "arrayUnion": ["$C", "$D"]}]}], false],
    ["the server, as a member", "$B", "get", "servers/$S", "$.data.members[*] == \"$B\""],
    ["the server, as a stranger", "$C", "get", "servers/$S", false],
    ["its channels, as a member", "$B", "list", "servers/$S/channels", "$[*].id == \"c1\" && !exists($[*] ? (@.id == \"c2\"))"],
    ["its channels, as a stranger", "$C", "list", "servers/$S/channels", false],
    ["renaming a channel as an ordinary member", "$B", "save", [{"path": "servers/$S/channels/c1", "update": {"name": "x"}}], false],
    ["a message", "$A", "save", [{"path": "servers/$S/channels/c1/messages/m1", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$A", "text": "Zqxv"}}], true],
    ["...a member reads it", "$B", "list", "servers/$S/channels/c1/messages", "$[*].data.text == \"Zqxv\""],
    ["...a stranger doesn't", "$C", "list", "servers/$S/channels/c1/messages", false],
    ["a message in someone else's name", "$B", "save", [{"path": "servers/$S/channels/c1/messages/m2", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$A", "text": "x"}}], false],
    ["a message in a server you aren't in", "$C", "save", [{"path": "servers/$S/channels/c1/messages/m3", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$C", "text": "x"}}], false],
    ["changing someone else's message", "$B", "save", [{"path": "servers/$S/channels/c1/messages/m1", "update": {"text": "x"}}], false],
    ["...deleting it", "$B", "save", [{"path": "servers/$S/channels/c1/messages/m1", "delete": true}], false],
    ["editing your own", "$A", "save", [{"path": "servers/$S/channels/c1/messages/m1", "update": {"text": "Zqxv zqxv", "edited": true}}], true],
    ["a role that manages roles", "$A", "save", [{"path": "servers/$S", "update": {"memberRoles.$B": ["r1"], "roles": [{"id": "everyone", "name": "@everyone", "color": null, "position": 0, "permsV2": true,
      "permissions": ["viewChannels", "sendMessages", "readMessageHistory"]}, {"id": "r1", "name": "Helper", "color": null, "position": 1, "permissions": ["manageRoles"]}]}}], true],
    ["...giving itself Administrator", "$B", "save", [{"path": "servers/$S", "update": {"roles": [{"id": "everyone", "name": "@everyone", "color": null, "position": 0, "permsV2": true,
      "permissions": ["viewChannels", "sendMessages", "readMessageHistory"]}, {"id": "r1", "name": "Helper", "color": null, "position": 1, "permissions": ["manageRoles", "administrator"]}]}}], false],
    ["a ban", "$A", "save", [{"path": "servers/$S", "update": {"banInfo.$C": {"by": "$A", "at": 1, "reason": "Check"}}, "transforms": [{"field": "bannedUsers", "arrayUnion": ["$C"]}]}], true],
    ["...is in the list of bans", "$A", "get", "servers/$S/private/bans", "$.data.bannedUsers[*] == \"$C\""],
    ["...which other members don't see", "$B", "get", "servers/$S/private/bans", false],
    ["...nor in the server itself", "$B", "get", "servers/$S", "!exists($.data.bannedUsers) && !exists($.data.banInfo) && !exists($.data.auditLog)"],
    ["...and the banned one can't join", "$C", "save", [{"path": "servers/$S", "update": {}, "transforms": [{"field": "members", "arrayUnion": ["$C"]}]}], false],
    ["a direct message", "$A", "save", [{"path": "dms/$DM", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"participants": ["$A", "$B"], "autoDelete": true}}], true],
    ["...the words", "$A", "save", [{"path": "dms/$DM/messages/m1", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$A", "text": "Qvzx zvqx"}}], true],
    ["...the other one reads it", "$B", "list", "dms/$DM/messages", "$[*].data.text == \"Qvzx zvqx\""],
    ["...nobody else does", "$C", "list", "dms/$DM/messages", false],
    ["...nor sees that it exists", "$C", "get", "dms/$DM", false],
    ["...not even with a check that writes nothing", "$C", "save", [{"path": "dms/$DM", "verify": true, "exists": true}], false],
    ["...and it's the same for one that isn't there", "$C", "save", [{"path": "dms/$A_nobody", "verify": true, "exists": false}], false],
    ["is there a direct message with somebody new", "$A", "save", [{"path": "dms/$2DM", "verify": true, "exists": false}], true],
    ["...nor writes in it", "$C", "save", [{"path": "dms/$DM/messages/m2", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$C", "text": "x"}}], false],
    ["a forwarded message", "$B", "save", [{"path": "dms/$DM/messages/m3", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$B", "text": "", "forwarded": {"src": "servers/$S/channels/c1/messages/m1"}}}], true],
    ["...says what the message says", "$A", "get", "dms/$DM/messages/m3", "$.data.forwarded.text == \"Zqxv zqxv\""],
    ["...a made-up one", "$B", "save", [{"path": "dms/$DM/messages/m4", "transforms": [{"field": "createdAt", "serverTime": true}], "set": {"uid": "$B", "text": "", "forwarded": {"from": "$A", "uid": "$A", "text": "x"}}}], false],
    ["deleting your own message", "$A", "save", [{"path": "dms/$DM/messages/m1", "delete": true}], true],
    ["...it's gone", "$B", "get", "dms/$DM/messages/m1", "$.exists == false"],
    ["...the other one's page is told", "$B", "gone", "dms/$DM/messages", "$[*][*] == \"m1\""],
    ["...nobody else's", "$C", "gone", "dms/$DM/messages", false]
  ]$steps$, '$DM', least(a collate "C", b collate "C") || '_' || greatest(a collate "C", b collate "C")), '$S', substr(md5(a), 1, 6)), '$A', a), '$B', b), '$C', c),
  '$2DM', least(a collate "C", c collate "C") || '_' || greatest(a collate "C", c collate "C"))::jsonb;
  begin
    for s in select x from jsonb_array_elements(steps) x loop
      r := fx.try_as(s->>1, s->>2, s->3); n := n + 1;
      if n = 1 and r->>'why' like '%set role%' then return array['0', r->>'why']; end if;
      good := case jsonb_typeof(s->4)
        when 'string' then fx.is_true(r->'ok') and coalesce(jsonb_path_match(r->'is', (s->>4)::jsonpath, '{}', true), false)
        when 'boolean' then case when fx.is_true(s->4) then fx.is_true(r->'ok')
                                 else not fx.is_true(r->'ok') or (s->>2 <> 'save' and (r->'is' in ('null', '[]') or r->'is'->'exists' = 'false' or r->'is'->'data' = 'null')) end end;
      if not coalesce(good, false) then wrong := wrong || format('%s: %s', s->>0, coalesce(r->>'why', left(r->>'is', 300))); end if;
    end loop;
    raise exception 'all of it is taken back' using errcode = 'FXTRY';
  exception when sqlstate 'FXTRY' then null; when others then wrong := wrong || ('stopped: ' || sqlerrm); end;
  return array[n::text] || wrong;
end $$;
revoke execute on function fx.try_out() from public, anon, authenticated;

-- For the Owner Panel's Database tab: which file was the newest one run, and whether everything is still in place.
create or replace function public.fx_status() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare wrong text[];
begin
  if not coalesce(fx.is_the_owner(fx.who()), false) then raise exception 'permission denied' using errcode = '42501'; end if;
  wrong := array(select format('%s: %s %s', p.what, p.kind, p.name) from fx.parts_wrong() p order by 1 limit 60) || array(select d.what from fx.data_wrong() d limit 20);
  return jsonb_build_object('sql', (select p.print::int from fx.parts p where p.kind = 'version' and p.name = 'sql'),
                            'parts', (select count(*) from fx.parts p where p.kind <> 'version'), 'wrong', to_jsonb(wrong));
end $$;
revoke execute on function public.fx_status() from public, anon, service_role;
grant execute on function public.fx_status() to authenticated;

-- ========== written by supabase/make-check.mjs, not by hand: everything a finished database has ==========
delete from fx.parts where true;
insert into fx.parts (kind, name, print, def) select 'schema', * from (values
('fx', 'f83d351450c1', 'grant usage on schema fx to anon, authenticated, service_role; revoke create on schema fx from public, anon, authenticated, service_role'::text)) v;
insert into fx.parts (kind, name, print, def) select 'function', * from (values
('fx.active(m fx.person)', '1e7e03cc4a2f', $_$CREATE OR REPLACE FUNCTION fx.active(m fx.person)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select m.ok and not fx.banned_now(m.u)
$function$
$_$::text),
('fx.admin_people()', '8cd8585c0722', ''),
('fx.admin_profile(d jsonb)', 'd150fa62fb89', ''),
('fx.arr_len(j jsonb)', 'f83eda8982e3', ''),
('fx.as_map(d jsonb)', 'b8ac13a44c10', ''),
('fx.asker()', '34a9db9a3d5d', ''),
('fx.asks_first(kind text, tbl text, ids text[])', '2ee2eae86ded', ''),
('fx.automod_ok(am jsonb, t text)', '1b6ea4ca85ca', ''),
('fx.avatar_edit_ok(k text[], d jsonb)', 'cc95b5263799', ''),
('fx.avatar_item_gone()', 'ebfaa6160dab', ''),
('fx.avatar_item_problem(d jsonb)', '24ef1cd3f791', ''),
('fx.avatar_item_rules()', 'baeaf453b643', ''),
('fx.avatar_ok(a jsonb, owned text[])', '24a69eb535a1', ''),
('fx.avatar_saves_ok(l jsonb)', '0a974a43830d', ''),
('fx.banned_ips_rules()', 'af87b38583b7', ''),
('fx.banned_now(u jsonb)', '6a3f8a9dde16', ''),
('fx.bans_of(sid text)', '886559fc3f61', ''),
('fx.before(path text)', '5a2d05f5eb80', $_$CREATE OR REPLACE FUNCTION fx.before(path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare n text; b text := coalesce(current_setting('fx.before', true), '');
begin
  if b = '' then return null; end if;
  n := b::jsonb ->> path;
  if n is null then return null; end if;
  b := coalesce(current_setting('fx.before_' || n, true), '');
  if b = 'not kept' then raise exception 'the old % wasn''t kept', path; end if;
  return nullif(b, '')::jsonb;
end $function$
$_$),
('fx.blocked_by_ok(m fx.person, k text[], old jsonb, d jsonb)', 'cbc55f399e30', ''),
('fx.blocks_me(m fx.person, name text)', 'c0bdafb815eb', $_$CREATE OR REPLACE FUNCTION fx.blocks_me(m fx.person, name text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return not (m.rank >= 3 and not fx.is_true(m.u->'sfMode'))
     and coalesce((select m.name = any(fx.set_of(b.data, 'list')) from public.user_meta b where b.user_id = blocks_me.name and b.id = 'blocks'), false)
     and fx.rank_of(coalesce(fx.user_data(blocks_me.name), '{}'::jsonb)) >= m.rank;
end $function$
$_$),
('fx.built_in_rules()', 'af73ea0eb84b', ''),
('fx.buying_premium_code(m fx.person, d jsonb)', '54457ed1c020', $_$CREATE OR REPLACE FUNCTION fx.buying_premium_code(m fx.person, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select fx.str(d->'type') = 'premium' and fx.is_int(d->'value') and fx.num(d->'value') > 0 and fx.num(d->'value') <= 30
     and fx.str(d->'createdBy') = m.name
     and coalesce(d->'redeemedBy', 'null'::jsonb) = 'null'::jsonb and coalesce(fx.num(coalesce(d->'uses', '0'::jsonb)) = 0, false)
     and fx.arr_len(d->'usedBy') = 0 and (not (d ? 'usedBy') or jsonb_typeof(d->'usedBy') = 'array')
     and coalesce(fx.num(coalesce(d->'maxUses', '1'::jsonb)) = 1, false)
     and coalesce(fx.num(coalesce(fx.user_data(m.name)->'orbs', '0'::jsonb))
                  <= fx.num(coalesce(fx.got('users/' || m.name)->'orbs', '0'::jsonb)) - 1400, false)
     -- ('fx.before' names every document of this batch; fx.before(path) is null for one that wasn't there, so for a new code)
     and (select count(*) from jsonb_object_keys(coalesce(nullif(current_setting('fx.before', true), ''), '{}')::jsonb) p
          where starts_with(p, 'redeemCodes/') and fx.before(p) is null) = 1
$function$
$_$),
('fx.can_in_channel(m fx.person, s jsonb, ch jsonb, p text[], need text[])', '6e348ba3fc95', ''),
('fx.can_manage_channels(m fx.person, s jsonb)', '8372b0c19e27', ''),
('fx.can_moderate(m fx.person, s jsonb, t text)', '390ee0912e30', ''),
('fx.can_moderate_all(m fx.person, s jsonb, ts text[])', 'b88eba9d972b', ''),
('fx.can_post(m fx.person)', '5edb27542ece', $_$CREATE OR REPLACE FUNCTION fx.can_post(m fx.person)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select not fx.banned_now(m.u) and coalesce(fx.num(m.u->'mutedUntil') <= fx.now_ms(), true)
$function$
$_$),
('fx.can_webhooks(m fx.person, s jsonb)', 'bdf6bffffd68', ''),
('fx.card_matches(m fx.person, s jsonb, d jsonb)', '46daa1c497d7', ''),
('fx.cards_rules()', '2c2466262c5a', ''),
('fx.categories_rules()', 'e6c66c62ed64', ''),
('fx.censor_word(t text, word text)', 'b011201fbc09', ''),
('fx.ch_msg_create_ok(m fx.person, s jsonb, ch jsonb, sid text, cid text, d jsonb)', 'bdede65e0218', $_$CREATE OR REPLACE FUNCTION fx.ch_msg_create_ok(m fx.person, s jsonb, ch jsonb, sid text, cid text, d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[]; admin boolean; cp text[];
begin
  if s is null or ch is null then return false; end if;
  p := fx.perms_in(m, s); admin := 'administrator' = any(p);
  cp := case when admin then '{}'::text[] else fx.chan_perms(m, s, ch, p) end;
  return fx.in_server(m, s) and fx.can_post(m) and fx.not_timed_out(m, s) and (admin or cp @> array['viewChannels', 'sendMessages'])
     and ((fx.new_author_is_me(m, d) and (admin or (fx.slow_ok(m, ch, cp, sid, cid) and fx.everyone_ok(cp, d))))
          or fx.new_bot_message(m, d, fx.purger(m)))
     and fx.reply_ok('servers/' || sid || '/channels/' || cid || '/messages/', d);
end $function$
$_$),
('fx.ch_msg_created()', '916a573bae3e', ''),
('fx.ch_msgs_rules()', 'c6b0fe90b840', ''),
('fx.chan(sid text, cid text)', '5474c4b115c0', $_$CREATE OR REPLACE FUNCTION fx.chan(sid text, cid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not (fx.ok_id(sid) and fx.ok_id(cid)) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid || '/channels/' || cid); end if;
  return (select c.data || '{}'::jsonb from public.channels c where c.server_id = sid and c.id = cid);
end $function$
$_$),
('fx.chan_denies(m fx.person, s jsonb, ch jsonb, perm text)', 'f076b927cbe9', ''),
('fx.chan_perms(m fx.person, s jsonb, ch jsonb, p text[])', '66cc8eea62f1', $_$CREATE OR REPLACE FUNCTION fx.chan_perms(m fx.person, s jsonb, ch jsonb, p text[])
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
AS $function$
declare ow jsonb; ev jsonb; mine text[]; a text[]; legacy text[]; ev_deny text[]; ev_allow text[]; r_deny text[]; r_allow text[];
begin
  ow := case when jsonb_typeof(ch->'overwrites') = 'object' then ch->'overwrites' else '{}'::jsonb end;
  ev := case when jsonb_typeof(ow->'everyone') = 'object' then ow->'everyone' else '{}'::jsonb end;
  mine := fx.list_of(case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end, m.name);
  ev_deny := fx.list_of(ev, 'deny'); ev_allow := fx.list_of(ev, 'allow');
  r_deny := fx.role_ow(ow, mine, 'deny'); r_allow := fx.role_ow(ow, mine, 'allow');
  a := array(select distinct x from unnest(p) x where not x = any(ev_deny));
  a := array(select distinct x from unnest(a || ev_allow) x);
  a := array(select x from unnest(a) x where not x = any(r_deny));
  a := array(select distinct x from unnest(a || r_allow) x);
  legacy := fx.list_of(ch, 'visibleToRoles');
  if 'viewChannels' = any(a) and (cardinality(legacy) = 0 or legacy && mine) then return a; end if;
  return '{}';
end $function$
$_$),
('fx.changed(old jsonb, new jsonb)', 'e81527e8d522', $_$CREATE OR REPLACE FUNCTION fx.changed(old jsonb, new jsonb)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
begin
  return coalesce(array(
    select coalesce(o.key, n.key) k
    from jsonb_each(case when jsonb_typeof(old) = 'object' then old else '{}'::jsonb end) o
    full join jsonb_each(case when jsonb_typeof(new) = 'object' then new else '{}'::jsonb end) n on n.key = o.key
    where o.value is distinct from n.value order by k), '{}');
end $function$
$_$),
('fx.channel_gone()', '9a86f65e7b1f', ''),
('fx.channel_seen(sid text, ch jsonb)', 'fe49c002dffd', ''),
('fx.channel_update_ok(m fx.person, s jsonb, sid text, cid text, k text[], d jsonb)', 'c36550156a8e', ''),
('fx.channel_view_changed()', '0fc120b31e11', ''),
('fx.channels_more()', '14eb4b07cb4e', ''),
('fx.channels_rules()', '15d2817633f0', ''),
('fx.clearing_expired_ban(old jsonb, d jsonb)', 'f59c8ddf2106', ''),
('fx.clearing_only(k text[], old jsonb, d jsonb)', 'd17eeaf951a5', ''),
('fx.code_created()', 'bc3b54da6c4b', ''),
('fx.codes_rules()', 'e785803bd8a5', ''),
('fx.conv_gone()', '6b08bce6fab5', ''),
('fx.conv_msgs_rules()', '5e8ba9d62f71', $_$CREATE OR REPLACE FUNCTION fx.conv_msgs_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m fx.person; c jsonb; ok boolean; k text[]; free boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  c := fx.conv_of(tg_table_name, coalesce(new.conv_id, old.conv_id));
  -- nobody in this DM blocked the other (the Owner's messages always go through)
  free := tg_table_name <> 'dm_messages' or (m.rank >= 3 and not fx.is_true(m.u->'sfMode'))
          or cardinality(array(select x from unnest(fx.set_of(c, 'blockedBy')) x where x <> m.name)) = 0;
  if tg_op = 'INSERT' then
    -- (Sapphire's purge cards here only for whoever can purge: the Owner and those given purge perms)
    ok := fx.in_conv(m, c) and fx.can_post(m) and free
          and (fx.new_author_is_me(m, new.data) or fx.new_bot_message(m, new.data, fx.purger(m)))
          and fx.reply_ok(case when tg_table_name = 'dm_messages' then 'dms/' else 'groupDMs/' end || new.conv_id || '/messages/', new.data);
  elsif tg_op = 'UPDATE' then
    k := fx.changed(old.data, new.data);
    ok := fx.in_conv(m, c) and ((fx.own_edit(m, k, old.data, new.data) and (not fx.edit_says_more(k, old.data, new.data) or (fx.can_post(m) and free)))
                                or fx.dm_others_edit(m, k, old.data, new.data));
  else
    ok := fx.in_conv(m, c) and (fx.is_mine(m, old.data) or m.rank >= 1 or fx.purge_ok(m)
                                or (fx.is_old(old.data) and coalesce(c->'autoDelete', 'true'::jsonb) <> 'false'::jsonb));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.conv_of(tbl text, conv_id text)', '03a30de1896a', $_$CREATE OR REPLACE FUNCTION fx.conv_of(tbl text, conv_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not fx.ok_id(conv_id) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got(case when tbl = 'dm_messages' then 'dms/' else 'groupDMs/' end || conv_id); end if;
  if tbl = 'dm_messages' then return (select c.data || '{}'::jsonb from public.dms c where c.id = conv_of.conv_id); end if;
  return (select c.data || '{}'::jsonb from public.group_dms c where c.id = conv_of.conv_id);
end $function$
$_$),
('fx.convs_more()', '0a40996d1ffe', ''),
('fx.convs_rules()', 'cb20f47ec4d0', ''),
('fx.data_wrong()', 'cba8fc0d1b20', 'revoke all on function fx.data_wrong() from public, anon, authenticated, service_role; grant execute on function fx.data_wrong() to service_role'),
('fx.deep_merge(a jsonb, b jsonb)', 'ed41837d66b4', ''),
('fx.devices_rules()', '469da76be5ea', ''),
('fx.discord_links_rules()', '755ca64854d0', ''),
('fx.dm_create_ok(m fx.person, did text, d jsonb)', '5916862a1ff9', $_$CREATE OR REPLACE FUNCTION fx.dm_create_ok(m fx.person, did text, d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[]; taken jsonb;
begin
  if not m.ok or jsonb_typeof(d->'participants') is distinct from 'array' or jsonb_array_length(d->'participants') <> 2 then return false; end if;
  p := fx.list_of(d, 'participants');
  if not coalesce(m.name = any(p), false) or (d ? 'blockedBy') then return false; end if;
  if did = p[1] || '-' || p[2] or did = p[2] || '-' || p[1] then
    taken := coalesce(fx.got('dms/' || p[1] || '_' || p[2]), fx.got('dms/' || p[2] || '_' || p[1]));
    if taken is null or fx.set_of(taken, 'participants') = fx.set_of(d, 'participants') then return false; end if;
  elsif did <> p[1] || '_' || p[2] and did <> p[2] || '_' || p[1] then return false;
  end if;
  return fx.user_data(case when p[1] = m.name then p[2] else p[1] end) is not null
     and not fx.blocks_me(m, case when p[1] = m.name then p[2] else p[1] end);
end $function$
$_$),
('fx.dm_mine(did text)', '41db9aa244bf', ''),
('fx.dm_others_edit(m fx.person, k text[], old jsonb, d jsonb)', '42fd673090e7', $_$CREATE OR REPLACE FUNCTION fx.dm_others_edit(m fx.person, k text[], old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select k <@ array['reactions', 'lastReaction', 'poll', 'wordle']
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and (not ('wordle' = any(k)) or fx.only_my_entry(m, old, d, 'wordle', 'plays'))
$function$
$_$),
('fx.dm_update_ok(m fx.person, k text[], old jsonb, d jsonb)', '401fb481cade', ''),
('fx.economy_ok(k text[], old jsonb, d jsonb)', '4a12f5a02a09', $_$CREATE OR REPLACE FUNCTION fx.economy_ok(k text[], old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select (not ('orbs' = any(k)) or (jsonb_typeof(d->'orbs') = 'number' and fx.num(d->'orbs') >= 0
            and case when jsonb_typeof(old->'orbs') = 'number' then fx.num(d->'orbs') < fx.num(old->'orbs') else fx.num(d->'orbs') <= 50 end))
     and not ('premiumUntil' = any(k))
     and (not (k && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts', 'ownedAvatar'])
          or (fx.only_removed(old, d, 'ownedDecorations') and fx.only_removed(old, d, 'ownedNameplates') and fx.only_removed(old, d, 'ownedProfileEffects')
              and fx.only_removed(old, d, 'ownedProfileFrames') and fx.only_removed(old, d, 'ownedThemes') and fx.only_removed(old, d, 'ownedBanners')
              and fx.only_removed(old, d, 'ownedMusic') and fx.only_removed(old, d, 'ownedPings') and fx.only_removed(old, d, 'ownedBadges')
              and fx.only_removed(old, d, 'ownedFonts') and fx.only_removed(old, d, 'ownedAvatar')))
     and (not (k && array['equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge', 'equippedFont'])
          or (fx.wears(k, d, 'equippedDecoration', 'ownedDecorations') and fx.wears(k, d, 'equippedMask', 'ownedDecorations')
              and fx.wears(k, d, 'equippedNameplate', 'ownedNameplates') and fx.wears(k, d, 'equippedProfileEffect', 'ownedProfileEffects')
              and fx.wears(k, d, 'equippedProfileFrame', 'ownedProfileFrames') and fx.wears(k, d, 'equippedTheme', 'ownedThemes')
              and fx.wears(k, d, 'equippedBanner', 'ownedBanners') and fx.wears(k, d, 'equippedMusic', 'ownedMusic')
              and fx.wears(k, d, 'equippedPing', 'ownedPings') and fx.wears(k, d, 'equippedBadge', 'ownedBadges')
              and fx.wears(k, d, 'equippedFont', 'ownedFonts')))
     and fx.avatar_edit_ok(k, d)
$function$
$_$),
('fx.edit_says_more(k text[], old jsonb, d jsonb)', 'afd7fba6fb6a', ''),
('fx.event_ok(sid text, d jsonb)', '53bef3e9eb45', ''),
('fx.events_rules()', 'dd196019ab18', ''),
('fx.everyone_defaults()', 'e9024e95fa68', ''),
('fx.everyone_ok(cp text[], d jsonb)', 'b6f46a3f740d', $_$CREATE OR REPLACE FUNCTION fx.everyone_ok(cp text[], d jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select 'mentionEveryone' = any(cp) or fx.is_true(d->'everyoneBlocked') or not fx.says_everyone(fx.str(d->'text'))
$function$
$_$),
('fx.fair_preview(t text, msg jsonb)', 'da17fc996819', ''),
('fx.file_count(j jsonb, voices boolean)', '1331cee2f72b', ''),
('fx.files_ok(j jsonb)', 'ffd5ef856b30', ''),
('fx.forget_left_members()', '8137b992f7e0', ''),
('fx.forget_user(n text)', '74a0d13d797c', ''),
('fx.forward_card(src text)', '95477b74f5ed', ''),
('fx.forward_ok(m fx.person, f jsonb)', '044844222c5a', ''),
('fx.fresh_and_small(d jsonb, m fx.person)', '4fcd4be9cc6a', ''),
('fx.friend_edit(m fx.person, k text[], username text, old jsonb, d jsonb)', '6a864a7eb2d9', ''),
('fx.friend_write(w jsonb)', '535b37dfe35b', ''),
('fx.game_saves_rules()', '1f4828137153', ''),
('fx.get_exception(tbl text, ids text[], d jsonb)', '9d29046e06cf', $_$CREATE OR REPLACE FUNCTION fx.get_exception(tbl text, ids text[], d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m fx.person;
begin
  m := fx.who();
  return coalesce(case tbl
    when 'banned_hw' then true                                                   -- checked before anyone signs in
    when 'devices' then true                                                     -- (the same)
    when 'redeem_codes' then m.ok and (m.rank >= 1 or fx.str(d->'createdBy') = m.name)
    when 'accounts' then m.ok and m.rank >= 1
    when 'orb_days' then m.ok and (m.name = ids[1] or m.rank >= 1)
    when 'eggs' then m.ok and (m.name = ids[1] or m.rank >= 1)
    when 'rng_codes' then fx.signed_in()
    when 'site_gavinperri_doc' then fx.gp_doc_readable(ids[1], m)        -- (Gavinperri, part 12)
    when 'site_gavinperri_images' then fx.gp_image_readable(ids[1], m)
    else false end, false);
end $function$
$_$),
('fx.gone_seen(place text)', '4f57d466abd7', ''),
('fx.got(path text)', '926bdf0efaf1', ''),
('fx.gp_doc_filed()', 'b422778e131f', ''),
('fx.gp_doc_readable(id text, m fx.person)', '4636fe42042b', ''),
('fx.gp_doc_rules()', 'e488efe0b248', ''),
('fx.gp_editor(m fx.person)', '28f1819224a6', ''),
('fx.gp_history_filed()', '98d779590f5f', ''),
('fx.gp_history_rules()', 'e467917a1ba5', ''),
('fx.gp_image_readable(id text, m fx.person)', '686074358701', ''),
('fx.gp_images_rules()', '489feaf6f6c5', ''),
('fx.gp_name(id text)', '34724ebc38e1', ''),
('fx.gp_same(a jsonb, b jsonb)', '9abf88b549f1', ''),
('fx.gp_shape(d jsonb, id text)', '65f78a75ed68', ''),
('fx.gp_shown()', 'bed99e6035fb', ''),
('fx.group_create_ok(m fx.person, d jsonb)', '0bd64841511e', ''),
('fx.group_update_ok(m fx.person, k text[], old jsonb, d jsonb)', '4b0446799b52', ''),
('fx.has_all(p text[], needed text[])', '1dc73a8bc5e2', ''),
('fx.has_here(m fx.person, s jsonb, ch jsonb, perms text[])', '70aa05f73c0a', ''),
('fx.has_name(l jsonb, name text)', 'b06410f977ac', ''),
('fx.has_one(p text[], perms text[])', '0abaa0d55b04', ''),
('fx.hex_color(j jsonb)', '47ff3ec4884b', ''),
('fx.history_seen(kind text, sid text, b text)', '48b7b9d610b5', ''),
('fx.in_batch(path text)', 'e060150ca0b7', $_$CREATE OR REPLACE FUNCTION fx.in_batch(path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare b text := coalesce(current_setting('fx.before', true), '');
begin
  return b <> '' and coalesce(b::jsonb ? path, false);
end $function$
$_$),
('fx.in_conv(m fx.person, c jsonb)', '2025c2230221', $_$CREATE OR REPLACE FUNCTION fx.in_conv(m fx.person, c jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
begin
  return c is not null and fx.active(m) and coalesce(m.name = any(fx.set_of(c, 'participants')), false);
end $function$
$_$),
('fx.in_server(m fx.person, s jsonb)', '3d31b03cab29', ''),
('fx.is_int(j jsonb)', '299cd602bc43', ''),
('fx.is_member(m fx.person, s jsonb)', '6183ed043043', ''),
('fx.is_mine(m fx.person, old jsonb)', '7f798d01dd36', ''),
('fx.is_old(old jsonb)', '976baf033fed', ''),
('fx.is_owner_level(m fx.person)', '3df4e5f86c88', ''),
('fx.is_server_boss(m fx.person, s jsonb)', '951a3bcf7457', ''),
('fx.is_staff(m fx.person)', '320ce05db6fd', ''),
('fx.is_the_owner(m fx.person)', 'c1d6415d3eff', ''),
('fx.is_true(j jsonb)', 'c96bc69c5fad', ''),
('fx.is_who(m fx.person, name text)', '04b6c0c04061', ''),
('fx.is_writing(tbl text, ids text[])', 'f9620ad199b0', ''),
('fx.item_id_ok(j jsonb)', '108ea10288f4', ''),
('fx.item_list_ok(m fx.person, id text, old jsonb, new jsonb)', '82b6b0af2ffe', ''),
('fx.jail_lets(in_server boolean)', '4fbf7535b06c', 'revoke all on function fx.jail_lets(in_server boolean) from public, anon, authenticated, service_role; grant execute on function fx.jail_lets(in_server boolean) to authenticated, service_role'),
('fx.joining(m fx.person, k text[], s jsonb, d jsonb)', '3f76f89a5ec0', ''),
('fx.json_fits(j jsonb, most integer)', '687251c2ad3d', ''),
('fx.keeps_one(m fx.person, s jsonb, ch jsonb, perms text[])', 'd166765c8c25', ''),
('fx.key_where(cols text[])', 'ab35886fb112', ''),
('fx.keys(d jsonb)', '97ad41471d45', ''),
('fx.leaving(m fx.person, k text[], s jsonb, d jsonb)', '18eb84b6d4f5', ''),
('fx.list_of(d jsonb, f text)', 'fca034b6e0b7', $_$CREATE OR REPLACE FUNCTION fx.list_of(d jsonb, f text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare l jsonb := d->f;
begin
  if jsonb_typeof(l) is distinct from 'array' then return '{}'; end if;
  return coalesce(array(select x from jsonb_array_elements_text(l) with ordinality t(x, n) order by n), '{}');
end $function$
$_$),
('fx.log_add(sid text, lines jsonb)', 'abd5d3934f52', 'revoke all on function fx.log_add(sid text, lines jsonb) from public, anon, authenticated, service_role; grant execute on function fx.log_add(sid text, lines jsonb) to service_role'),
('fx.made_id_rules()', '7565a8493071', ''),
('fx.managing(m fx.person, k text[], s jsonb, d jsonb)', '7e70fda61d3c', $_$CREATE OR REPLACE FUNCTION fx.managing(m fx.person, k text[], s jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[]; needed text[] := '{}'; t0 jsonb; t1 jsonb; n0 jsonb; n1 jsonb;
begin
  p := fx.perms_in(m, s);
  if k && array['name', 'description', 'iconUrl'] then needed := needed || 'manageServer'::text; end if;
  if k && array['roles', 'memberRoles', 'roleEdit'] then needed := needed || 'manageRoles'::text; end if;
  if k && array['bannedUsers', 'banInfo'] then needed := needed || 'banMembers'::text; end if;
  if 'timeouts' = any(k) then needed := needed || 'timeoutMembers'::text; end if;
  if 'nicknames' = any(k) then needed := needed || 'manageNicknames'::text; end if;
  if 'members' = any(k) and not (k && array['bannedUsers', 'banInfo']) then needed := needed || 'kickMembers'::text; end if;
  if exists (select 1 from unnest(k) x where not x = any(array['name', 'description', 'iconUrl', 'roles', 'memberRoles', 'roleEdit',
             'bannedUsers', 'banInfo', 'timeouts', 'nicknames', 'members', 'apps', 'auditLog'])) then needed := needed || 'manageServer'::text; end if;
  t0 := case when jsonb_typeof(s->'timeouts') = 'object' then s->'timeouts' else '{}'::jsonb end;
  t1 := case when jsonb_typeof(d->'timeouts') = 'object' then d->'timeouts' else '{}'::jsonb end;
  n0 := case when jsonb_typeof(s->'nicknames') = 'object' then s->'nicknames' else '{}'::jsonb end;
  n1 := case when jsonb_typeof(d->'nicknames') = 'object' then d->'nicknames' else '{}'::jsonb end;
  return (fx.is_member(m, s) or m.rank >= 1) and fx.active(m)
     and (not ('members' = any(k)) or fx.only_removed(s, d, 'members'))
     and (not ('apps' = any(k)) or coalesce(fx.str(s->'ownerId') = m.name, false) or m.rank >= 2)
     and (cardinality(needed) = 0 or fx.has_all(p, needed))
     and (not ('auditLog' = any(k)) or fx.has_one(p, array['kickMembers', 'banMembers', 'timeoutMembers', 'manageMessages', 'manageServer',
                                                           'manageRoles', 'manageChannels', 'manageNicknames', 'viewAuditLog']))
     and (not ('roles' = any(k)) or 'administrator' = any(p))
     and (not ('memberRoles' = any(k)) or 'administrator' = any(p) or fx.role_edit_ok(m, s, d))
     and (not ('members' = any(k))
          or fx.can_moderate_all(m, s, array(select x from unnest(fx.set_of(s, 'members')) x where not x = any(fx.set_of(d, 'members')))))
     and (not ('bannedUsers' = any(k))
          or fx.can_moderate_all(m, s, array(select x from unnest(fx.set_of(d, 'bannedUsers')) x where not x = any(fx.set_of(s, 'bannedUsers')))))
     and (not ('timeouts' = any(k))
          or fx.can_moderate_all(m, s, array(select x from unnest(fx.changed(t0, t1)) x where t1 ? x)))
     and (not ('nicknames' = any(k))
          or fx.can_moderate_all(m, s, array(select x from unnest(fx.changed(n0, n1)) x where x is distinct from m.name)));
end $function$
$_$),
('fx.may_edit_item(m fx.person, item jsonb)', 'eec2957594c1', ''),
('fx.me()', '727d0109856d', ''),
('fx.me_active()', 'b9084a319a70', ''),
('fx.me_rank()', 'a7201a6fafc4', ''),
('fx.me_sees_all()', '34b4284a1a11', ''),
('fx.mention_create_ok(m fx.person, username text, d jsonb)', '4bf55e863f07', $_$CREATE OR REPLACE FUNCTION fx.mention_create_ok(m fx.person, username text, d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare s jsonb; threaded boolean; msg jsonb; sid text; cid text; tid text; mid text; t jsonb; them fx.person;
begin
  sid := fx.str(d->'sid'); cid := fx.str(d->'cid'); tid := fx.str(d->'tid'); mid := fx.str(d->'mid');
  s := fx.srv(sid);
  if s is null or not fx.ok_id(mid) then return false; end if;
  threaded := coalesce(d->'tid', 'null'::jsonb) <> 'null'::jsonb;
  msg := case when threaded then case when fx.ok_id(tid) then fx.got('servers/' || sid || '/threads/' || tid || '/messages/' || mid) end
              else case when fx.ok_id(cid) then fx.got('servers/' || sid || '/channels/' || cid || '/messages/' || mid) end end;
  them.name := username; them.u := fx.user_data(username);
  if them.u is null then return false; end if;
  them.ok := true; them.rank := coalesce(fx.rank_of(them.u), 0);
  if not coalesce(fx.sees_channel(them, s, fx.chan(sid, cid)), false) then return false; end if;
  if threaded then
    t := fx.thread_of(sid, tid);
    if t is null or fx.str(t->'channelId') is distinct from cid or not coalesce(fx.thread_sees(them, s, sid, t), false) then return false; end if;
  end if;
  return fx.active(m) and username <> m.name and coalesce(fx.str(d->'from') = m.name, false)
     and m.name = any(fx.set_of(s, 'members')) and username = any(fx.set_of(s, 'members')) and coalesce(fx.str(msg->'uid') = m.name, false)
     and fx.keys(d) <@ array['sid', 'cid', 'tid', 'mid', 'from', 'text', 'at', 'server', 'channel', 'thread']
     and coalesce(jsonb_typeof(coalesce(d->'text', '""'::jsonb)) = 'string' and length(coalesce(d->>'text', '')) <= 200, false)
     and coalesce(fx.ts(d->'at') = fx.now_ms(), false)
     and coalesce(d->'server', '""'::jsonb) = coalesce(s->'name', '""'::jsonb)
     and coalesce(d->'channel', '""'::jsonb) = coalesce(fx.chan(sid, cid)->'name', '""'::jsonb)
     and coalesce(d->'thread', '""'::jsonb) = case when threaded then coalesce(fx.thread_of(sid, tid)->'name', '""'::jsonb) else '""'::jsonb end;
end $function$
$_$),
('fx.mentions_more()', '1f2f17936e25', ''),
('fx.mentions_rules()', 'd7fc4bd7d9cb', ''),
('fx.msg_forward()', '29cc83fdd520', ''),
('fx.msg_guard()', '440ad1b59a2f', ''),
('fx.msg_jail()', '2d698749cef9', ''),
('fx.msg_more()', '20f27047a105', ''),
('fx.msg_server_fields()', '4f6cb9da3885', ''),
('fx.msg_shape_ok(k text[], d jsonb)', 'd5a1d6e7bd4a', ''),
('fx.msg_words(d jsonb)', 'ee8e8b5cff6f', ''),
('fx.my_reaction_only(m fx.person, old jsonb, d jsonb)', '9a40f87aa275', ''),
('fx.name_free(username text)', '6f4d4c43d325', ''),
('fx.new_author_is_me(m fx.person, d jsonb)', '81d25f829e7d', $_$CREATE OR REPLACE FUNCTION fx.new_author_is_me(m fx.person, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(fx.str(d->'uid') = m.name, false) and fx.fresh_and_small(d, m) and not (fx.keys(d) && array['ext', 'reactions', 'lastReaction'])
     and fx.msg_shape_ok(fx.keys(d), d) and coalesce(d->'poll'->'votes', '{}'::jsonb) in ('{}'::jsonb, 'null'::jsonb)
$function$
$_$),
('fx.new_bot_message(m fx.person, d jsonb, can_purge boolean)', '0830bda3253b', ''),
('fx.newest(l jsonb, n integer)', '5ece6cd3baa2', ''),
('fx.no_profile_yet()', '326904708fae', ''),
('fx.not_timed_out(m fx.person, s jsonb)', 'da26b032d9f1', ''),
('fx.noted_already(username text, mid text)', 'b323d889471d', ''),
('fx.now_ms()', 'f5eef625d3f1', $_$CREATE OR REPLACE FUNCTION fx.now_ms()
 RETURNS numeric
 LANGUAGE sql
 STABLE
AS $function$
  select extract(epoch from now()) * 1000
$function$
$_$),
('fx.num(j jsonb)', 'e097fc1f1006', ''),
('fx.ok_id(x text)', '094cb523ed75', ''),
('fx.only_added(old jsonb, new jsonb, f text, name text)', '9f9235b6370a', $_$CREATE OR REPLACE FUNCTION fx.only_added(old jsonb, new jsonb, f text, name text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare a text[] := fx.set_of(old, f); b text[] := fx.set_of(new, f);
begin
  return b = array(select distinct x from unnest(a || only_added.name) x order by x);
end $function$
$_$),
('fx.only_friends_added(m fx.person, before text[], d jsonb)', 'ff43dba3ca80', $_$CREATE OR REPLACE FUNCTION fx.only_friends_added(m fx.person, before text[], d jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare f text[] := fx.set_of(m.u, 'friends') || m.name; now_in text[] := fx.set_of(d, 'participants');
begin
  return not exists (select 1 from unnest(now_in) x where not x = any(before) and not x = any(f));
end $function$
$_$),
('fx.only_my_entry(m fx.person, old jsonb, d jsonb, f text, sub text)', '63f71f621221', ''),
('fx.only_removed(old jsonb, new jsonb, f text)', '6ee328521d4a', ''),
('fx.only_taken_out(old jsonb, new jsonb, f text, name text)', '95f233b5b041', $_$CREATE OR REPLACE FUNCTION fx.only_taken_out(old jsonb, new jsonb, f text, name text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare a text[] := fx.set_of(old, f); b text[] := fx.set_of(new, f);
begin
  return b = array(select x from unnest(a) x where x <> only_taken_out.name order by x);
end $function$
$_$),
('fx.overwrites_ok(m fx.person, s jsonb, ch jsonb, was jsonb, d jsonb)', 'f818c3b39882', ''),
('fx.own_edit(m fx.person, k text[], old jsonb, d jsonb)', '78b8dbe412bc', $_$CREATE OR REPLACE FUNCTION fx.own_edit(m fx.person, k text[], old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select fx.is_mine(m, old) and not (k && array['uid', 'createdAt', 'ext', 'replyTo'])
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('text' = any(k)) or fx.text_fits(d->'text', m))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and fx.msg_shape_ok(k, d)
$function$
$_$),
('fx.own_friends_ok(m fx.person, k text[], old jsonb, d jsonb)', '951ea1a18161', ''),
('fx.own_nickname(m fx.person, k text[], s jsonb, d jsonb)', 'c7da6d9288bb', ''),
('fx.owner_writes()', '290dceef81c5', ''),
('fx.parts_now()', 'b1abd7e38fb0', 'revoke all on function fx.parts_now() from public, anon, authenticated, service_role; grant execute on function fx.parts_now() to service_role'),
('fx.parts_wrong()', '025d43373a0b', 'revoke all on function fx.parts_wrong() from public, anon, authenticated, service_role; grant execute on function fx.parts_wrong() to service_role'),
('fx.peek(tbl text, cols text[], ids text[], lock boolean)', '17c973fc4ec3', 'revoke all on function fx.peek(tbl text, cols text[], ids text[], lock boolean) from public, anon, authenticated, service_role; grant execute on function fx.peek(tbl text, cols text[], ids text[], lock boolean) to authenticated, service_role'),
('fx.peek_any(tbl text, cols text[], ids text[])', 'a28f1187bf6c', ''),
('fx.peek_row(tbl text, cols text[], ids text[], lock boolean, OUT data jsonb, OUT updated_at text)', 'b5f4c21bcc44', 'revoke all on function fx.peek_row(tbl text, cols text[], ids text[], lock boolean, OUT data jsonb, OUT updated_at text) from public, anon, authenticated, service_role; grant execute on function fx.peek_row(tbl text, cols text[], ids text[], lock boolean, OUT data jsonb, OUT updated_at text) to authenticated, service_role'),
('fx.perms_here(m fx.person, s jsonb, ch jsonb)', '5519aba7a898', ''),
('fx.perms_in(m fx.person, s jsonb)', '335534296b62', ''),
('fx.pick(d jsonb, names text[])', '7382d5575458', ''),
('fx.place_seen(kind text, a text, b text)', '043b17129779', ''),
('fx.plain_colors(k text[], d jsonb, premium boolean)', '73d24b633b8a', $_$CREATE OR REPLACE FUNCTION fx.plain_colors(k text[], d jsonb, premium boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
begin
  if not (k && array['bannerColor', 'avatarColor', 'nameGradient']) then return true; end if;
  return (not ('bannerColor' = any(k)) or not (d ? 'bannerColor') or fx.hex_color(d->'bannerColor')
          or (premium and coalesce(fx.str(d->'bannerColor') ~ '^linear-gradient\([0-9]{1,3}deg,#[0-9a-fA-F]{6},#[0-9a-fA-F]{6}\)$', false)))
     and (not ('avatarColor' = any(k)) or not (d ? 'avatarColor') or fx.hex_color(d->'avatarColor'))
     and (not ('nameGradient' = any(k)) or not (d ? 'nameGradient')
          or (premium and case when jsonb_typeof(d->'nameGradient') = 'array'
                               then jsonb_array_length(d->'nameGradient') between 2 and 8
                                    and not exists (select 1 from jsonb_array_elements(d->'nameGradient') c where not coalesce(fx.hex_color(c), false))
                               else false end));
end $function$
$_$),
('fx.premium_now(u jsonb)', '931a0b10e58d', ''),
('fx.preview_ok(k text[], m fx.person, d jsonb)', 'bb52af78f9c0', ''),
('fx.private_rules()', '0c68fabe27e7', ''),
('fx.private_seen(sid text, doc text)', 'c55528ce7503', ''),
('fx.probe_put(tbl text, cols text[], ids text[])', '7763b3c87ce9', ''),
('fx.probe_visible(tbl text, cols text[], ids text[])', '7789126c413b', ''),
('fx.public_profile(d jsonb)', 'b5987cff4f6d', ''),
('fx.published_rules()', '83d6b828463c', $_$CREATE OR REPLACE FUNCTION fx.published_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m fx.person; id text; ok boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  id := coalesce(new.id, old.id);
  ok := fx.is_staff(m)
        and (tg_table_name <> 'config'
             or (id = 'siteBroadcast' and fx.is_the_owner(m))
             or (id <> 'siteBroadcast' and (id not in ('ranks', 'gardenStock', 'customPings', 'shopCategories') or fx.is_owner_level(m))));
  if ok and tg_op <> 'INSERT' then
    if starts_with(tg_table_name, 'shop_') then
      ok := fx.may_edit_item(m, old.data)
            and (tg_op = 'DELETE' or (old.data->'createdBy') is not distinct from (new.data->'createdBy'));
    elsif tg_table_name = 'config' and id in ('customMusic', 'customPings', 'shopBundles') then
      ok := fx.item_list_ok(m, id, old.data, case when tg_op = 'DELETE' then '{}'::jsonb else new.data end);
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.purge_ok(m fx.person)', '701cd789b1e9', $_$CREATE OR REPLACE FUNCTION fx.purge_ok(m fx.person)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$ select fx.is_true(m.u->'purgePerm') $function$
$_$),
('fx.purger(m fx.person)', '117f178736af', ''),
('fx.push_rules()', 'bc824405b248', $_$CREATE OR REPLACE FUNCTION fx.push_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m fx.person; ok boolean; mine boolean; fresh boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  mine := tg_op <> 'INSERT' and m.ok and coalesce(fx.str(old.data->'uid') = m.name, false);
  fresh := tg_op <> 'DELETE' and m.ok and coalesce(fx.str(new.data->'uid') = m.name, false);
  ok := case tg_op when 'INSERT' then fresh when 'DELETE' then mine
          else fresh and (mine or coalesce(fx.str(old.data->'endpoint') = fx.str(new.data->'endpoint'), false)) end;
  if ok and tg_op <> 'DELETE' then
    ok := coalesce(length(fx.str(new.data->'endpoint')) <= 2000 and fx.str(new.data->'endpoint') ~
      '^https://(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)+(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com))/', false);
    if ok and tg_op = 'INSERT' then ok := (select count(*) from public.push_subs p where fx.str(p.data->'uid') = m.name and p.id <> new.id) < 20; end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.q_field(path jsonb)', '5a230c0e9f2c', ''),
('fx.rank_of(u jsonb)', 'f53205ae0f67', ''),
('fx.reply_ok(base text, d jsonb)', 'defc07ded081', ''),
('fx.rng_code_first(code text)', 'abdff9a9cce8', 'revoke all on function fx.rng_code_first(code text) from public, anon, authenticated, service_role; grant execute on function fx.rng_code_first(code text) to authenticated, service_role'),
('fx.rng_code_gone()', 'cd1cd8bcfe8b', ''),
('fx.rng_codes_more()', 'a4314b6ec52b', ''),
('fx.rng_codes_rules()', 'dc708ca3161c', $_$CREATE OR REPLACE FUNCTION fx.rng_codes_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  ok := fx.is_owner_level(fx.who())
        or (tg_op = 'UPDATE' and fx.signed_in() and fx.changed(old.data, new.data) <@ array['uses']
            and coalesce(fx.num(coalesce(new.data->'uses', '0'::jsonb)) = coalesce(fx.num(old.data->'uses'), 0) + 1, false)
            and (coalesce(fx.num(old.data->'maxUses'), 0) <= 0 or coalesce(fx.num(old.data->'uses'), 0) < fx.num(old.data->'maxUses'))
            and (coalesce(fx.num(old.data->'expires'), 0) <= 0 or fx.num(old.data->'expires') > extract(epoch from clock_timestamp()) * 1000));
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.role_edit_ok(m fx.person, s jsonb, d jsonb)', 'b209a2110384', ''),
('fx.role_order_ok(m fx.person, s jsonb, d jsonb)', '64d9525598f9', ''),
('fx.role_ow(ow jsonb, mine text[], kind text)', '1feeab45edab', $_$CREATE OR REPLACE FUNCTION fx.role_ow(ow jsonb, mine text[], kind text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
begin
  return (select coalesce(array_agg(x), '{}') from unnest(mine) r, lateral unnest(fx.list_of(ow->r, kind)) x);
end $function$
$_$),
('fx.role_perms_of(m fx.person, s jsonb)', '3892a0aa3acd', $_$CREATE OR REPLACE FUNCTION fx.role_perms_of(m fx.person, s jsonb)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
AS $function$
declare roles jsonb; mine text[]; p text[] := '{}'; r jsonb;
begin
  roles := case when jsonb_typeof(s->'roles') = 'array' then s->'roles' else '[]'::jsonb end;
  mine := fx.list_of(case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end, m.name);
  for r in select x from jsonb_array_elements(roles) with ordinality t(x, n) order by n loop
    if jsonb_typeof(r) = 'object' and ((r->>'id') = 'everyone' or (r->>'id') = any(mine)) then p := p || fx.list_of(r, 'permissions'); end if;
  end loop;
  if jsonb_array_length(roles) > 0 and (roles->0->>'id') is not distinct from 'everyone' and fx.is_true(roles->0->'permsV2') then return p; end if;
  return p || fx.everyone_defaults();
end $function$
$_$),
('fx.route(path text, OUT tbl text, OUT cols text[], OUT ids text[])', 'a5f5d907543e', ''),
('fx.same(a jsonb, b jsonb)', '9a2424e2b86d', ''),
('fx.says_everyone(t text)', '5566ab319d2a', ''),
('fx.sees_channel(m fx.person, s jsonb, ch jsonb)', '12e049f4a81b', $_$CREATE OR REPLACE FUNCTION fx.sees_channel(m fx.person, s jsonb, ch jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[];
begin
  if ch is null or not coalesce(fx.in_server(m, s), false) then return false; end if;
  p := fx.perms_in(m, s);
  return fx.can_in_channel(m, s, ch, p, array['viewChannels']);
end $function$
$_$),
('fx.sees_server(m fx.person, d jsonb)', '510725a80e25', ''),
('fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb)', 'dc56294ae2e1', $_$CREATE OR REPLACE FUNCTION fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select m.name = username
     and not (k && array['authUid', 'owner', 'coowner', 'op', 'username', 'createdAt', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                         'refCode', 'referredBy', 'referral',
                         'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                         'buffs', 'shopGiftIn', 'chess', 'chessIn',
                         'delivery', 'deliveries', 'holiday', 'forcedTheme', 'slapIn'])
     and (not ('bannerImage' = any(k)) or not (d ? 'bannerImage'))
     and (not (k && array['banned', 'banReason', 'bannedUntil']) or fx.clearing_expired_ban(old, d))
     and (not (k && array['redirectUrl', 'redirectNonce']) or not (d ?| array['redirectUrl', 'redirectNonce']))
     and (not ('terminated' = any(k)) or not (d ? 'terminated'))
     and not (d ? 'password')
     and fx.plain_colors(k, d, fx.premium_now(old))
     and fx.economy_ok(k, old, d)
     and fx.stats_ok(k, old, d)
     and fx.own_friends_ok(m, k, old, d)
$function$
$_$),
('fx.server_create_ok(m fx.person, d jsonb)', '759683afb40f', ''),
('fx.server_gone()', '8c4b55fad8a6', ''),
('fx.server_others_edit(m fx.person, k text[], p text[], old jsonb, d jsonb)', 'ebd098eeb978', $_$CREATE OR REPLACE FUNCTION fx.server_others_edit(m fx.person, k text[], p text[], old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select k <@ array['reactions', 'lastReaction', 'poll', 'wordle', 'thread', 'pinned', 'text', 'edited', 'attachments', 'attachment']
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and (not ('wordle' = any(k)) or fx.only_my_entry(m, old, d, 'wordle', 'plays'))
     and (not (k && array['text', 'edited', 'attachments', 'attachment']) or (fx.clearing_only(k, old, d) and fx.has_one(p, array['manageMessages'])))
     and (not ('pinned' = any(k)) or fx.has_one(p, array['pinMessages', 'manageMessages']))
$function$
$_$),
('fx.server_update_ok(m fx.person, k text[], s jsonb, d jsonb)', 'ce47846965df', ''),
('fx.servers_more()', '68aeb4de6509', ''),
('fx.servers_order()', 'a57384d77c3f', ''),
('fx.servers_private()', '0fd53c536d4c', ''),
('fx.servers_rules()', 'a4e1e9f91df8', ''),
('fx.set_of(d jsonb, f text)', '1264a52bbf94', $_$CREATE OR REPLACE FUNCTION fx.set_of(d jsonb, f text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare l jsonb := d->f;
begin
  if jsonb_typeof(l) is distinct from 'array' then return '{}'; end if;
  return coalesce(array(select distinct x from jsonb_array_elements_text(l) x order by x), '{}');
end $function$
$_$),
('fx.set_path(doc jsonb, p text[], val jsonb)', 'bfb5607098ff', ''),
('fx.shop_item_gone()', '74b8e9895907', ''),
('fx.short(was jsonb, d jsonb, f text, n integer)', '9693fdb65514', ''),
('fx.shown_name(who text)', '05c02b1825c0', ''),
('fx.signed_in()', '39cc73b95564', $_$CREATE OR REPLACE FUNCTION fx.signed_in()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$ select fx.sub() is not null $function$
$_$),
('fx.size_rules()', '405f8714ec93', ''),
('fx.slow_ok(m fx.person, ch jsonb, cp text[], sid text, cid text)', '91b91443fd01', $_$CREATE OR REPLACE FUNCTION fx.slow_ok(m fx.person, ch jsonb, cp text[], sid text, cid text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare secs numeric; after_at numeric; before jsonb;
begin
  secs := fx.num(ch->'slowmode');
  if secs is null or secs <= 0 or cp && array['bypassSlowmode', 'manageChannels', 'manageMessages'] then return true; end if;
  select fx.ts(s.data->'at') into after_at from public.channel_slow s where s.server_id = sid and s.channel_id = cid and s.id = m.name;
  before := fx.got('servers/' || sid || '/channels/' || cid || '/slow/' || m.name);
  return coalesce(after_at = fx.now_ms(), false)
     and (before is null or coalesce(fx.ts(before->'at') <= fx.now_ms() - trunc(secs) * 1000, false))
     and (select count(*) from jsonb_object_keys(coalesce(nullif(current_setting('fx.before', true), ''), '{}')::jsonb) p
          where starts_with(p, 'servers/' || sid || '/channels/' || cid || '/messages/') and fx.before(p) is null) <= 1;
end $function$
$_$),
('fx.slow_rules()', '36e4ab9ae3b3', ''),
('fx.srv(sid text)', '48c4038c3752', $_$CREATE OR REPLACE FUNCTION fx.srv(sid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not fx.ok_id(sid) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid); end if;
  return (select s.data || '{}'::jsonb from public.servers s where s.id = sid);
end $function$
$_$),
('fx.staff_edit(m fx.person, k text[], username text, old jsonb, d jsonb)', 'dbef13dfe39f', $_$CREATE OR REPLACE FUNCTION fx.staff_edit(m fx.person, k text[], username text, old jsonb, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select m.rank >= 1
     and (m.name = username
          or m.rank > fx.rank_of(old)
          or (m.rank = fx.rank_of(old)
              and not (k && array['coowner', 'op', 'customRank', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason',
                                  'terminated', 'redirectUrl', 'redirectNonce', 'purgePerm'])))
     and not (m.name = username and m.rank < 3 and k && array['banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason', 'terminated'])
     and not (k && array['owner', 'username', 'createdAt', 'authUid', 'securityLog', 'refCode', 'referredBy', 'referral', 'cfOwner', 'ownerGrantedBy'])
     and (not ('coowner' = any(k)) or m.rank = 3)
     and (not ('purgePerm' = any(k)) or m.rank = 3)
     and not (d ? 'password')
     and (m.rank >= 2 or k <@ array['premiumUntil', 'orbs', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason'])
     and fx.avatar_edit_ok(k, d)
$function$
$_$),
('fx.stamp()', '8342185c6b6a', $_$CREATE OR REPLACE FUNCTION fx.stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c text;
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    if new.id is distinct from old.id then raise exception 'a document can''t move' using errcode = '42501'; end if;
    for c in select unnest(r.cols) from fx.routes r where r.tbl = tg_table_name and cardinality(r.cols) > 1 loop
      if (to_jsonb(new) ->> c) is distinct from (to_jsonb(old) ->> c) then
        raise exception 'a document can''t move' using errcode = '42501';
      end if;
    end loop;
  end if;
  return new;
end $function$
$_$),
('fx.stamp_matches(st jsonb, msg jsonb)', 'a044b2e1a9b8', $_$CREATE OR REPLACE FUNCTION fx.stamp_matches(st jsonb, msg jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select (not (st ? 'text') or jsonb_typeof(st->'text') = 'null'
          or (jsonb_typeof(st->'text') = 'string' and length(st->>'text') <= 200))
     and (not fx.is_true(st->'everyone')
          or (not fx.is_true(msg->'everyoneBlocked') and not fx.is_true(msg->'raw') and fx.says_everyone(fx.str(msg->'text'))))
     and (not fx.is_true(st->'pingAnyway') or fx.is_true(msg->'pingAnyway'))
$function$
$_$),
('fx.stats_ok(k text[], old jsonb, d jsonb)', 'dbc65c3f15d0', ''),
('fx.str(j jsonb)', 'd5ae7d7ee4b1', ''),
('fx.sub()', '0a3b102b6575', ''),
('fx.tell_gone(paths text[])', '3f8b73594396', 'revoke all on function fx.tell_gone(paths text[]) from public, anon, authenticated, service_role; grant execute on function fx.tell_gone(paths text[]) to authenticated, service_role'),
('fx.tell_removed()', '9ebdd0573119', ''),
('fx.text_fits(t jsonb, m fx.person)', '028a2db20a1f', $_$CREATE OR REPLACE FUNCTION fx.text_fits(t jsonb, m fx.person)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select coalesce(jsonb_typeof(t) = 'string' and length(t #>> '{}') <= case when m.ok and m.rank >= 2 then 900000 else 10000 end, false)
$function$
$_$),
('fx.text_or_none(j jsonb)', '7263da08f7ec', ''),
('fx.th_msgs_rules()', '21bbc30f2441', ''),
('fx.thread_chan(sid text, tid text)', '176c6e910764', $_$CREATE OR REPLACE FUNCTION fx.thread_chan(sid text, tid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare t jsonb := fx.thread_of(sid, tid);
begin
  return fx.chan(sid, coalesce(fx.str(t->'channelId'), '-'));
end $function$
$_$),
('fx.thread_gone()', '9c7de0f350bb', ''),
('fx.thread_members_ok(s jsonb, t jsonb)', '59626ed95995', ''),
('fx.thread_of(sid text, tid text)', 'ffa3271d5c64', $_$CREATE OR REPLACE FUNCTION fx.thread_of(sid text, tid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not (fx.ok_id(sid) and fx.ok_id(tid)) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid || '/threads/' || tid); end if;
  return (select t.data || '{}'::jsonb from public.threads t where t.server_id = sid and t.id = tid);
end $function$
$_$),
('fx.thread_open(m fx.person, sid text, tid text)', '5d6f08617d76', $_$CREATE OR REPLACE FUNCTION fx.thread_open(m fx.person, sid text, tid text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare s jsonb := fx.srv(sid); t jsonb := fx.thread_of(sid, tid);
begin
  return fx.thread_sees(m, s, sid, t);
end $function$
$_$),
('fx.thread_seen(sid text, t jsonb)', '47b9ddefdf65', $_$CREATE OR REPLACE FUNCTION fx.thread_seen(sid text, t jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare s jsonb;
begin
  if t is null or not fx.place_seen('server', sid) then return false; end if;
  if not fx.channel_seen(sid, fx.chan(sid, coalesce(fx.str(t->'channelId'), '-'))) then return false; end if;
  if not fx.is_true(t->'private') then return true; end if;
  s := fx.srv(sid);
  return coalesce(fx.thread_sees(fx.who(), s, sid, t), false);
end $function$
$_$),
('fx.thread_sees(m fx.person, s jsonb, sid text, t jsonb)', '98eed15196ed', $_$CREATE OR REPLACE FUNCTION fx.thread_sees(m fx.person, s jsonb, sid text, t jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[]; ch jsonb;
begin
  if t is null then return false; end if;
  if not fx.is_true(t->'private') or coalesce(m.name = any(fx.set_of(t, 'members')), false) then return true; end if;
  ch := fx.chan(sid, coalesce(fx.str(t->'channelId'), '-')); p := fx.perms_in(m, s);
  return fx.can_in_channel(m, s, ch, p, array['manageThreads']);
end $function$
$_$),
('fx.threads_more()', '0a7de968ca11', ''),
('fx.threads_rules()', '0affd4b7e6b3', $_$CREATE OR REPLACE FUNCTION fx.threads_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m fx.person; s jsonb; ch jsonb; ok boolean; k text[]; p text[]; mods boolean; mine boolean;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who(); s := fx.srv(coalesce(new.server_id, old.server_id));
  if s is null then ok := false;
  else
    p := fx.perms_in(m, s);
    ch := fx.chan(coalesce(new.server_id, old.server_id), coalesce(fx.str(coalesce(new.data, old.data)->'channelId'), '-'));
    mods := ch is not null and fx.can_in_channel(m, s, ch, p, array['manageThreads']);
    if tg_op = 'INSERT' then
      ok := fx.in_server(m, s) and fx.can_post(m) and fx.str(new.data->'createdBy') = m.name and ch is not null
            and not fx.is_true(new.data->'locked')
            and case when fx.is_true(new.data->'private')
                  then fx.can_in_channel(m, s, ch, p, array['viewChannels', 'createPrivateThreads'])
                       and m.name = any(fx.set_of(new.data, 'members')) and fx.thread_members_ok(s, new.data)
                  else fx.can_in_channel(m, s, ch, p, array['viewChannels', 'createPublicThreads']) end;
    elsif tg_op = 'UPDATE' then
      k := fx.changed(old.data, new.data);
      mine := coalesce(fx.str(old.data->'createdBy') = m.name, false);
      ok := fx.in_server(m, s) and fx.thread_sees(m, s, old.server_id, old.data)
            and not (k && array['createdBy', 'channelId', 'starterId', 'createdAt'])
            and (not (k && array['private', 'locked']) or mods)            -- locking, or making it private or public
            and (not ('members' = any(k)) or fx.thread_members_ok(s, new.data))
            and ((k <@ array['lastMessageAt', 'messageCount']
                  and coalesce(fx.num(new.data->'messageCount'), 0) = coalesce(fx.num(old.data->'messageCount'), 0) + 1)
                 or mine or mods
                 or (k <@ array['members'] and fx.is_true(old.data->'private')
                     and ((m.name = any(fx.set_of(old.data, 'members')) and fx.set_of(old.data, 'members') <@ fx.set_of(new.data, 'members'))
                          or fx.only_taken_out(old.data, new.data, 'members', m.name))));   -- adding people, or leaving
    else
      ok := m.ok and (coalesce(fx.str(old.data->'createdBy') = m.name, false) or mods or fx.has_one(p, array['manageChannels']));
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.top_role_pos(s jsonb, t text)', 'ada25aa073be', ''),
('fx.transform(doc jsonb, t jsonb)', 'c635970ff7ac', $_$CREATE OR REPLACE FUNCTION fx.transform(doc jsonb, t jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare p text[]; cur jsonb; v jsonb; out jsonb;
begin
  -- the field: a dotted name ("stats.games"), or a list of names for keys that have dots in them (FieldPath)
  p := case when jsonb_typeof(t->'field') = 'array' then array(select jsonb_array_elements_text(t->'field'))
            else string_to_array(nullif(t->>'field', ''), '.') end;
  if p is null or cardinality(p) = 0 then raise exception 'a transform needs a field' using errcode = 'FX400'; end if;
  cur := doc #> p;
  if t ? 'increment' or t ? 'maximum' or t ? 'minimum' then
    v := coalesce(t->'increment', t->'maximum', t->'minimum');
    if jsonb_typeof(v) <> 'number' then raise exception 'not a number' using errcode = 'FX400'; end if;
    out := case when jsonb_typeof(cur) is distinct from 'number' then v   -- (missing counts as not a number)
                when t ? 'increment' then to_jsonb((cur #>> '{}')::numeric + (v #>> '{}')::numeric)
                when t ? 'maximum' then to_jsonb(greatest((cur #>> '{}')::numeric, (v #>> '{}')::numeric))
                else to_jsonb(least((cur #>> '{}')::numeric, (v #>> '{}')::numeric)) end;
  elsif t ? 'arrayUnion' then
    out := case when jsonb_typeof(cur) = 'array' then cur else '[]'::jsonb end;
    for v in select * from jsonb_array_elements(t->'arrayUnion') loop
      if not exists (select 1 from jsonb_array_elements(out) x where x = v) then out := out || jsonb_build_array(v); end if;
    end loop;
  elsif t ? 'arrayRemove' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out
    from jsonb_array_elements(case when jsonb_typeof(cur) = 'array' then cur else '[]'::jsonb end) x
    where not exists (select 1 from jsonb_array_elements(t->'arrayRemove') y where y = x);
  elsif fx.is_true(t->'serverTime') then
    out := jsonb_build_object('$t', fx.now_ms());
  elsif fx.is_true(t->'delete') then
    return doc #- p;
  else
    raise exception 'unknown transform' using errcode = 'FX400';
  end if;
  return fx.set_path(doc, p, out);
end $function$
$_$),
('fx.trusted()', '2137e0995a59', ''),
('fx.try_as(who text, call text, arg jsonb)', '5e5177a6fac3', 'revoke all on function fx.try_as(who text, call text, arg jsonb) from public, anon, authenticated, service_role; grant execute on function fx.try_as(who text, call text, arg jsonb) to service_role'),
('fx.try_out()', 'e302770878e2', 'revoke all on function fx.try_out() from public, anon, authenticated, service_role; grant execute on function fx.try_out() to service_role'),
('fx.ts(j jsonb)', '1aebcca8b690', ''),
('fx.typing_place_ok(m fx.person, tbl text, a text, b text)', '061296e51148', $_$CREATE OR REPLACE FUNCTION fx.typing_place_ok(m fx.person, tbl text, a text, b text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
begin
  if tbl = 'channel_typing' then return fx.sees_channel(m, fx.srv(a), fx.chan(a, b)); end if;
  if tbl = 'thread_typing' then return fx.sees_channel(m, fx.srv(a), fx.thread_chan(a, b)) and fx.thread_open(m, a, b); end if;
  if not fx.ok_id(a) then return false; end if;
  return fx.in_conv(m, fx.got(case when tbl = 'dm_typing' then 'dms/' else 'groupDMs/' end || a));
end $function$
$_$),
('fx.typing_rules()', 'db4534e93014', ''),
('fx.user_create_ok(username text, d jsonb)', '66b557b775ec', $_$CREATE OR REPLACE FUNCTION fx.user_create_ok(username text, d jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
     and username ~ '^[A-Za-z0-9_]{3,24}$' and lower(username) <> all (array['everyone', 'here'])
     and coalesce(fx.ts(d->'createdAt') between fx.now_ms() - 300000 and fx.now_ms() + 60000, false)
     and fx.str(d->'username') = username
     and fx.str(d->'authUid') = fx.sub()
     and not (fx.keys(d) && array['password', 'owner', 'coowner', 'terminated', 'redirectUrl', 'redirectNonce', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'bannerImage', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                                  'refCode', 'referredBy', 'referral',
                                  'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                                  'buffs', 'shopGiftIn', 'chess', 'chessIn',
                                  'delivery', 'deliveries', 'holiday', 'forcedTheme', 'slapIn'])
     and coalesce(d->'op', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'banned', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'premiumUntil', 'null'::jsonb) = 'null'::jsonb
     and fx.is_int(coalesce(d->'orbs', '0'::jsonb)) and fx.num(coalesce(d->'orbs', '0'::jsonb)) <= 50
     and not (fx.keys(d) && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts',
                                  'equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge', 'equippedFont',
                                  'ownedAvatar', 'avatar', 'avatarSaves'])
     and coalesce(d->'friends', '[]'::jsonb) = '[]'::jsonb
     and (not (d ? 'stats') or jsonb_typeof(d->'stats') = 'object')
     and coalesce(d->'stats'->'gameMinutes', '0'::jsonb) = '0'::jsonb and coalesce(d->'stats'->'giftsGiven', '0'::jsonb) = '0'::jsonb
     and fx.plain_colors(fx.keys(d), d, false)
$function$
$_$),
('fx.user_data(name text)', '513c54bca2e4', $_$CREATE OR REPLACE FUNCTION fx.user_data(name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return (select u.data || '{}'::jsonb from public.users u where u.id = user_data.name);
end $function$
$_$),
('fx.user_gone()', '517c6fe094f2', ''),
('fx.user_new()', '6de55c80d182', ''),
('fx.users_more()', '613d1b58659f', ''),
('fx.users_rules()', '25e1b559ace5', $_$CREATE OR REPLACE FUNCTION fx.users_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m fx.person; k text[]; ok boolean; o jsonb; d jsonb;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  if tg_op = 'INSERT' then
    ok := fx.user_create_ok(new.id, new.data);
  elsif tg_op = 'UPDATE' then
    o := old.data || '{}'::jsonb; d := new.data;   -- (the stored one, unpacked once)
    k := fx.changed(o, d);
    ok := m.ok and (fx.self_edit(m, k, new.id, o, d) or fx.staff_edit(m, k, new.id, o, d) or fx.friend_edit(m, k, new.id, o, d));
  else
    ok := m.ok and ((m.name = old.id and coalesce(old.data->'terminated'->>'mode', '') = 'real')
                    or (m.rank >= 2 and m.rank > fx.rank_of(old.data)));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $function$
$_$),
('fx.vanishing(m fx.person, k text[], s jsonb, d jsonb)', '08b5d4382ea2', ''),
('fx.vote_ok(m fx.person, old jsonb, d jsonb)', '8d9fd00b9f82', ''),
('fx.wears(k text[], d jsonb, eq text, owned text)', '4dd81d76dbcb', ''),
('fx.webhook_ok(sid text, d jsonb)', 'df1c2648330d', ''),
('fx.webhooks_rules()', 'c40ea8bb43ae', ''),
('fx.who()', '514192045f31', $_$CREATE OR REPLACE FUNCTION fx.who()
 RETURNS fx.person
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s text := fx.sub(); d jsonb; m fx.person;
begin
  m.ok := false; m.rank := 0; m.u := '{}'::jsonb;
  if s is null then return m; end if;
  select a.data->>'username' into m.name from public.accounts a where a.id = s;
  if m.name is null then return m; end if;
  select p.data - array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners',
                        'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts', 'favorites', 'deliveries', 'tb',
                        'ownedAvatar', 'avatar', 'avatarSaves'] into d
    from public.users p where p.id = m.name;
  if d is null then return m; end if;
  m.ok := coalesce(d->>'authUid' = s, false);
  m.rank := coalesce(fx.rank_of(d), 0);
  if m.rank < 3 and fx.banned_now(d) then m.rank := 0; end if;
  m.u := d;
  return m;
end $function$
$_$),
('fx.without_avatar_item(d jsonb, item text)', '68a9489cb366', ''),
('fx.words_rules()', '4b85fd49d182', ''),
('fx.write_policies(IN t text)', '7006f93186fc', ''),
('public.fx_commit(writes jsonb)', 'f2827db2ab84', 'revoke all on function public.fx_commit(writes jsonb) from public, anon, authenticated, service_role; grant execute on function public.fx_commit(writes jsonb) to authenticated, service_role'),
('public.fx_get(path text)', 'cf9086e89158', ''),
('public.fx_get_many(paths jsonb)', '44430f664f0a', $_$CREATE OR REPLACE FUNCTION public.fx_get_many(paths jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare p text; res jsonb[] := '{}';   -- (a real list: adding to a JSON one copies all of it again for every document)
begin
  if jsonb_typeof(paths) is distinct from 'array' or jsonb_array_length(paths) > 500 then
    raise exception 'a list of up to 500 paths' using errcode = 'FX400';
  end if;
  for p in select jsonb_array_elements_text(paths) loop
    res := res || (public.fx_get(p) || jsonb_build_object('path', p));
  end loop;
  return to_jsonb(res);
end $function$
; revoke all on function public.fx_get_many(paths jsonb) from public, anon, authenticated, service_role; grant execute on function public.fx_get_many(paths jsonb) to service_role$_$),
('public.fx_load(asks jsonb)', 'bdcedfc2f1b4', ''),
('public.fx_query(coll text, filters jsonb, orders jsonb, lim integer, last boolean)', '8a5c0a5777e6', ''),
('public.fx_recap(who text, zone text, from_ms numeric, to_ms numeric)', '6f02e6a5d841', 'revoke all on function public.fx_recap(who text, zone text, from_ms numeric, to_ms numeric) from public, anon, authenticated, service_role; grant execute on function public.fx_recap(who text, zone text, from_ms numeric, to_ms numeric) to service_role'),
('public.fx_routes()', '473fadf684db', ''),
('public.fx_status()', '5ddd4cb6b1b7', 'revoke all on function public.fx_status() from public, anon, authenticated, service_role; grant execute on function public.fx_status() to authenticated')) v;
insert into fx.parts (kind, name, print, def) select 'table', * from (values
('fx.jail_texts', 'a0368b63e35b', null::text),
('fx.parts', 'a0368b63e35b', null),
('fx.rng_code_uses', 'a0368b63e35b', null),
('fx.routes', 'a1341d373328', null),
('public.accounts', 'a0368b63e35b', null),
('public.ai_chats', 'a0368b63e35b', null),
('public.ai_usage', 'a0368b63e35b', null),
('public.banned_hw', 'a0368b63e35b', null),
('public.banned_ips', 'a0368b63e35b', null),
('public.categories', 'a0368b63e35b', null),
('public.channel_messages', 'a0368b63e35b', null),
('public.channel_slow', 'a0368b63e35b', null),
('public.channel_typing', 'a0368b63e35b', null),
('public.channels', 'a0368b63e35b', null),
('public.chess_games', 'a0368b63e35b', null),
('public.config', 'a0368b63e35b', null),
('public.custom_emojis', 'a0368b63e35b', null),
('public.devices', 'a0368b63e35b', null),
('public.discord_links', 'a0368b63e35b', null),
('public.dm_messages', 'a0368b63e35b', null),
('public.dm_typing', 'a0368b63e35b', null),
('public.dms', 'a0368b63e35b', null),
('public.eggs', 'a0368b63e35b', null),
('public.garden_pets', 'a0368b63e35b', null),
('public.garden_seeds', 'a0368b63e35b', null),
('public.garden_sprinklers', 'a0368b63e35b', null),
('public.garden_trades', 'a0368b63e35b', null),
('public.gone', 'a0368b63e35b', null),
('public.group_dms', 'a0368b63e35b', null),
('public.group_messages', 'a0368b63e35b', null),
('public.group_typing', 'a0368b63e35b', null),
('public.ips', 'a0368b63e35b', null),
('public.loans', 'a0368b63e35b', null),
('public.login_codes', 'a0368b63e35b', null),
('public.orb_days', 'a0368b63e35b', null),
('public.push_subs', 'a0368b63e35b', null),
('public.redeem_codes', 'a0368b63e35b', null),
('public.referral_codes', 'a0368b63e35b', null),
('public.rng_codes', 'a0368b63e35b', null),
('public.rng_saves', 'a0368b63e35b', null),
('public.sac_saves', 'a0368b63e35b', null),
('public.server_cards', 'a0368b63e35b', null),
('public.server_events', 'a0368b63e35b', null),
('public.server_private', 'a0368b63e35b', null),
('public.server_webhooks', 'a0368b63e35b', null),
('public.servers', 'a0368b63e35b', null),
('public.shop_avatar', 'a0368b63e35b', null),
('public.shop_badges', 'a0368b63e35b', null),
('public.shop_banners', 'a0368b63e35b', null),
('public.shop_decorations', 'a0368b63e35b', null),
('public.shop_nameplates', 'a0368b63e35b', null),
('public.shop_prices', 'a0368b63e35b', null),
('public.shop_profile_effects', 'a0368b63e35b', null),
('public.shop_profile_frames', 'a0368b63e35b', null),
('public.shop_themes', 'a0368b63e35b', null),
('public.site_gavinperri_doc', 'a0368b63e35b', null),
('public.site_gavinperri_history', 'a0368b63e35b', null),
('public.site_gavinperri_images', 'a0368b63e35b', null),
('public.stickers', 'a0368b63e35b', null),
('public.thread_messages', 'a0368b63e35b', null),
('public.thread_typing', 'a0368b63e35b', null),
('public.threads', 'a0368b63e35b', null),
('public.user_mentions', 'a0368b63e35b', null),
('public.user_meta', 'a0368b63e35b', null),
('public.user_notes', 'a0368b63e35b', null),
('public.users', 'a0368b63e35b', null)) v;
insert into fx.parts (kind, name, print, def) select 'table rights', * from (values
('fx.jail_texts', '336d5ebc5436', 'revoke all on table fx.jail_texts from public, anon, authenticated'::text),
('fx.parts', '336d5ebc5436', 'revoke all on table fx.parts from public, anon, authenticated'),
('fx.rng_code_uses', '336d5ebc5436', 'revoke all on table fx.rng_code_uses from public, anon, authenticated'),
('fx.routes', 'd2ff6f3251f7', 'revoke all on table fx.routes from public, anon, authenticated; grant SELECT on table fx.routes to anon; grant SELECT on table fx.routes to authenticated; grant SELECT on table fx.routes to service_role'),
('public.accounts', '0b5e2c2d03eb', 'revoke all on table public.accounts from public, anon, authenticated; grant INSERT, SELECT on table public.accounts to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.accounts to service_role'),
('public.ai_chats', 'c65ad5d34c50', 'revoke all on table public.ai_chats from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.ai_chats to service_role'),
('public.ai_usage', 'c65ad5d34c50', 'revoke all on table public.ai_usage from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.ai_usage to service_role'),
('public.banned_hw', '047b704d09c8', 'revoke all on table public.banned_hw from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.banned_hw to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.banned_hw to service_role'),
('public.banned_ips', '047b704d09c8', 'revoke all on table public.banned_ips from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.banned_ips to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.banned_ips to service_role'),
('public.categories', '047b704d09c8', 'revoke all on table public.categories from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.categories to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.categories to service_role'),
('public.channel_messages', '047b704d09c8', 'revoke all on table public.channel_messages from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_messages to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_messages to service_role'),
('public.channel_slow', '047b704d09c8', 'revoke all on table public.channel_slow from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_slow to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_slow to service_role'),
('public.channel_typing', '047b704d09c8', 'revoke all on table public.channel_typing from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_typing to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channel_typing to service_role'),
('public.channels', '047b704d09c8', 'revoke all on table public.channels from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channels to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.channels to service_role'),
('public.chess_games', '7bea1d7e9fd9', 'revoke all on table public.chess_games from public, anon, authenticated; grant SELECT on table public.chess_games to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.chess_games to service_role'),
('public.config', '047b704d09c8', 'revoke all on table public.config from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.config to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.config to service_role'),
('public.custom_emojis', '047b704d09c8', 'revoke all on table public.custom_emojis from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.custom_emojis to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.custom_emojis to service_role'),
('public.devices', '047b704d09c8', 'revoke all on table public.devices from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.devices to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.devices to service_role'),
('public.discord_links', '047b704d09c8', 'revoke all on table public.discord_links from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.discord_links to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.discord_links to service_role'),
('public.dm_messages', '047b704d09c8', 'revoke all on table public.dm_messages from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dm_messages to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dm_messages to service_role'),
('public.dm_typing', '047b704d09c8', 'revoke all on table public.dm_typing from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dm_typing to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dm_typing to service_role'),
('public.dms', '047b704d09c8', 'revoke all on table public.dms from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dms to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.dms to service_role'),
('public.eggs', '7bea1d7e9fd9', 'revoke all on table public.eggs from public, anon, authenticated; grant SELECT on table public.eggs to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.eggs to service_role'),
('public.garden_pets', '047b704d09c8', 'revoke all on table public.garden_pets from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_pets to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_pets to service_role'),
('public.garden_seeds', '047b704d09c8', 'revoke all on table public.garden_seeds from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_seeds to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_seeds to service_role'),
('public.garden_sprinklers', '047b704d09c8', 'revoke all on table public.garden_sprinklers from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_sprinklers to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_sprinklers to service_role'),
('public.garden_trades', '7bea1d7e9fd9', 'revoke all on table public.garden_trades from public, anon, authenticated; grant SELECT on table public.garden_trades to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.garden_trades to service_role'),
('public.gone', '7bea1d7e9fd9', 'revoke all on table public.gone from public, anon, authenticated; grant SELECT on table public.gone to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.gone to service_role'),
('public.group_dms', '047b704d09c8', 'revoke all on table public.group_dms from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_dms to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_dms to service_role'),
('public.group_messages', '047b704d09c8', 'revoke all on table public.group_messages from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_messages to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_messages to service_role'),
('public.group_typing', '047b704d09c8', 'revoke all on table public.group_typing from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_typing to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.group_typing to service_role'),
('public.ips', '7bea1d7e9fd9', 'revoke all on table public.ips from public, anon, authenticated; grant SELECT on table public.ips to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.ips to service_role'),
('public.loans', '7bea1d7e9fd9', 'revoke all on table public.loans from public, anon, authenticated; grant SELECT on table public.loans to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.loans to service_role'),
('public.login_codes', 'ebf51b574a6e', 'revoke all on table public.login_codes from public, anon, authenticated; grant DELETE, SELECT on table public.login_codes to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.login_codes to service_role'),
('public.orb_days', '7bea1d7e9fd9', 'revoke all on table public.orb_days from public, anon, authenticated; grant SELECT on table public.orb_days to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.orb_days to service_role'),
('public.push_subs', '047b704d09c8', 'revoke all on table public.push_subs from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.push_subs to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.push_subs to service_role'),
('public.redeem_codes', '047b704d09c8', 'revoke all on table public.redeem_codes from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.redeem_codes to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.redeem_codes to service_role'),
('public.referral_codes', 'c65ad5d34c50', 'revoke all on table public.referral_codes from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.referral_codes to service_role'),
('public.rng_codes', '047b704d09c8', 'revoke all on table public.rng_codes from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.rng_codes to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.rng_codes to service_role'),
('public.rng_saves', '047b704d09c8', 'revoke all on table public.rng_saves from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.rng_saves to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.rng_saves to service_role'),
('public.sac_saves', '047b704d09c8', 'revoke all on table public.sac_saves from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.sac_saves to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.sac_saves to service_role'),
('public.server_cards', '047b704d09c8', 'revoke all on table public.server_cards from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_cards to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_cards to service_role'),
('public.server_events', '047b704d09c8', 'revoke all on table public.server_events from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_events to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_events to service_role'),
('public.server_private', '9be3092329f8', 'revoke all on table public.server_private from public, anon, authenticated; grant SELECT, UPDATE on table public.server_private to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_private to service_role'),
('public.server_webhooks', '047b704d09c8', 'revoke all on table public.server_webhooks from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_webhooks to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.server_webhooks to service_role'),
('public.servers', '047b704d09c8', 'revoke all on table public.servers from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.servers to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.servers to service_role'),
('public.shop_avatar', '047b704d09c8', 'revoke all on table public.shop_avatar from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_avatar to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_avatar to service_role'),
('public.shop_badges', '047b704d09c8', 'revoke all on table public.shop_badges from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_badges to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_badges to service_role'),
('public.shop_banners', '047b704d09c8', 'revoke all on table public.shop_banners from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_banners to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_banners to service_role'),
('public.shop_decorations', '047b704d09c8', 'revoke all on table public.shop_decorations from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_decorations to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_decorations to service_role'),
('public.shop_nameplates', '047b704d09c8', 'revoke all on table public.shop_nameplates from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_nameplates to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_nameplates to service_role'),
('public.shop_prices', '047b704d09c8', 'revoke all on table public.shop_prices from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_prices to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_prices to service_role'),
('public.shop_profile_effects', '047b704d09c8', 'revoke all on table public.shop_profile_effects from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_profile_effects to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_profile_effects to service_role'),
('public.shop_profile_frames', '047b704d09c8', 'revoke all on table public.shop_profile_frames from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_profile_frames to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_profile_frames to service_role'),
('public.shop_themes', '047b704d09c8', 'revoke all on table public.shop_themes from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_themes to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.shop_themes to service_role'),
('public.site_gavinperri_doc', '047b704d09c8', 'revoke all on table public.site_gavinperri_doc from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_doc to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_doc to service_role'),
('public.site_gavinperri_history', '047b704d09c8', 'revoke all on table public.site_gavinperri_history from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_history to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_history to service_role'),
('public.site_gavinperri_images', '047b704d09c8', 'revoke all on table public.site_gavinperri_images from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_images to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.site_gavinperri_images to service_role'),
('public.stickers', '047b704d09c8', 'revoke all on table public.stickers from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.stickers to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.stickers to service_role'),
('public.thread_messages', '047b704d09c8', 'revoke all on table public.thread_messages from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.thread_messages to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.thread_messages to service_role'),
('public.thread_typing', '047b704d09c8', 'revoke all on table public.thread_typing from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.thread_typing to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.thread_typing to service_role'),
('public.threads', '047b704d09c8', 'revoke all on table public.threads from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.threads to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.threads to service_role'),
('public.user_mentions', '71001f3ea4d5', 'revoke all on table public.user_mentions from public, anon, authenticated; grant DELETE, INSERT, SELECT on table public.user_mentions to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.user_mentions to service_role'),
('public.user_meta', '047b704d09c8', 'revoke all on table public.user_meta from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.user_meta to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.user_meta to service_role'),
('public.user_notes', '047b704d09c8', 'revoke all on table public.user_notes from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.user_notes to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.user_notes to service_role'),
('public.users', '047b704d09c8', 'revoke all on table public.users from public, anon, authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.users to authenticated; grant DELETE, INSERT, SELECT, UPDATE on table public.users to service_role')) v;
insert into fx.parts (kind, name, print, def) select 'columns', * from (values
('fx.jail_texts', '67cf0b6ac83e', null::text),
('fx.parts', 'f4fe0578e309', null),
('fx.person', 'e12a8d4906aa', null),
('fx.rng_code_uses', '0e0eb8a49594', null),
('fx.routes', 'e3ac53243232', null),
('public.accounts', 'd519c445c673', null),
('public.ai_chats', '54c528fdd07f', null),
('public.ai_usage', '54c528fdd07f', null),
('public.banned_hw', '54c528fdd07f', null),
('public.banned_ips', '54c528fdd07f', null),
('public.categories', '96970b36fc36', null),
('public.channel_messages', 'a8c2206ae61f', null),
('public.channel_slow', 'a8c2206ae61f', null),
('public.channel_typing', 'a8c2206ae61f', null),
('public.channels', '96970b36fc36', null),
('public.chess_games', '54c528fdd07f', null),
('public.config', '54c528fdd07f', null),
('public.custom_emojis', '54c528fdd07f', null),
('public.devices', '54c528fdd07f', null),
('public.discord_links', '54c528fdd07f', null),
('public.dm_messages', 'dabbf1a50e26', null),
('public.dm_typing', 'dabbf1a50e26', null),
('public.dms', '54c528fdd07f', null),
('public.eggs', '54c528fdd07f', null),
('public.garden_pets', '54c528fdd07f', null),
('public.garden_seeds', '54c528fdd07f', null),
('public.garden_sprinklers', '54c528fdd07f', null),
('public.garden_trades', '54c528fdd07f', null),
('public.gone', '1396382b6a41', null),
('public.group_dms', '54c528fdd07f', null),
('public.group_messages', 'dabbf1a50e26', null),
('public.group_typing', 'dabbf1a50e26', null),
('public.ips', '54c528fdd07f', null),
('public.loans', '54c528fdd07f', null),
('public.login_codes', '54c528fdd07f', null),
('public.orb_days', '54c528fdd07f', null),
('public.push_subs', '54c528fdd07f', null),
('public.redeem_codes', '54c528fdd07f', null),
('public.referral_codes', '54c528fdd07f', null),
('public.rng_codes', '54c528fdd07f', null),
('public.rng_saves', '54c528fdd07f', null),
('public.sac_saves', '54c528fdd07f', null),
('public.server_cards', '54c528fdd07f', null),
('public.server_events', '96970b36fc36', null),
('public.server_private', '96970b36fc36', null),
('public.server_webhooks', '96970b36fc36', null),
('public.servers', '54c528fdd07f', null),
('public.shop_avatar', '54c528fdd07f', null),
('public.shop_badges', '54c528fdd07f', null),
('public.shop_banners', '54c528fdd07f', null),
('public.shop_decorations', '54c528fdd07f', null),
('public.shop_nameplates', '54c528fdd07f', null),
('public.shop_prices', '54c528fdd07f', null),
('public.shop_profile_effects', '54c528fdd07f', null),
('public.shop_profile_frames', '54c528fdd07f', null),
('public.shop_themes', '54c528fdd07f', null),
('public.site_gavinperri_doc', '54c528fdd07f', null),
('public.site_gavinperri_history', '22a08f4f7667', null),
('public.site_gavinperri_images', '54c528fdd07f', null),
('public.stickers', '54c528fdd07f', null),
('public.thread_messages', '87398ef313fb', null),
('public.thread_typing', '87398ef313fb', null),
('public.threads', '96970b36fc36', null),
('public.user_mentions', '4f02ab744183', null),
('public.user_meta', '4f02ab744183', null),
('public.user_notes', '4f02ab744183', null),
('public.users', '54c528fdd07f', null)) v;
insert into fx.parts (kind, name, print, def) select 'constraint', * from (values
('fx.jail_texts.jail_texts_pkey', '38cb5f36fd8b', null::text),
('fx.parts.parts_pkey', '46282916f65b', null),
('fx.rng_code_uses.rng_code_uses_pkey', 'cd171f1f18ee', null),
('fx.routes.routes_pkey', '5186ecc4b24f', null),
('fx.routes.routes_tbl_key', '53b4ebaff60b', null),
('public.accounts.accounts_pkey', '5a8251e62be3', null),
('public.ai_chats.ai_chats_pkey', '5a8251e62be3', null),
('public.ai_usage.ai_usage_pkey', '5a8251e62be3', null),
('public.banned_hw.banned_hw_pkey', '5a8251e62be3', null),
('public.banned_ips.banned_ips_pkey', '5a8251e62be3', null),
('public.categories.categories_pkey', '2d813313248b', null),
('public.channel_messages.channel_messages_pkey', '933c7f2af7ec', null),
('public.channel_slow.channel_slow_pkey', '933c7f2af7ec', null),
('public.channel_typing.channel_typing_pkey', '933c7f2af7ec', null),
('public.channels.channels_pkey', '2d813313248b', null),
('public.chess_games.chess_games_pkey', '5a8251e62be3', null),
('public.config.config_pkey', '5a8251e62be3', null),
('public.custom_emojis.custom_emojis_pkey', '5a8251e62be3', null),
('public.devices.devices_pkey', '5a8251e62be3', null),
('public.discord_links.discord_links_pkey', '5a8251e62be3', null),
('public.dm_messages.dm_messages_pkey', '8d0318a450ba', null),
('public.dm_typing.dm_typing_pkey', '8d0318a450ba', null),
('public.dms.dms_pkey', '5a8251e62be3', null),
('public.eggs.eggs_pkey', '5a8251e62be3', null),
('public.garden_pets.garden_pets_pkey', '5a8251e62be3', null),
('public.garden_seeds.garden_seeds_pkey', '5a8251e62be3', null),
('public.garden_sprinklers.garden_sprinklers_pkey', '5a8251e62be3', null),
('public.garden_trades.garden_trades_pkey', '5a8251e62be3', null),
('public.gone.gone_pkey', '5a8251e62be3', null),
('public.group_dms.group_dms_pkey', '5a8251e62be3', null),
('public.group_messages.group_messages_pkey', '8d0318a450ba', null),
('public.group_typing.group_typing_pkey', '8d0318a450ba', null),
('public.ips.ips_pkey', '5a8251e62be3', null),
('public.loans.loans_pkey', '5a8251e62be3', null),
('public.login_codes.login_codes_pkey', '5a8251e62be3', null),
('public.orb_days.orb_days_pkey', '5a8251e62be3', null),
('public.push_subs.push_subs_pkey', '5a8251e62be3', null),
('public.redeem_codes.redeem_codes_pkey', '5a8251e62be3', null),
('public.referral_codes.referral_codes_pkey', '5a8251e62be3', null),
('public.rng_codes.rng_codes_pkey', '5a8251e62be3', null),
('public.rng_saves.rng_saves_pkey', '5a8251e62be3', null),
('public.sac_saves.sac_saves_pkey', '5a8251e62be3', null),
('public.server_cards.server_cards_pkey', '5a8251e62be3', null),
('public.server_events.server_events_pkey', '2d813313248b', null),
('public.server_private.server_private_pkey', '2d813313248b', null),
('public.server_webhooks.server_webhooks_pkey', '2d813313248b', null),
('public.servers.servers_pkey', '5a8251e62be3', null),
('public.shop_avatar.shop_avatar_pkey', '5a8251e62be3', null),
('public.shop_badges.shop_badges_pkey', '5a8251e62be3', null),
('public.shop_banners.shop_banners_pkey', '5a8251e62be3', null),
('public.shop_decorations.shop_decorations_pkey', '5a8251e62be3', null),
('public.shop_nameplates.shop_nameplates_pkey', '5a8251e62be3', null),
('public.shop_prices.shop_prices_pkey', '5a8251e62be3', null),
('public.shop_profile_effects.shop_profile_effects_pkey', '5a8251e62be3', null),
('public.shop_profile_frames.shop_profile_frames_pkey', '5a8251e62be3', null),
('public.shop_themes.shop_themes_pkey', '5a8251e62be3', null),
('public.site_gavinperri_doc.site_gavinperri_doc_pkey', '5a8251e62be3', null),
('public.site_gavinperri_history.site_gavinperri_history_pkey', '2383f8316e6c', null),
('public.site_gavinperri_images.site_gavinperri_images_pkey', '5a8251e62be3', null),
('public.stickers.stickers_pkey', '5a8251e62be3', null),
('public.thread_messages.thread_messages_pkey', 'a3020f795d33', null),
('public.thread_typing.thread_typing_pkey', 'a3020f795d33', null),
('public.threads.threads_pkey', '2d813313248b', null),
('public.user_mentions.user_mentions_pkey', '465b3ea8c0d9', null),
('public.user_meta.user_meta_pkey', '465b3ea8c0d9', null),
('public.user_notes.user_notes_pkey', '465b3ea8c0d9', null),
('public.users.users_pkey', '5a8251e62be3', null)) v;
insert into fx.parts (kind, name, print, def) select 'index', * from (values
('fx.jail_texts_pkey', '7c64f92aebba', null::text),
('fx.parts_pkey', '8ace6655a87a', null),
('fx.rng_code_uses_pkey', 'c10b90cb36b0', null),
('fx.routes_pkey', '8167f042d8cc', null),
('fx.routes_tbl_key', '7504363478c5', null),
('public.accounts_pkey', '2bb014244900', null),
('public.ai_chats_pkey', '78753cfc0145', null),
('public.ai_usage_pkey', '8c658f66d8a0', null),
('public.banned_hw_pkey', 'd36be3837841', null),
('public.banned_ips_pkey', '5015c9d12f76', null),
('public.categories_pkey', 'c78600d38468', null),
('public.channel_messages_chan_created_idx', 'daeb5573bfb7', $_$create index if not exists channel_messages_chan_created_idx ON public.channel_messages USING btree (server_id, channel_id, ((data #> '{createdAt}'::text[])) DESC, id DESC)$_$),
('public.channel_messages_pkey', '90dc985477ee', null),
('public.channel_slow_pkey', 'c8da382d2387', null),
('public.channel_typing_pkey', '5b9970860db6', null),
('public.channels_pkey', '9ca47873aa75', null),
('public.chess_games_from_idx', '5710737351cc', $_$create index if not exists chess_games_from_idx ON public.chess_games USING btree (((data #> '{from}'::text[])), ((data #> '{status}'::text[])))$_$),
('public.chess_games_pkey', '2ee843161dd2', null),
('public.chess_games_players_gin_idx', '79058af6e994', $_$create index if not exists chess_games_players_gin_idx ON public.chess_games USING gin (((data #> '{players}'::text[])))$_$),
('public.chess_games_status_idx', 'ccf9568edfdd', $_$create index if not exists chess_games_status_idx ON public.chess_games USING btree (((data #> '{status}'::text[])), ((data #> '{tc}'::text[])))$_$),
('public.config_pkey', 'b3d3fb316d23', null),
('public.custom_emojis_pkey', 'ef9f8de1ead6', null),
('public.devices_pkey', 'ef51b9b7300d', null),
('public.discord_links_pkey', '262a7c855e18', null),
('public.dm_messages_conv_created_idx', '3e359f9e78ba', $_$create index if not exists dm_messages_conv_created_idx ON public.dm_messages USING btree (conv_id, ((data #> '{createdAt}'::text[])) DESC, id DESC)$_$),
('public.dm_messages_pkey', '6d9044475046', null),
('public.dm_typing_pkey', 'ff334e8bf64a', null),
('public.dms_participants_gin_idx', '2fdfe8db107c', $_$create index if not exists dms_participants_gin_idx ON public.dms USING gin (((data #> '{participants}'::text[])))$_$),
('public.dms_pkey', '145ffe0001a3', null),
('public.eggs_pkey', '7ac9a465e6ff', null),
('public.garden_pets_pkey', '62aa59d9ed24', null),
('public.garden_seeds_pkey', 'e1b39555ae6d', null),
('public.garden_sprinklers_pkey', '5bfcd657e8ea', null),
('public.garden_trades_pkey', '49cd4a176905', null),
('public.gone_at', 'cac48b663ef8', 'create index if not exists gone_at ON public.gone USING btree (at)'),
('public.gone_pkey', '107e64bf19ad', null),
('public.group_dms_participants_gin_idx', 'cfb9ac982840', $_$create index if not exists group_dms_participants_gin_idx ON public.group_dms USING gin (((data #> '{participants}'::text[])))$_$),
('public.group_dms_pkey', '930fdb3f5a05', null),
('public.group_messages_conv_created_idx', '9e3162f2fa9c', $_$create index if not exists group_messages_conv_created_idx ON public.group_messages USING btree (conv_id, ((data #> '{createdAt}'::text[])) DESC, id DESC)$_$),
('public.group_messages_pkey', 'a32e6744a082', null),
('public.group_typing_pkey', '6dcf48884848', null),
('public.ips_pkey', 'bedace024527', null),
('public.loans_pkey', '28ca4c040c9c', null),
('public.login_codes_pkey', '055272b98a48', null),
('public.orb_days_pkey', 'c3dd22514055', null),
('public.push_subs_pkey', 'c2f858b4ee52', null),
('public.redeem_codes_pkey', 'ffd7e12dd023', null),
('public.referral_codes_pkey', '862bd862c49d', null),
('public.rng_codes_pkey', '142aaff51719', null),
('public.rng_saves_pkey', 'fc3817c17b4c', null),
('public.sac_saves_pkey', 'b2f675539601', null),
('public.server_cards_pkey', '52b4330db088', null),
('public.server_events_pkey', 'f5e3291146b7', null),
('public.server_private_pkey', '94b249edd08d', null),
('public.server_webhooks_pkey', '94156802650f', null),
('public.servers_members_gin_idx', '35a1bd6ae7dd', $_$create index if not exists servers_members_gin_idx ON public.servers USING gin (((data #> '{members}'::text[])))$_$),
('public.servers_pkey', '8c6ab0f99107', null),
('public.shop_avatar_pkey', 'bcad18afd8ef', null),
('public.shop_badges_pkey', '93ccb7a50c29', null),
('public.shop_banners_pkey', 'c0564798b96f', null),
('public.shop_decorations_pkey', '09a2d587f77e', null),
('public.shop_nameplates_pkey', 'f15557b9675d', null),
('public.shop_prices_pkey', 'f9cf59ea322b', null),
('public.shop_profile_effects_pkey', '13e54351cc9b', null),
('public.shop_profile_frames_pkey', '6e2544e30523', null),
('public.shop_themes_pkey', '24988d30e392', null),
('public.site_gavinperri_doc_pkey', '01866c9cc553', null),
('public.site_gavinperri_history_pkey', 'b33a880a8c8d', null),
('public.site_gavinperri_images_pkey', '8fac01b8130f', null),
('public.stickers_pkey', '599d87c233c5', null),
('public.thread_messages_pkey', 'ff281e20e427', null),
('public.thread_messages_thread_created_idx', '9cd25ea19e71', $_$create index if not exists thread_messages_thread_created_idx ON public.thread_messages USING btree (server_id, thread_id, ((data #> '{createdAt}'::text[])) DESC, id DESC)$_$),
('public.thread_typing_pkey', '2dd87e2a4ac6', null),
('public.threads_pkey', '7c3262705271', null),
('public.user_mentions_pkey', 'aa14a0973835', null),
('public.user_mentions_user_at_idx', '3c188ca430fa', $_$create index if not exists user_mentions_user_at_idx ON public.user_mentions USING btree (user_id, ((data #> '{at}'::text[])) DESC, id DESC)$_$),
('public.user_meta_pkey', 'b9cf3244aced', null),
('public.user_notes_pkey', '66cf9b6eebe6', null),
('public.users_auth_uid', '71ca876017c6', $_$create index if not exists users_auth_uid ON public.users USING btree (((data ->> 'authUid'::text)))$_$),
('public.users_lower_id', 'ea70280bda12', 'create index if not exists users_lower_id ON public.users USING btree (lower(id))'),
('public.users_pkey', '03386ffd3ced', null)) v;
insert into fx.parts (kind, name, print, def) select 'trigger', * from (values
('public.accounts.rules_size', 'ea8efc638359', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.accounts enable trigger rules_size$_$::text),
('public.accounts.stamp', '127b9512f3e6', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.accounts enable trigger stamp'),
('public.ai_chats.rules_size', '61b95349afbb', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.ai_chats FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.ai_chats enable trigger rules_size$_$),
('public.ai_chats.stamp', '6eb68ce711aa', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.ai_chats FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.ai_chats enable trigger stamp'),
('public.ai_usage.rules_size', 'a3a6563fa390', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.ai_usage FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.ai_usage enable trigger rules_size$_$),
('public.ai_usage.stamp', '462eaddffbd9', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.ai_usage FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.ai_usage enable trigger stamp'),
('public.banned_hw.rules', '10751fbc75b1', $_$create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.banned_hw FOR EACH ROW EXECUTE FUNCTION fx.owner_writes('owner'); alter table public.banned_hw enable trigger rules$_$),
('public.banned_hw.rules_size', 'ea10ed6c4e32', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.banned_hw FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.banned_hw enable trigger rules_size$_$),
('public.banned_hw.stamp', 'f649baef4cee', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.banned_hw FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.banned_hw enable trigger stamp'),
('public.banned_ips.rules', '5747a8cadff2', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.banned_ips FOR EACH ROW EXECUTE FUNCTION fx.banned_ips_rules(); alter table public.banned_ips enable trigger rules'),
('public.banned_ips.rules_size', '24d976606cc7', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.banned_ips FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.banned_ips enable trigger rules_size$_$),
('public.banned_ips.stamp', '57dc5589c3ca', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.banned_ips FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.banned_ips enable trigger stamp'),
('public.categories.rules', '1687ec4e8dd5', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION fx.categories_rules(); alter table public.categories enable trigger rules'),
('public.categories.rules_size', '44b946300937', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.categories enable trigger rules_size$_$),
('public.categories.stamp', '2ecb2267d24c', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.categories enable trigger stamp'),
('public.categories.told', 'fefe8804f3e8', 'create or replace trigger told AFTER DELETE ON public.categories FOR EACH ROW WHEN ((pg_trigger_depth() = 0)) EXECUTE FUNCTION fx.channel_view_changed(); alter table public.categories enable trigger told'),
('public.channel_messages.created', '39801eb4bbcf', 'drop trigger if exists created on public.channel_messages; CREATE CONSTRAINT TRIGGER created AFTER INSERT ON public.channel_messages DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fx.ch_msg_created(); alter table public.channel_messages enable trigger created'),
('public.channel_messages.rules', '4e955e7f588b', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.ch_msgs_rules(); alter table public.channel_messages enable trigger rules'),
('public.channel_messages.rules_db', '863bca41d948', 'create or replace trigger rules_db BEFORE INSERT OR DELETE OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_more(); alter table public.channel_messages enable trigger rules_db'),
('public.channel_messages.rules_dc', 'd441057e5e05', 'create or replace trigger rules_dc BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_server_fields(); alter table public.channel_messages enable trigger rules_dc'),
('public.channel_messages.rules_fwd', '886f73bbd63c', 'create or replace trigger rules_fwd BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_forward(); alter table public.channel_messages enable trigger rules_fwd'),
('public.channel_messages.rules_jail', '6461d684232c', 'create or replace trigger rules_jail BEFORE INSERT ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_jail(); alter table public.channel_messages enable trigger rules_jail'),
('public.channel_messages.rules_more', '4308927d72c3', 'create or replace trigger rules_more BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_guard(); alter table public.channel_messages enable trigger rules_more'),
('public.channel_messages.rules_size', '389339ad6b5c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.size_rules('400000'); alter table public.channel_messages enable trigger rules_size$_$),
('public.channel_messages.stamp', 'b0d76219e4e9', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.channel_messages enable trigger stamp'),
('public.channel_messages.words', '1aa0dc6d2552', 'create or replace trigger words BEFORE INSERT OR UPDATE ON public.channel_messages FOR EACH ROW EXECUTE FUNCTION fx.words_rules(); alter table public.channel_messages enable trigger words'),
('public.channel_slow.rules', 'd9af0486714a', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.channel_slow FOR EACH ROW EXECUTE FUNCTION fx.slow_rules(); alter table public.channel_slow enable trigger rules'),
('public.channel_slow.rules_size', '2994f6d740dd', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.channel_slow FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.channel_slow enable trigger rules_size$_$),
('public.channel_slow.stamp', '395a9280cdee', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.channel_slow FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.channel_slow enable trigger stamp'),
('public.channel_typing.rules', 'ff877e630c61', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.channel_typing FOR EACH ROW EXECUTE FUNCTION fx.typing_rules(); alter table public.channel_typing enable trigger rules'),
('public.channel_typing.rules_size', 'f2b4c7ac4439', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.channel_typing FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.channel_typing enable trigger rules_size$_$),
('public.channel_typing.stamp', 'dca2d9054abd', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.channel_typing FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.channel_typing enable trigger stamp'),
('public.channels.gone', '12a8c0161622', 'create or replace trigger gone AFTER DELETE ON public.channels FOR EACH ROW EXECUTE FUNCTION fx.channel_gone(); alter table public.channels enable trigger gone'),
('public.channels.rules', 'c51090dc5c14', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION fx.channels_rules(); alter table public.channels enable trigger rules'),
('public.channels.rules_db', '3ac0e900c7f9', 'create or replace trigger rules_db BEFORE DELETE OR UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION fx.channels_more(); alter table public.channels enable trigger rules_db'),
('public.channels.rules_size', '06fc4c5d4043', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.channels enable trigger rules_size$_$),
('public.channels.stamp', '54a8aa329d2b', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.channels enable trigger stamp'),
('public.channels.tell', 'd66b80c76468', $_$create or replace trigger tell AFTER UPDATE ON public.channels FOR EACH ROW WHEN ((((old.data -> 'overwrites'::text) IS DISTINCT FROM (new.data -> 'overwrites'::text)) OR ((old.data -> 'visibleToRoles'::text) IS DISTINCT FROM (new.data -> 'visibleToRoles'::text)))) EXECUTE FUNCTION fx.channel_view_changed(); alter table public.channels enable trigger tell$_$),
('public.channels.told', 'e8e0d02eaa40', 'create or replace trigger told AFTER DELETE ON public.channels FOR EACH ROW WHEN ((pg_trigger_depth() = 0)) EXECUTE FUNCTION fx.channel_view_changed(); alter table public.channels enable trigger told'),
('public.chess_games.rules_size', '9ff8e1118b08', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.chess_games FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.chess_games enable trigger rules_size$_$),
('public.chess_games.stamp', '3678d110ac53', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.chess_games FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.chess_games enable trigger stamp'),
('public.config.forget_owned_music', 'c55fce235336', $_$create or replace trigger forget_owned_music AFTER DELETE OR UPDATE ON public.config FOR EACH ROW WHEN ((old.id = 'customMusic'::text)) EXECUTE FUNCTION fx.shop_item_gone('ownedMusic', 'equippedMusic'); alter table public.config enable trigger forget_owned_music$_$),
('public.config.forget_owned_pings', '6592c76892de', $_$create or replace trigger forget_owned_pings AFTER DELETE OR UPDATE ON public.config FOR EACH ROW WHEN ((old.id = 'customPings'::text)) EXECUTE FUNCTION fx.shop_item_gone('ownedPings', 'equippedPing'); alter table public.config enable trigger forget_owned_pings$_$),
('public.config.rules', '4ec9ab3e5be1', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.config FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.config enable trigger rules'),
('public.config.rules_shop', '482aaed298d4', 'create or replace trigger rules_shop BEFORE INSERT OR DELETE OR UPDATE ON public.config FOR EACH ROW EXECUTE FUNCTION fx.built_in_rules(); alter table public.config enable trigger rules_shop'),
('public.config.rules_size', 'ed60c7eba6bb', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.config FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.config enable trigger rules_size$_$),
('public.config.stamp', '9f74ab5e0af2', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.config FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.config enable trigger stamp'),
('public.custom_emojis.rules', '3278f2dc65b0', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.custom_emojis FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.custom_emojis enable trigger rules'),
('public.custom_emojis.rules_size', 'ac620013738c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.custom_emojis FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.custom_emojis enable trigger rules_size$_$),
('public.custom_emojis.stamp', '57d75f65dc9c', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.custom_emojis FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.custom_emojis enable trigger stamp'),
('public.devices.rules', '741fba85aefb', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION fx.devices_rules(); alter table public.devices enable trigger rules'),
('public.devices.rules_size', 'dfa35f500f4f', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.devices enable trigger rules_size$_$),
('public.devices.stamp', '0ef9457e91ec', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.devices enable trigger stamp'),
('public.discord_links.rules', '8e39b96fdffb', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.discord_links FOR EACH ROW EXECUTE FUNCTION fx.discord_links_rules(); alter table public.discord_links enable trigger rules'),
('public.discord_links.rules_size', '7e9d6d47495b', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.discord_links FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.discord_links enable trigger rules_size$_$),
('public.discord_links.stamp', 'd1a8e1412a31', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.discord_links FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.discord_links enable trigger stamp'),
('public.dm_messages.rules', '79a899daa119', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.conv_msgs_rules(); alter table public.dm_messages enable trigger rules'),
('public.dm_messages.rules_db', '50ccc7945cc4', 'create or replace trigger rules_db BEFORE INSERT OR DELETE OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_more(); alter table public.dm_messages enable trigger rules_db'),
('public.dm_messages.rules_fwd', 'f5ec6297693c', 'create or replace trigger rules_fwd BEFORE INSERT OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_forward(); alter table public.dm_messages enable trigger rules_fwd'),
('public.dm_messages.rules_jail', '004510fd9f36', 'create or replace trigger rules_jail BEFORE INSERT ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_jail(); alter table public.dm_messages enable trigger rules_jail'),
('public.dm_messages.rules_more', '0bb399a712dc', 'create or replace trigger rules_more BEFORE INSERT OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_guard(); alter table public.dm_messages enable trigger rules_more'),
('public.dm_messages.rules_size', 'f31086c72dd9', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.size_rules('400000'); alter table public.dm_messages enable trigger rules_size$_$),
('public.dm_messages.stamp', '033345211fb8', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.dm_messages enable trigger stamp'),
('public.dm_messages.words', '8e2cb0258fac', 'create or replace trigger words BEFORE INSERT OR UPDATE ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION fx.words_rules(); alter table public.dm_messages enable trigger words'),
('public.dm_typing.rules', 'a8f54e8bf4de', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.dm_typing FOR EACH ROW EXECUTE FUNCTION fx.typing_rules(); alter table public.dm_typing enable trigger rules'),
('public.dm_typing.rules_size', 'edc1faf579a2', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.dm_typing FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.dm_typing enable trigger rules_size$_$),
('public.dm_typing.stamp', '790c75779ab6', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.dm_typing FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.dm_typing enable trigger stamp'),
('public.dms.gone', 'e2176a8c90e7', 'create or replace trigger gone AFTER DELETE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.conv_gone(); alter table public.dms enable trigger gone'),
('public.dms.rules', '1accf8821ecf', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.convs_rules(); alter table public.dms enable trigger rules'),
('public.dms.rules_db', 'b53824d61478', 'create or replace trigger rules_db BEFORE INSERT OR UPDATE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.convs_more(); alter table public.dms enable trigger rules_db'),
('public.dms.rules_size', '417ad7516cf2', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.dms enable trigger rules_size$_$),
('public.dms.stamp', 'acb5b8093c09', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.dms enable trigger stamp'),
('public.dms.told', '4c6da7206551', 'create or replace trigger told AFTER DELETE ON public.dms FOR EACH ROW EXECUTE FUNCTION fx.tell_removed(); alter table public.dms enable trigger told'),
('public.eggs.rules_size', '201bce076bbd', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.eggs FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.eggs enable trigger rules_size$_$),
('public.eggs.stamp', 'fd3291ed876e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.eggs FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.eggs enable trigger stamp'),
('public.garden_pets.rules', '49fb761caa25', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.garden_pets FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.garden_pets enable trigger rules'),
('public.garden_pets.rules_db', '311e3bcd721d', 'create or replace trigger rules_db BEFORE INSERT ON public.garden_pets FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.garden_pets enable trigger rules_db'),
('public.garden_pets.rules_size', '26632903d671', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.garden_pets FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.garden_pets enable trigger rules_size$_$),
('public.garden_pets.stamp', '9c9b1a12b85e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.garden_pets FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.garden_pets enable trigger stamp'),
('public.garden_seeds.rules', '538ed34c19a4', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.garden_seeds FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.garden_seeds enable trigger rules'),
('public.garden_seeds.rules_db', 'dd6a528ca865', 'create or replace trigger rules_db BEFORE INSERT ON public.garden_seeds FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.garden_seeds enable trigger rules_db'),
('public.garden_seeds.rules_size', '00823c981268', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.garden_seeds FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.garden_seeds enable trigger rules_size$_$),
('public.garden_seeds.stamp', 'a2416493d5d1', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.garden_seeds FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.garden_seeds enable trigger stamp'),
('public.garden_sprinklers.rules', 'e9dd00900d1b', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.garden_sprinklers FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.garden_sprinklers enable trigger rules'),
('public.garden_sprinklers.rules_db', '4d618390fe5e', 'create or replace trigger rules_db BEFORE INSERT ON public.garden_sprinklers FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.garden_sprinklers enable trigger rules_db'),
('public.garden_sprinklers.rules_size', '53c79632e4ae', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.garden_sprinklers FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.garden_sprinklers enable trigger rules_size$_$),
('public.garden_sprinklers.stamp', 'ebafd9996732', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.garden_sprinklers FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.garden_sprinklers enable trigger stamp'),
('public.garden_trades.rules_size', '0d8794391cb1', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.garden_trades FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.garden_trades enable trigger rules_size$_$),
('public.garden_trades.stamp', '44afd0116f6f', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.garden_trades FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.garden_trades enable trigger stamp'),
('public.group_dms.gone', '90ac6927a2c4', 'create or replace trigger gone AFTER DELETE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.conv_gone(); alter table public.group_dms enable trigger gone'),
('public.group_dms.rules', '7d67426cde3f', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.convs_rules(); alter table public.group_dms enable trigger rules'),
('public.group_dms.rules_db', '3d338d274aff', 'create or replace trigger rules_db BEFORE INSERT OR UPDATE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.convs_more(); alter table public.group_dms enable trigger rules_db'),
('public.group_dms.rules_size', '44dab6f98f9d', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.group_dms enable trigger rules_size$_$),
('public.group_dms.stamp', 'dc676c41c60a', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.group_dms enable trigger stamp'),
('public.group_dms.tell', 'd26ee95c30ae', $_$create or replace trigger tell AFTER UPDATE ON public.group_dms FOR EACH ROW WHEN (((old.data -> 'participants'::text) IS DISTINCT FROM (new.data -> 'participants'::text))) EXECUTE FUNCTION fx.tell_removed(); alter table public.group_dms enable trigger tell$_$),
('public.group_dms.told', '85346df3d8dd', 'create or replace trigger told AFTER DELETE ON public.group_dms FOR EACH ROW EXECUTE FUNCTION fx.tell_removed(); alter table public.group_dms enable trigger told'),
('public.group_messages.rules', 'c048b2863485', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.conv_msgs_rules(); alter table public.group_messages enable trigger rules'),
('public.group_messages.rules_db', 'e7d896909cce', 'create or replace trigger rules_db BEFORE INSERT OR DELETE OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_more(); alter table public.group_messages enable trigger rules_db'),
('public.group_messages.rules_fwd', '5b20353a67d9', 'create or replace trigger rules_fwd BEFORE INSERT OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_forward(); alter table public.group_messages enable trigger rules_fwd'),
('public.group_messages.rules_jail', '9100bdde9cbe', 'create or replace trigger rules_jail BEFORE INSERT ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_jail(); alter table public.group_messages enable trigger rules_jail'),
('public.group_messages.rules_more', '2743dc5fd904', 'create or replace trigger rules_more BEFORE INSERT OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_guard(); alter table public.group_messages enable trigger rules_more'),
('public.group_messages.rules_size', '34a832be2437', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.size_rules('400000'); alter table public.group_messages enable trigger rules_size$_$),
('public.group_messages.stamp', '5533926c225d', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.group_messages enable trigger stamp'),
('public.group_messages.words', '7c39f23011b0', 'create or replace trigger words BEFORE INSERT OR UPDATE ON public.group_messages FOR EACH ROW EXECUTE FUNCTION fx.words_rules(); alter table public.group_messages enable trigger words'),
('public.group_typing.rules', '6118061adea5', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.group_typing FOR EACH ROW EXECUTE FUNCTION fx.typing_rules(); alter table public.group_typing enable trigger rules'),
('public.group_typing.rules_size', '2ae100bc21ed', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.group_typing FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.group_typing enable trigger rules_size$_$),
('public.group_typing.stamp', '9bb7da024d67', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.group_typing FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.group_typing enable trigger stamp'),
('public.ips.rules_size', '1f236408002c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.ips FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.ips enable trigger rules_size$_$),
('public.ips.stamp', '17254c5cc7be', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.ips FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.ips enable trigger stamp'),
('public.loans.rules_size', '6d226f47403a', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.loans FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.loans enable trigger rules_size$_$),
('public.loans.stamp', '24e8209e6da9', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.loans FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.loans enable trigger stamp'),
('public.login_codes.rules', 'c5efb75fc64a', $_$create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.login_codes FOR EACH ROW EXECUTE FUNCTION fx.owner_writes('owner-delete'); alter table public.login_codes enable trigger rules$_$),
('public.login_codes.rules_size', '4af2cab3adee', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.login_codes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.login_codes enable trigger rules_size$_$),
('public.login_codes.stamp', '4a15bff14b40', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.login_codes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.login_codes enable trigger stamp'),
('public.orb_days.rules_size', 'eff70c8d1291', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.orb_days FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.orb_days enable trigger rules_size$_$),
('public.orb_days.stamp', '4664a6857e98', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.orb_days FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.orb_days enable trigger stamp'),
('public.push_subs.rules', 'ec7f1ac864db', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.push_subs FOR EACH ROW EXECUTE FUNCTION fx.push_rules(); alter table public.push_subs enable trigger rules'),
('public.push_subs.rules_size', 'ca86097b0ff9', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.push_subs FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.push_subs enable trigger rules_size$_$),
('public.push_subs.stamp', '12725e4a01dd', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.push_subs FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.push_subs enable trigger stamp'),
('public.redeem_codes.created', 'ccb6e48742e2', 'drop trigger if exists created on public.redeem_codes; CREATE CONSTRAINT TRIGGER created AFTER INSERT ON public.redeem_codes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fx.code_created(); alter table public.redeem_codes enable trigger created'),
('public.redeem_codes.rules', 'bf873932def9', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.redeem_codes FOR EACH ROW EXECUTE FUNCTION fx.codes_rules(); alter table public.redeem_codes enable trigger rules'),
('public.redeem_codes.rules_size', '3ae136804ca3', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.redeem_codes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.redeem_codes enable trigger rules_size$_$),
('public.redeem_codes.stamp', '0e6e37e4bb97', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.redeem_codes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.redeem_codes enable trigger stamp'),
('public.referral_codes.rules_size', '128e26ab451c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.referral_codes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.referral_codes enable trigger rules_size$_$),
('public.referral_codes.stamp', 'eef5b30a9d7e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.referral_codes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.referral_codes enable trigger stamp'),
('public.rng_codes.gone', '4de217a4793a', 'create or replace trigger gone AFTER DELETE ON public.rng_codes FOR EACH ROW EXECUTE FUNCTION fx.rng_code_gone(); alter table public.rng_codes enable trigger gone'),
('public.rng_codes.rules', '6702414e3334', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.rng_codes FOR EACH ROW EXECUTE FUNCTION fx.rng_codes_rules(); alter table public.rng_codes enable trigger rules'),
('public.rng_codes.rules_db', 'e4270d20ae7e', 'create or replace trigger rules_db BEFORE UPDATE ON public.rng_codes FOR EACH ROW EXECUTE FUNCTION fx.rng_codes_more(); alter table public.rng_codes enable trigger rules_db'),
('public.rng_codes.rules_size', '5a9bce4d3c4c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.rng_codes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.rng_codes enable trigger rules_size$_$),
('public.rng_codes.stamp', '4bd422d910ad', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.rng_codes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.rng_codes enable trigger stamp'),
('public.rng_saves.rules', '5e0cae3d2460', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.rng_saves FOR EACH ROW EXECUTE FUNCTION fx.game_saves_rules(); alter table public.rng_saves enable trigger rules'),
('public.rng_saves.rules_size', 'fa22838a3193', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.rng_saves FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.rng_saves enable trigger rules_size$_$),
('public.rng_saves.stamp', '3d27d34bb041', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.rng_saves FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.rng_saves enable trigger stamp'),
('public.sac_saves.rules', '1d7a540fb1c8', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.sac_saves FOR EACH ROW EXECUTE FUNCTION fx.game_saves_rules(); alter table public.sac_saves enable trigger rules'),
('public.sac_saves.rules_size', '1cb1b7824b40', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.sac_saves FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.sac_saves enable trigger rules_size$_$),
('public.sac_saves.stamp', '13e14647f277', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.sac_saves FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.sac_saves enable trigger stamp'),
('public.server_cards.rules', '8a58047c980b', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.server_cards FOR EACH ROW EXECUTE FUNCTION fx.cards_rules(); alter table public.server_cards enable trigger rules'),
('public.server_cards.rules_size', '6510dd49ce4f', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.server_cards FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.server_cards enable trigger rules_size$_$),
('public.server_cards.stamp', '66e2cc673afd', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.server_cards FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.server_cards enable trigger stamp'),
('public.server_events.rules', 'b19dfd00bf11', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.server_events FOR EACH ROW EXECUTE FUNCTION fx.events_rules(); alter table public.server_events enable trigger rules'),
('public.server_events.rules_size', 'f077796ec839', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.server_events FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.server_events enable trigger rules_size$_$),
('public.server_events.stamp', '484fc867bda4', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.server_events FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.server_events enable trigger stamp'),
('public.server_events.told', 'a914764326e2', 'create or replace trigger told AFTER DELETE ON public.server_events FOR EACH ROW WHEN ((pg_trigger_depth() = 0)) EXECUTE FUNCTION fx.channel_view_changed(); alter table public.server_events enable trigger told'),
('public.server_private.rules', '63150966325c', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.server_private FOR EACH ROW EXECUTE FUNCTION fx.private_rules(); alter table public.server_private enable trigger rules'),
('public.server_private.stamp', 'e977033a1993', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.server_private FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.server_private enable trigger stamp'),
('public.server_webhooks.rules', '976dd5764c5c', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.server_webhooks FOR EACH ROW EXECUTE FUNCTION fx.webhooks_rules(); alter table public.server_webhooks enable trigger rules'),
('public.server_webhooks.rules_size', '11f227a5b978', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.server_webhooks FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.server_webhooks enable trigger rules_size$_$),
('public.server_webhooks.stamp', 'e4e857aef35e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.server_webhooks FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.server_webhooks enable trigger stamp'),
('public.servers.gone', 'a4010420d059', 'create or replace trigger gone AFTER DELETE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.server_gone(); alter table public.servers enable trigger gone'),
('public.servers.rules', '8e0e343cb4c1', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.servers_rules(); alter table public.servers enable trigger rules'),
('public.servers.rules_db', '50ac39bb166b', 'create or replace trigger rules_db BEFORE UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.servers_more(); alter table public.servers enable trigger rules_db'),
('public.servers.rules_left', '2f5d1f356e63', 'create or replace trigger rules_left BEFORE UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.forget_left_members(); alter table public.servers enable trigger rules_left'),
('public.servers.rules_order', '35fab94072a5', 'create or replace trigger rules_order BEFORE UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.servers_order(); alter table public.servers enable trigger rules_order'),
('public.servers.rules_private', '253ce54ccb4a', 'create or replace trigger rules_private BEFORE INSERT OR UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.servers_private(); alter table public.servers enable trigger rules_private'),
('public.servers.rules_size', 'f5dd30b3b1ef', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.servers enable trigger rules_size$_$),
('public.servers.stamp', '3b0b8f3aa49c', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.servers enable trigger stamp'),
('public.servers.tell', 'f692b4d340e9', $_$create or replace trigger tell AFTER UPDATE ON public.servers FOR EACH ROW WHEN (((old.data -> 'members'::text) IS DISTINCT FROM (new.data -> 'members'::text))) EXECUTE FUNCTION fx.tell_removed(); alter table public.servers enable trigger tell$_$),
('public.servers.told', '4e7a9b618029', 'create or replace trigger told AFTER DELETE ON public.servers FOR EACH ROW EXECUTE FUNCTION fx.tell_removed(); alter table public.servers enable trigger told'),
('public.shop_avatar.forget_owned', '74e67cc38cef', 'create or replace trigger forget_owned AFTER DELETE ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.avatar_item_gone(); alter table public.shop_avatar enable trigger forget_owned'),
('public.shop_avatar.rules', '2f65622e7a91', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_avatar enable trigger rules'),
('public.shop_avatar.rules_db', 'f710cf2d30c5', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_avatar enable trigger rules_db'),
('public.shop_avatar.rules_item', '688956c47319', 'create or replace trigger rules_item BEFORE INSERT OR UPDATE ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.avatar_item_rules(); alter table public.shop_avatar enable trigger rules_item'),
('public.shop_avatar.rules_size', '96968871afa1', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_avatar enable trigger rules_size$_$),
('public.shop_avatar.stamp', '0ea4f067350e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_avatar FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_avatar enable trigger stamp'),
('public.shop_badges.rules', '3c377ee55810', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_badges FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_badges enable trigger rules'),
('public.shop_badges.rules_db', '9d9a166ac66e', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_badges FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_badges enable trigger rules_db'),
('public.shop_badges.rules_size', '23c25e0ded67', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_badges FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_badges enable trigger rules_size$_$),
('public.shop_badges.stamp', 'c7c05477db47', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_badges FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_badges enable trigger stamp'),
('public.shop_banners.forget_owned', 'dc338c4c1a13', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_banners FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedBanners', 'equippedBanner'); alter table public.shop_banners enable trigger forget_owned$_$),
('public.shop_banners.rules', 'edbf6339b198', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_banners FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_banners enable trigger rules'),
('public.shop_banners.rules_db', '088908fe5f4e', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_banners FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_banners enable trigger rules_db'),
('public.shop_banners.rules_size', '7a418b388ef5', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_banners FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_banners enable trigger rules_size$_$),
('public.shop_banners.stamp', '15cbd6061729', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_banners FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_banners enable trigger stamp'),
('public.shop_decorations.forget_owned', 'e8eb3729389c', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_decorations FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedDecorations', 'equippedDecoration,equippedMask'); alter table public.shop_decorations enable trigger forget_owned$_$),
('public.shop_decorations.rules', '1920fcb27623', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_decorations FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_decorations enable trigger rules'),
('public.shop_decorations.rules_db', 'aadd95394a21', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_decorations FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_decorations enable trigger rules_db'),
('public.shop_decorations.rules_size', '6f93d880289c', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_decorations FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_decorations enable trigger rules_size$_$),
('public.shop_decorations.stamp', '6915d9462923', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_decorations FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_decorations enable trigger stamp'),
('public.shop_nameplates.forget_owned', 'd7a8ce8784d5', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_nameplates FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedNameplates', 'equippedNameplate'); alter table public.shop_nameplates enable trigger forget_owned$_$),
('public.shop_nameplates.rules', 'c9c3a9cd3558', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_nameplates FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_nameplates enable trigger rules'),
('public.shop_nameplates.rules_db', 'ccdb2594e3bb', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_nameplates FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_nameplates enable trigger rules_db'),
('public.shop_nameplates.rules_size', '0e74ebe2107e', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_nameplates FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_nameplates enable trigger rules_size$_$),
('public.shop_nameplates.stamp', 'fdb210f0d9bb', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_nameplates FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_nameplates enable trigger stamp'),
('public.shop_prices.rules', '81958bddf92d', $_$create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_prices FOR EACH ROW EXECUTE FUNCTION fx.owner_writes('owner-level'); alter table public.shop_prices enable trigger rules$_$),
('public.shop_prices.rules_size', 'e56ad5bddde0', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_prices FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_prices enable trigger rules_size$_$),
('public.shop_prices.stamp', 'a2b343a46a1d', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_prices FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_prices enable trigger stamp'),
('public.shop_profile_effects.forget_owned', '7447cb3b0177', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_profile_effects FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedProfileEffects', 'equippedProfileEffect'); alter table public.shop_profile_effects enable trigger forget_owned$_$),
('public.shop_profile_effects.rules', 'b5959003f8b4', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_profile_effects FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_profile_effects enable trigger rules'),
('public.shop_profile_effects.rules_db', 'f92bf990f6b5', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_profile_effects FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_profile_effects enable trigger rules_db'),
('public.shop_profile_effects.rules_size', 'eec4fd4b7be9', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_profile_effects FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_profile_effects enable trigger rules_size$_$),
('public.shop_profile_effects.stamp', '19b5c042dc97', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_profile_effects FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_profile_effects enable trigger stamp'),
('public.shop_profile_frames.forget_owned', 'b1ea51b16688', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_profile_frames FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedProfileFrames', 'equippedProfileFrame'); alter table public.shop_profile_frames enable trigger forget_owned$_$),
('public.shop_profile_frames.rules', '7e4b7040fcc4', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_profile_frames FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_profile_frames enable trigger rules'),
('public.shop_profile_frames.rules_db', 'ae5d3b621063', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_profile_frames FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_profile_frames enable trigger rules_db'),
('public.shop_profile_frames.rules_size', '86d0eabe01f2', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_profile_frames FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_profile_frames enable trigger rules_size$_$),
('public.shop_profile_frames.stamp', '02d97d707990', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_profile_frames FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_profile_frames enable trigger stamp'),
('public.shop_themes.forget_owned', '2164f68b88bd', $_$create or replace trigger forget_owned AFTER DELETE ON public.shop_themes FOR EACH ROW EXECUTE FUNCTION fx.shop_item_gone('ownedThemes', 'equippedTheme'); alter table public.shop_themes enable trigger forget_owned$_$),
('public.shop_themes.rules', '9c42cf7ed254', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.shop_themes FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.shop_themes enable trigger rules'),
('public.shop_themes.rules_db', '18cef56c9baa', 'create or replace trigger rules_db BEFORE INSERT ON public.shop_themes FOR EACH ROW EXECUTE FUNCTION fx.made_id_rules(); alter table public.shop_themes enable trigger rules_db'),
('public.shop_themes.rules_size', 'feec52685772', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.shop_themes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.shop_themes enable trigger rules_size$_$),
('public.shop_themes.stamp', 'cab59e457344', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.shop_themes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.shop_themes enable trigger stamp'),
('public.site_gavinperri_doc.filed', '552521716c24', 'drop trigger if exists filed on public.site_gavinperri_doc; CREATE CONSTRAINT TRIGGER filed AFTER INSERT OR UPDATE ON public.site_gavinperri_doc DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fx.gp_doc_filed(); alter table public.site_gavinperri_doc enable trigger filed'),
('public.site_gavinperri_doc.rules', 'dc9a84b694a3', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.site_gavinperri_doc FOR EACH ROW EXECUTE FUNCTION fx.gp_doc_rules(); alter table public.site_gavinperri_doc enable trigger rules'),
('public.site_gavinperri_doc.rules_size', 'b88dfe66d761', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.site_gavinperri_doc FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.site_gavinperri_doc enable trigger rules_size$_$),
('public.site_gavinperri_doc.stamp', '5712a570e50e', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.site_gavinperri_doc FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.site_gavinperri_doc enable trigger stamp'),
('public.site_gavinperri_history.filed', '5e71452c732c', 'drop trigger if exists filed on public.site_gavinperri_history; CREATE CONSTRAINT TRIGGER filed AFTER INSERT ON public.site_gavinperri_history DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fx.gp_history_filed(); alter table public.site_gavinperri_history enable trigger filed'),
('public.site_gavinperri_history.rules', '6bd8d3ed2ed5', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.site_gavinperri_history FOR EACH ROW EXECUTE FUNCTION fx.gp_history_rules(); alter table public.site_gavinperri_history enable trigger rules'),
('public.site_gavinperri_history.rules_size', '74fe588e04d9', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.site_gavinperri_history FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.site_gavinperri_history enable trigger rules_size$_$),
('public.site_gavinperri_history.stamp', '2bd2e6d92db0', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.site_gavinperri_history FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.site_gavinperri_history enable trigger stamp'),
('public.site_gavinperri_images.rules', '17b69109890d', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.site_gavinperri_images FOR EACH ROW EXECUTE FUNCTION fx.gp_images_rules(); alter table public.site_gavinperri_images enable trigger rules'),
('public.site_gavinperri_images.rules_size', '639517f41eff', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.site_gavinperri_images FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.site_gavinperri_images enable trigger rules_size$_$),
('public.site_gavinperri_images.stamp', '89ae00df2f8f', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.site_gavinperri_images FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.site_gavinperri_images enable trigger stamp'),
('public.stickers.rules', '94be75e87d5a', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.stickers FOR EACH ROW EXECUTE FUNCTION fx.published_rules(); alter table public.stickers enable trigger rules'),
('public.stickers.rules_size', '305b62433cf4', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.stickers FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.stickers enable trigger rules_size$_$),
('public.stickers.stamp', 'bbf50d05170b', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.stickers FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.stickers enable trigger stamp'),
('public.thread_messages.rules', 'e81b08e993f1', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.th_msgs_rules(); alter table public.thread_messages enable trigger rules'),
('public.thread_messages.rules_db', 'd1a9f64c0c1c', 'create or replace trigger rules_db BEFORE INSERT OR DELETE OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_more(); alter table public.thread_messages enable trigger rules_db'),
('public.thread_messages.rules_fwd', 'b0d5d7bfdfd0', 'create or replace trigger rules_fwd BEFORE INSERT OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_forward(); alter table public.thread_messages enable trigger rules_fwd'),
('public.thread_messages.rules_jail', '6fd6a23b6059', 'create or replace trigger rules_jail BEFORE INSERT ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_jail(); alter table public.thread_messages enable trigger rules_jail'),
('public.thread_messages.rules_more', 'aeb107a3585f', 'create or replace trigger rules_more BEFORE INSERT OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.msg_guard(); alter table public.thread_messages enable trigger rules_more'),
('public.thread_messages.rules_size', 'af681832b177', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.size_rules('400000'); alter table public.thread_messages enable trigger rules_size$_$),
('public.thread_messages.stamp', '980d62693ac4', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.thread_messages enable trigger stamp'),
('public.thread_messages.words', '81b16f0a1e72', 'create or replace trigger words BEFORE INSERT OR UPDATE ON public.thread_messages FOR EACH ROW EXECUTE FUNCTION fx.words_rules(); alter table public.thread_messages enable trigger words'),
('public.thread_typing.rules', '3082c8eb7d3e', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.thread_typing FOR EACH ROW EXECUTE FUNCTION fx.typing_rules(); alter table public.thread_typing enable trigger rules'),
('public.thread_typing.rules_size', '484e90d0a53b', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.thread_typing FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.thread_typing enable trigger rules_size$_$),
('public.thread_typing.stamp', '477c60e09c6b', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.thread_typing FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.thread_typing enable trigger stamp'),
('public.threads.gone', '4d13d505038a', 'create or replace trigger gone AFTER DELETE ON public.threads FOR EACH ROW EXECUTE FUNCTION fx.thread_gone(); alter table public.threads enable trigger gone'),
('public.threads.rules', '966226894808', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.threads FOR EACH ROW EXECUTE FUNCTION fx.threads_rules(); alter table public.threads enable trigger rules'),
('public.threads.rules_db', '03434a45ed02', 'create or replace trigger rules_db BEFORE INSERT OR UPDATE ON public.threads FOR EACH ROW EXECUTE FUNCTION fx.threads_more(); alter table public.threads enable trigger rules_db'),
('public.threads.rules_size', 'be4845b12f95', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.threads FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.threads enable trigger rules_size$_$),
('public.threads.stamp', 'c9df56b00562', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.threads FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.threads enable trigger stamp'),
('public.threads.told', 'f7c398a3b99a', 'create or replace trigger told AFTER DELETE ON public.threads FOR EACH ROW WHEN ((pg_trigger_depth() = 0)) EXECUTE FUNCTION fx.channel_view_changed(); alter table public.threads enable trigger told'),
('public.user_mentions.rules', '41b0dd0fba0c', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.user_mentions FOR EACH ROW EXECUTE FUNCTION fx.mentions_rules(); alter table public.user_mentions enable trigger rules'),
('public.user_mentions.rules_db', '9fd90c7e1739', 'create or replace trigger rules_db BEFORE INSERT ON public.user_mentions FOR EACH ROW EXECUTE FUNCTION fx.mentions_more(); alter table public.user_mentions enable trigger rules_db'),
('public.user_mentions.rules_size', '12c762313fa4', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.user_mentions FOR EACH ROW EXECUTE FUNCTION fx.size_rules('10000'); alter table public.user_mentions enable trigger rules_size$_$),
('public.user_mentions.stamp', '3d3342a1b779', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.user_mentions FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.user_mentions enable trigger stamp'),
('public.user_meta.rules_size', '74f647e691a2', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.user_meta FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.user_meta enable trigger rules_size$_$),
('public.user_meta.stamp', 'b6f492b0ada7', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.user_meta FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.user_meta enable trigger stamp'),
('public.user_notes.rules_size', '25be3fc0b6ae', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.user_notes FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.user_notes enable trigger rules_size$_$),
('public.user_notes.stamp', '3e06a8ca6fe2', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.user_notes FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.user_notes enable trigger stamp'),
('public.users.gone', '07126926b533', 'create or replace trigger gone AFTER DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION fx.user_gone(); alter table public.users enable trigger gone'),
('public.users.rules', '049c800fc577', 'create or replace trigger rules BEFORE INSERT OR DELETE OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION fx.users_rules(); alter table public.users enable trigger rules'),
('public.users.rules_db', '1d7408673ee6', 'create or replace trigger rules_db BEFORE INSERT OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION fx.users_more(); alter table public.users enable trigger rules_db'),
('public.users.rules_size', '5808f4657638', $_$create or replace trigger rules_size BEFORE INSERT OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION fx.size_rules('1500000'); alter table public.users enable trigger rules_size$_$),
('public.users.stamp', '0811a15493f4', 'create or replace trigger stamp BEFORE INSERT OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION fx.stamp(); alter table public.users enable trigger stamp'),
('public.users.tidy', 'f528dabfb2d7', 'create or replace trigger tidy BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION fx.user_new(); alter table public.users enable trigger tidy')) v;
insert into fx.parts (kind, name, print, def) select 'rule', * from (values
('public.accounts.accounts_create', '10c28f3286fe', $_$drop policy if exists accounts_create on public.accounts; create policy accounts_create on public.accounts as permissive for insert to authenticated with check (((id = fx.sub()) AND (( SELECT array_agg(k.k) AS array_agg
   FROM jsonb_object_keys(accounts.data) k(k)) <@ ARRAY['username'::text, 'at'::text]) AND (jsonb_typeof((data -> 'username'::text)) = 'string'::text) AND ((fx.user_data((data ->> 'username'::text)) ->> 'authUid'::text) = fx.sub())))$_$::text),
('public.accounts.accounts_read', 'b319d8ae5bfb', 'drop policy if exists accounts_read on public.accounts; create policy accounts_read on public.accounts as permissive for select to authenticated using ((id = ( SELECT fx.sub() AS sub)))'),
('public.banned_hw.banned_hw_delete', 'fa5b186aa701', 'drop policy if exists banned_hw_delete on public.banned_hw; create policy banned_hw_delete on public.banned_hw as permissive for delete to authenticated using (true)'),
('public.banned_hw.banned_hw_insert', 'de8eb2282c26', 'drop policy if exists banned_hw_insert on public.banned_hw; create policy banned_hw_insert on public.banned_hw as permissive for insert to authenticated with check (true)'),
('public.banned_hw.banned_hw_list', '8c478b115b33', $_$drop policy if exists banned_hw_list on public.banned_hw; create policy banned_hw_list on public.banned_hw as permissive for select to authenticated using (((( SELECT fx.me_rank() AS me_rank) = 3) OR fx.is_writing('banned_hw'::text, ARRAY[id])))$_$),
('public.banned_hw.banned_hw_update', 'c85753ed97c4', 'drop policy if exists banned_hw_update on public.banned_hw; create policy banned_hw_update on public.banned_hw as permissive for update to authenticated using (true) with check (true)'),
('public.banned_ips.banned_ips_delete', 'fa5b186aa701', 'drop policy if exists banned_ips_delete on public.banned_ips; create policy banned_ips_delete on public.banned_ips as permissive for delete to authenticated using (true)'),
('public.banned_ips.banned_ips_insert', 'de8eb2282c26', 'drop policy if exists banned_ips_insert on public.banned_ips; create policy banned_ips_insert on public.banned_ips as permissive for insert to authenticated with check (true)'),
('public.banned_ips.banned_ips_read', '513b5c8cfd26', 'drop policy if exists banned_ips_read on public.banned_ips; create policy banned_ips_read on public.banned_ips as permissive for select to authenticated using ((( SELECT fx.me_rank() AS me_rank) = 3))'),
('public.banned_ips.banned_ips_update', 'c85753ed97c4', 'drop policy if exists banned_ips_update on public.banned_ips; create policy banned_ips_update on public.banned_ips as permissive for update to authenticated using (true) with check (true)'),
('public.categories.categories_delete', 'fa5b186aa701', 'drop policy if exists categories_delete on public.categories; create policy categories_delete on public.categories as permissive for delete to authenticated using (true)'),
('public.categories.categories_insert', 'de8eb2282c26', 'drop policy if exists categories_insert on public.categories; create policy categories_insert on public.categories as permissive for insert to authenticated with check (true)'),
('public.categories.categories_read', 'cc3ab3ca0ac1', $_$drop policy if exists categories_read on public.categories; create policy categories_read on public.categories as permissive for select to authenticated using ((fx.place_seen('server'::text, server_id) OR fx.is_writing('categories'::text, ARRAY[server_id, id])))$_$),
('public.categories.categories_update', 'c85753ed97c4', 'drop policy if exists categories_update on public.categories; create policy categories_update on public.categories as permissive for update to authenticated using (true) with check (true)'),
('public.channel_messages.channel_messages_delete', 'fa5b186aa701', 'drop policy if exists channel_messages_delete on public.channel_messages; create policy channel_messages_delete on public.channel_messages as permissive for delete to authenticated using (true)'),
('public.channel_messages.channel_messages_insert', 'de8eb2282c26', 'drop policy if exists channel_messages_insert on public.channel_messages; create policy channel_messages_insert on public.channel_messages as permissive for insert to authenticated with check (true)'),
('public.channel_messages.channel_messages_read', '35f1e5b72b22', $_$drop policy if exists channel_messages_read on public.channel_messages; create policy channel_messages_read on public.channel_messages as permissive for select to authenticated using (((fx.place_seen('channel_messages'::text, server_id, channel_id) AND ((created_at > (now() - '01:00:00'::interval)) OR fx.history_seen('channel'::text, server_id, channel_id))) OR fx.is_writing('channel_messages'::text, ARRAY[server_id, channel_id, id])))$_$),
('public.channel_messages.channel_messages_update', 'c85753ed97c4', 'drop policy if exists channel_messages_update on public.channel_messages; create policy channel_messages_update on public.channel_messages as permissive for update to authenticated using (true) with check (true)'),
('public.channel_slow.channel_slow_delete', 'fa5b186aa701', 'drop policy if exists channel_slow_delete on public.channel_slow; create policy channel_slow_delete on public.channel_slow as permissive for delete to authenticated using (true)'),
('public.channel_slow.channel_slow_insert', 'de8eb2282c26', 'drop policy if exists channel_slow_insert on public.channel_slow; create policy channel_slow_insert on public.channel_slow as permissive for insert to authenticated with check (true)'),
('public.channel_slow.channel_slow_update', 'c85753ed97c4', 'drop policy if exists channel_slow_update on public.channel_slow; create policy channel_slow_update on public.channel_slow as permissive for update to authenticated using (true) with check (true)'),
('public.channel_slow.slow_read', '69ceb8149421', $_$drop policy if exists slow_read on public.channel_slow; create policy slow_read on public.channel_slow as permissive for select to authenticated using (((id = ( SELECT fx.me() AS me)) OR fx.is_writing('channel_slow'::text, ARRAY[server_id, channel_id, id])))$_$),
('public.channel_typing.channel_typing_delete', 'fa5b186aa701', 'drop policy if exists channel_typing_delete on public.channel_typing; create policy channel_typing_delete on public.channel_typing as permissive for delete to authenticated using (true)'),
('public.channel_typing.channel_typing_insert', 'de8eb2282c26', 'drop policy if exists channel_typing_insert on public.channel_typing; create policy channel_typing_insert on public.channel_typing as permissive for insert to authenticated with check (true)'),
('public.channel_typing.channel_typing_read', '1a6267623971', $_$drop policy if exists channel_typing_read on public.channel_typing; create policy channel_typing_read on public.channel_typing as permissive for select to authenticated using ((fx.place_seen('channel_typing'::text, server_id, channel_id) OR fx.is_writing('channel_typing'::text, ARRAY[server_id, channel_id, id])))$_$),
('public.channel_typing.channel_typing_update', 'c85753ed97c4', 'drop policy if exists channel_typing_update on public.channel_typing; create policy channel_typing_update on public.channel_typing as permissive for update to authenticated using (true) with check (true)'),
('public.channels.channels_delete', 'fa5b186aa701', 'drop policy if exists channels_delete on public.channels; create policy channels_delete on public.channels as permissive for delete to authenticated using (true)'),
('public.channels.channels_insert', 'de8eb2282c26', 'drop policy if exists channels_insert on public.channels; create policy channels_insert on public.channels as permissive for insert to authenticated with check (true)'),
('public.channels.channels_read', 'b9230daf4aa5', $_$drop policy if exists channels_read on public.channels; create policy channels_read on public.channels as permissive for select to authenticated using ((fx.channel_seen(server_id, data) OR fx.is_writing('channels'::text, ARRAY[server_id, id])))$_$),
('public.channels.channels_update', 'c85753ed97c4', 'drop policy if exists channels_update on public.channels; create policy channels_update on public.channels as permissive for update to authenticated using (true) with check (true)'),
('public.chess_games.chess_games_read', 'a9cd9dac9138', $_$drop policy if exists chess_games_read on public.chess_games; create policy chess_games_read on public.chess_games as permissive for select to authenticated using (fx.has_name((data -> 'players'::text), ( SELECT fx.me() AS me)))$_$),
('public.config.config_delete', 'fa5b186aa701', 'drop policy if exists config_delete on public.config; create policy config_delete on public.config as permissive for delete to authenticated using (true)'),
('public.config.config_insert', 'de8eb2282c26', 'drop policy if exists config_insert on public.config; create policy config_insert on public.config as permissive for insert to authenticated with check (true)'),
('public.config.config_read', 'ac5060925ff7', 'drop policy if exists config_read on public.config; create policy config_read on public.config as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.config.config_update', 'c85753ed97c4', 'drop policy if exists config_update on public.config; create policy config_update on public.config as permissive for update to authenticated using (true) with check (true)'),
('public.custom_emojis.custom_emojis_delete', 'fa5b186aa701', 'drop policy if exists custom_emojis_delete on public.custom_emojis; create policy custom_emojis_delete on public.custom_emojis as permissive for delete to authenticated using (true)'),
('public.custom_emojis.custom_emojis_insert', 'de8eb2282c26', 'drop policy if exists custom_emojis_insert on public.custom_emojis; create policy custom_emojis_insert on public.custom_emojis as permissive for insert to authenticated with check (true)'),
('public.custom_emojis.custom_emojis_read', 'ac5060925ff7', 'drop policy if exists custom_emojis_read on public.custom_emojis; create policy custom_emojis_read on public.custom_emojis as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.custom_emojis.custom_emojis_update', 'c85753ed97c4', 'drop policy if exists custom_emojis_update on public.custom_emojis; create policy custom_emojis_update on public.custom_emojis as permissive for update to authenticated using (true) with check (true)'),
('public.devices.devices_delete', 'fa5b186aa701', 'drop policy if exists devices_delete on public.devices; create policy devices_delete on public.devices as permissive for delete to authenticated using (true)'),
('public.devices.devices_insert', 'de8eb2282c26', 'drop policy if exists devices_insert on public.devices; create policy devices_insert on public.devices as permissive for insert to authenticated with check (true)'),
('public.devices.devices_list', '273b6c993758', $_$drop policy if exists devices_list on public.devices; create policy devices_list on public.devices as permissive for select to authenticated using (((( SELECT fx.me_rank() AS me_rank) = 3) OR fx.has_name((data -> 'accounts'::text), ( SELECT fx.me() AS me)) OR fx.is_writing('devices'::text, ARRAY[id])))$_$),
('public.devices.devices_update', 'c85753ed97c4', 'drop policy if exists devices_update on public.devices; create policy devices_update on public.devices as permissive for update to authenticated using (true) with check (true)'),
('public.discord_links.discord_links_delete', 'fa5b186aa701', 'drop policy if exists discord_links_delete on public.discord_links; create policy discord_links_delete on public.discord_links as permissive for delete to authenticated using (true)'),
('public.discord_links.discord_links_insert', 'de8eb2282c26', 'drop policy if exists discord_links_insert on public.discord_links; create policy discord_links_insert on public.discord_links as permissive for insert to authenticated with check (true)'),
('public.discord_links.discord_links_read', '11b516d87065', $_$drop policy if exists discord_links_read on public.discord_links; create policy discord_links_read on public.discord_links as permissive for select to authenticated using (((( SELECT fx.me_rank() AS me_rank) >= 1) OR fx.is_writing('discord_links'::text, ARRAY[id])))$_$),
('public.discord_links.discord_links_update', 'c85753ed97c4', 'drop policy if exists discord_links_update on public.discord_links; create policy discord_links_update on public.discord_links as permissive for update to authenticated using (true) with check (true)'),
('public.dm_messages.dm_messages_delete', 'fa5b186aa701', 'drop policy if exists dm_messages_delete on public.dm_messages; create policy dm_messages_delete on public.dm_messages as permissive for delete to authenticated using (true)'),
('public.dm_messages.dm_messages_insert', 'de8eb2282c26', 'drop policy if exists dm_messages_insert on public.dm_messages; create policy dm_messages_insert on public.dm_messages as permissive for insert to authenticated with check (true)'),
('public.dm_messages.dm_messages_read', '145cfd6be9f2', $_$drop policy if exists dm_messages_read on public.dm_messages; create policy dm_messages_read on public.dm_messages as permissive for select to authenticated using ((fx.place_seen('dm_messages'::text, conv_id) OR fx.is_writing('dm_messages'::text, ARRAY[conv_id, id])))$_$),
('public.dm_messages.dm_messages_update', 'c85753ed97c4', 'drop policy if exists dm_messages_update on public.dm_messages; create policy dm_messages_update on public.dm_messages as permissive for update to authenticated using (true) with check (true)'),
('public.dm_typing.dm_typing_delete', 'fa5b186aa701', 'drop policy if exists dm_typing_delete on public.dm_typing; create policy dm_typing_delete on public.dm_typing as permissive for delete to authenticated using (true)'),
('public.dm_typing.dm_typing_insert', 'de8eb2282c26', 'drop policy if exists dm_typing_insert on public.dm_typing; create policy dm_typing_insert on public.dm_typing as permissive for insert to authenticated with check (true)'),
('public.dm_typing.dm_typing_read', '3ad0119537c7', $_$drop policy if exists dm_typing_read on public.dm_typing; create policy dm_typing_read on public.dm_typing as permissive for select to authenticated using ((fx.place_seen('dm_typing'::text, conv_id) OR fx.is_writing('dm_typing'::text, ARRAY[conv_id, id])))$_$),
('public.dm_typing.dm_typing_update', 'c85753ed97c4', 'drop policy if exists dm_typing_update on public.dm_typing; create policy dm_typing_update on public.dm_typing as permissive for update to authenticated using (true) with check (true)'),
('public.dms.dms_delete', 'fa5b186aa701', 'drop policy if exists dms_delete on public.dms; create policy dms_delete on public.dms as permissive for delete to authenticated using (true)'),
('public.dms.dms_insert', 'de8eb2282c26', 'drop policy if exists dms_insert on public.dms; create policy dms_insert on public.dms as permissive for insert to authenticated with check (true)'),
('public.dms.dms_read', '8c95756e971a', $_$drop policy if exists dms_read on public.dms; create policy dms_read on public.dms as permissive for select to authenticated using ((( SELECT fx.me_sees_all() AS me_sees_all) OR fx.has_name((data -> 'participants'::text), ( SELECT fx.me_active() AS me_active)) OR fx.is_writing('dms'::text, ARRAY[id])))$_$),
('public.dms.dms_update', 'c85753ed97c4', 'drop policy if exists dms_update on public.dms; create policy dms_update on public.dms as permissive for update to authenticated using (true) with check (true)'),
('public.eggs.eggs_list', 'dc32e23ea2dd', 'drop policy if exists eggs_list on public.eggs; create policy eggs_list on public.eggs as permissive for select to authenticated using ((( SELECT fx.me_rank() AS me_rank) >= 1))'),
('public.garden_pets.garden_pets_delete', 'fa5b186aa701', 'drop policy if exists garden_pets_delete on public.garden_pets; create policy garden_pets_delete on public.garden_pets as permissive for delete to authenticated using (true)'),
('public.garden_pets.garden_pets_insert', 'de8eb2282c26', 'drop policy if exists garden_pets_insert on public.garden_pets; create policy garden_pets_insert on public.garden_pets as permissive for insert to authenticated with check (true)'),
('public.garden_pets.garden_pets_read', 'ac5060925ff7', 'drop policy if exists garden_pets_read on public.garden_pets; create policy garden_pets_read on public.garden_pets as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.garden_pets.garden_pets_update', 'c85753ed97c4', 'drop policy if exists garden_pets_update on public.garden_pets; create policy garden_pets_update on public.garden_pets as permissive for update to authenticated using (true) with check (true)'),
('public.garden_seeds.garden_seeds_delete', 'fa5b186aa701', 'drop policy if exists garden_seeds_delete on public.garden_seeds; create policy garden_seeds_delete on public.garden_seeds as permissive for delete to authenticated using (true)'),
('public.garden_seeds.garden_seeds_insert', 'de8eb2282c26', 'drop policy if exists garden_seeds_insert on public.garden_seeds; create policy garden_seeds_insert on public.garden_seeds as permissive for insert to authenticated with check (true)'),
('public.garden_seeds.garden_seeds_read', 'ac5060925ff7', 'drop policy if exists garden_seeds_read on public.garden_seeds; create policy garden_seeds_read on public.garden_seeds as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.garden_seeds.garden_seeds_update', 'c85753ed97c4', 'drop policy if exists garden_seeds_update on public.garden_seeds; create policy garden_seeds_update on public.garden_seeds as permissive for update to authenticated using (true) with check (true)'),
('public.garden_sprinklers.garden_sprinklers_delete', 'fa5b186aa701', 'drop policy if exists garden_sprinklers_delete on public.garden_sprinklers; create policy garden_sprinklers_delete on public.garden_sprinklers as permissive for delete to authenticated using (true)'),
('public.garden_sprinklers.garden_sprinklers_insert', 'de8eb2282c26', 'drop policy if exists garden_sprinklers_insert on public.garden_sprinklers; create policy garden_sprinklers_insert on public.garden_sprinklers as permissive for insert to authenticated with check (true)'),
('public.garden_sprinklers.garden_sprinklers_read', 'ac5060925ff7', 'drop policy if exists garden_sprinklers_read on public.garden_sprinklers; create policy garden_sprinklers_read on public.garden_sprinklers as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.garden_sprinklers.garden_sprinklers_update', 'c85753ed97c4', 'drop policy if exists garden_sprinklers_update on public.garden_sprinklers; create policy garden_sprinklers_update on public.garden_sprinklers as permissive for update to authenticated using (true) with check (true)'),
('public.garden_trades.garden_trades_read', 'a86777ff40ea', $_$drop policy if exists garden_trades_read on public.garden_trades; create policy garden_trades_read on public.garden_trades as permissive for select to authenticated using (((fx.str((data -> 'from'::text)) = ( SELECT fx.me() AS me)) OR (fx.str((data -> 'to'::text)) = ( SELECT fx.me() AS me))))$_$),
('public.gone.gone_read', '406192a97588', 'drop policy if exists gone_read on public.gone; create policy gone_read on public.gone as permissive for select to authenticated using (fx.gone_seen(place))'),
('public.group_dms.group_dms_delete', 'fa5b186aa701', 'drop policy if exists group_dms_delete on public.group_dms; create policy group_dms_delete on public.group_dms as permissive for delete to authenticated using (true)'),
('public.group_dms.group_dms_insert', 'de8eb2282c26', 'drop policy if exists group_dms_insert on public.group_dms; create policy group_dms_insert on public.group_dms as permissive for insert to authenticated with check (true)'),
('public.group_dms.group_dms_read', 'f7db72f47599', $_$drop policy if exists group_dms_read on public.group_dms; create policy group_dms_read on public.group_dms as permissive for select to authenticated using ((( SELECT fx.me_sees_all() AS me_sees_all) OR fx.has_name((data -> 'participants'::text), ( SELECT fx.me_active() AS me_active)) OR fx.is_writing('group_dms'::text, ARRAY[id])))$_$),
('public.group_dms.group_dms_update', 'c85753ed97c4', 'drop policy if exists group_dms_update on public.group_dms; create policy group_dms_update on public.group_dms as permissive for update to authenticated using (true) with check (true)'),
('public.group_messages.group_messages_delete', 'fa5b186aa701', 'drop policy if exists group_messages_delete on public.group_messages; create policy group_messages_delete on public.group_messages as permissive for delete to authenticated using (true)'),
('public.group_messages.group_messages_insert', 'de8eb2282c26', 'drop policy if exists group_messages_insert on public.group_messages; create policy group_messages_insert on public.group_messages as permissive for insert to authenticated with check (true)'),
('public.group_messages.group_messages_read', '8f780ea874d0', $_$drop policy if exists group_messages_read on public.group_messages; create policy group_messages_read on public.group_messages as permissive for select to authenticated using ((fx.place_seen('group_messages'::text, conv_id) OR fx.is_writing('group_messages'::text, ARRAY[conv_id, id])))$_$),
('public.group_messages.group_messages_update', 'c85753ed97c4', 'drop policy if exists group_messages_update on public.group_messages; create policy group_messages_update on public.group_messages as permissive for update to authenticated using (true) with check (true)'),
('public.group_typing.group_typing_delete', 'fa5b186aa701', 'drop policy if exists group_typing_delete on public.group_typing; create policy group_typing_delete on public.group_typing as permissive for delete to authenticated using (true)'),
('public.group_typing.group_typing_insert', 'de8eb2282c26', 'drop policy if exists group_typing_insert on public.group_typing; create policy group_typing_insert on public.group_typing as permissive for insert to authenticated with check (true)'),
('public.group_typing.group_typing_read', 'ff4ef9b8e076', $_$drop policy if exists group_typing_read on public.group_typing; create policy group_typing_read on public.group_typing as permissive for select to authenticated using ((fx.place_seen('group_typing'::text, conv_id) OR fx.is_writing('group_typing'::text, ARRAY[conv_id, id])))$_$),
('public.group_typing.group_typing_update', 'c85753ed97c4', 'drop policy if exists group_typing_update on public.group_typing; create policy group_typing_update on public.group_typing as permissive for update to authenticated using (true) with check (true)'),
('public.ips.ips_read', '513b5c8cfd26', 'drop policy if exists ips_read on public.ips; create policy ips_read on public.ips as permissive for select to authenticated using ((( SELECT fx.me_rank() AS me_rank) = 3))'),
('public.loans.loans_read', 'f9aaa9fe8df2', $_$drop policy if exists loans_read on public.loans; create policy loans_read on public.loans as permissive for select to authenticated using (((fx.str((data -> 'from'::text)) = ( SELECT fx.me() AS me)) OR (fx.str((data -> 'to'::text)) = ( SELECT fx.me() AS me)) OR (( SELECT fx.me_rank() AS me_rank) >= 1)))$_$),
('public.login_codes.login_codes_delete', 'fa5b186aa701', 'drop policy if exists login_codes_delete on public.login_codes; create policy login_codes_delete on public.login_codes as permissive for delete to authenticated using (true)'),
('public.login_codes.login_codes_read', '513b5c8cfd26', 'drop policy if exists login_codes_read on public.login_codes; create policy login_codes_read on public.login_codes as permissive for select to authenticated using ((( SELECT fx.me_rank() AS me_rank) = 3))'),
('public.orb_days.orb_days_list', 'dc32e23ea2dd', 'drop policy if exists orb_days_list on public.orb_days; create policy orb_days_list on public.orb_days as permissive for select to authenticated using ((( SELECT fx.me_rank() AS me_rank) >= 1))'),
('public.push_subs.push_subs_delete', 'fa5b186aa701', 'drop policy if exists push_subs_delete on public.push_subs; create policy push_subs_delete on public.push_subs as permissive for delete to authenticated using (true)'),
('public.push_subs.push_subs_insert', 'de8eb2282c26', 'drop policy if exists push_subs_insert on public.push_subs; create policy push_subs_insert on public.push_subs as permissive for insert to authenticated with check (true)'),
('public.push_subs.push_subs_read', '07a8c9084fd2', $_$drop policy if exists push_subs_read on public.push_subs; create policy push_subs_read on public.push_subs as permissive for select to authenticated using (((fx.str((data -> 'uid'::text)) = ( SELECT fx.me() AS me)) OR fx.is_writing('push_subs'::text, ARRAY[id])))$_$),
('public.push_subs.push_subs_update', 'c85753ed97c4', 'drop policy if exists push_subs_update on public.push_subs; create policy push_subs_update on public.push_subs as permissive for update to authenticated using (true) with check (true)'),
('public.redeem_codes.codes_list', '4b12af127b54', $_$drop policy if exists codes_list on public.redeem_codes; create policy codes_list on public.redeem_codes as permissive for select to authenticated using (((( SELECT fx.me_rank() AS me_rank) >= 1) OR fx.is_writing('redeem_codes'::text, ARRAY[id])))$_$),
('public.redeem_codes.redeem_codes_delete', 'fa5b186aa701', 'drop policy if exists redeem_codes_delete on public.redeem_codes; create policy redeem_codes_delete on public.redeem_codes as permissive for delete to authenticated using (true)'),
('public.redeem_codes.redeem_codes_insert', 'de8eb2282c26', 'drop policy if exists redeem_codes_insert on public.redeem_codes; create policy redeem_codes_insert on public.redeem_codes as permissive for insert to authenticated with check (true)'),
('public.redeem_codes.redeem_codes_update', 'c85753ed97c4', 'drop policy if exists redeem_codes_update on public.redeem_codes; create policy redeem_codes_update on public.redeem_codes as permissive for update to authenticated using (true) with check (true)'),
('public.rng_codes.rng_codes_delete', 'fa5b186aa701', 'drop policy if exists rng_codes_delete on public.rng_codes; create policy rng_codes_delete on public.rng_codes as permissive for delete to authenticated using (true)'),
('public.rng_codes.rng_codes_insert', 'de8eb2282c26', 'drop policy if exists rng_codes_insert on public.rng_codes; create policy rng_codes_insert on public.rng_codes as permissive for insert to authenticated with check (true)'),
('public.rng_codes.rng_codes_list', 'b4d32dd1c1fc', $_$drop policy if exists rng_codes_list on public.rng_codes; create policy rng_codes_list on public.rng_codes as permissive for select to authenticated using (((( SELECT fx.me_rank() AS me_rank) >= 2) OR fx.is_writing('rng_codes'::text, ARRAY[id])))$_$),
('public.rng_codes.rng_codes_update', 'c85753ed97c4', 'drop policy if exists rng_codes_update on public.rng_codes; create policy rng_codes_update on public.rng_codes as permissive for update to authenticated using (true) with check (true)'),
('public.rng_saves.rng_saves_delete', 'fa5b186aa701', 'drop policy if exists rng_saves_delete on public.rng_saves; create policy rng_saves_delete on public.rng_saves as permissive for delete to authenticated using (true)'),
('public.rng_saves.rng_saves_insert', 'de8eb2282c26', 'drop policy if exists rng_saves_insert on public.rng_saves; create policy rng_saves_insert on public.rng_saves as permissive for insert to authenticated with check (true)'),
('public.rng_saves.rng_saves_read', 'ac5060925ff7', 'drop policy if exists rng_saves_read on public.rng_saves; create policy rng_saves_read on public.rng_saves as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.rng_saves.rng_saves_update', 'c85753ed97c4', 'drop policy if exists rng_saves_update on public.rng_saves; create policy rng_saves_update on public.rng_saves as permissive for update to authenticated using (true) with check (true)'),
('public.sac_saves.sac_saves_delete', 'fa5b186aa701', 'drop policy if exists sac_saves_delete on public.sac_saves; create policy sac_saves_delete on public.sac_saves as permissive for delete to authenticated using (true)'),
('public.sac_saves.sac_saves_insert', 'de8eb2282c26', 'drop policy if exists sac_saves_insert on public.sac_saves; create policy sac_saves_insert on public.sac_saves as permissive for insert to authenticated with check (true)'),
('public.sac_saves.sac_saves_read', 'ac5060925ff7', 'drop policy if exists sac_saves_read on public.sac_saves; create policy sac_saves_read on public.sac_saves as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.sac_saves.sac_saves_update', 'c85753ed97c4', 'drop policy if exists sac_saves_update on public.sac_saves; create policy sac_saves_update on public.sac_saves as permissive for update to authenticated using (true) with check (true)'),
('public.server_cards.cards_read', 'ac5060925ff7', 'drop policy if exists cards_read on public.server_cards; create policy cards_read on public.server_cards as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.server_cards.server_cards_delete', 'fa5b186aa701', 'drop policy if exists server_cards_delete on public.server_cards; create policy server_cards_delete on public.server_cards as permissive for delete to authenticated using (true)'),
('public.server_cards.server_cards_insert', 'de8eb2282c26', 'drop policy if exists server_cards_insert on public.server_cards; create policy server_cards_insert on public.server_cards as permissive for insert to authenticated with check (true)'),
('public.server_cards.server_cards_update', 'c85753ed97c4', 'drop policy if exists server_cards_update on public.server_cards; create policy server_cards_update on public.server_cards as permissive for update to authenticated using (true) with check (true)'),
('public.server_events.server_events_delete', 'fa5b186aa701', 'drop policy if exists server_events_delete on public.server_events; create policy server_events_delete on public.server_events as permissive for delete to authenticated using (true)'),
('public.server_events.server_events_insert', 'de8eb2282c26', 'drop policy if exists server_events_insert on public.server_events; create policy server_events_insert on public.server_events as permissive for insert to authenticated with check (true)'),
('public.server_events.server_events_read', 'bbe570c3e0aa', $_$drop policy if exists server_events_read on public.server_events; create policy server_events_read on public.server_events as permissive for select to authenticated using ((fx.place_seen('server'::text, server_id) OR fx.is_writing('server_events'::text, ARRAY[server_id, id])))$_$),
('public.server_events.server_events_update', 'c85753ed97c4', 'drop policy if exists server_events_update on public.server_events; create policy server_events_update on public.server_events as permissive for update to authenticated using (true) with check (true)'),
('public.server_private.server_private_read', '9707f7690b56', 'drop policy if exists server_private_read on public.server_private; create policy server_private_read on public.server_private as permissive for select to authenticated using (fx.private_seen(server_id, id))'),
('public.server_private.server_private_update', '2f4048245c0e', 'drop policy if exists server_private_update on public.server_private; create policy server_private_update on public.server_private as permissive for update to authenticated using (fx.private_seen(server_id, id)) with check (fx.private_seen(server_id, id))'),
('public.server_webhooks.server_webhooks_delete', 'fa5b186aa701', 'drop policy if exists server_webhooks_delete on public.server_webhooks; create policy server_webhooks_delete on public.server_webhooks as permissive for delete to authenticated using (true)'),
('public.server_webhooks.server_webhooks_insert', 'de8eb2282c26', 'drop policy if exists server_webhooks_insert on public.server_webhooks; create policy server_webhooks_insert on public.server_webhooks as permissive for insert to authenticated with check (true)'),
('public.server_webhooks.server_webhooks_read', 'bb5b7e5897c3', $_$drop policy if exists server_webhooks_read on public.server_webhooks; create policy server_webhooks_read on public.server_webhooks as permissive for select to authenticated using ((fx.can_webhooks(( SELECT fx.who() AS who), fx.srv(server_id)) OR fx.is_writing('server_webhooks'::text, ARRAY[server_id, id])))$_$),
('public.server_webhooks.server_webhooks_update', 'c85753ed97c4', 'drop policy if exists server_webhooks_update on public.server_webhooks; create policy server_webhooks_update on public.server_webhooks as permissive for update to authenticated using (true) with check (true)'),
('public.servers.servers_delete', 'fa5b186aa701', 'drop policy if exists servers_delete on public.servers; create policy servers_delete on public.servers as permissive for delete to authenticated using (true)'),
('public.servers.servers_insert', 'de8eb2282c26', 'drop policy if exists servers_insert on public.servers; create policy servers_insert on public.servers as permissive for insert to authenticated with check (true)'),
('public.servers.servers_read', 'e3239332c6ae', $_$drop policy if exists servers_read on public.servers; create policy servers_read on public.servers as permissive for select to authenticated using ((( SELECT fx.me_sees_all() AS me_sees_all) OR fx.has_name((data -> 'members'::text), ( SELECT fx.me_active() AS me_active)) OR fx.is_writing('servers'::text, ARRAY[id])))$_$),
('public.servers.servers_update', 'c85753ed97c4', 'drop policy if exists servers_update on public.servers; create policy servers_update on public.servers as permissive for update to authenticated using (true) with check (true)'),
('public.shop_avatar.shop_avatar_delete', 'fa5b186aa701', 'drop policy if exists shop_avatar_delete on public.shop_avatar; create policy shop_avatar_delete on public.shop_avatar as permissive for delete to authenticated using (true)'),
('public.shop_avatar.shop_avatar_insert', 'de8eb2282c26', 'drop policy if exists shop_avatar_insert on public.shop_avatar; create policy shop_avatar_insert on public.shop_avatar as permissive for insert to authenticated with check (true)'),
('public.shop_avatar.shop_avatar_read', 'ac5060925ff7', 'drop policy if exists shop_avatar_read on public.shop_avatar; create policy shop_avatar_read on public.shop_avatar as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_avatar.shop_avatar_update', 'c85753ed97c4', 'drop policy if exists shop_avatar_update on public.shop_avatar; create policy shop_avatar_update on public.shop_avatar as permissive for update to authenticated using (true) with check (true)'),
('public.shop_badges.shop_badges_delete', 'fa5b186aa701', 'drop policy if exists shop_badges_delete on public.shop_badges; create policy shop_badges_delete on public.shop_badges as permissive for delete to authenticated using (true)'),
('public.shop_badges.shop_badges_insert', 'de8eb2282c26', 'drop policy if exists shop_badges_insert on public.shop_badges; create policy shop_badges_insert on public.shop_badges as permissive for insert to authenticated with check (true)'),
('public.shop_badges.shop_badges_read', 'ac5060925ff7', 'drop policy if exists shop_badges_read on public.shop_badges; create policy shop_badges_read on public.shop_badges as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_badges.shop_badges_update', 'c85753ed97c4', 'drop policy if exists shop_badges_update on public.shop_badges; create policy shop_badges_update on public.shop_badges as permissive for update to authenticated using (true) with check (true)'),
('public.shop_banners.shop_banners_delete', 'fa5b186aa701', 'drop policy if exists shop_banners_delete on public.shop_banners; create policy shop_banners_delete on public.shop_banners as permissive for delete to authenticated using (true)'),
('public.shop_banners.shop_banners_insert', 'de8eb2282c26', 'drop policy if exists shop_banners_insert on public.shop_banners; create policy shop_banners_insert on public.shop_banners as permissive for insert to authenticated with check (true)'),
('public.shop_banners.shop_banners_read', 'ac5060925ff7', 'drop policy if exists shop_banners_read on public.shop_banners; create policy shop_banners_read on public.shop_banners as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_banners.shop_banners_update', 'c85753ed97c4', 'drop policy if exists shop_banners_update on public.shop_banners; create policy shop_banners_update on public.shop_banners as permissive for update to authenticated using (true) with check (true)'),
('public.shop_decorations.shop_decorations_delete', 'fa5b186aa701', 'drop policy if exists shop_decorations_delete on public.shop_decorations; create policy shop_decorations_delete on public.shop_decorations as permissive for delete to authenticated using (true)'),
('public.shop_decorations.shop_decorations_insert', 'de8eb2282c26', 'drop policy if exists shop_decorations_insert on public.shop_decorations; create policy shop_decorations_insert on public.shop_decorations as permissive for insert to authenticated with check (true)'),
('public.shop_decorations.shop_decorations_read', 'ac5060925ff7', 'drop policy if exists shop_decorations_read on public.shop_decorations; create policy shop_decorations_read on public.shop_decorations as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_decorations.shop_decorations_update', 'c85753ed97c4', 'drop policy if exists shop_decorations_update on public.shop_decorations; create policy shop_decorations_update on public.shop_decorations as permissive for update to authenticated using (true) with check (true)'),
('public.shop_nameplates.shop_nameplates_delete', 'fa5b186aa701', 'drop policy if exists shop_nameplates_delete on public.shop_nameplates; create policy shop_nameplates_delete on public.shop_nameplates as permissive for delete to authenticated using (true)'),
('public.shop_nameplates.shop_nameplates_insert', 'de8eb2282c26', 'drop policy if exists shop_nameplates_insert on public.shop_nameplates; create policy shop_nameplates_insert on public.shop_nameplates as permissive for insert to authenticated with check (true)'),
('public.shop_nameplates.shop_nameplates_read', 'ac5060925ff7', 'drop policy if exists shop_nameplates_read on public.shop_nameplates; create policy shop_nameplates_read on public.shop_nameplates as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_nameplates.shop_nameplates_update', 'c85753ed97c4', 'drop policy if exists shop_nameplates_update on public.shop_nameplates; create policy shop_nameplates_update on public.shop_nameplates as permissive for update to authenticated using (true) with check (true)'),
('public.shop_prices.prices_read', 'ac5060925ff7', 'drop policy if exists prices_read on public.shop_prices; create policy prices_read on public.shop_prices as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_prices.shop_prices_delete', 'fa5b186aa701', 'drop policy if exists shop_prices_delete on public.shop_prices; create policy shop_prices_delete on public.shop_prices as permissive for delete to authenticated using (true)'),
('public.shop_prices.shop_prices_insert', 'de8eb2282c26', 'drop policy if exists shop_prices_insert on public.shop_prices; create policy shop_prices_insert on public.shop_prices as permissive for insert to authenticated with check (true)'),
('public.shop_prices.shop_prices_update', 'c85753ed97c4', 'drop policy if exists shop_prices_update on public.shop_prices; create policy shop_prices_update on public.shop_prices as permissive for update to authenticated using (true) with check (true)'),
('public.shop_profile_effects.shop_profile_effects_delete', 'fa5b186aa701', 'drop policy if exists shop_profile_effects_delete on public.shop_profile_effects; create policy shop_profile_effects_delete on public.shop_profile_effects as permissive for delete to authenticated using (true)'),
('public.shop_profile_effects.shop_profile_effects_insert', 'de8eb2282c26', 'drop policy if exists shop_profile_effects_insert on public.shop_profile_effects; create policy shop_profile_effects_insert on public.shop_profile_effects as permissive for insert to authenticated with check (true)'),
('public.shop_profile_effects.shop_profile_effects_read', 'ac5060925ff7', 'drop policy if exists shop_profile_effects_read on public.shop_profile_effects; create policy shop_profile_effects_read on public.shop_profile_effects as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_profile_effects.shop_profile_effects_update', 'c85753ed97c4', 'drop policy if exists shop_profile_effects_update on public.shop_profile_effects; create policy shop_profile_effects_update on public.shop_profile_effects as permissive for update to authenticated using (true) with check (true)'),
('public.shop_profile_frames.shop_profile_frames_delete', 'fa5b186aa701', 'drop policy if exists shop_profile_frames_delete on public.shop_profile_frames; create policy shop_profile_frames_delete on public.shop_profile_frames as permissive for delete to authenticated using (true)'),
('public.shop_profile_frames.shop_profile_frames_insert', 'de8eb2282c26', 'drop policy if exists shop_profile_frames_insert on public.shop_profile_frames; create policy shop_profile_frames_insert on public.shop_profile_frames as permissive for insert to authenticated with check (true)'),
('public.shop_profile_frames.shop_profile_frames_read', 'ac5060925ff7', 'drop policy if exists shop_profile_frames_read on public.shop_profile_frames; create policy shop_profile_frames_read on public.shop_profile_frames as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_profile_frames.shop_profile_frames_update', 'c85753ed97c4', 'drop policy if exists shop_profile_frames_update on public.shop_profile_frames; create policy shop_profile_frames_update on public.shop_profile_frames as permissive for update to authenticated using (true) with check (true)'),
('public.shop_themes.shop_themes_delete', 'fa5b186aa701', 'drop policy if exists shop_themes_delete on public.shop_themes; create policy shop_themes_delete on public.shop_themes as permissive for delete to authenticated using (true)'),
('public.shop_themes.shop_themes_insert', 'de8eb2282c26', 'drop policy if exists shop_themes_insert on public.shop_themes; create policy shop_themes_insert on public.shop_themes as permissive for insert to authenticated with check (true)'),
('public.shop_themes.shop_themes_read', 'ac5060925ff7', 'drop policy if exists shop_themes_read on public.shop_themes; create policy shop_themes_read on public.shop_themes as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.shop_themes.shop_themes_update', 'c85753ed97c4', 'drop policy if exists shop_themes_update on public.shop_themes; create policy shop_themes_update on public.shop_themes as permissive for update to authenticated using (true) with check (true)'),
('public.site_gavinperri_doc.site_gavinperri_doc_delete', 'fa5b186aa701', 'drop policy if exists site_gavinperri_doc_delete on public.site_gavinperri_doc; create policy site_gavinperri_doc_delete on public.site_gavinperri_doc as permissive for delete to authenticated using (true)'),
('public.site_gavinperri_doc.site_gavinperri_doc_insert', 'de8eb2282c26', 'drop policy if exists site_gavinperri_doc_insert on public.site_gavinperri_doc; create policy site_gavinperri_doc_insert on public.site_gavinperri_doc as permissive for insert to authenticated with check (true)'),
('public.site_gavinperri_doc.site_gavinperri_doc_read', '2915ca3445d9', $_$drop policy if exists site_gavinperri_doc_read on public.site_gavinperri_doc; create policy site_gavinperri_doc_read on public.site_gavinperri_doc as permissive for select to authenticated using (fx.is_writing('site_gavinperri_doc'::text, ARRAY[id]))$_$),
('public.site_gavinperri_doc.site_gavinperri_doc_update', 'c85753ed97c4', 'drop policy if exists site_gavinperri_doc_update on public.site_gavinperri_doc; create policy site_gavinperri_doc_update on public.site_gavinperri_doc as permissive for update to authenticated using (true) with check (true)'),
('public.site_gavinperri_history.site_gavinperri_history_delete', 'fa5b186aa701', 'drop policy if exists site_gavinperri_history_delete on public.site_gavinperri_history; create policy site_gavinperri_history_delete on public.site_gavinperri_history as permissive for delete to authenticated using (true)'),
('public.site_gavinperri_history.site_gavinperri_history_insert', 'de8eb2282c26', 'drop policy if exists site_gavinperri_history_insert on public.site_gavinperri_history; create policy site_gavinperri_history_insert on public.site_gavinperri_history as permissive for insert to authenticated with check (true)'),
('public.site_gavinperri_history.site_gavinperri_history_read', '18b607ee604f', $_$drop policy if exists site_gavinperri_history_read on public.site_gavinperri_history; create policy site_gavinperri_history_read on public.site_gavinperri_history as permissive for select to authenticated using ((fx.gp_editor(( SELECT fx.who() AS who)) OR fx.is_writing('site_gavinperri_history'::text, ARRAY[doc_id, id])))$_$),
('public.site_gavinperri_history.site_gavinperri_history_update', 'c85753ed97c4', 'drop policy if exists site_gavinperri_history_update on public.site_gavinperri_history; create policy site_gavinperri_history_update on public.site_gavinperri_history as permissive for update to authenticated using (true) with check (true)'),
('public.site_gavinperri_images.site_gavinperri_images_delete', 'fa5b186aa701', 'drop policy if exists site_gavinperri_images_delete on public.site_gavinperri_images; create policy site_gavinperri_images_delete on public.site_gavinperri_images as permissive for delete to authenticated using (true)'),
('public.site_gavinperri_images.site_gavinperri_images_insert', 'de8eb2282c26', 'drop policy if exists site_gavinperri_images_insert on public.site_gavinperri_images; create policy site_gavinperri_images_insert on public.site_gavinperri_images as permissive for insert to authenticated with check (true)'),
('public.site_gavinperri_images.site_gavinperri_images_read', 'a23addeef200', $_$drop policy if exists site_gavinperri_images_read on public.site_gavinperri_images; create policy site_gavinperri_images_read on public.site_gavinperri_images as permissive for select to authenticated using (fx.is_writing('site_gavinperri_images'::text, ARRAY[id]))$_$),
('public.site_gavinperri_images.site_gavinperri_images_update', 'c85753ed97c4', 'drop policy if exists site_gavinperri_images_update on public.site_gavinperri_images; create policy site_gavinperri_images_update on public.site_gavinperri_images as permissive for update to authenticated using (true) with check (true)'),
('public.stickers.stickers_delete', 'fa5b186aa701', 'drop policy if exists stickers_delete on public.stickers; create policy stickers_delete on public.stickers as permissive for delete to authenticated using (true)'),
('public.stickers.stickers_insert', 'de8eb2282c26', 'drop policy if exists stickers_insert on public.stickers; create policy stickers_insert on public.stickers as permissive for insert to authenticated with check (true)'),
('public.stickers.stickers_read', 'ac5060925ff7', 'drop policy if exists stickers_read on public.stickers; create policy stickers_read on public.stickers as permissive for select to authenticated using (( SELECT fx.signed_in() AS signed_in))'),
('public.stickers.stickers_update', 'c85753ed97c4', 'drop policy if exists stickers_update on public.stickers; create policy stickers_update on public.stickers as permissive for update to authenticated using (true) with check (true)'),
('public.thread_messages.thread_messages_delete', 'fa5b186aa701', 'drop policy if exists thread_messages_delete on public.thread_messages; create policy thread_messages_delete on public.thread_messages as permissive for delete to authenticated using (true)'),
('public.thread_messages.thread_messages_insert', 'de8eb2282c26', 'drop policy if exists thread_messages_insert on public.thread_messages; create policy thread_messages_insert on public.thread_messages as permissive for insert to authenticated with check (true)'),
('public.thread_messages.thread_messages_read', '02916f1884f4', $_$drop policy if exists thread_messages_read on public.thread_messages; create policy thread_messages_read on public.thread_messages as permissive for select to authenticated using (((fx.place_seen('thread_messages'::text, server_id, thread_id) AND ((created_at > (now() - '01:00:00'::interval)) OR fx.history_seen('thread'::text, server_id, thread_id))) OR fx.is_writing('thread_messages'::text, ARRAY[server_id, thread_id, id])))$_$),
('public.thread_messages.thread_messages_update', 'c85753ed97c4', 'drop policy if exists thread_messages_update on public.thread_messages; create policy thread_messages_update on public.thread_messages as permissive for update to authenticated using (true) with check (true)'),
('public.thread_typing.thread_typing_delete', 'fa5b186aa701', 'drop policy if exists thread_typing_delete on public.thread_typing; create policy thread_typing_delete on public.thread_typing as permissive for delete to authenticated using (true)'),
('public.thread_typing.thread_typing_insert', 'de8eb2282c26', 'drop policy if exists thread_typing_insert on public.thread_typing; create policy thread_typing_insert on public.thread_typing as permissive for insert to authenticated with check (true)'),
('public.thread_typing.thread_typing_read', '5b45e2777f33', $_$drop policy if exists thread_typing_read on public.thread_typing; create policy thread_typing_read on public.thread_typing as permissive for select to authenticated using ((fx.place_seen('thread_typing'::text, server_id, thread_id) OR fx.is_writing('thread_typing'::text, ARRAY[server_id, thread_id, id])))$_$),
('public.thread_typing.thread_typing_update', 'c85753ed97c4', 'drop policy if exists thread_typing_update on public.thread_typing; create policy thread_typing_update on public.thread_typing as permissive for update to authenticated using (true) with check (true)'),
('public.threads.threads_delete', 'fa5b186aa701', 'drop policy if exists threads_delete on public.threads; create policy threads_delete on public.threads as permissive for delete to authenticated using (true)'),
('public.threads.threads_insert', 'de8eb2282c26', 'drop policy if exists threads_insert on public.threads; create policy threads_insert on public.threads as permissive for insert to authenticated with check (true)'),
('public.threads.threads_read', '321b739bdd8f', $_$drop policy if exists threads_read on public.threads; create policy threads_read on public.threads as permissive for select to authenticated using ((fx.thread_seen(server_id, data) OR fx.is_writing('threads'::text, ARRAY[server_id, id])))$_$),
('public.threads.threads_update', 'c85753ed97c4', 'drop policy if exists threads_update on public.threads; create policy threads_update on public.threads as permissive for update to authenticated using (true) with check (true)'),
('public.user_mentions.mentions_create', 'de8eb2282c26', 'drop policy if exists mentions_create on public.user_mentions; create policy mentions_create on public.user_mentions as permissive for insert to authenticated with check (true)'),
('public.user_mentions.mentions_delete', '6a36e61690a7', 'drop policy if exists mentions_delete on public.user_mentions; create policy mentions_delete on public.user_mentions as permissive for delete to authenticated using ((user_id = ( SELECT fx.me() AS me)))'),
('public.user_mentions.mentions_read', '52034d10dfbd', 'drop policy if exists mentions_read on public.user_mentions; create policy mentions_read on public.user_mentions as permissive for select to authenticated using ((user_id = ( SELECT fx.me() AS me)))'),
('public.user_meta.meta_own', '22f8951aaf9f', 'drop policy if exists meta_own on public.user_meta; create policy meta_own on public.user_meta as permissive for all to authenticated using ((user_id = ( SELECT fx.me() AS me))) with check ((user_id = ( SELECT fx.me() AS me)))'),
('public.user_notes.notes_author', 'e7394659af7c', 'drop policy if exists notes_author on public.user_notes; create policy notes_author on public.user_notes as permissive for all to authenticated using ((id = ( SELECT fx.me() AS me))) with check ((id = ( SELECT fx.me() AS me)))'),
('public.users.users_delete', 'fa5b186aa701', 'drop policy if exists users_delete on public.users; create policy users_delete on public.users as permissive for delete to authenticated using (true)'),
('public.users.users_insert', 'de8eb2282c26', 'drop policy if exists users_insert on public.users; create policy users_insert on public.users as permissive for insert to authenticated with check (true)'),
('public.users.users_read', '084e82bd41c2', $_$drop policy if exists users_read on public.users; create policy users_read on public.users as permissive for select to authenticated using ((fx.is_writing('users'::text, ARRAY[id]) OR ((data ->> 'authUid'::text) = ( SELECT fx.sub() AS sub)) OR (( SELECT fx.me_rank() AS me_rank) >= 2)))$_$),
('public.users.users_update', 'c85753ed97c4', 'drop policy if exists users_update on public.users; create policy users_update on public.users as permissive for update to authenticated using (true) with check (true)')) v;
insert into fx.parts (kind, name, print, def) select 'delete events', * from (values
('public.accounts', '8277e0910d75', 'default'::text),
('public.ai_chats', '8277e0910d75', 'default'),
('public.ai_usage', '8277e0910d75', 'default'),
('public.banned_hw', '8277e0910d75', 'default'),
('public.banned_ips', '8277e0910d75', 'default'),
('public.categories', '8277e0910d75', 'default'),
('public.channel_messages', '8277e0910d75', 'default'),
('public.channel_slow', '8277e0910d75', 'default'),
('public.channel_typing', '8277e0910d75', 'default'),
('public.channels', '8277e0910d75', 'default'),
('public.chess_games', '8277e0910d75', 'default'),
('public.config', '8277e0910d75', 'default'),
('public.custom_emojis', '8277e0910d75', 'default'),
('public.devices', '8277e0910d75', 'default'),
('public.discord_links', '8277e0910d75', 'default'),
('public.dm_messages', '8277e0910d75', 'default'),
('public.dm_typing', '8277e0910d75', 'default'),
('public.dms', '8277e0910d75', 'default'),
('public.eggs', '8277e0910d75', 'default'),
('public.garden_pets', '8277e0910d75', 'default'),
('public.garden_seeds', '8277e0910d75', 'default'),
('public.garden_sprinklers', '8277e0910d75', 'default'),
('public.garden_trades', '8277e0910d75', 'default'),
('public.gone', '8277e0910d75', 'default'),
('public.group_dms', '8277e0910d75', 'default'),
('public.group_messages', '8277e0910d75', 'default'),
('public.group_typing', '8277e0910d75', 'default'),
('public.ips', '8277e0910d75', 'default'),
('public.loans', '8277e0910d75', 'default'),
('public.login_codes', '8277e0910d75', 'default'),
('public.orb_days', '8277e0910d75', 'default'),
('public.push_subs', '8277e0910d75', 'default'),
('public.redeem_codes', '8277e0910d75', 'default'),
('public.referral_codes', '8277e0910d75', 'default'),
('public.rng_codes', '8277e0910d75', 'default'),
('public.rng_saves', '8277e0910d75', 'default'),
('public.sac_saves', '8277e0910d75', 'default'),
('public.server_cards', '8277e0910d75', 'default'),
('public.server_events', '8277e0910d75', 'default'),
('public.server_private', '8277e0910d75', 'default'),
('public.server_webhooks', '8277e0910d75', 'default'),
('public.servers', '8277e0910d75', 'default'),
('public.shop_avatar', '8277e0910d75', 'default'),
('public.shop_badges', '8277e0910d75', 'default'),
('public.shop_banners', '8277e0910d75', 'default'),
('public.shop_decorations', '8277e0910d75', 'default'),
('public.shop_nameplates', '8277e0910d75', 'default'),
('public.shop_prices', '8277e0910d75', 'default'),
('public.shop_profile_effects', '8277e0910d75', 'default'),
('public.shop_profile_frames', '8277e0910d75', 'default'),
('public.shop_themes', '8277e0910d75', 'default'),
('public.site_gavinperri_doc', '8277e0910d75', 'default'),
('public.site_gavinperri_history', '8277e0910d75', 'default'),
('public.site_gavinperri_images', '8277e0910d75', 'default'),
('public.stickers', '8277e0910d75', 'default'),
('public.thread_messages', '8277e0910d75', 'default'),
('public.thread_typing', '8277e0910d75', 'default'),
('public.threads', '8277e0910d75', 'default'),
('public.user_mentions', '8277e0910d75', 'default'),
('public.user_meta', '8277e0910d75', 'default'),
('public.user_notes', '8277e0910d75', 'default'),
('public.users', '8277e0910d75', 'default')) v;
insert into fx.parts (kind, name, print, def) select 'live settings', * from (values
('supabase_realtime', 'a71399fafd87', $_$alter publication supabase_realtime set (publish = 'insert, update')$_$::text)) v;
insert into fx.parts (kind, name, print, def) select 'live table', * from (values
('public.banned_hw', 'a6105c0a611b', null::text),
('public.categories', 'a6105c0a611b', null),
('public.channel_messages', 'a6105c0a611b', null),
('public.channel_typing', 'a6105c0a611b', null),
('public.channels', 'a6105c0a611b', null),
('public.chess_games', 'a6105c0a611b', null),
('public.config', 'a6105c0a611b', null),
('public.custom_emojis', 'a6105c0a611b', null),
('public.devices', 'a6105c0a611b', null),
('public.dm_messages', 'a6105c0a611b', null),
('public.dm_typing', 'a6105c0a611b', null),
('public.dms', 'a6105c0a611b', null),
('public.garden_trades', 'a6105c0a611b', null),
('public.gone', 'a6105c0a611b', null),
('public.group_dms', 'a6105c0a611b', null),
('public.group_messages', 'a6105c0a611b', null),
('public.group_typing', 'a6105c0a611b', null),
('public.server_events', 'a6105c0a611b', null),
('public.servers', 'a6105c0a611b', null),
('public.shop_avatar', 'a6105c0a611b', null),
('public.shop_banners', 'a6105c0a611b', null),
('public.shop_decorations', 'a6105c0a611b', null),
('public.shop_nameplates', 'a6105c0a611b', null),
('public.shop_profile_effects', 'a6105c0a611b', null),
('public.shop_profile_frames', 'a6105c0a611b', null),
('public.shop_themes', 'a6105c0a611b', null),
('public.stickers', 'a6105c0a611b', null),
('public.thread_messages', 'a6105c0a611b', null),
('public.thread_typing', 'a6105c0a611b', null),
('public.threads', 'a6105c0a611b', null),
('public.user_mentions', 'a6105c0a611b', null),
('public.user_meta', 'a6105c0a611b', null),
('public.users', 'a6105c0a611b', null)) v;
insert into fx.parts (kind, name, print, def) select 'path', * from (values
('accounts/*', 'e286c098f4d2', $_$insert into fx.routes (pattern, tbl, cols, told) values ('accounts/*', 'accounts', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$::text),
('aiChats/*', '35066ec64a8b', $_$insert into fx.routes (pattern, tbl, cols, told) values ('aiChats/*', 'ai_chats', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('aiUsage/*', 'be3c709ace1d', $_$insert into fx.routes (pattern, tbl, cols, told) values ('aiUsage/*', 'ai_usage', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('bannedHw/*', 'bdc6592b49af', $_$insert into fx.routes (pattern, tbl, cols, told) values ('bannedHw/*', 'banned_hw', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('bannedIps/*', 'cef3308c32e5', $_$insert into fx.routes (pattern, tbl, cols, told) values ('bannedIps/*', 'banned_ips', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('chessGames/*', 'a2fd751c9e4c', $_$insert into fx.routes (pattern, tbl, cols, told) values ('chessGames/*', 'chess_games', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('config/*', 'b6362d271bd8', $_$insert into fx.routes (pattern, tbl, cols, told) values ('config/*', 'config', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('customEmojis/*', 'f187835e0384', $_$insert into fx.routes (pattern, tbl, cols, told) values ('customEmojis/*', 'custom_emojis', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('devices/*', 'fa9dfd706114', $_$insert into fx.routes (pattern, tbl, cols, told) values ('devices/*', 'devices', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('discordLinks/*', '28c36c42b7cd', $_$insert into fx.routes (pattern, tbl, cols, told) values ('discordLinks/*', 'discord_links', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('dms/*', '067689e69cc8', $_$insert into fx.routes (pattern, tbl, cols, told) values ('dms/*', 'dms', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('dms/*/messages/*', 'd30fe9ca5fba', $_$insert into fx.routes (pattern, tbl, cols, told) values ('dms/*/messages/*', 'dm_messages', '{conv_id,id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('dms/*/typing/*', 'e368da57512f', $_$insert into fx.routes (pattern, tbl, cols, told) values ('dms/*/typing/*', 'dm_typing', '{conv_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('eggs/*', 'b541692caf75', $_$insert into fx.routes (pattern, tbl, cols, told) values ('eggs/*', 'eggs', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('gardenPets/*', '3a744630e53d', $_$insert into fx.routes (pattern, tbl, cols, told) values ('gardenPets/*', 'garden_pets', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('gardenSeeds/*', 'b6887d46f8a9', $_$insert into fx.routes (pattern, tbl, cols, told) values ('gardenSeeds/*', 'garden_seeds', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('gardenSprinklers/*', '7f1b695689be', $_$insert into fx.routes (pattern, tbl, cols, told) values ('gardenSprinklers/*', 'garden_sprinklers', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('gardenTrades/*', 'c0381ffbeb51', $_$insert into fx.routes (pattern, tbl, cols, told) values ('gardenTrades/*', 'garden_trades', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('groupDMs/*', 'e392bf839c19', $_$insert into fx.routes (pattern, tbl, cols, told) values ('groupDMs/*', 'group_dms', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('groupDMs/*/messages/*', 'c070db475758', $_$insert into fx.routes (pattern, tbl, cols, told) values ('groupDMs/*/messages/*', 'group_messages', '{conv_id,id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('groupDMs/*/typing/*', 'e9dffb152ec5', $_$insert into fx.routes (pattern, tbl, cols, told) values ('groupDMs/*/typing/*', 'group_typing', '{conv_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('ips/*', 'dbf4acf3d185', $_$insert into fx.routes (pattern, tbl, cols, told) values ('ips/*', 'ips', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('loans/*', '23e197311c8c', $_$insert into fx.routes (pattern, tbl, cols, told) values ('loans/*', 'loans', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('loginCodes/*', 'df6b1b2f5f38', $_$insert into fx.routes (pattern, tbl, cols, told) values ('loginCodes/*', 'login_codes', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('orbDays/*', '7d92246fa867', $_$insert into fx.routes (pattern, tbl, cols, told) values ('orbDays/*', 'orb_days', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('pushSubs/*', '49dd1f9d0c91', $_$insert into fx.routes (pattern, tbl, cols, told) values ('pushSubs/*', 'push_subs', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('redeemCodes/*', '4eac6bd8bc61', $_$insert into fx.routes (pattern, tbl, cols, told) values ('redeemCodes/*', 'redeem_codes', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('referralCodes/*', '82a01cf9c7f2', $_$insert into fx.routes (pattern, tbl, cols, told) values ('referralCodes/*', 'referral_codes', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('rngCodes/*', '7626a5d5e60b', $_$insert into fx.routes (pattern, tbl, cols, told) values ('rngCodes/*', 'rng_codes', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('rngSaves/*', '867b1e829da2', $_$insert into fx.routes (pattern, tbl, cols, told) values ('rngSaves/*', 'rng_saves', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('sacSaves/*', '9d70e07f32e2', $_$insert into fx.routes (pattern, tbl, cols, told) values ('sacSaves/*', 'sac_saves', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('serverCards/*', 'cce16e0e9870', $_$insert into fx.routes (pattern, tbl, cols, told) values ('serverCards/*', 'server_cards', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*', '6f68fc416ebe', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*', 'servers', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/categories/*', 'ea1d3267815a', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/categories/*', 'categories', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/channels/*', '46cb8ae485c8', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/channels/*', 'channels', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/channels/*/messages/*', '1bea98efde49', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/channels/*/messages/*', 'channel_messages', '{server_id,channel_id,id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/channels/*/slow/*', '2dda2d21734e', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/channels/*/slow/*', 'channel_slow', '{server_id,channel_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/channels/*/typing/*', 'cb621ba97d33', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/channels/*/typing/*', 'channel_typing', '{server_id,channel_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/events/*', 'b52c1f7dbaf4', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/events/*', 'server_events', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/private/*', '6b5f3f332b45', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/private/*', 'server_private', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/threads/*', 'f7b6fa54ff78', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/threads/*', 'threads', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/threads/*/messages/*', 'c1b0b64512a0', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/threads/*/messages/*', 'thread_messages', '{server_id,thread_id,id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/threads/*/typing/*', 'ff9434bb3575', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/threads/*/typing/*', 'thread_typing', '{server_id,thread_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('servers/*/webhooks/*', '4b18862eb9ec', $_$insert into fx.routes (pattern, tbl, cols, told) values ('servers/*/webhooks/*', 'server_webhooks', '{server_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopAvatar/*', '1387a4092e37', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopAvatar/*', 'shop_avatar', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopBadges/*', 'aa028921adbd', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopBadges/*', 'shop_badges', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopBanners/*', '7790639c128c', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopBanners/*', 'shop_banners', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopDecorations/*', '213d8afc910a', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopDecorations/*', 'shop_decorations', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopNameplates/*', 'da5c6c45c24e', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopNameplates/*', 'shop_nameplates', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopPrices/*', 'afe784ae65cc', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopPrices/*', 'shop_prices', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopProfileEffects/*', '1ddc66076f1b', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopProfileEffects/*', 'shop_profile_effects', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopProfileFrames/*', '88ca91fea14e', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopProfileFrames/*', 'shop_profile_frames', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('shopThemes/*', '6631abf96d2d', $_$insert into fx.routes (pattern, tbl, cols, told) values ('shopThemes/*', 'shop_themes', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('site_gavinperri_doc/*', '9f899386689a', $_$insert into fx.routes (pattern, tbl, cols, told) values ('site_gavinperri_doc/*', 'site_gavinperri_doc', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('site_gavinperri_doc/*/history/*', 'dffd9d5eee6d', $_$insert into fx.routes (pattern, tbl, cols, told) values ('site_gavinperri_doc/*/history/*', 'site_gavinperri_history', '{doc_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('site_gavinperri_images/*', 'b400b02718de', $_$insert into fx.routes (pattern, tbl, cols, told) values ('site_gavinperri_images/*', 'site_gavinperri_images', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('stickers/*', 'd4c1fd0c6fc8', $_$insert into fx.routes (pattern, tbl, cols, told) values ('stickers/*', 'stickers', '{id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('users/*', 'df0ae1aba87c', $_$insert into fx.routes (pattern, tbl, cols, told) values ('users/*', 'users', '{id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('users/*/mentions/*', '9940f2172138', $_$insert into fx.routes (pattern, tbl, cols, told) values ('users/*/mentions/*', 'user_mentions', '{user_id,id}', 't') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('users/*/meta/*', '96af6fd8e5b0', $_$insert into fx.routes (pattern, tbl, cols, told) values ('users/*/meta/*', 'user_meta', '{user_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$),
('users/*/privateNotes/*', '48d7d6388bd0', $_$insert into fx.routes (pattern, tbl, cols, told) values ('users/*/privateNotes/*', 'user_notes', '{user_id,id}', 'f') on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols, told = excluded.told$_$)) v;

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
           order by array_position(array['schema', 'function', 'table', 'table rights', 'columns', 'constraint', 'index', 'trigger', 'rule', 'delete events', 'live settings', 'live table', 'path'], a.kind), a.name loop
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
  insert into fx.parts (kind, name, print) values ('version', 'sql', '26');
  perform set_config('fx.repaired', array_to_string(done, ', '), true), set_config('fx.not_repaired', array_to_string(failed, E'\n'), true);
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
      format('OK. SQL 26 is in: all %s parts are the same as tested%s.', (select count(*) from fx.parts p where p.kind <> 'version'), case when t.j->>0 <> '0' then format(', and all %s things tried out work', t.j->>0) else '' end) end as line from t
  union all select 2, 'Repaired: ' || current_setting('fx.repaired', true) where coalesce(current_setting('fx.repaired', true), '') <> ''
  union all select b.n, b.line from bad b
  union all select 7, 'Nothing could be tried out here: ' || (t.j->>1) from t where t.j->>0 = '0'
) s order by s.n, s.line;
