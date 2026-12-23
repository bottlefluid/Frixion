-- Frixion on Supabase, part 25 (v4.92). Run the whole file once in the SQL Editor, after 024. Safe to run twice.
-- It only deletes what no page can open any more: the messages of DMs, groups, servers, channels and threads that are
-- already gone. Supabase asks about "destructive operations" because of those lines.

-- ---------- 1. Counting someone's own messages ----------
-- Counts someone's own messages between two moments, by month, hour, day, DM and server. Only the server's secret key may
-- call it (functions/_lib/frixion-recap.js, which only ever asks for the person who is signed in).
create or replace function public.fx_recap(who text, zone text, from_ms numeric, to_ms numeric) returns jsonb
language plpgsql stable set search_path = '' as $$
declare z text := zone; res jsonb;
begin
  begin
    perform now() at time zone z;
  exception when others then
    z := 'America/New_York';
  end;
  with m as (
    select 's' k, server_id p, data from public.channel_messages where data->>'uid' = who
    union all select 's', server_id, data from public.thread_messages where data->>'uid' = who
    union all select 'd', conv_id, data from public.dm_messages where data->>'uid' = who
    union all select 'g', conv_id, data from public.group_messages where data->>'uid' = who
  ), t as materialized (
    select k, p, to_timestamp((fx.ts(data->'createdAt') / 1000)::double precision) at time zone z l from m
    where fx.ts(data->'createdAt') >= from_ms and fx.ts(data->'createdAt') < to_ms and not data ? 'system'
  )
  select jsonb_build_object(
    'total', (select count(*) from t),
    'months', (select coalesce(jsonb_object_agg(x.a, x.n), '{}'::jsonb) from (select extract(month from l)::int a, count(*) n from t group by 1) x),
    'hours', (select coalesce(jsonb_object_agg(x.a, x.n), '{}'::jsonb) from (select extract(hour from l)::int a, count(*) n from t group by 1) x),
    'days', (select coalesce(jsonb_agg(jsonb_build_array(x.a, x.n)), '[]'::jsonb) from (select to_char(l, 'YYYY-MM-DD') a, count(*) n from t group by 1 order by 2 desc, 1 limit 1) x),
    'dms', (select coalesce(jsonb_agg(jsonb_build_array(x.p, x.n) order by x.n desc, x.p), '[]'::jsonb) from (select p, count(*) n from t where k = 'd' group by 1 order by 2 desc, 1 limit 6) x),
    'servers', (select coalesce(jsonb_agg(jsonb_build_array(x.p, x.n) order by x.n desc, x.p), '[]'::jsonb) from (select p, count(*) n from t where k = 's' group by 1 order by 2 desc, 1 limit 6) x)
  ) into res;
  return res;
end $$;
revoke execute on function public.fx_recap(text, text, numeric, numeric) from public, anon, authenticated;
grant execute on function public.fx_recap(text, text, numeric, numeric) to service_role;

-- ---------- 2. Notifications ----------
-- Push subscriptions: as before, and only at a real push service (the same list as PUSH_HOST in functions/api/push), at most 20 per person.
create or replace function fx.push_rules() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

-- A note for someone your message mentions: as before, and only if that person can see the channel (or the private thread) it's in.
create or replace function fx.mention_create_ok(m fx.person, username text, d jsonb) returns boolean language plpgsql stable as $$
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
end $$;

-- ---------- 3. Shop: Premium codes and who may change an item ----------
-- (007's) One payment of 1,400 Orbs, one Premium code of at most 30 days, as in the page.
create or replace function fx.buying_premium_code(m fx.person, d jsonb) returns boolean language sql stable as $$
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
$$;

-- (023's public.fx_commit) A batch with a code in it locks the buyer's profile before it notes their Orbs.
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

-- Who may change or delete something staff made for the Shop, as canEditShopItem() in script.js has it: whoever made it,
-- the same rank or higher, and a Co-Owner on an Owner's item unless that Owner turned it off. No maker on record: any staff.
create or replace function fx.may_edit_item(m fx.person, item jsonb) returns boolean language plpgsql stable set search_path = '' as $$
declare maker text := fx.str(item->'createdBy'); theirs jsonb; r int;
begin
  if coalesce(maker, '') = '' or maker = m.name then return true; end if;
  theirs := fx.user_data(maker);
  r := coalesce(fx.rank_of(theirs), 0);
  return m.rank >= r or (m.rank = 2 and r = 3 and coalesce(theirs->'a11yCoOwnerEditShop', 'true'::jsonb) <> 'false'::jsonb);
end $$;

-- That lock on the lists where one config document holds many items (songs, pings, bundles): every entry that's changed or
-- gone needs it. Songs also: an Admin changes only their name, description, price, Featured, font and whether they're for sale;
-- their files, and deleting one, are for the Owner and Co-Owners. (New entries are free for whoever may write the document.)
create or replace function fx.item_list_ok(m fx.person, id text, old jsonb, new jsonb) returns boolean language plpgsql stable set search_path = '' as $$
declare k text;
begin
  foreach k in array fx.changed(old, new) loop
    if not (old ? k) then continue; end if;
    if not fx.may_edit_item(m, old->k) then return false; end if;
    if new ? k and (old->k->'createdBy') is distinct from (new->k->'createdBy') then return false; end if;
    if id = 'customMusic' and m.rank < 2
       and not (jsonb_typeof(new->k) = 'object'
                and fx.changed(old->k, new->k) <@ array['name', 'desc', 'price', 'featured', 'font', 'disabled']) then return false; end if;
  end loop;
  return true;
end $$;

-- (022's fx.published_rules) With the lock added for the Shop's tables and for config/customMusic, customPings and shopBundles.
create or replace function fx.published_rules() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

-- ---------- 4. Sign-up, friends, DMs and the word filter ----------
-- A new username is 3 to 24 letters, numbers or underscores and not one that @everyone or @here use,
-- and a new profile says it was made now (024's fx.user_create_ok, with those two added).
create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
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
$$;

-- On your own friends list you only take people off, or add someone who asked you or already has you on theirs
-- (accepting a request changes both accounts in one save, yours first).
create or replace function fx.own_friends_ok(m fx.person, k text[], old jsonb, d jsonb) returns boolean language plpgsql stable as $$
begin
  if not ('friends' = any(k)) then return true; end if;
  return not exists (
    select 1 from unnest(fx.set_of(d, 'friends')) x
    where not x = any(fx.set_of(old, 'friends'))
      and not coalesce((select m.name = any(fx.set_of(u, 'outgoingRequests') || fx.set_of(u, 'friends')) from fx.user_data(x) u), false));
end $$;
-- (024's fx.self_edit, with fx.own_friends_ok added)
create or replace function fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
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
$$;

-- A DM's id is its two usernames joined with "_". Two pairs can join to the same id ("ann_bob" with "zed",
-- "ann" with "bob_zed"): when another pair has it already, "-" joins them instead (dmWith() in script.js). And the other
-- account has to exist (006's fx.dm_create_ok, with those two added).
create or replace function fx.dm_create_ok(m fx.person, did text, d jsonb) returns boolean language plpgsql stable as $$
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
end $$;

-- The word filter also runs in the database, on every new or edited message. The same matching as censorWord() in script.js and functions/_lib/frixion-filter.js.
create or replace function fx.censor_word(t text, word text) returns text language plpgsql immutable set search_path = '' as $$
declare
  leet constant jsonb := '{"a":"a4@","b":"b8","e":"e3","g":"g9","i":"i1!|","l":"l1","o":"o0","s":"s5$","t":"t7","z":"z2"}';
  w text := replace(replace(lower(word), '$', 's'), '@', 'a'); re text; parts text[]; hits text[]; res text;
begin
  select string_agg(case when leet ? c then '[' || (leet->>c) || ']' else c end || '+', '[^[:alnum:]]*' order by n) into re
    from regexp_split_to_table(w, '') with ordinality x(c, n)
    where c ~ '[[:alnum:]]' or (ascii(c) > 127 and c !~ '[[:space:][:punct:]]');
  if re is null then return t; end if;
  re := '(?<![[:alnum:]])' || re || '(?![[:alnum:]])';
  if t !~* re then return t; end if;
  hits := array(select h[1] from regexp_matches(t, '(' || re || ')', 'gi') h);
  parts := regexp_split_to_array(t, re, 'i');
  res := parts[1];
  for i in 1 .. cardinality(hits) loop
    res := res || case when (word ~ '[[:alpha:]]' and hits[i] !~ '[[:alpha:]@!|]|[$][$]')
                         or (word !~ '[''’]' and hits[i] ~* '^((s?he|we|i|it|you|they|who|that|there|here|where|what|how|let)[''’](ll|re|ve|s|d|m)|(ca|do|wo|is|are|was|were|has|have|had|did|does|could|would|should|might|must|need|ai)n[''’]t)$') then hits[i] else '[CENSORED]' end || coalesce(parts[i + 1], '');
  end loop;
  return res;
end $$;
-- (not security definer: fx.trusted() has to see who's really asking. The Owner and Co-Owners are exempt, unless /sfmode is on. If the
-- filter itself ever fails, the message still goes through.)
create or replace function fx.words_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; f jsonb; w text; t text; fw text;
begin
  if fx.trusted() then return new; end if;
  t := fx.str(new.data->'text'); fw := fx.str(new.data->'forwarded'->'text');
  if tg_op = 'UPDATE' and t is not distinct from fx.str(old.data->'text') and fw is not distinct from fx.str(old.data->'forwarded'->'text') then return new; end if;
  if coalesce(t, '') = '' and coalesce(fw, '') = '' then return new; end if;
  f := fx.got('config/filter');
  if f is null or f->'enabled' = 'false'::jsonb or cardinality(fx.set_of(f, 'words')) = 0 then return new; end if;
  m := fx.who();
  if m.ok and m.rank >= 2 and not fx.is_true(m.u->'sfMode') then return new; end if;
  foreach w in array fx.set_of(f, 'words') loop
    if w = any(fx.set_of(f, 'disabledWords')) then continue; end if;
    if t <> '' then t := fx.censor_word(t, w); end if;
    if fw <> '' then fw := fx.censor_word(fw, w); end if;
  end loop;
  if t is distinct from fx.str(new.data->'text') then new.data := jsonb_set(new.data, '{text}', to_jsonb(t)); end if;
  if fw is distinct from fx.str(new.data->'forwarded'->'text') then new.data := jsonb_set(new.data, '{forwarded,text}', to_jsonb(fw)); end if;
  return new;
exception when others then return new;
end $$;
-- (triggers go by name: after `rules` and `stamp`)
create or replace trigger words before insert or update on public.channel_messages for each row execute function fx.words_rules();
create or replace trigger words before insert or update on public.thread_messages for each row execute function fx.words_rules();
create or replace trigger words before insert or update on public.dm_messages for each row execute function fx.words_rules();
create or replace trigger words before insert or update on public.group_messages for each row execute function fx.words_rules();

-- ---------- 5. Roles, and what a deleted server, channel or thread takes along ----------
-- Every role of a server counts, not only its first 8 (fx.role_perms_of from 004).
create or replace function fx.role_perms_of(m fx.person, s jsonb) returns text[] language plpgsql stable as $$
declare roles jsonb; mine text[]; p text[] := '{}'; r jsonb;
begin
  roles := case when jsonb_typeof(s->'roles') = 'array' then s->'roles' else '[]'::jsonb end;
  mine := fx.list_of(case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end, m.name);
  for r in select x from jsonb_array_elements(roles) with ordinality t(x, n) order by n loop
    if jsonb_typeof(r) = 'object' and ((r->>'id') = 'everyone' or (r->>'id') = any(mine)) then p := p || fx.list_of(r, 'permissions'); end if;
  end loop;
  if jsonb_array_length(roles) > 0 and (roles->0->>'id') is not distinct from 'everyone' and fx.is_true(roles->0->'permsV2') then return p; end if;
  return p || fx.everyone_defaults();
end $$;

-- In a channel's own permissions every role a person has counts, not only their first 4 (fx.role_ow from 023).
create or replace function fx.role_ow(ow jsonb, mine text[], kind text) returns text[] language plpgsql immutable as $$
begin
  return (select coalesce(array_agg(x), '{}') from unnest(mine) r, lateral unnest(fx.list_of(ow->r, kind)) x);
end $$;

-- Whoever leaves a server, or is kicked or banned, loses their roles there, so coming back doesn't bring them back. (After "rules" by name: the change itself is judged first.)
create or replace function fx.forget_left_members() returns trigger language plpgsql as $$
declare gone text[];
begin
  if jsonb_typeof(new.data->'memberRoles') is distinct from 'object' or new.data->'members' is not distinct from old.data->'members' then return new; end if;
  gone := array(select x from unnest(fx.list_of(old.data, 'members')) x where not x = any(fx.list_of(new.data, 'members')));
  if cardinality(gone) > 0 then new.data := jsonb_set(new.data, '{memberRoles}', (new.data->'memberRoles') - gone); end if;
  return new;
end $$;
create or replace trigger rules_left before update on public.servers for each row execute function fx.forget_left_members();

-- A deleted thread takes its messages along.
create or replace function fx.thread_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.thread_messages where server_id = old.server_id and thread_id = old.id;
  delete from public.thread_typing where server_id = old.server_id and thread_id = old.id;
  return null;
end $$;
revoke execute on function fx.thread_gone() from public;
create or replace trigger gone after delete on public.threads for each row execute function fx.thread_gone();

-- A deleted channel takes its messages and threads along.
create or replace function fx.channel_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.channel_messages where server_id = old.server_id and channel_id = old.id;
  delete from public.channel_slow where server_id = old.server_id and channel_id = old.id;
  delete from public.channel_typing where server_id = old.server_id and channel_id = old.id;
  delete from public.threads where server_id = old.server_id and data->>'channelId' = old.id;
  return null;
end $$;
revoke execute on function fx.channel_gone() from public;
create or replace trigger gone after delete on public.channels for each row execute function fx.channel_gone();

-- A deleted server takes everything in it along.
create or replace function fx.server_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.channels where server_id = old.id;
  delete from public.threads where server_id = old.id;
  delete from public.categories where server_id = old.id;
  delete from public.server_events where server_id = old.id;
  delete from public.server_webhooks where server_id = old.id;
  delete from public.channel_messages where server_id = old.id;
  delete from public.thread_messages where server_id = old.id;
  delete from public.channel_slow where server_id = old.id;
  return null;
end $$;
revoke execute on function fx.server_gone() from public;
create or replace trigger gone after delete on public.servers for each row execute function fx.server_gone();

-- What earlier deleted servers, channels and threads left behind.
delete from public.channels x where not exists (select 1 from public.servers s where s.id = x.server_id);
delete from public.categories x where not exists (select 1 from public.servers s where s.id = x.server_id);
delete from public.server_events x where not exists (select 1 from public.servers s where s.id = x.server_id);
delete from public.server_webhooks x where not exists (select 1 from public.servers s where s.id = x.server_id);
delete from public.threads x where not exists (select 1 from public.channels c where c.server_id = x.server_id and c.id = x.data->>'channelId');
delete from public.channel_messages x where not exists (select 1 from public.channels c where c.server_id = x.server_id and c.id = x.channel_id);
delete from public.channel_slow x where not exists (select 1 from public.channels c where c.server_id = x.server_id and c.id = x.channel_id);
delete from public.thread_messages x where not exists (select 1 from public.threads t where t.server_id = x.server_id and t.id = x.thread_id);

-- Roles still kept for people who left earlier.
update public.servers s set data = jsonb_set(s.data, '{memberRoles}',
    coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(s.data->'memberRoles') e where e.key = any(fx.list_of(s.data, 'members'))), '{}'::jsonb))
  where jsonb_typeof(s.data->'memberRoles') = 'object' and jsonb_typeof(s.data->'members') = 'array'
    and exists (select 1 from jsonb_object_keys(s.data->'memberRoles') k where not k = any(fx.list_of(s.data, 'members')));

-- ---------- 6. Messages: what they may look like, edits, votes, quotes ----------
-- a field that is missing, null or text
create or replace function fx.text_or_none(j jsonb) returns boolean language sql immutable as $$
  select coalesce(jsonb_typeof(j) in ('string', 'null'), true)
$$;
-- a list of files as a message carries them
create or replace function fx.files_ok(j jsonb) returns boolean language plpgsql immutable as $$
begin
  if j is null or jsonb_typeof(j) = 'null' then return true; end if;
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) > 200 then return false; end if;
  return not exists (select 1 from jsonb_array_elements(j) a where jsonb_typeof(a) <> 'object'
                     or not (fx.text_or_none(a->'url') and fx.text_or_none(a->'name') and fx.text_or_none(a->'type')));
end $$;
-- The fields k of a message have the shape the page can draw.
create or replace function fx.msg_shape_ok(k text[], d jsonb) returns boolean language plpgsql immutable as $$
declare f text; j jsonb;
begin
  foreach f in array k loop
    j := d->f;
    if j is null or jsonb_typeof(j) = 'null' then continue; end if;
    if f in ('username', 'type', 'gifUrl', 'system', 'place') then
      if jsonb_typeof(j) <> 'string' then return false; end if;
    elsif f = 'targets' then
      if jsonb_typeof(j) <> 'array' then return false; end if;
      if exists (select 1 from jsonb_array_elements(j) x where jsonb_typeof(x) <> 'string') then return false; end if;
    elsif f = 'attachments' then
      if not fx.files_ok(j) then return false; end if;
    elsif f = 'attachment' then
      if not fx.files_ok(jsonb_build_array(j)) then return false; end if;
    elsif f in ('sticker', 'poll', 'replyTo', 'forwarded', 'terminal') then
      if jsonb_typeof(j) <> 'object' then return false; end if;
      if not (fx.text_or_none(j->'name') and fx.text_or_none(j->'dataUrl') and fx.text_or_none(j->'question') and fx.text_or_none(j->'id')
              and fx.text_or_none(j->'uid') and fx.text_or_none(j->'username') and fx.text_or_none(j->'text') and fx.text_or_none(j->'from')
              and fx.text_or_none(j->'where') and fx.text_or_none(j->'gifUrl') and fx.files_ok(j->'attachments')) then return false; end if;
      if f = 'forwarded' and coalesce(jsonb_typeof(j->'sticker'), 'null') not in ('object', 'null') then return false; end if;
      if f = 'poll' then
        if jsonb_typeof(j->'question') is distinct from 'string' or jsonb_typeof(j->'answers') is distinct from 'array'
           or coalesce(jsonb_typeof(j->'votes'), 'object') <> 'object' then return false; end if;
        if jsonb_array_length(j->'answers') not between 1 and 10 or exists (select 1 from jsonb_array_elements(j->'answers') a
           where jsonb_typeof(a) <> 'object' or not (fx.text_or_none(a->'text') and fx.text_or_none(a->'emoji'))) then return false; end if;
      end if;
    end if;
  end loop;
  return true;
end $$;

-- (019's, plus: the shape above, and a new message brings no reactions and no votes along)
create or replace function fx.new_author_is_me(m fx.person, d jsonb) returns boolean language sql stable as $$
  select coalesce(fx.str(d->'uid') = m.name, false) and fx.fresh_and_small(d, m) and not (fx.keys(d) && array['ext', 'reactions', 'lastReaction'])
     and fx.msg_shape_ok(fx.keys(d), d) and coalesce(d->'poll'->'votes', '{}'::jsonb) in ('{}'::jsonb, 'null'::jsonb)
$$;
-- A reply names the author of a message that is really in the same place (base: the path of its messages).
create or replace function fx.reply_ok(base text, d jsonb) returns boolean language plpgsql stable as $$
declare r jsonb := d->'replyTo'; o jsonb;
begin
  if r is null or jsonb_typeof(r) = 'null' then return true; end if;
  if jsonb_typeof(r) <> 'object' or not coalesce(fx.ok_id(fx.str(r->'id')), false) then return false; end if;
  o := fx.got(base || (r->>'id'));
  return o is not null and coalesce(fx.str(o->'uid') = fx.str(r->'uid'), false);
end $$;

-- A vote: only your own, before the poll ends, for answers it has, and more than one only where that's allowed.
create or replace function fx.vote_ok(m fx.person, old jsonb, d jsonb) returns boolean language plpgsql stable as $$
declare v jsonb; n int;
begin
  if jsonb_typeof(old->'poll') is distinct from 'object' or not coalesce(fx.only_my_entry(m, old, d, 'poll', 'votes'), false) then return false; end if;
  if fx.ts(old->'poll'->'expiresAt') <= fx.now_ms() then return false; end if;
  v := d->'poll'->'votes'->m.name;
  if v is null then return true; end if;
  if jsonb_typeof(v) <> 'array' then return false; end if;
  n := jsonb_array_length(v);
  if n < 1 or (n > 1 and not fx.is_true(old->'poll'->'allowMultiple')) then return false; end if;
  if exists (select 1 from jsonb_array_elements(v) x where not coalesce(fx.is_int(x), false)) then return false; end if;
  return (select count(distinct x) = n and min((x #>> '{}')::numeric) >= 0 and max((x #>> '{}')::numeric) < fx.arr_len(old->'poll'->'answers')
          from jsonb_array_elements(v) x);
end $$;
-- (019's, plus: your own poll only takes your vote, a quote can't be changed afterwards, and what changes keeps its shape)
create or replace function fx.own_edit(m fx.person, k text[], old jsonb, d jsonb) returns boolean language sql stable as $$
  select fx.is_mine(m, old) and not (k && array['uid', 'createdAt', 'ext', 'replyTo'])
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('text' = any(k)) or fx.text_fits(d->'text', m))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and fx.msg_shape_ok(k, d)
$$;
-- (005's, with fx.vote_ok)
create or replace function fx.dm_others_edit(m fx.person, k text[], old jsonb, d jsonb) returns boolean language sql stable as $$
  select k <@ array['reactions', 'lastReaction', 'poll', 'wordle']
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and (not ('wordle' = any(k)) or fx.only_my_entry(m, old, d, 'wordle', 'plays'))
$$;
-- (005's, with fx.vote_ok)
create or replace function fx.server_others_edit(m fx.person, k text[], p text[], old jsonb, d jsonb) returns boolean language sql stable as $$
  select k <@ array['reactions', 'lastReaction', 'poll', 'wordle', 'thread', 'pinned', 'text', 'edited', 'attachments', 'attachment']
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('poll' = any(k)) or fx.vote_ok(m, old, d))
     and (not ('wordle' = any(k)) or fx.only_my_entry(m, old, d, 'wordle', 'plays'))
     and (not (k && array['text', 'edited', 'attachments', 'attachment']) or (fx.clearing_only(k, old, d) and fx.has_one(p, array['manageMessages'])))
     and (not ('pinned' = any(k)) or fx.has_one(p, array['pinMessages', 'manageMessages']))
$$;
-- An edit that puts something new in a message (and doesn't just take its text or a file away): it needs what a new message needs.
create or replace function fx.edit_says_more(k text[], old jsonb, d jsonb) returns boolean language sql immutable as $$
  select k && array['text', 'raw', 'everyoneBlocked', 'pingAnyway', 'attachments', 'attachment', 'gifUrl', 'sticker', 'forwarded', 'terminal', 'system', 'place', 'targets']
     and not (k <@ array['text', 'edited', 'attachments', 'attachment'] and fx.clearing_only(k, old, d)
              and coalesce(d->'attachments', '[]'::jsonb) <@ coalesce(old->'attachments', '[]'::jsonb))
$$;

-- (005's, plus: a quote is a real one)
create or replace function fx.ch_msg_create_ok(m fx.person, s jsonb, ch jsonb, sid text, cid text, d jsonb) returns boolean language plpgsql stable as $$
declare p text[]; admin boolean; cp text[];
begin
  if s is null or ch is null then return false; end if;
  p := fx.perms_in(m, s); admin := 'administrator' = any(p);
  cp := case when admin then '{}'::text[] else fx.chan_perms(m, s, ch, p) end;
  return fx.in_server(m, s) and fx.can_post(m) and fx.not_timed_out(m, s) and (admin or cp @> array['viewChannels', 'sendMessages'])
     and ((fx.new_author_is_me(m, d) and (admin or (fx.slow_ok(m, ch, cp, sid, cid) and fx.everyone_ok(cp, d))))
          or fx.new_bot_message(m, d, fx.purger(m)))
     and fx.reply_ok('servers/' || sid || '/channels/' || cid || '/messages/', d);
end $$;
-- (005's, plus: an edit that says something new needs what a new message needs)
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
               or fx.server_others_edit(m, k, p, old.data, new.data));
  else   -- your own; anyone's with Manage Messages; and old ones when the channel auto-deletes
    ok := m.ok and (fx.is_mine(m, old.data) or m.rank >= 1 or (fx.purge_ok(m) and fx.sees_channel(m, s, ch))
                    or (fx.is_member(m, s) and fx.active(m) and ((fx.is_old(old.data) and coalesce(ch->'autoDelete', 'true'::jsonb) <> 'false'::jsonb)
                                                                 or fx.has_one(fx.perms_in(m, s), array['manageMessages', 'manageChannels']))));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
-- (015's, plus: the same as in channels, for quotes and edits)
create or replace function fx.th_msgs_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; t jsonb; ok boolean; p text[]; admin boolean; cp text[]; k text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who(); s := fx.srv(coalesce(new.server_id, old.server_id));
  if s is null then ok := false;
  elsif tg_op = 'DELETE' then
    ok := m.ok and (fx.is_mine(m, old.data) or m.rank >= 1
                    or (fx.is_member(m, s) and fx.active(m) and (fx.purge_ok(m) or fx.has_one(fx.perms_in(m, s), array['manageMessages', 'manageChannels']))));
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
                 or fx.server_others_edit(m, k, p, old.data, new.data));
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
-- (020's, plus the same for quotes and edits; blockedBy only counts in DMs)
create or replace function fx.conv_msgs_rules() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

-- (004's, plus: someone kicked or banned loses their roles and nickname there)
create or replace function fx.servers_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; ok boolean; gone text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  if tg_op = 'INSERT' then ok := fx.server_create_ok(m, new.data);
  elsif tg_op = 'UPDATE' then ok := fx.server_update_ok(m, fx.changed(old.data, new.data), old.data, new.data);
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

-- ---------- 7. AutoMod, files, GIFs, stickers and forwards ----------
-- The words of a message that AutoMod reads: its text, a poll's question and answers, and what it forwards.
create or replace function fx.msg_words(d jsonb) returns text language sql immutable set search_path = '' as $$
  select concat_ws(E'\n', fx.str(d->'text'), fx.str(d->'poll'->'question'),
    (select string_agg(fx.str(a->'text'), E'\n' order by n) from jsonb_array_elements(case when jsonb_typeof(d->'poll'->'answers') = 'array' then d->'poll'->'answers' else '[]'::jsonb end) with ordinality x(a, n)),
    fx.str(d->'forwarded'->'text'))
$$;

-- A server's AutoMod on a text, the same way the page checks it: blocked words as whole words, and links outside Frixion.
create or replace function fx.automod_ok(am jsonb, t text) returns boolean language plpgsql immutable set search_path = '' as $$
declare flat text; w text; u text[]; h text;
begin
  if not fx.is_true(am->'enabled') or coalesce(t, '') = '' then return true; end if;
  flat := regexp_replace(normalize(t, NFC), '\s+', ' ', 'g');
  foreach w in array fx.list_of(am, 'words') loop
    w := btrim(regexp_replace(normalize(w, NFC), '\s+', ' ', 'g'));
    if w <> '' and flat ~* ('(^|[^[:alnum:]_])' || regexp_replace(w, '([][(){}.*+?^$|\\])', '\\\1', 'g') || '($|[^[:alnum:]_])') then return false; end if;
  end loop;
  if fx.is_true(am->'blockLinks') then
    for u in select regexp_matches(t, '\m(https?://|www\.)([^[:space:]<>()]+)', 'gi') loop
      if lower(u[1]) = 'www.' then return false; end if;
      h := lower(regexp_replace(regexp_replace(regexp_replace(u[2], '[/?#\\].*$', ''), '^.*@', ''), ':[0-9]*$', ''));
      if not h = any(array['frixionbeta.pages.dev', 'frixionalpha.pages.dev', 'skymc.pages.dev', 'airmc.pages.dev', 'equilibrium-incarnate.pages.dev',
                           'frx-attachments.pages.dev', 'frixionfirebase.pages.dev', 'localhost', '127.0.0.1']) then return false; end if;
    end loop;
  end if;
  return true;
end $$;

-- What a forwarded message may hold: only the fields the page shows, at a normal size.
create or replace function fx.forward_ok(m fx.person, f jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(f = 'null'::jsonb or (jsonb_typeof(f) = 'object' and fx.keys(f) <@ array['from', 'uid', 'where', 'text', 'attachments', 'gifUrl', 'sticker']
    and length(coalesce(f->>'from', '')) <= 100 and length(coalesce(f->>'uid', '')) <= 100 and length(coalesce(f->>'where', '')) <= 300
    and (not (f ? 'text') or fx.text_fits(f->'text', m)) and fx.arr_len(f->'attachments') <= 10 and length(f::text) <= 900000), false)
$$;

-- How many files need Attach Files: a new voice message doesn't, it has a permission of its own (fx.msg_more).
create or replace function fx.file_count(j jsonb, voices boolean) returns int language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j) = 'array' then (select count(*)::int from jsonb_array_elements(j) a
    where not (voices and fx.is_true(a->'voice') and fx.str(a->'type') is distinct from 'image')) else 0 end
$$;
-- A person's own message, new or edited: AutoMod, the channel's permissions for files, GIFs and stickers, and forwards.
create or replace function fx.msg_guard() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; s jsonb; ch jsonb; p text[]; cp text[]; was jsonb; f jsonb; wf jsonb; words boolean; files boolean; gif boolean; stick boolean;
begin
  if fx.trusted() then return new; end if;
  was := case when tg_op = 'UPDATE' then old.data else '{}'::jsonb end;
  f := new.data->'forwarded'; wf := was->'forwarded';
  if f is not null and f is distinct from wf and not fx.forward_ok(fx.who(), f) then raise exception 'permission denied' using errcode = '42501'; end if;
  if tg_table_name not in ('channel_messages', 'thread_messages') then return new; end if;
  s := fx.srv(new.server_id);
  words := fx.is_true(s->'automod'->'enabled') and fx.msg_words(new.data) is distinct from fx.msg_words(was);
  files := (new.data->'attachments' is distinct from was->'attachments' and fx.file_count(new.data->'attachments', tg_op = 'INSERT') > fx.arr_len(was->'attachments'))
        or (jsonb_typeof(new.data->'attachment') = 'object' and was->'attachment' is null)
        or (f->'attachments' is distinct from wf->'attachments' and fx.arr_len(f->'attachments') > 0);
  gif := (coalesce(fx.str(new.data->'gifUrl'), '') <> '' and new.data->'gifUrl' is distinct from was->'gifUrl')
      or (coalesce(fx.str(f->'gifUrl'), '') <> '' and f->'gifUrl' is distinct from wf->'gifUrl');
  stick := (jsonb_typeof(new.data->'sticker') = 'object' and new.data->'sticker' is distinct from was->'sticker')
        or (jsonb_typeof(f->'sticker') = 'object' and f->'sticker' is distinct from wf->'sticker');
  if not (words or files or gif or stick) then return new; end if;
  m := fx.who();
  if fx.str(new.data->'uid') is distinct from m.name then return new; end if;   -- (Sapphire's and Wordle's cards; someone else's message can't be reworded anyway)
  p := fx.perms_in(m, s);
  if 'administrator' = any(p) then return new; end if;
  if words and not fx.has_one(p, array['manageServer', 'manageMessages', 'timeoutMembers']) and not fx.automod_ok(s->'automod', fx.msg_words(new.data)) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if files or gif or stick then
    if tg_table_name = 'thread_messages' then ch := fx.thread_chan(new.server_id, new.thread_id); else ch := fx.chan(new.server_id, new.channel_id); end if;
    cp := fx.chan_perms(m, s, coalesce(ch, '{}'::jsonb), p);
    if (files and not 'attachFiles' = any(cp)) or (gif and not 'embedLinks' = any(cp)) or (stick and not 'useExternalStickers' = any(cp)) then
      raise exception 'permission denied' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- (rules_more: right after the triggers called "rules", which stay as they are)
create or replace trigger rules_more before insert or update on public.channel_messages for each row execute function fx.msg_guard();
create or replace trigger rules_more before insert or update on public.thread_messages for each row execute function fx.msg_guard();
create or replace trigger rules_more before insert or update on public.dm_messages for each row execute function fx.msg_guard();
create or replace trigger rules_more before insert or update on public.group_messages for each row execute function fx.msg_guard();

-- ---------- 8. Discord copies, and messages from Frixion Jail ----------
-- Which Discord message a message belongs to (dc, dcClaim) is only for the server to write.
create or replace function fx.msg_server_fields() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() then return new; end if;
  if tg_op = 'INSERT' then
    if new.data ? 'dc' or new.data ? 'dcClaim' then raise exception 'permission denied' using errcode = '42501'; end if;
  elsif new.data->'dc' is distinct from old.data->'dc' or new.data->'dcClaim' is distinct from old.data->'dcClaim' then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return new;
end $$;
create or replace trigger rules_dc before insert or update on public.channel_messages for each row execute function fx.msg_server_fields();

-- How many texts someone in jail has sent in this sentence (nobody but the function below can read or write it).
create table if not exists fx.jail_texts (who text primary key, since text not null, n int not null);
alter table fx.jail_texts enable row level security;
revoke all on fx.jail_texts from public, anon, authenticated;

-- May the person asking send this message? In Frixion Jail: nothing in servers, and only so many DMs (the Chatterbox Pass
-- lifts both). The Owner and Co-Owners stay out of it unless someone ranked above them put them there, as on the server.
create or replace function fx.jail_lets(in_server boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare me text := fx.me(); h jsonb; j jsonb; m fx.person; cnt int;
begin
  if me is null then return true; end if;   -- (the other rules decide)
  select data into h from public.referral_codes where id = 'hack_user_' || me;
  j := h->'jail';
  if jsonb_typeof(j) is distinct from 'object' or jsonb_typeof(j->'until') is distinct from 'number' then return true; end if;
  if (j->>'until')::numeric <= fx.now_ms() then return true; end if;
  m := fx.who();
  if m.rank >= 2 and not fx.is_true(m.u->'sfMode')
     and not (fx.is_true(j->'byHigherRank') and jsonb_typeof(j->'enforcerRank') = 'number' and (j->>'enforcerRank')::numeric > m.rank) then return true; end if;
  if fx.is_true(h->'jailShop'->'owned'->'chatPass') or fx.num(h->'jailShop'->'owned'->'chatPass') > 0 then return true; end if;
  if in_server then return false; end if;
  insert into fx.jail_texts as t (who, since, n) values (me, coalesce(j->>'startedAt', j->>'until'), 1)
    on conflict (who) do update set n = case when t.since = excluded.since then t.n + 1 else 1 end, since = excluded.since
    returning n into cnt;
  return cnt <= case when jsonb_typeof(j->'msgsMax') = 'number' and (j->>'msgsMax')::numeric >= 1 then (j->>'msgsMax')::numeric else 15 end;
end $$;
revoke execute on function fx.jail_lets(boolean) from public, anon;
grant execute on function fx.jail_lets(boolean) to authenticated;

-- A new message from someone in jail (a notice like "left the group" isn't one).
create or replace function fx.msg_jail() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() or (new.data ? 'system' and coalesce(new.data->>'text', '') = '') then return new; end if;
  if not fx.jail_lets(tg_table_name in ('channel_messages', 'thread_messages')) then raise exception 'permission denied' using errcode = '42501'; end if;
  return new;
end $$;
create or replace trigger rules_jail before insert on public.channel_messages for each row execute function fx.msg_jail();
create or replace trigger rules_jail before insert on public.thread_messages for each row execute function fx.msg_jail();
create or replace trigger rules_jail before insert on public.dm_messages for each row execute function fx.msg_jail();
create or replace trigger rules_jail before insert on public.group_messages for each row execute function fx.msg_jail();

-- ---------- 9. Overcontrol RNG codes ----------
-- Counting a use is refused once the code is used up or has expired.
create or replace function fx.rng_codes_rules() returns trigger language plpgsql set search_path = '' as $$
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
end $$;

-- ---------- 10. Staff, profiles, channels, servers and codes ----------
-- Staff
-- (024's fx.who, plus: whoever is banned has no staff rank while the ban lasts; the Owner always keeps theirs)
create or replace function fx.who() returns fx.person language plpgsql stable security definer set search_path = '' as $$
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
end $$;
-- (024's fx.staff_edit, plus: a ban, mute or account deletion of your own is for someone else to change)
create or replace function fx.staff_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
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
$$;

-- Profiles
create index if not exists users_lower_id on public.users (lower(id));
create index if not exists users_auth_uid on public.users ((data->>'authUid'));
-- Is a new username free: nobody has it in other capitals, and it isn't one of Frixion's own names?
create or replace function fx.name_free(username text) returns boolean language sql stable security definer set search_path = '' as $$
  select lower(username) <> all (array['sapphire', 'wordle', 'discord', 'webhook', 'frixion'])
     and not exists (select 1 from public.users u where lower(u.id) = lower(name_free.username))
$$;
-- Has the sign-in asking no profile yet?
create or replace function fx.no_profile_yet() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.users u where u.data->>'authUid' = fx.sub())
$$;
-- A text field no longer than n characters (one that didn't change is left alone).
create or replace function fx.short(was jsonb, d jsonb, f text, n int) returns boolean language sql immutable as $$
  select was->f is not distinct from d->f or coalesce(length(d->>f), 0) <= n
$$;
-- A new profile takes a free name and is the sign-in's only one; a banned person changes nothing but what leaving needs.
create or replace function fx.users_more() returns trigger language plpgsql set search_path = '' as $$
declare was jsonb := '{}'::jsonb;
begin
  if fx.trusted() then return new; end if;
  if tg_op = 'INSERT' then
    if not (fx.name_free(new.id) and fx.no_profile_yet()) then raise exception 'permission denied' using errcode = '42501'; end if;
  else
    was := old.data;
    if not coalesce(fx.active(fx.who()), false)
       and not (fx.changed(was, new.data) <@ array['status', 'terminated', 'redirectUrl', 'redirectNonce', 'redirectAt', 'mustChangePassword']) then
      raise exception 'permission denied' using errcode = '42501';
    end if;
  end if;
  -- (the page's own limits are 32, 20 and 190; the word filter can make a text longer)
  if not (fx.short(was, new.data, 'displayName', 100) and fx.short(was, new.data, 'pronouns', 100) and fx.short(was, new.data, 'bio', 1000)) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return new;
end $$;
create or replace trigger rules_db before insert or update on public.users for each row execute function fx.users_more();

-- How big a document from the page may be:
-- 1.5 MB (Firestore stopped at 1 MB), 400 KB for a message, 10 KB for typing, slowmode and mention notes. The Owner and Co-Owners, whose messages may
-- have 900,000 characters, up to 4 MB.
create or replace function fx.size_rules() returns trigger language plpgsql set search_path = '' as $$
declare n int := pg_column_size(new.data);
begin
  if fx.trusted() or n <= tg_argv[0]::int then return new; end if;
  if n <= 4000000 and (fx.who()).rank >= 2 then return new; end if;
  raise exception 'too big' using errcode = '42501';
end $$;
do $$
declare t text;
begin
  for t in select distinct r.tbl from fx.routes r where to_regclass('public.' || quote_ident(r.tbl)) is not null loop
    execute format('create or replace trigger rules_size before insert or update on public.%I for each row execute function fx.size_rules(%L)', t,
      case when t in ('channel_messages', 'thread_messages', 'dm_messages', 'group_messages') then 400000
           when t like '%\_typing' or t in ('channel_slow', 'user_mentions') then 10000 else 1500000 end);
  end loop;
end $$;

-- Does a text ping @everyone or @here? The same as \s and \b in the page and in functions/api/push (a no-break space is a
-- space there too).
create or replace function fx.says_everyone(t text) returns boolean language sql immutable as $$
  select coalesce(t ~* '(^|[\s(>\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff])@(everyone|here)(?![A-Za-z0-9_])', false)
$$;
-- (005's, with fx.says_everyone)
create or replace function fx.everyone_ok(cp text[], d jsonb) returns boolean language sql immutable as $$
  select 'mentionEveryone' = any(cp) or fx.is_true(d->'everyoneBlocked') or not fx.says_everyone(fx.str(d->'text'))
$$;
-- (019's, with fx.says_everyone)
create or replace function fx.stamp_matches(st jsonb, msg jsonb) returns boolean language sql immutable as $$
  select (not (st ? 'text') or jsonb_typeof(st->'text') = 'null'
          or (jsonb_typeof(st->'text') = 'string' and length(st->>'text') <= 200))
     and (not fx.is_true(st->'everyone')
          or (not fx.is_true(msg->'everyoneBlocked') and not fx.is_true(msg->'raw') and fx.says_everyone(fx.str(msg->'text'))))
     and (not fx.is_true(st->'pingAnyway') or fx.is_true(msg->'pingAnyway'))
$$;

-- (005's fx.slow_ok, plus: only one new message in the channel per save; fx.before names every document of the batch)
create or replace function fx.slow_ok(m fx.person, ch jsonb, cp text[], sid text, cid text) returns boolean language plpgsql stable
security definer set search_path = '' as $$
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
end $$;

-- Messages
-- Do a channel's own settings take a permission away from m (which the server's roles may give)?
create or replace function fx.chan_denies(m fx.person, s jsonb, ch jsonb, perm text) returns boolean language plpgsql stable as $$
declare ow jsonb; mine text[];
begin
  if fx.is_server_boss(m, s) or jsonb_typeof(ch->'overwrites') is distinct from 'object' or 'administrator' = any(fx.perms_in(m, s)) then return false; end if;
  ow := ch->'overwrites';
  mine := fx.list_of(case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end, m.name);
  if perm = any(fx.role_ow(ow, mine, 'allow')) then return false; end if;
  return perm = any(fx.role_ow(ow, mine, 'deny')) or (perm = any(fx.list_of(ow->'everyone', 'deny')) and not perm = any(fx.list_of(ow->'everyone', 'allow')));
end $$;
-- Has m one of these permissions in the server, not taken away in this channel?
create or replace function fx.keeps_one(m fx.person, s jsonb, ch jsonb, perms text[]) returns boolean language plpgsql stable as $$
declare p text[] := fx.perms_in(m, s);
begin
  return 'administrator' = any(p) or exists (select 1 from unnest(perms) x where x = any(p) and not fx.chan_denies(m, s, ch, x));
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
        ok := (not 'pinned' = any(k) or fx.keeps_one(m, s, ch, array['pinMessages', 'manageMessages']))
              and (fx.is_mine(m, old.data) or k <@ array['pinned'] or fx.keeps_one(m, s, ch, array['manageMessages']));
      elsif not fx.is_mine(m, old.data) and m.rank < 1 and not fx.purge_ok(m) then
        ok := fx.keeps_one(m, s, ch, array['manageMessages', 'manageChannels'])
              or (tg_table_name = 'channel_messages' and fx.is_old(old.data) and coalesce(ch->'autoDelete', 'true'::jsonb) <> 'false'::jsonb);
      end if;
    end if;
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
create or replace trigger rules_db before insert or update or delete on public.channel_messages for each row execute function fx.msg_more();
create or replace trigger rules_db before insert or update or delete on public.thread_messages for each row execute function fx.msg_more();
create or replace trigger rules_db before insert or update or delete on public.dm_messages for each row execute function fx.msg_more();
create or replace trigger rules_db before insert or update or delete on public.group_messages for each row execute function fx.msg_more();

-- A channel's name and newest message are for whoever sees it.
-- May the person asking read this channel (ch) of server sid? What their roles give them there is kept for the rest of the
-- request, like fx.place_seen() keeps its answer. Manage Channels shows hidden ones too: the page lists them for changing.
create or replace function fx.channel_seen(sid text, ch jsonb) returns boolean language plpgsql stable as $$
declare k text; c jsonb; m fx.person; s jsonb; p text[]; reading boolean := coalesce(current_setting('fx.before', true), '') = '';
begin
  if ch is null or not fx.place_seen('server', sid) then return false; end if;
  if reading then
    k := sid || '|' || coalesce(current_setting('request.jwt.claims', true), '') || '|' || coalesce(current_setting('request.jwt.claim', true), '');
    if current_setting('fx.mine_for', true) = k then c := current_setting('fx.mine', true)::jsonb; end if;
  end if;
  if c is null then
    m := fx.who(); s := fx.srv(sid);
    c := jsonb_build_object('name', m.name, 'p', to_jsonb(fx.perms_in(m, s)),
           'memberRoles', case when jsonb_typeof(s->'memberRoles') = 'object' and s->'memberRoles' ? m.name then jsonb_build_object(m.name, s->'memberRoles'->m.name) else '{}'::jsonb end);
    if reading then perform set_config('fx.mine', c::text, true), set_config('fx.mine_for', k, true); end if;
  end if;
  p := fx.list_of(c, 'p');
  if p && array['administrator', 'manageChannels'] then return true; end if;
  m.name := c->>'name';
  return 'viewChannels' = any(fx.chan_perms(m, c, ch, p));
end $$;
alter policy channels_read on public.channels using (fx.channel_seen(server_id, data) or fx.is_writing('channels', array[server_id, id]));
-- Who sees a channel changed: a time on the server (chv), which every member gets live, tells their pages to read its channels
-- again. (Whoever just lost the channel can't be told by the channel itself.)
create or replace function fx.channel_view_changed() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.servers set data = data || jsonb_build_object('chv', fx.now_ms()) where id = new.server_id;
  return null;
end $$;
revoke execute on function fx.channel_view_changed() from public;
create or replace trigger tell after update on public.channels for each row
  when (old.data->'overwrites' is distinct from new.data->'overwrites' or old.data->'visibleToRoles' is distinct from new.data->'visibleToRoles') execute function fx.channel_view_changed();
-- (023's fx.thread_seen, plus: whoever can't see the channel doesn't see its threads either)
create or replace function fx.thread_seen(sid text, t jsonb) returns boolean language plpgsql stable as $$
declare s jsonb;
begin
  if t is null or not fx.place_seen('server', sid) then return false; end if;
  if not fx.channel_seen(sid, fx.chan(sid, coalesce(fx.str(t->'channelId'), '-'))) then return false; end if;
  if not fx.is_true(t->'private') then return true; end if;
  s := fx.srv(sid);
  return coalesce(fx.thread_sees(fx.who(), s, sid, t), false);
end $$;

-- Read Message History
-- Without that permission in a channel, only the last hour of it and its threads can be read (the page shows what came in since you opened it).
create or replace function fx.history_seen(kind text, sid text, b text) returns boolean language plpgsql stable as $$
declare k text; c text; m fx.person; s jsonb; p text[]; ok boolean;
begin
  if coalesce(current_setting('fx.before', true), '') = '' then
    k := format('%s:%s:%s:%s:%s|', length(sid), length(b), kind, sid, b)
         || coalesce(current_setting('request.jwt.claims', true), '') || '|' || coalesce(current_setting('request.jwt.claim', true), '');
    c := current_setting('fx.old', true);
    if c = 'y' || k then return true; elsif c = 'n' || k then return false; end if;
  end if;
  m := fx.who(); s := fx.srv(sid); p := fx.perms_in(m, s);
  ok := coalesce(fx.can_in_channel(m, s, case when kind = 'thread' then fx.thread_chan(sid, b) else fx.chan(sid, b) end, p, array['readMessageHistory']), false);
  if k is not null then perform set_config('fx.old', case when ok then 'y' else 'n' end || k, true); end if;
  return ok;
end $$;
alter policy channel_messages_read on public.channel_messages
  using ((fx.place_seen('channel_messages', server_id, channel_id) and (created_at > now() - interval '1 hour' or fx.history_seen('channel', server_id, channel_id)))
         or fx.is_writing('channel_messages', array[server_id, channel_id, id]));
alter policy thread_messages_read on public.thread_messages
  using ((fx.place_seen('thread_messages', server_id, thread_id) and (created_at > now() - interval '1 hour' or fx.history_seen('thread', server_id, thread_id)))
         or fx.is_writing('thread_messages', array[server_id, thread_id, id]));

-- DMs and groups
-- A new DM has its two names in order, like dmIdFor() in script.js, so two people never have a second one next to it; nobody
-- puts someone who blocked them in a group.
create or replace function fx.convs_more() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; p text[]; ok boolean := true;
begin
  if fx.trusted() then return new; end if;
  -- (a chat's running call: only the server writes it)
  if new.data->'call' is distinct from old.data->'call' then raise exception 'permission denied' using errcode = '42501'; end if;
  if tg_table_name = 'dms' and tg_op = 'UPDATE' then return new; end if;
  p := fx.list_of(new.data, 'participants');
  if tg_table_name = 'dms' then
    ok := p[1] || p[2] is not null and new.id ~ '[_-]' and new.id in (least(p[1] collate "C", p[2]) || '_' || greatest(p[1] collate "C", p[2]), least(p[1] collate "C", p[2]) || '-' || greatest(p[1] collate "C", p[2]));
  elsif tg_op = 'INSERT' or new.data->'participants' is distinct from old.data->'participants' then
    m := fx.who();
    ok := not exists (select 1 from unnest(p) x where x <> m.name and (tg_op = 'INSERT' or not x = any(fx.list_of(old.data, 'participants'))) and fx.blocks_me(m, x));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return new;
end $$;
create or replace trigger rules_db before insert or update on public.dms for each row execute function fx.convs_more();
create or replace trigger rules_db before insert or update on public.group_dms for each row execute function fx.convs_more();

-- Channels and threads
-- A preview (st) of a message shows what the message says: its own words (formatting, links and spoilers may be left out), or for
-- one without text one of the page's own notes. Anything else becomes the message's text.
create or replace function fx.fair_preview(t text, msg jsonb) returns text language plpgsql immutable set search_path = '' as $$
declare says text;
begin
  says := regexp_replace(regexp_replace(coalesce(fx.str(msg->'text'), ''), '\|\|[^\n]*?\|\|', '[spoiler]', 'g'), '\[([^][\n]{1,120})\]\(https?://[^[:space:]()<>"'']+\)', '\1', 'gi');
  if btrim(says) = '' then
    return case when t ~ '^(Sent |Poll: |Forwarded: |Deleted |Started a game|New message)' then t else 'New message' end;
  end if;
  if position(regexp_replace(t, '[^[:alnum:]]+', '', 'g') in regexp_replace(says, '[^[:alnum:]]+', '', 'g')) > 0 then return t; end if;
  return left(says, 200);
end $$;
create or replace function fx.channels_more() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; k text[]; g jsonb; ok boolean := true;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    k := fx.changed(old.data, new.data);
    if 'lastMessageAt' = any(k) then ok := coalesce(fx.ts(new.data->'lastMessageAt') between fx.now_ms() - 300000 and fx.now_ms() + 60000, false); end if;
    if 'lastMessage' = any(k) and jsonb_typeof(new.data->'lastMessage') = 'object' and jsonb_typeof(new.data->'lastMessage'->'text') = 'string'
       and fx.ok_id(fx.str(new.data->'lastMessage'->'mid')) then
      g := fx.got('servers/' || new.server_id || '/channels/' || new.id || '/messages/' || (new.data->'lastMessage'->>'mid'));
      if g is not null then new.data := jsonb_set(new.data, '{lastMessage,text}', to_jsonb(fx.fair_preview(new.data->'lastMessage'->>'text', g))); end if;
    end if;
    k := array(select x from unnest(k) x where not x = any(array['lastMessageAt', 'lastMessage', 'categoryId']));
  end if;
  if ok and (tg_op = 'DELETE' or cardinality(k) > 0) then   -- (a channel that takes Manage Channels away from your roles isn't yours to change)
    m := fx.who();
    ok := not fx.chan_denies(m, fx.srv(old.server_id), old.data, 'manageChannels');
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
create or replace trigger rules_db before update or delete on public.channels for each row execute function fx.channels_more();
-- Nobody makes a thread while timed out in the server, and a thread's newest-message time is now.
create or replace function fx.threads_more() returns trigger language plpgsql set search_path = '' as $$
declare ok boolean := true;
begin
  if fx.trusted() then return new; end if;
  if tg_op = 'INSERT' then ok := fx.not_timed_out(fx.who(), fx.srv(new.server_id)) and coalesce(fx.ts(new.data->'lastMessageAt'), 0) < fx.now_ms() + 60000;
  elsif new.data->'lastMessageAt' is distinct from old.data->'lastMessageAt' then ok := fx.ts(new.data->'lastMessageAt') between fx.now_ms() - 300000 and fx.now_ms() + 60000; end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return new;
end $$;
create or replace trigger rules_db before insert or update on public.threads for each row execute function fx.threads_more();

-- Servers
-- The audit log only gets a new last line (its first ones drop out past 100), with the real name and time on it, from someone with a
-- permission that moderates. Nicknames, the name and the description have a longest length.
create or replace function fx.servers_more() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; k text[]; o jsonb; n jsonb; len int; cut int; e jsonb;
begin
  if fx.trusted() then return new; end if;
  k := fx.changed(old.data, new.data);
  if not (k && array['auditLog', 'nicknames', 'name', 'description']) then return new; end if;
  if not (fx.short(old.data, new.data, 'name', 200) and fx.short(old.data, new.data, 'description', 2000)) then raise exception 'permission denied' using errcode = '42501'; end if;
  if 'nicknames' = any(k) and jsonb_typeof(new.data->'nicknames') = 'object'
     and exists (select 1 from jsonb_each_text(new.data->'nicknames') x where length(x.value) > 100 and x.value is distinct from old.data->'nicknames'->>x.key) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if 'auditLog' = any(k) then
    m := fx.who();
    o := case when jsonb_typeof(old.data->'auditLog') = 'array' then old.data->'auditLog' else '[]'::jsonb end; n := new.data->'auditLog';
    len := least(jsonb_array_length(o) + 1, 100); cut := jsonb_array_length(o) + 1 - len; e := n->(len - 1);
    if jsonb_typeof(n) is distinct from 'array' or fx.arr_len(n) <> len or jsonb_typeof(e) is distinct from 'object' or jsonb_typeof(e->'action') is distinct from 'string'
       or length(e->>'action') > 200
       or (select jsonb_agg(x order by i) from jsonb_array_elements(o) with ordinality t(x, i) where i > cut) is distinct from
          (select jsonb_agg(x order by i) from jsonb_array_elements(n) with ordinality t(x, i) where i < len)
       or not fx.has_one(fx.perms_in(m, old.data), array['kickMembers', 'banMembers', 'timeoutMembers', 'manageMessages', 'manageServer', 'manageRoles', 'manageChannels', 'manageNicknames']) then
      raise exception 'permission denied' using errcode = '42501';
    end if;
    new.data := jsonb_set(new.data, array['auditLog', (len - 1)::text], jsonb_build_object('at', fx.now_ms(), 'by', m.name, 'action', e->'action'));
  end if;
  return new;
end $$;
create or replace trigger rules_db before update on public.servers for each row execute function fx.servers_more();

-- A mention note is about a message that names you, once.
create or replace function fx.noted_already(username text, mid text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_mentions x where x.user_id = noted_already.username and x.data->>'mid' = noted_already.mid)
$$;
create or replace function fx.mentions_more() returns trigger language plpgsql set search_path = '' as $$
declare d jsonb := new.data; g jsonb; base text;
begin
  if fx.trusted() then return new; end if;
  base := 'servers/' || (d->>'sid') || case when coalesce(d->'tid', 'null'::jsonb) <> 'null'::jsonb then '/threads/' || (d->>'tid') else '/channels/' || (d->>'cid') end || '/messages/';
  g := fx.got(base || (d->>'mid'));
  if g is null or fx.noted_already(new.user_id, d->>'mid')
     or not (coalesce(fx.str(g->'replyTo'->'uid') = new.user_id, false)
             or (not fx.is_true(g->'raw') and coalesce(fx.str(g->'text') ~ ('@' || regexp_replace(new.user_id, '([^A-Za-z0-9_])', '\\\1', 'g') || '(?![A-Za-z0-9_])'), false))) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  new.data := jsonb_set(d, '{text}', to_jsonb(fx.fair_preview(coalesce(d->>'text', ''), g)));
  return new;
end $$;
create or replace trigger rules_db before insert on public.user_mentions for each row execute function fx.mentions_more();

-- Shop items made in the page have the id .add() gives them: 20 letters and digits (built-in ones have readable ids like "crown").
create or replace function fx.made_id_rules() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() or new.id ~ '^[A-Za-z0-9]{20}$' then return new; end if;
  raise exception 'permission denied' using errcode = '42501';
end $$;
do $$
declare t text;
begin
  foreach t in array array['shop_decorations', 'shop_themes', 'shop_nameplates', 'shop_banners', 'shop_profile_effects', 'shop_profile_frames', 'shop_avatar'] loop
    execute format('create or replace trigger rules_db before insert on public.%I for each row execute function fx.made_id_rules()', t);
  end loop;
end $$;

-- Everybody counts once per Overcontrol RNG code.
create table if not exists fx.rng_code_uses (code text not null, who text not null, at timestamptz not null default now(), primary key (code, who));
alter table fx.rng_code_uses enable row level security;
revoke all on fx.rng_code_uses from public, anon, authenticated;
create or replace function fx.rng_code_first(code text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if fx.me() is null then return false; end if;
  insert into fx.rng_code_uses (code, who) values (rng_code_first.code, fx.me()) on conflict do nothing;
  return found;
end $$;
revoke execute on function fx.rng_code_first(text) from public, anon;
grant execute on function fx.rng_code_first(text) to authenticated;
create or replace function fx.rng_codes_more() returns trigger language plpgsql set search_path = '' as $$
begin
  if fx.trusted() or fx.is_owner_level(fx.who()) then return new; end if;
  if not fx.rng_code_first(new.id) then raise exception 'permission denied' using errcode = '42501'; end if;
  return new;
end $$;
create or replace trigger rules_db before update on public.rng_codes for each row execute function fx.rng_codes_more();
-- (a code that is deleted and made again starts over)
create or replace function fx.rng_code_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from fx.rng_code_uses u where u.code = old.id;
  return null;
end $$;
revoke execute on function fx.rng_code_gone() from public;
create or replace trigger gone after delete on public.rng_codes for each row execute function fx.rng_code_gone();

-- What a deleted DM, group or account takes along.
-- A deleted DM or group takes its messages along.
create or replace function fx.conv_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'dms' then
    delete from public.dm_messages where conv_id = old.id; delete from public.dm_typing where conv_id = old.id;
  else
    delete from public.group_messages where conv_id = old.id; delete from public.group_typing where conv_id = old.id;
  end if;
  return null;
end $$;
revoke execute on function fx.conv_gone() from public;
create or replace trigger gone after delete on public.dms for each row execute function fx.conv_gone();
create or replace trigger gone after delete on public.group_dms for each row execute function fx.conv_gone();
-- Everything of an account whose profile is gone: its DMs, notes and saves, its place in groups and servers. A server or group it
-- owned goes to the member who joined first, or away when nobody is left. (Does nothing while the profile is there.)
create or replace function fx.forget_user(n text) returns void language plpgsql security definer set search_path = '' as $$
declare r record; rest jsonb; d jsonb; k text;
begin
  if n is null or exists (select 1 from public.users where id = n) then return; end if;
  delete from public.user_meta where user_id = n; delete from public.user_mentions where user_id = n;
  delete from public.user_notes where user_id = n or id = n;
  delete from public.rng_saves where id in (n, 'sac_' || n); delete from public.sac_saves where id in (n, 'sac_' || n);
  delete from public.push_subs where data->>'uid' = n;
  delete from public.referral_codes where id in ('bank_user_' || n, 'gubby_user_' || n, 'hack_user_' || n, 'delivery_tx_' || n, 'season_' || n, 'recap_' || n, 'slapfall_user_' || n, 'voice_at_' || n);
  delete from public.referral_codes where id like 'bank\_card\_%' and data->>'owner' = n;
  delete from public.loans where data->>'from' = n or data->>'to' = n;
  delete from public.eggs where id = n; delete from public.orb_days where id = n;
  delete from public.ai_chats where id = n; delete from public.ai_usage where id in (n, '!puter_' || n, '!github_' || n);
  delete from public.dms where data->'participants' ? n;
  for r in select id, data from public.group_dms where data->'participants' ? n loop
    rest := (r.data->'participants') - n;
    if jsonb_array_length(rest) = 0 then delete from public.group_dms where id = r.id;
    else update public.group_dms set data = r.data || jsonb_build_object('participants', rest) || case when r.data->>'ownerId' = n then jsonb_build_object('ownerId', rest->0) else '{}'::jsonb end where id = r.id; end if;
  end loop;
  for r in select id, data from public.servers where data->'members' ? n or data->>'ownerId' = n loop
    rest := case when jsonb_typeof(r.data->'members') = 'array' then (r.data->'members') - n else '[]'::jsonb end;
    if r.data->>'ownerId' = n and jsonb_array_length(rest) = 0 then delete from public.servers where id = r.id; delete from public.server_cards where id = r.id; continue; end if;
    d := r.data || jsonb_build_object('members', rest) || case when r.data->>'ownerId' = n then jsonb_build_object('ownerId', rest->0) else '{}'::jsonb end;
    if jsonb_typeof(d->'memberRoles') = 'object' then d := jsonb_set(d, '{memberRoles}', (d->'memberRoles') - n); end if;
    if jsonb_typeof(d->'nicknames') = 'object' then d := jsonb_set(d, '{nicknames}', (d->'nicknames') - n); end if;
    update public.servers set data = d where id = r.id;
  end loop;
  for r in select id, data from public.users where data->'friends' ? n or data->'incomingRequests' ? n or data->'outgoingRequests' ? n loop
    d := r.data;
    foreach k in array array['friends', 'incomingRequests', 'outgoingRequests'] loop
      if jsonb_typeof(d->k) = 'array' then d := jsonb_set(d, array[k], (d->k) - n); end if;
    end loop;
    update public.users set data = d where id = r.id;
  end loop;
end $$;
-- (an account the server deletes is cleaned up by the server, a piece at a time: functions/api/admin, terminateAccount)
create or replace function fx.user_gone() returns trigger language plpgsql set search_path = '' as $$
begin
  if not fx.trusted() then perform fx.forget_user(old.id); end if;
  return null;
end $$;
create or replace trigger gone after delete on public.users for each row execute function fx.user_gone();
-- A new account starts empty, also when its name belonged to someone before: accounts deleted earlier left some of their things.
create or replace function fx.user_new() returns trigger language plpgsql set search_path = '' as $$
begin
  if not fx.trusted() then perform fx.forget_user(new.id); end if;
  return new;
end $$;
create or replace trigger tidy before insert on public.users for each row execute function fx.user_new();
-- What DMs and groups that are gone already left behind (nobody can open it).
delete from public.dm_messages x where not exists (select 1 from public.dms c where c.id = x.conv_id);
delete from public.group_messages x where not exists (select 1 from public.group_dms c where c.id = x.conv_id);

-- Someone who was taken out of a server or group hears about it.
-- They can't read it any more, so its change never reaches them: a small note of their own (users/<name>/meta/places) does, and the page
-- then reads both lists again.
create or replace function fx.tell_removed() returns trigger language plpgsql security definer set search_path = '' as $$
declare f text := case when tg_table_name = 'servers' then 'members' else 'participants' end; x text;
begin
  for x in select o from unnest(fx.list_of(old.data, f)) o where not o = any(fx.list_of(new.data, f)) and o is distinct from fx.me() loop
    if exists (select 1 from public.users where id = x) then
      insert into public.user_meta (user_id, id, data) values (x, 'places', jsonb_build_object('at', fx.now_ms()))
        on conflict (user_id, id) do update set data = excluded.data;
    end if;
  end loop;
  return null;
end $$;
revoke execute on function fx.tell_removed() from public;
create or replace trigger tell after update on public.servers for each row when (old.data->'members' is distinct from new.data->'members') execute function fx.tell_removed();
create or replace trigger tell after update on public.group_dms for each row when (old.data->'participants' is distinct from new.data->'participants') execute function fx.tell_removed();

notify pgrst, 'reload schema';
