-- Frixion on Supabase, part 24: avatars (2026-12-22). Run once in Supabase's SQL Editor, after 023. Safe to run twice: a
-- second run changes nothing that anyone owns or wears.
--   1. The checks: what an avatar, a list of saved avatars and an avatar item may look like.
--   2. Four profile fields. ownedAvatar: the avatar items someone owns, which only the server adds to, like every other
--      Shop list. avatar: what they wear. avatarSaves: avatars they saved. slapIn: an invite, from the server only.
--   3. The first run only: until now anyone could have written those fields on their own profile, so owned items and what's
--      worn come off. Colors and saved avatars stay when they're right. Then the table for avatar items is made.
--   4. shopAvatar/{id}: the avatar items staff make. Anyone signed in reads them, staff write them, with live updates.
--   5. Deleting an item takes it off everyone who owns or wears it.

-- ---------- 1. the checks ----------
-- Is j at most `most` characters long, counted the way the page counts (JSON.stringify)? Postgres puts a space after each
-- comma and colon between the values. Those don't count, and they are never more than a third of the text.
create or replace function fx.json_fits(j jsonb, most int) returns boolean language plpgsql immutable as $$
declare t text := j::text; bare text;
begin
  if length(t) <= most then return true; end if;
  if length(t) > most * 2 then return false; end if;
  bare := regexp_replace(t, '"(?:[^"\\]|\\.)*"', '', 'g');   -- (without the texts, so only the commas and colons between values are left)
  return length(t) - (length(bare) - length(translate(bare, ',:', ''))) <= most;
end $$;
-- a Shop item's id, as the server takes it (ITEM_ID in functions/api/admin)
create or replace function fx.item_id_ok(j jsonb) returns boolean language sql immutable as $$
  select coalesce(fx.str(j) ~ '^(?!__)[A-Za-z0-9_-]{1,100}$', false)
$$;

-- An avatar: { colors, wear, moves, emotes }, each of them optional.
--   colors  { head, torso, armL, armR, legL, legR }, each '#rrggbb'
--   wear    up to 24 item ids, each one once
--   moves   { idle, walk, run, jump, fall, climb, swim }, each an item id
--   emotes  up to 10 item ids, each one once: the ones in the emote ring, in its order. 'dance' and 'wave' are everyone's
-- owned: the items it may use (null: any, for a saved avatar). (Each part's type is checked before anything looks inside.)
create or replace function fx.avatar_ok(a jsonb, owned text[]) returns boolean language plpgsql immutable as $$
declare p jsonb; ids jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(a) is distinct from 'object' then return false; end if;
  if not (fx.keys(a) <@ array['colors', 'wear', 'moves', 'emotes']) then return false; end if;
  if a ? 'colors' then
    p := a->'colors';
    if jsonb_typeof(p) <> 'object' then return false; end if;
    if not (fx.keys(p) <@ array['head', 'torso', 'armL', 'armR', 'legL', 'legR']) then return false; end if;
    if exists (select 1 from jsonb_each(p) c where not fx.hex_color(c.value)) then return false; end if;
  end if;
  if a ? 'wear' then
    p := a->'wear';
    if jsonb_typeof(p) <> 'array' then return false; end if;
    if jsonb_array_length(p) > 24 or cardinality(fx.set_of(a, 'wear')) <> jsonb_array_length(p) then return false; end if;
    ids := ids || p;
  end if;
  if a ? 'moves' then
    p := a->'moves';
    if jsonb_typeof(p) <> 'object' then return false; end if;
    if not (fx.keys(p) <@ array['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim']) then return false; end if;
    ids := ids || coalesce((select jsonb_agg(m.value) from jsonb_each(p) m), '[]'::jsonb);
  end if;
  if a ? 'emotes' then
    p := a->'emotes';
    if jsonb_typeof(p) <> 'array' then return false; end if;
    if jsonb_array_length(p) > 10 or cardinality(fx.set_of(a, 'emotes')) <> jsonb_array_length(p) then return false; end if;
    ids := ids || (p - 'dance' - 'wave');
  end if;
  if exists (select 1 from jsonb_array_elements(ids) i where not fx.item_id_ok(i.value)
             or (owned is not null and not coalesce(fx.str(i.value) = any(owned), false))) then return false; end if;
  return fx.json_fits(a, 4000);
end $$;
-- Saved avatars: up to 20 of { name, avatar }, 40,000 characters in all. What a saved one wears doesn't have to be owned
-- (the check above runs again when it's put on).
create or replace function fx.avatar_saves_ok(l jsonb) returns boolean language plpgsql immutable as $$
declare s jsonb;
begin
  if jsonb_typeof(l) is distinct from 'array' then return false; end if;
  if jsonb_array_length(l) > 20 then return false; end if;
  for s in select e.value from jsonb_array_elements(l) e loop
    if not coalesce(fx.keys(s) <@ array['name', 'avatar'] and length(fx.str(s->'name')) between 1 and 40 and fx.avatar_ok(s->'avatar', null), false) then
      return false;
    end if;
  end loop;
  return fx.json_fits(l, 40000);
end $$;
-- Both of a profile's avatar fields, whoever is changing them. They're only looked at when they change, taking one off is
-- always fine, and what's worn is checked against the owned list as this same edit leaves it. That one stays a list.
create or replace function fx.avatar_edit_ok(k text[], d jsonb) returns boolean language plpgsql immutable as $$
begin
  if 'avatar' = any(k) and coalesce(d->'avatar', 'null'::jsonb) <> 'null'::jsonb and not fx.avatar_ok(d->'avatar', fx.set_of(d, 'ownedAvatar')) then return false; end if;
  if 'avatarSaves' = any(k) and coalesce(d->'avatarSaves', 'null'::jsonb) <> 'null'::jsonb and not fx.avatar_saves_ok(d->'avatarSaves') then return false; end if;
  if 'ownedAvatar' = any(k) and coalesce(jsonb_typeof(d->'ownedAvatar'), 'null') not in ('null', 'array') then return false; end if;
  return true;
end $$;

-- What's wrong with an avatar item, in a sentence for the staff member making it, or null when it's fine. The page draws
-- these on everyone's screen, so a file in one has to be on Frixion's own Cloudinary: any text that could be an address
-- has to be an uploaded file there. (A backslash, a tab or a line break counts as an address too: browsers read "/\site.com"
-- as "//site.com". ".." would lead out of Frixion's folder, and Cloudinary's other folders, like image/fetch, can bring in
-- files from other sites.)
create or replace function fx.avatar_item_problem(d jsonb) returns text language plpgsql immutable as $$
begin
  if not coalesce(length(fx.str(d->'name')) between 1 and 80, false) then return 'The name has to be 1 to 80 characters.'; end if;
  if coalesce(d->'desc', 'null'::jsonb) <> 'null'::jsonb and not coalesce(length(fx.str(d->'desc')) <= 400, false) then
    return 'The description can be up to 400 characters.';
  end if;
  if not coalesce(fx.is_int(d->'price') and fx.num(d->'price') between 0 and 1000000000, false) then
    return 'The price has to be a whole number from 0 to 1,000,000,000.';
  end if;
  if not coalesce(fx.str(d->'group') = any(array['head', 'face', 'hair', 'shirt', 'pants', 'tshirt', 'hat', 'facewear', 'neck', 'shoulder', 'front',
                                                 'back', 'waist', 'idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim', 'emote']), false) then
    return 'Pick a group for the item.';
  end if;
  if coalesce(jsonb_typeof(d->'disabled'), 'null') not in ('null', 'boolean') then return 'An item is either for sale or not.'; end if;
  if not fx.json_fits(d, 40000) then return 'This item is too big. The limit is 40,000 characters.'; end if;
  if fx.str(d->'group') = any(array['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim', 'emote']) then
    if jsonb_typeof(d->'move'->'keys') is distinct from 'array' then return 'An animation needs at least one pose.'; end if;
    if jsonb_array_length(d->'move'->'keys') not between 1 and 40 then return 'An animation has 1 to 40 poses.'; end if;
  end if;
  if exists (select 1 from jsonb_path_query(d - array['name', 'desc', 'section', 'createdBy', 'editedBy'], 'strict $.** ? (@.type() == "string")') t(j)
             where (t.j #>> '{}') ~ '[:\\]|//|[[:cntrl:]]'
               and not ((t.j #>> '{}') ~ '^https://res\.cloudinary\.com/a97nqv9w/(image|raw|video)/upload/[A-Za-z0-9_./,-]+$' and (t.j #>> '{}') !~ '\.\.')) then
    return 'Files in an item have to be uploaded to Frixion.';
  end if;
  return null;
end $$;

-- ---------- 2. profiles ----------
-- (021's fx.economy_ok, with ownedAvatar added to the lists you can only take things off, and the check of what you wear
-- and saved.)
create or replace function fx.economy_ok(k text[], old jsonb, d jsonb) returns boolean language sql stable as $$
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
$$;

-- Staff: ownedAvatar works like the other owned lists here already (the Owner and Co-Owners may change them, Admins may
-- not), so nothing about it is new. New: what staff put in someone's avatar or saved avatars, their own included, has to
-- pass the same check. (Everything else is 019's fx.staff_edit.)
create or replace function fx.staff_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
  select m.rank >= 1
     and (m.name = username
          or m.rank > fx.rank_of(old)
          or (m.rank = fx.rank_of(old)
              and not (k && array['coowner', 'op', 'customRank', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason',
                                  'terminated', 'redirectUrl', 'redirectNonce', 'purgePerm'])))
     and not (k && array['owner', 'username', 'createdAt', 'authUid', 'securityLog', 'refCode', 'referredBy', 'referral', 'cfOwner', 'ownerGrantedBy'])
     and (not ('coowner' = any(k)) or m.rank = 3)
     and (not ('purgePerm' = any(k)) or m.rank = 3)
     and not (d ? 'password')
     and (m.rank >= 2 or k <@ array['premiumUntil', 'orbs', 'banned', 'banReason', 'bannedUntil', 'mutedUntil', 'muteReason'])
     and fx.avatar_edit_ok(k, d)
$$;

-- slapIn, an invite to Slapfall (Frixion's next 3D game), is written by the server only, like a chess challenge in chessIn
-- (022's fx.self_edit, with slapIn added to the fields you can't change on your own profile).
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
$$;

-- A new profile can't start with any of the four (022's fx.user_create_ok, with them added).
create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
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
     and (not (d ? 'stats') or jsonb_typeof(d->'stats') = 'object')
     and coalesce(d->'stats'->'gameMinutes', '0'::jsonb) = '0'::jsonb and coalesce(d->'stats'->'giftsGiven', '0'::jsonb) = '0'::jsonb
     and fx.plain_colors(fx.keys(d), d, false)
$$;

-- Who's asking (023's fx.who). Their three avatar fields stay out of `u`, like everything else a profile owns: no rule
-- reads them there, and what isn't in it doesn't slow every check down.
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
  m.u := d;
  return m;
end $$;

-- ---------- 3. the first run ----------
-- Nobody can have bought an avatar item before the table for them is there, so every ownedAvatar found now was written by
-- hand. It comes off, with everything worn. Someone's own colors and saved avatars stay, when they pass the checks above
-- (a saved avatar may name items nobody owns). From here on the rules above are in force. (The lock holds other saves to
-- profiles back until this is done, so none gets in between. It's one step with making the table, so either both happened or
-- neither, and a second run skips all of it.)
do $$
begin
  if to_regclass('public.shop_avatar') is not null then return; end if;
  lock table public.users in exclusive mode;
  update public.users u set data = (u.data - array['ownedAvatar', 'avatar', 'avatarSaves'])
      || case when u.data->'avatar' ? 'colors' and fx.avatar_ok(jsonb_build_object('colors', u.data->'avatar'->'colors'), null)
              then jsonb_build_object('avatar', jsonb_build_object('colors', u.data->'avatar'->'colors')) else '{}'::jsonb end
      || case when fx.avatar_saves_ok(u.data->'avatarSaves') then jsonb_build_object('avatarSaves', u.data->'avatarSaves') else '{}'::jsonb end
    where u.data ?| array['ownedAvatar', 'avatar', 'avatarSaves'];
  create table public.shop_avatar (id text primary key, data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now());
  alter table public.shop_avatar enable row level security;   -- (nobody gets in before the policies below)
end $$;

-- ---------- 4. shopAvatar/{id} ----------
-- { name, desc, price, group, disabled, createdBy, ... and what the item looks like }. Set up like the other Shop tables:
-- anyone signed in reads it, fx.published_rules lets only staff write it.
insert into fx.routes (pattern, tbl, cols) values ('shopAvatar/*', 'shop_avatar', '{id}')
on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols;
alter table public.shop_avatar enable row level security;
create or replace trigger stamp before insert or update on public.shop_avatar for each row execute function fx.stamp();
create or replace trigger rules before insert or update or delete on public.shop_avatar for each row execute function fx.published_rules();

-- Then the item itself (triggers go by name, so this comes after `rules`: someone who isn't staff only hears "permission
-- denied"). Error 22023 reaches the page as 'invalid-argument' with the sentence in it (fdb.js). Ids starting with av_ are
-- for the items built into Frixion: a staff item with the same id could be deleted to take the real one off everyone. Dance
-- and Wave are everyone's emotes.
create or replace function fx.avatar_item_rules() returns trigger language plpgsql set search_path = '' as $$
declare p text;
begin
  if fx.trusted() then return new; end if;   -- (also the empty row fx.probe_put tries out when a missing item is read)
  if tg_op = 'INSERT' and (not fx.item_id_ok(to_jsonb(new.id)) or starts_with(new.id, 'av_') or new.id in ('dance', 'wave')) then p := 'That item id can''t be used.';
  else p := fx.avatar_item_problem(new.data); end if;
  if p is not null then raise exception '%', p using errcode = '22023'; end if;
  return new;
end $$;
create or replace trigger rules_item before insert or update on public.shop_avatar for each row execute function fx.avatar_item_rules();

-- Who gets in (after the checks above, so nothing can get past them, even if this file stops halfway).
grant select, insert, update, delete on public.shop_avatar to authenticated;
grant all on public.shop_avatar to service_role;
drop policy if exists shop_avatar_read on public.shop_avatar;
drop policy if exists shop_avatar_insert on public.shop_avatar;
drop policy if exists shop_avatar_update on public.shop_avatar;
drop policy if exists shop_avatar_delete on public.shop_avatar;
create policy shop_avatar_read on public.shop_avatar for select to authenticated using ((select fx.signed_in()));
call fx.write_policies('shop_avatar');

-- Live updates, like every other table.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.shop_avatar;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ---------- 5. deleting an item ----------
-- What fx.shop_item_gone does for the other Shop tables: a deleted item leaves everyone's owned list, and here also what
-- they wear, their moves and their emotes. Saved avatars keep the id, since those may name things that aren't owned. Runs as
-- the database's own owner (security definer), since the person deleting may not edit everyone.
create or replace function fx.without_avatar_item(d jsonb, item text) returns jsonb language plpgsql immutable as $$
declare a jsonb := d->'avatar';
begin
  if jsonb_typeof(d->'ownedAvatar') = 'array' then d := jsonb_set(d, '{ownedAvatar}', (d->'ownedAvatar') - item); end if;
  if jsonb_typeof(a) is distinct from 'object' then return d; end if;
  if jsonb_typeof(a->'wear') = 'array' then a := jsonb_set(a, '{wear}', (a->'wear') - item); end if;
  if jsonb_typeof(a->'emotes') = 'array' then a := jsonb_set(a, '{emotes}', (a->'emotes') - item); end if;
  if jsonb_typeof(a->'moves') = 'object' then
    a := jsonb_set(a, '{moves}', coalesce((select jsonb_object_agg(m.key, m.value) from jsonb_each(a->'moves') m where m.value <> to_jsonb(item)), '{}'::jsonb));
  end if;
  return jsonb_set(d, '{avatar}', a);
end $$;
create or replace function fx.avatar_item_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.users u set data = fx.without_avatar_item(u.data, old.id)
    where u.data->'ownedAvatar' ? old.id or u.data->'avatar'->'wear' ? old.id or u.data->'avatar'->'emotes' ? old.id
       or jsonb_path_exists(u.data, '$.avatar.moves.* ? (@ == $item)', jsonb_build_object('item', old.id));
  return null;
end $$;
revoke execute on function fx.avatar_item_gone() from public;
create or replace trigger forget_owned after delete on public.shop_avatar for each row execute function fx.avatar_item_gone();
