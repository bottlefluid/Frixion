-- Frixion on Supabase, part 19: security fixes (2026-12-20). Run once in Supabase's SQL Editor, after 017 and 018.
-- Every statement replaces a function with the same name and arguments, so running it twice does no harm and every
-- trigger keeps using the new versions.
--   1. Server-only profile fields: nobody can write their own subscription (free Frixion Max), the Cloudflare root
--      Owner flag (skipped Jail and unlocked every hacker console) or the bricked-bank flag, not even on a new account.
--   2. config/siteBroadcast (announcements, Update UI, Force Refresh for everyone): the Owner only, as in the page.
--      Before, any Admin could write it.
--   3. Kick, ban, timeout and nicknames follow the role order, the same rules /kick and /ban already use in the page:
--      never yourself or the server's owner, only members below your highest role, and Frixion staff only by staff who
--      outrank them. Before, Kick/Ban Members was enough to remove anyone, the server's owner included.
--   4. A channel's newest-message stamp must match the message it points at: no fake @everyone pings, no fake
--      ping-anyway (through Do Not Disturb), preview text up to 200 characters.
--   5. Messages written from the page can't carry `ext` (the webhook/Discord look, which only the server writes), so
--      nobody can post or edit a message to look like someone else.

-- ---------- 1. Server-only profile fields ----------
-- subPlan, subUntil, subMigrated, subAutoRenew: the GubbyCoin subscription, set by /api/admin/bank.
-- cfOwner, ownerGrantedBy: the Cloudflare root Owner and granted Owners, set by the server's owner sync.
-- bankBricked: set and cleared by the Bank.
-- (014's fx.self_edit, with those seven added to the fields you can't change on your own profile.)
create or replace function fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
  select m.name = username
     and not (k && array['authUid', 'owner', 'coowner', 'op', 'username', 'createdAt', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                         'refCode', 'referredBy', 'referral',
                         'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked'])
     and (not ('bannerImage' = any(k)) or not (d ? 'bannerImage'))
     and (not (k && array['banned', 'banReason', 'bannedUntil']) or fx.clearing_expired_ban(old, d))
     and (not (k && array['redirectUrl', 'redirectNonce']) or not (d ?| array['redirectUrl', 'redirectNonce']))
     and (not ('terminated' = any(k)) or not (d ? 'terminated'))
     and not (d ? 'password')
     and fx.plain_colors(k, d, fx.premium_now(old))
     and fx.economy_ok(k, old, d)
     and fx.stats_ok(k, old, d)
$$;

-- Staff: nobody sets cfOwner or ownerGrantedBy from the page (a Co-Owner could otherwise make themself root Owner).
-- (014's fx.staff_edit, with those two added to the fields staff never change.)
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
$$;

-- A new profile can't start with them either (017's fx.user_create_ok, with the seven added).
create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
     and fx.str(d->'username') = username
     and fx.str(d->'authUid') = fx.sub()
     and not (fx.keys(d) && array['password', 'owner', 'coowner', 'terminated', 'redirectUrl', 'redirectNonce', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'bannerImage', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                                  'refCode', 'referredBy', 'referral',
                                  'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked'])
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

-- ---------- 2. config/siteBroadcast: the Owner only ----------
-- (017's fx.published_rules: staff write published things; config/ranks, gardenStock and customPings need Owner or
-- Co-Owner; and now config/siteBroadcast needs the Owner, like the Announcements pane that writes it.)
create or replace function fx.published_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; id text;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  id := coalesce(new.id, old.id);
  if not coalesce(fx.is_staff(m)
                  and (tg_table_name <> 'config'
                       or (id = 'siteBroadcast' and fx.is_the_owner(m))
                       or (id <> 'siteBroadcast' and (id not in ('ranks', 'gardenStock', 'customPings') or fx.is_owner_level(m)))), false) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

-- ---------- 3. Kick, ban, timeout and nicknames follow the role order ----------
-- The highest role position member t holds in server s (@everyone's when they have none). The server's owner is above
-- every role, as topRoleOf() in script.js has it.
create or replace function fx.top_role_pos(s jsonb, t text) returns numeric language sql immutable as $$
  select case when coalesce(fx.str(s->'ownerId') = t, false) then 1e18
    else coalesce((select max(coalesce(fx.num(r->'position'), 0))
                   from jsonb_array_elements(case when jsonb_typeof(s->'roles') = 'array' then s->'roles' else '[]'::jsonb end) r
                   where (r->>'id') = 'everyone'
                      or (r->>'id') = any(fx.list_of(case when jsonb_typeof(s->'memberRoles') = 'object' then s->'memberRoles' else '{}'::jsonb end, t))), 0) end
$$;
-- Whether m may kick, ban, time out or rename member t of server s: the rules runServerModerationCommand() in
-- script.js uses for /kick, /ban and /mute. Never yourself or the server's owner. Frixion staff may act on anyone but
-- staff at or above their own rank; everyone else only on members below their own highest role, and never on staff.
create or replace function fx.can_moderate(m fx.person, s jsonb, t text) returns boolean language sql stable as $$
  select t is not null and t is distinct from m.name and not coalesce(fx.str(s->'ownerId') = t, false)
     and case when m.rank >= 1 then fx.rank_of(fx.user_data(t)) < m.rank
              else fx.rank_of(fx.user_data(t)) = 0 and fx.top_role_pos(s, m.name) > fx.top_role_pos(s, t) end
$$;
create or replace function fx.can_moderate_all(m fx.person, s jsonb, ts text[]) returns boolean language sql stable as $$
  select not exists (select 1 from unnest(coalesce(ts, '{}'::text[])) t where not coalesce(fx.can_moderate(m, s, t), false))
$$;
-- (004's fx.managing, plus: everyone removed from the members, newly banned, given or changed a timeout, or renamed
-- by someone else must be someone the mover may moderate. Taking a timeout or a ban away needs only the permission.)
create or replace function fx.managing(m fx.person, k text[], s jsonb, d jsonb) returns boolean language plpgsql stable as $$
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
end $$;

-- ---------- 4. A channel's newest-message stamp matches its message ----------
-- What noteChannelMessage() in script.js writes: everyone only when the message itself mentions @everyone or @here
-- (allowed by Mention @everyone, not /raw and not everyoneBlocked), pingAnyway only when the message has it, and up
-- to 200 characters of preview text.
create or replace function fx.stamp_matches(st jsonb, msg jsonb) returns boolean language sql immutable as $$
  select (not (st ? 'text') or jsonb_typeof(st->'text') = 'null'
          or (jsonb_typeof(st->'text') = 'string' and length(st->>'text') <= 200))
     and (not fx.is_true(st->'everyone')
          or (not fx.is_true(msg->'everyoneBlocked') and not fx.is_true(msg->'raw')
              and coalesce(fx.str(msg->'text') ~* '^(.*[[:space:](>])?@(everyone|here)(\y.*)?$', false)))
     and (not fx.is_true(st->'pingAnyway') or fx.is_true(msg->'pingAnyway'))
$$;
-- (004's fx.channel_update_ok, with the stamp checked against its message.)
create or replace function fx.channel_update_ok(m fx.person, s jsonb, sid text, cid text, k text[], d jsonb) returns boolean language sql stable as $$
  select fx.in_server(m, s) and (
    (k <@ array['lastMessageAt', 'lastMessage'] and coalesce(fx.str(d->'lastMessage'->'uid') = m.name, false)
       and fx.ok_id(fx.str(d->'lastMessage'->'mid'))
       and coalesce((select fx.str(g->'uid') = m.name and fx.stamp_matches(d->'lastMessage', g)
                     from (select fx.got('servers/' || sid || '/channels/' || cid || '/messages/' || fx.str(d->'lastMessage'->'mid')) g) x), false))
    or fx.has_one(fx.perms_in(m, s), array['manageChannels']))
$$;

-- ---------- 5. No `ext` on messages from the page ----------
-- ext {src: 'webhook' | 'discord', name, avatar} makes a message show another name and picture. Only the server writes
-- it (webhooks, the Discord bridge), so a message someone writes or edits as themself can't have it.
-- (005's fx.new_author_is_me and fx.own_edit, with ext added.)
create or replace function fx.new_author_is_me(m fx.person, d jsonb) returns boolean language sql stable as $$
  select coalesce(fx.str(d->'uid') = m.name, false) and fx.fresh_and_small(d, m) and not (d ? 'ext')
$$;
create or replace function fx.own_edit(m fx.person, k text[], old jsonb, d jsonb) returns boolean language sql immutable as $$
  select fx.is_mine(m, old) and not (k && array['uid', 'createdAt', 'ext'])
     and (not (k && array['reactions', 'lastReaction']) or fx.my_reaction_only(m, old, d))
     and (not ('text' = any(k)) or fx.text_fits(d->'text', m))
$$;

-- ---------- 6. One-time cleanup ----------
-- cfOwner and ownerGrantedBy only mean something on an Owner: the server writes them together with owner: true and
-- takes them off with it. On anyone else they were written by hand through the hole in part 1, so they go.
-- (Running this again finds nothing to change.)
update public.users set data = data - 'cfOwner' - 'ownerGrantedBy'
  where (data ? 'cfOwner' or data ? 'ownerGrantedBy') and (data->'owner') is distinct from 'true'::jsonb;

-- ---------- 7. Live updates for the newer tables ----------
-- 010 put every table it knew into Supabase's Realtime publication; the tables added since (server events and
-- webhooks, garden trades, referral codes, the SapphireAI ones...) never got in, so the page didn't hear about their
-- changes until a reload. The same loop as 010, run again: tables already in it are skipped.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for t in select distinct tbl from fx.routes loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;
