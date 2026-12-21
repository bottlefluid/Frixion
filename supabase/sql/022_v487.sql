-- Frixion on Supabase, part 22: v4.87 (2026-12-21). Run once in Supabase's SQL Editor, after 021.
-- Every statement replaces a function with the same name and arguments, so running it twice does no harm and every
-- trigger keeps using the new versions.
--   1. Shop deliveries, the holiday tab and the FBI's Flashbang (#128): four profile fields that only the server
--      writes (without this, anyone could put Shop items on their own delivery list and get them free).
--   2. Shop categories (#150): config/shopCategories can only be written by the Owner and Co-Owners.

-- ---------- 1. Deliveries, holiday, Flashbang ----------
-- These profile fields are written only by the server (functions/api/admin), never by the page:
--   delivery     Delivery settings: the time picked, upgrades bought, Orbs donated to the Factory, Skip delivery, the
--                Transactions Freezer's cooldown
--   deliveries   what's on its way (without this, anyone could put Shop items on their own list and get them free)
--   holiday      holiday deal uses and holiday upgrades
--   forcedTheme  the white theme a Flashbang puts on someone for a while
-- (Card numbers for deliveries are kept in referral_codes, which only the server can read or write already.)

-- (021's fx.self_edit, with delivery, deliveries, holiday and forcedTheme added to the fields you can't change on your
-- own profile.)
create or replace function fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
  select m.name = username
     and not (k && array['authUid', 'owner', 'coowner', 'op', 'username', 'createdAt', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                         'refCode', 'referredBy', 'referral',
                         'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                         'buffs', 'shopGiftIn', 'chess', 'chessIn',
                         'delivery', 'deliveries', 'holiday', 'forcedTheme'])
     and (not ('bannerImage' = any(k)) or not (d ? 'bannerImage'))
     and (not (k && array['banned', 'banReason', 'bannedUntil']) or fx.clearing_expired_ban(old, d))
     and (not (k && array['redirectUrl', 'redirectNonce']) or not (d ?| array['redirectUrl', 'redirectNonce']))
     and (not ('terminated' = any(k)) or not (d ? 'terminated'))
     and not (d ? 'password')
     and fx.plain_colors(k, d, fx.premium_now(old))
     and fx.economy_ok(k, old, d)
     and fx.stats_ok(k, old, d)
$$;

-- A new profile can't start with them either (021's fx.user_create_ok, with the same four added).
create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
     and fx.str(d->'username') = username
     and fx.str(d->'authUid') = fx.sub()
     and not (fx.keys(d) && array['password', 'owner', 'coowner', 'terminated', 'redirectUrl', 'redirectNonce', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'bannerImage', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                                  'refCode', 'referredBy', 'referral',
                                  'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                                  'buffs', 'shopGiftIn', 'chess', 'chessIn',
                                  'delivery', 'deliveries', 'holiday', 'forcedTheme'])
     and coalesce(d->'op', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'banned', 'false'::jsonb) = 'false'::jsonb
     and coalesce(d->'premiumUntil', 'null'::jsonb) = 'null'::jsonb
     and fx.is_int(coalesce(d->'orbs', '0'::jsonb)) and fx.num(coalesce(d->'orbs', '0'::jsonb)) <= 50
     and not (fx.keys(d) && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts',
                                  'equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge', 'equippedFont'])
     and (not (d ? 'stats') or jsonb_typeof(d->'stats') = 'object')
     and coalesce(d->'stats'->'gameMinutes', '0'::jsonb) = '0'::jsonb and coalesce(d->'stats'->'giftsGiven', '0'::jsonb) = '0'::jsonb
     and fx.plain_colors(fx.keys(d), d, false)
$$;

-- ---------- 2. Shop categories ----------
-- Shop categories (#150): config/shopCategories (the category list and each item's categories) can only be written by
-- the Owner and Co-Owners, like config/ranks, config/gardenStock and config/customPings. Everything else in
-- fx.published_rules() is 019_security.sql's newest definition, unchanged. Safe to run more than once.
create or replace function fx.published_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; id text;
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  id := coalesce(new.id, old.id);
  if not coalesce(fx.is_staff(m)
                  and (tg_table_name <> 'config'
                       or (id = 'siteBroadcast' and fx.is_the_owner(m))
                       or (id <> 'siteBroadcast' and (id not in ('ranks', 'gardenStock', 'customPings', 'shopCategories') or fx.is_owner_level(m)))), false) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
