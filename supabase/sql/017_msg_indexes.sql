-- Frixion on Supabase, part 17:
--   1. Statement-timeout & speed fixes: expression B-tree indexes on message/mention timestamps, GIN indexes on
--      DM/group/server participant/member arrays, direct SQL primary-key RLS helpers (replacing per-row dynamic EXECUTE
--      outside fx_commit), and index-friendly Top-N ordering in fx_query().
--   2. Helper #107 (Shop Custom Pings): config/customPings writable only by Owner/Co-Owner, ownedPings/equippedPing
--      economy protection, and cleanup trigger when a custom ping is removed.

-- ---------- 1. Message, mention & conversation indexes ----------
create index if not exists dm_messages_conv_created_idx
  on public.dm_messages (conv_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists group_messages_conv_created_idx
  on public.group_messages (conv_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists channel_messages_chan_created_idx
  on public.channel_messages (server_id, channel_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists thread_messages_thread_created_idx
  on public.thread_messages (server_id, thread_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists user_mentions_user_at_idx
  on public.user_mentions (user_id, (data #> '{at}'::text[]) desc, id desc);

create index if not exists dms_participants_gin_idx
  on public.dms using gin ((data #> '{participants}'::text[]));
create index if not exists group_dms_participants_gin_idx
  on public.group_dms using gin ((data #> '{participants}'::text[]));
create index if not exists servers_members_gin_idx
  on public.servers using gin ((data #> '{members}'::text[]));

-- Direct SQL primary-key lookups for RLS reads (zero PL/pgSQL string-splitting + dynamic EXECUTE per scanned row).
-- Inside fx_commit() (where fx.before is set), falls back to fx.got() so get()/getAfter() batch semantics stay identical.
create or replace function fx.conv_of(tbl text, conv_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when not fx.ok_id(conv_id) then null
    when nullif(current_setting('fx.before', true), '') is not null
      then fx.got(case when tbl = 'dm_messages' then 'dms/' else 'groupDMs/' end || conv_id)
    when tbl = 'dm_messages' then (select data from public.dms where id = conv_id)
    else (select data from public.group_dms where id = conv_id)
  end
$$;
create or replace function fx.srv(sid text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when not fx.ok_id(sid) then null
    when nullif(current_setting('fx.before', true), '') is not null then fx.got('servers/' || sid)
    else (select data from public.servers where id = sid)
  end
$$;
create or replace function fx.chan(sid text, cid text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when not (fx.ok_id(sid) and fx.ok_id(cid)) then null
    when nullif(current_setting('fx.before', true), '') is not null then fx.got('servers/' || sid || '/channels/' || cid)
    else (select data from public.channels where server_id = sid and id = cid)
  end
$$;
create or replace function fx.thread_of(sid text, tid text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when not (fx.ok_id(sid) and fx.ok_id(tid)) then null
    when nullif(current_setting('fx.before', true), '') is not null then fx.got('servers/' || sid || '/threads/' || tid)
    else (select data from public.threads where server_id = sid and id = tid)
  end
$$;

-- Top-N index-friendly fx_query: compute row_number() outside the LIMIT subquery so Postgres uses index scan + Limit,
-- and pre-filter array-contains with @> so GIN indexes on participants/members engage immediately.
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
                        from (select id, data, updated_at from public.%I %s order by %s %s) s) q',
                 r_tbl,
                 case when cardinality(conds) > 0 then 'where ' || array_to_string(conds, ' and ') else '' end,
                 array_to_string(ords, ', '), case when lim is not null then 'limit ' || lim else '' end)
    into res using ids, vals;
  if last then
    select coalesce(jsonb_agg(x order by k desc), '[]'::jsonb) into res from jsonb_array_elements(res) with ordinality t(x, k);
  end if;
  return res;
end $$;

-- ---------- 2. Helper #107: Shop Custom Pings (Owner & Co-Owner only) ----------
-- config/customPings joins config/ranks and config/gardenStock as Owner/Co-Owner only (Admins cannot publish/edit pings).
create or replace function fx.published_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  if not coalesce(fx.is_staff(m) and (tg_table_name <> 'config' or coalesce(new.id, old.id) not in ('ranks', 'gardenStock', 'customPings') or fx.is_owner_level(m)), false) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

-- Profiles: protect ownedPings / equippedPing alongside ownedMusic / equippedMusic.
create or replace function fx.economy_ok(k text[], old jsonb, d jsonb) returns boolean language sql stable as $$
  select (not ('orbs' = any(k)) or (jsonb_typeof(d->'orbs') = 'number' and fx.num(d->'orbs') >= 0
            and case when jsonb_typeof(old->'orbs') = 'number' then fx.num(d->'orbs') < fx.num(old->'orbs') else fx.num(d->'orbs') <= 50 end))
     and not ('premiumUntil' = any(k))
     and (not (k && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges'])
          or (fx.only_removed(old, d, 'ownedDecorations') and fx.only_removed(old, d, 'ownedNameplates') and fx.only_removed(old, d, 'ownedProfileEffects')
              and fx.only_removed(old, d, 'ownedProfileFrames') and fx.only_removed(old, d, 'ownedThemes') and fx.only_removed(old, d, 'ownedBanners')
              and fx.only_removed(old, d, 'ownedMusic') and fx.only_removed(old, d, 'ownedPings') and fx.only_removed(old, d, 'ownedBadges')))
     and (not (k && array['equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge'])
          or (fx.wears(k, d, 'equippedDecoration', 'ownedDecorations') and fx.wears(k, d, 'equippedMask', 'ownedDecorations')
              and fx.wears(k, d, 'equippedNameplate', 'ownedNameplates') and fx.wears(k, d, 'equippedProfileEffect', 'ownedProfileEffects')
              and fx.wears(k, d, 'equippedProfileFrame', 'ownedProfileFrames') and fx.wears(k, d, 'equippedTheme', 'ownedThemes')
              and fx.wears(k, d, 'equippedBanner', 'ownedBanners') and fx.wears(k, d, 'equippedMusic', 'ownedMusic')
              and fx.wears(k, d, 'equippedPing', 'ownedPings') and fx.wears(k, d, 'equippedBadge', 'ownedBadges')))
$$;

create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
     and fx.str(d->'username') = username
     and fx.str(d->'authUid') = fx.sub()
     and not (fx.keys(d) && array['password', 'owner', 'coowner', 'terminated', 'redirectUrl', 'redirectNonce', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'bannerImage', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                                  'refCode', 'referredBy', 'referral'])
     and coalesce(d->'op', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'banned', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'premiumUntil', 'null'::jsonb) = 'null'::jsonb
     and fx.is_int(coalesce(d->'orbs', '0'::jsonb)) and fx.num(coalesce(d->'orbs', '0'::jsonb)) <= 50
     and not (fx.keys(d) && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges',
                                  'equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge'])
     and (not (d ? 'stats') or jsonb_typeof(d->'stats') = 'object')
     and coalesce(d->'stats'->'gameMinutes', '0'::jsonb) = '0'::jsonb and coalesce(d->'stats'->'giftsGiven', '0'::jsonb) = '0'::jsonb
     and fx.plain_colors(fx.keys(d), d, false)
$$;

create or replace trigger forget_owned_pings after update or delete on public.config for each row when (old.id = 'customPings')
  execute function fx.shop_item_gone('ownedPings', 'equippedPing');
