-- Frixion on Supabase, part 23: speed (v4.88). Who may read and write what stays exactly as it was; the checks behind it
-- are just cheaper. Safe to run twice. Nothing is deleted and no document changes.
--
-- What was slow (measured 2026-12-21): the read rules ran for every row a list looked at, each time unpacking the asker's
-- whole profile and planning their little helper queries again, so one page load kept the database's processor busy for
-- seconds and everything else waited in line.
--   1. The helpers the rules call most are PL/pgSQL now: Postgres keeps their plans instead of making them again per call.
--   2. Who's asking, and whether they may read a conversation or channel, is worked out once per request, not per row.
--   3. Saving unpacks a document once (a big profile used to be unpacked about a hundred times).
--   4. public.fx_load(): many reads in one request, each with the same rules as on its own.
--   5. The read rules use all that.

-- ---------- 1. the small helpers ----------
create or replace function fx.set_of(d jsonb, f text) returns text[] language plpgsql immutable as $$
declare l jsonb := d->f;
begin
  if jsonb_typeof(l) is distinct from 'array' then return '{}'; end if;
  return coalesce(array(select distinct x from jsonb_array_elements_text(l) x order by x), '{}');
end $$;
create or replace function fx.list_of(d jsonb, f text) returns text[] language plpgsql immutable as $$
declare l jsonb := d->f;
begin
  if jsonb_typeof(l) is distinct from 'array' then return '{}'; end if;
  return coalesce(array(select x from jsonb_array_elements_text(l) with ordinality t(x, n) order by n), '{}');
end $$;
create or replace function fx.only_added(old jsonb, new jsonb, f text, name text) returns boolean language plpgsql immutable as $$
declare a text[] := fx.set_of(old, f); b text[] := fx.set_of(new, f);
begin
  return b = array(select distinct x from unnest(a || only_added.name) x order by x);
end $$;
create or replace function fx.only_taken_out(old jsonb, new jsonb, f text, name text) returns boolean language plpgsql immutable as $$
declare a text[] := fx.set_of(old, f); b text[] := fx.set_of(new, f);
begin
  return b = array(select x from unnest(a) x where x <> only_taken_out.name order by x);
end $$;
create or replace function fx.only_friends_added(m fx.person, before text[], d jsonb) returns boolean language plpgsql immutable as $$
declare f text[] := fx.set_of(m.u, 'friends') || m.name; now_in text[] := fx.set_of(d, 'participants');
begin
  return not exists (select 1 from unnest(now_in) x where not x = any(before) and not x = any(f));
end $$;
-- which top-level fields differ: one pass over each document (it looked every field up in both, unpacking them each time)
create or replace function fx.changed(old jsonb, new jsonb) returns text[] language plpgsql immutable as $$
begin
  return coalesce(array(
    select coalesce(o.key, n.key) k
    from jsonb_each(case when jsonb_typeof(old) = 'object' then old else '{}'::jsonb end) o
    full join jsonb_each(case when jsonb_typeof(new) = 'object' then new else '{}'::jsonb end) n on n.key = o.key
    where o.value is distinct from n.value order by k), '{}');
end $$;
create or replace function fx.plain_colors(k text[], d jsonb, premium boolean) returns boolean language plpgsql immutable as $$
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
end $$;

-- ---------- 2. who's asking ----------
-- The same person as before. What a profile owns and its game saves stay out of `u`: no rule reads them there, and they
-- are most of a big profile's size, which went along into every check.
create or replace function fx.who() returns fx.person language plpgsql stable security definer set search_path = '' as $$
declare s text := fx.sub(); d jsonb; m fx.person;
begin
  m.ok := false; m.rank := 0; m.u := '{}'::jsonb;
  if s is null then return m; end if;
  select a.data->>'username' into m.name from public.accounts a where a.id = s;
  if m.name is null then return m; end if;
  select p.data - array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners',
                        'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts', 'favorites', 'deliveries', 'tb'] into d
    from public.users p where p.id = m.name;
  if d is null then return m; end if;
  m.ok := coalesce(d->>'authUid' = s, false);
  m.rank := coalesce(fx.rank_of(d), 0);
  m.u := d;
  return m;
end $$;
create or replace function fx.user_data(name text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return (select u.data || '{}'::jsonb from public.users u where u.id = user_data.name);
end $$;
create or replace function fx.blocks_me(m fx.person, name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return not (m.rank >= 3 and not fx.is_true(m.u->'sfMode'))
     and coalesce((select m.name = any(fx.set_of(b.data, 'list')) from public.user_meta b where b.user_id = blocks_me.name and b.id = 'blocks'), false)
     and fx.rank_of(coalesce(fx.user_data(blocks_me.name), '{}'::jsonb)) >= m.rank;
end $$;

-- For the read rules: {their username, the same but null while they're banned, their rank}; nobody is {null, null, 0}.
-- Kept for the rest of the request, together with the sign-in it was worked out for: Realtime asks for many people in one
-- go, so it only counts while the sign-in is the same one. Never kept inside a save, where a batch changes things on its way.
create or replace function fx.asker() returns text[] language plpgsql stable as $$
declare c text; m fx.person; a text[]; reading boolean := coalesce(current_setting('fx.before', true), '') = '';
begin
  if reading then
    c := coalesce(current_setting('request.jwt.claims', true), '') || '|' || coalesce(current_setting('request.jwt.claim', true), '');
    if current_setting('fx.asked', true) = c then return current_setting('fx.asker', true)::text[]; end if;
  end if;
  m := fx.who();
  a := array[case when m.ok then m.name end, case when fx.active(m) then m.name end, (case when m.ok then m.rank else 0 end)::text];
  if reading then perform set_config('fx.asker', a::text, true), set_config('fx.asked', c, true); end if;
  return a;
end $$;
create or replace function fx.me() returns text language sql stable as $$ select (fx.asker())[1] $$;
create or replace function fx.me_active() returns text language sql stable as $$ select (fx.asker())[2] $$;
create or replace function fx.me_rank() returns int language sql stable as $$ select ((fx.asker())[3])::int $$;
-- Frixion staff who aren't banned see every server, DM and group (as before)
create or replace function fx.me_sees_all() returns boolean language sql stable as $$ select fx.me_active() is not null and fx.me_rank() >= 1 $$;
-- is this username in a list? (only a text entry counts as a name)
create or replace function fx.has_name(l jsonb, name text) returns boolean language plpgsql immutable as $$
begin
  return name is not null and jsonb_typeof(l) is not distinct from 'array' and l ? name;
end $$;

-- ---------- conversations, servers, channels, threads ----------
-- (unpacked once here: a stored document is compressed, and every look inside it would unpack it again)
create or replace function fx.conv_of(tbl text, conv_id text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fx.ok_id(conv_id) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got(case when tbl = 'dm_messages' then 'dms/' else 'groupDMs/' end || conv_id); end if;
  if tbl = 'dm_messages' then return (select c.data || '{}'::jsonb from public.dms c where c.id = conv_of.conv_id); end if;
  return (select c.data || '{}'::jsonb from public.group_dms c where c.id = conv_of.conv_id);
end $$;
create or replace function fx.srv(sid text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not fx.ok_id(sid) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid); end if;
  return (select s.data || '{}'::jsonb from public.servers s where s.id = sid);
end $$;
create or replace function fx.chan(sid text, cid text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (fx.ok_id(sid) and fx.ok_id(cid)) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid || '/channels/' || cid); end if;
  return (select c.data || '{}'::jsonb from public.channels c where c.server_id = sid and c.id = cid);
end $$;
create or replace function fx.thread_of(sid text, tid text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (fx.ok_id(sid) and fx.ok_id(tid)) then return null; end if;
  if coalesce(current_setting('fx.before', true), '') <> '' then return fx.got('servers/' || sid || '/threads/' || tid); end if;
  return (select t.data || '{}'::jsonb from public.threads t where t.server_id = sid and t.id = tid);
end $$;
create or replace function fx.thread_chan(sid text, tid text) returns jsonb language plpgsql stable as $$
declare t jsonb := fx.thread_of(sid, tid);
begin
  return fx.chan(sid, coalesce(fx.str(t->'channelId'), '-'));
end $$;
create or replace function fx.in_conv(m fx.person, c jsonb) returns boolean language plpgsql stable as $$
begin
  return c is not null and fx.active(m) and coalesce(m.name = any(fx.set_of(c, 'participants')), false);
end $$;
create or replace function fx.role_ow(ow jsonb, mine text[], kind text) returns text[] language plpgsql immutable as $$
begin
  return (select coalesce(array_agg(x), '{}') from unnest(mine[1:4]) r, lateral unnest(fx.list_of(ow->r, kind)) x);
end $$;
-- the same steps in the same order; each list is read once instead of once per permission
create or replace function fx.chan_perms(m fx.person, s jsonb, ch jsonb, p text[]) returns text[] language plpgsql stable as $$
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
end $$;
create or replace function fx.sees_channel(m fx.person, s jsonb, ch jsonb) returns boolean language plpgsql stable as $$
declare p text[];
begin
  if ch is null or not coalesce(fx.in_server(m, s), false) then return false; end if;
  p := fx.perms_in(m, s);
  return fx.can_in_channel(m, s, ch, p, array['viewChannels']);
end $$;
create or replace function fx.thread_sees(m fx.person, s jsonb, sid text, t jsonb) returns boolean language plpgsql stable as $$
declare p text[]; ch jsonb;
begin
  if t is null then return false; end if;
  if not fx.is_true(t->'private') or coalesce(m.name = any(fx.set_of(t, 'members')), false) then return true; end if;
  ch := fx.chan(sid, coalesce(fx.str(t->'channelId'), '-')); p := fx.perms_in(m, s);
  return fx.can_in_channel(m, s, ch, p, array['manageThreads']);
end $$;
create or replace function fx.thread_open(m fx.person, sid text, tid text) returns boolean language plpgsql stable as $$
declare s jsonb := fx.srv(sid); t jsonb := fx.thread_of(sid, tid);
begin
  return fx.thread_sees(m, s, sid, t);
end $$;
create or replace function fx.typing_place_ok(m fx.person, tbl text, a text, b text) returns boolean language plpgsql stable as $$
begin
  if tbl = 'channel_typing' then return fx.sees_channel(m, fx.srv(a), fx.chan(a, b)); end if;
  if tbl = 'thread_typing' then return fx.sees_channel(m, fx.srv(a), fx.thread_chan(a, b)) and fx.thread_open(m, a, b); end if;
  if not fx.ok_id(a) then return false; end if;
  return fx.in_conv(m, fx.got(case when tbl = 'dm_typing' then 'dms/' else 'groupDMs/' end || a));
end $$;

-- May the person asking read what's in this place: a conversation, a channel, a thread, or a server's lists? Everything
-- in one place has the same answer, so it's kept until another place (or another sign-in) comes up, like fx.asker().
create or replace function fx.place_seen(kind text, a text, b text default null) returns boolean language plpgsql stable as $$
declare k text; c text; m fx.person; s jsonb; ok boolean;
begin
  if coalesce(current_setting('fx.before', true), '') = '' then
    -- (the lengths first, so two places can never spell the same key)
    k := format('%s:%s:%s:%s:%s|', length(a), length(b), kind, a, b)
         || coalesce(current_setting('request.jwt.claims', true), '') || '|' || coalesce(current_setting('request.jwt.claim', true), '');
    c := current_setting('fx.saw', true);
    if c = 'y' || k then return true; elsif c = 'n' || k then return false; end if;
  end if;
  m := fx.who();
  if kind in ('dm_messages', 'group_messages') then ok := fx.in_conv(m, fx.conv_of(kind, a));
  elsif kind = 'channel_messages' then ok := fx.sees_channel(m, fx.srv(a), fx.chan(a, b));
  elsif kind = 'thread_messages' then ok := fx.sees_channel(m, fx.srv(a), fx.thread_chan(a, b)) and fx.thread_open(m, a, b);
  elsif kind = 'server' then s := fx.srv(a); ok := fx.in_server(m, s);
  elsif kind in ('channel_typing', 'thread_typing', 'dm_typing', 'group_typing') then ok := fx.typing_place_ok(m, kind, a, b);
  else raise exception 'no such place: %', kind; end if;
  ok := coalesce(ok, false);
  if k is not null then perform set_config('fx.saw', case when ok then 'y' else 'n' end || k, true); end if;
  return ok;
end $$;
-- a thread in a server's list: everyone in the server, and a private one only its people and whoever manages threads
create or replace function fx.thread_seen(sid text, t jsonb) returns boolean language plpgsql stable as $$
declare s jsonb;
begin
  if t is null or not fx.place_seen('server', sid) then return false; end if;
  if not fx.is_true(t->'private') then return true; end if;
  s := fx.srv(sid);
  return coalesce(fx.thread_sees(fx.who(), s, sid, t), false);
end $$;

-- ---------- 3. saving ----------
-- What the batch's documents looked like before it: fx.before is now {"<path>": number}, and each document waits as text
-- in its own setting, fx.before_<number>, so looking one up doesn't read all of them. A profile is only kept when the
-- batch has a code in it (the one rule that compares it); asking for one that wasn't kept stops the save.
create or replace function fx.in_batch(path text) returns boolean language plpgsql stable as $$
declare b text := coalesce(current_setting('fx.before', true), '');
begin
  return b <> '' and coalesce(b::jsonb ? path, false);
end $$;
create or replace function fx.before(path text) returns jsonb language plpgsql stable as $$
declare n text; b text := coalesce(current_setting('fx.before', true), '');
begin
  if b = '' then return null; end if;
  n := b::jsonb ->> path;
  if n is null then return null; end if;
  b := coalesce(current_setting('fx.before_' || n, true), '');
  if b = 'not kept' then raise exception 'the old % wasn''t kept', path; end if;
  return nullif(b, '')::jsonb;
end $$;
-- one document with the database's own rights, unpacked (fx.peek, without building JSON around it)
create or replace function fx.peek_row(tbl text, cols text[], ids text[], lock boolean, out data jsonb, out updated_at text)
language plpgsql security definer set search_path = '' as $$
begin
  execute format('select data, updated_at::text from public.%I where %s%s', tbl, fx.key_where(cols), case when lock then ' for update' else '' end)
    into data, updated_at using ids;
  if jsonb_typeof(data) = 'object' then data := data || '{}'::jsonb; end if;
end $$;
revoke execute on function fx.peek_row(text, text[], text[], boolean) from public, anon;

create or replace function public.fx_commit(writes jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare
  w jsonb; t jsonb; k text; v jsonb; kind text; n int := 0; codes boolean;
  r_tbl text; r_cols text[]; r_ids text[];
  old jsonb; old_at text; new jsonb; new_at text;
  res jsonb := '[]'::jsonb; before jsonb := '{}'::jsonb;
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
        else select x.data into v from fx.peek_row(r_tbl, r_cols, r_ids, false) x; k := coalesce(v::text, ''); end if;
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
    end if;

    -- The write itself: the table's policies and triggers decide. Postgres also wants an UPDATE or DELETE to be able
    -- to read its row, which Firestore never asked (anyone may join a server they can't see yet), so the read policies
    -- let this one row through while it's being written (fx.is_writing), and only then.
    perform set_config('fx.writing', r_tbl || ':' || array_to_string(r_ids, '/'), true);
    if kind = 'verify' then
      null;   -- (nothing written: only the preconditions below)
    elsif kind = 'delete' then
      if old is not null then
        execute format('delete from public.%I where %s', r_tbl, fx.key_where(r_cols)) using r_ids;
        get diagnostics n = row_count;
        if n = 0 then raise exception 'permission denied' using errcode = '42501'; end if;
      end if;
    elsif old is null then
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
  return res;
end $$;

-- A document still can't move to another id. Only tables under a parent (messages, channels, ...) check their other key
-- columns the long way: that turns the whole row into JSON, which a big profile paid for twice on every save.
create or replace function fx.stamp() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

create or replace function fx.users_rules() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

-- ---------- 4. many reads in one request ----------
create or replace function public.fx_get_many(paths jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare p text; res jsonb[] := '{}';   -- (a real list: adding to a JSON one copies all of it again for every document)
begin
  if jsonb_typeof(paths) is distinct from 'array' or jsonb_array_length(paths) > 500 then
    raise exception 'a list of up to 500 paths' using errcode = 'FX400';
  end if;
  for p in select jsonb_array_elements_text(paths) loop
    res := res || (public.fx_get(p) || jsonb_build_object('path', p));
  end loop;
  return to_jsonb(res);
end $$;
-- What a page would have asked one by one: a list of {"path": "users/Amy"} (answered like fx_get) and {"coll": ...,
-- "filters", "orders", "lim", "last"} (like fx_query). It runs as whoever asks and goes through those two functions, so
-- every read has its own rules; one that's refused comes back as {"error": {"code", "message"}} and the rest still answer.
create or replace function public.fx_load(asks jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare a jsonb; r jsonb; res jsonb[] := '{}';
begin
  if jsonb_typeof(asks) is distinct from 'array' or jsonb_array_length(asks) not between 1 and 100 then
    raise exception 'a list of 1 to 100 reads' using errcode = 'FX400';
  end if;
  for a in select * from jsonb_array_elements(asks) loop
    begin
      if a ? 'path' then r := public.fx_get(a->>'path');
      else r := public.fx_query(a->>'coll', coalesce(a->'filters', '[]'::jsonb), coalesce(a->'orders', '[]'::jsonb), (a->>'lim')::int, coalesce((a->>'last')::boolean, false)); end if;
      r := jsonb_build_object('ok', r);
    exception when others then
      r := jsonb_build_object('error', jsonb_build_object('code', sqlstate, 'message', sqlerrm));
    end;
    res := res || r;
  end loop;
  return to_jsonb(res);
end $$;
revoke execute on function public.fx_load(jsonb) from public;
grant execute on function public.fx_load(jsonb) to anon, authenticated, service_role;

-- ---------- 5. the read rules, asked once per request ----------
-- (last, so the live tables are only locked for a moment)
alter policy accounts_read on public.accounts using (id = (select fx.sub()));
alter policy users_read on public.users using ((select fx.signed_in()));
alter policy cards_read on public.server_cards using ((select fx.signed_in()));
alter policy prices_read on public.shop_prices using ((select fx.signed_in()));
do $$
declare t text;
begin
  foreach t in array array['config', 'custom_emojis', 'stickers', 'shop_decorations', 'shop_themes', 'shop_nameplates', 'shop_banners',
                           'shop_profile_effects', 'shop_profile_frames', 'shop_badges', 'garden_seeds', 'garden_sprinklers', 'garden_pets',
                           'rng_saves', 'sac_saves'] loop
    execute format('alter policy %I on public.%I using ((select fx.signed_in()))', t || '_read', t);
  end loop;
end $$;
-- your own things
alter policy meta_own on public.user_meta using (user_id = (select fx.me())) with check (user_id = (select fx.me()));
alter policy notes_author on public.user_notes using (id = (select fx.me())) with check (id = (select fx.me()));
alter policy mentions_read on public.user_mentions using (user_id = (select fx.me()));
alter policy mentions_delete on public.user_mentions using (user_id = (select fx.me()));
alter policy slow_read on public.channel_slow using (id = (select fx.me()) or fx.is_writing('channel_slow', array[server_id, channel_id, id]));
alter policy push_subs_read on public.push_subs using (fx.str(data->'uid') = (select fx.me()) or fx.is_writing('push_subs', array[id]));
alter policy garden_trades_read on public.garden_trades using (fx.str(data->'from') = (select fx.me()) or fx.str(data->'to') = (select fx.me()));
alter policy chess_games_read on public.chess_games using (fx.has_name(data->'players', (select fx.me())));
alter policy loans_read on public.loans
  using (fx.str(data->'from') = (select fx.me()) or fx.str(data->'to') = (select fx.me()) or (select fx.me_rank()) >= 1);
alter policy devices_list on public.devices
  using ((select fx.me_rank()) = 3 or fx.has_name(data->'accounts', (select fx.me())) or fx.is_writing('devices', array[id]));
-- staff
alter policy codes_list on public.redeem_codes using ((select fx.me_rank()) >= 1 or fx.is_writing('redeem_codes', array[id]));
alter policy orb_days_list on public.orb_days using ((select fx.me_rank()) >= 1);
alter policy eggs_list on public.eggs using ((select fx.me_rank()) >= 1);
alter policy discord_links_read on public.discord_links using ((select fx.me_rank()) >= 1 or fx.is_writing('discord_links', array[id]));
alter policy rng_codes_list on public.rng_codes using ((select fx.me_rank()) >= 2 or fx.is_writing('rng_codes', array[id]));
alter policy banned_hw_list on public.banned_hw using ((select fx.me_rank()) = 3 or fx.is_writing('banned_hw', array[id]));
alter policy login_codes_read on public.login_codes using ((select fx.me_rank()) = 3);
alter policy ips_read on public.ips using ((select fx.me_rank()) = 3);
alter policy banned_ips_read on public.banned_ips using ((select fx.me_rank()) = 3);
-- conversations and servers
alter policy dms_read on public.dms
  using ((select fx.me_sees_all()) or fx.has_name(data->'participants', (select fx.me_active())) or fx.is_writing('dms', array[id]));
alter policy group_dms_read on public.group_dms
  using ((select fx.me_sees_all()) or fx.has_name(data->'participants', (select fx.me_active())) or fx.is_writing('group_dms', array[id]));
alter policy servers_read on public.servers
  using ((select fx.me_sees_all()) or fx.has_name(data->'members', (select fx.me_active())) or fx.is_writing('servers', array[id]));
alter policy channels_read on public.channels using (fx.place_seen('server', server_id) or fx.is_writing('channels', array[server_id, id]));
alter policy categories_read on public.categories using (fx.place_seen('server', server_id) or fx.is_writing('categories', array[server_id, id]));
alter policy server_events_read on public.server_events using (fx.place_seen('server', server_id) or fx.is_writing('server_events', array[server_id, id]));
alter policy threads_read on public.threads using (fx.thread_seen(server_id, data) or fx.is_writing('threads', array[server_id, id]));
alter policy dm_messages_read on public.dm_messages using (fx.place_seen('dm_messages', conv_id) or fx.is_writing('dm_messages', array[conv_id, id]));
alter policy group_messages_read on public.group_messages using (fx.place_seen('group_messages', conv_id) or fx.is_writing('group_messages', array[conv_id, id]));
alter policy channel_messages_read on public.channel_messages
  using (fx.place_seen('channel_messages', server_id, channel_id) or fx.is_writing('channel_messages', array[server_id, channel_id, id]));
alter policy thread_messages_read on public.thread_messages
  using (fx.place_seen('thread_messages', server_id, thread_id) or fx.is_writing('thread_messages', array[server_id, thread_id, id]));
alter policy channel_typing_read on public.channel_typing
  using (fx.place_seen('channel_typing', server_id, channel_id) or fx.is_writing('channel_typing', array[server_id, channel_id, id]));
alter policy thread_typing_read on public.thread_typing
  using (fx.place_seen('thread_typing', server_id, thread_id) or fx.is_writing('thread_typing', array[server_id, thread_id, id]));
alter policy dm_typing_read on public.dm_typing using (fx.place_seen('dm_typing', conv_id) or fx.is_writing('dm_typing', array[conv_id, id]));
alter policy group_typing_read on public.group_typing using (fx.place_seen('group_typing', conv_id) or fx.is_writing('group_typing', array[conv_id, id]));

-- Big documents pack and unpack several times faster with lz4, where the database has it (new saves only; the old ones
-- stay readable as they are).
do $$
begin
  alter table public.users alter column data set compression lz4;
  alter table public.servers alter column data set compression lz4;
exception when others then null;
end $$;

notify pgrst, 'reload schema';   -- (so the new function can be called right away)
