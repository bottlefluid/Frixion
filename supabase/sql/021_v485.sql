-- Frixion on Supabase, part 21: v4.85 (2026-12-20). Run once in Supabase's SQL Editor, after 019 and 020.
-- Every statement replaces a function with the same name and arguments, so running it twice does no harm and every
-- trigger keeps using the new versions.
--   1. Fonts (#129): bought fonts (ownedFonts) are protected like every other Shop item, and you can only wear
--      (equippedFont) a font you own.
--   2. Wish lists and buffs (#141): buffs (what you gave and got through wish lists, which sets your Blessing of
--      Giving and Respected Status) and shopGiftIn (who bought you something) are written only by the server. Your
--      favorites stay yours to change.
--   3. Chess (#126): online games, challenges and the public queue (chessGames/{id}), which only the server writes and
--      only the players can read, with live updates. Your chess rating (chess) and chess notices (chessIn) on your
--      profile are the server's too.

-- ---------- 1. Fonts ----------
-- (017's fx.economy_ok, with ownedFonts and equippedFont added.)
create or replace function fx.economy_ok(k text[], old jsonb, d jsonb) returns boolean language sql stable as $$
  select (not ('orbs' = any(k)) or (jsonb_typeof(d->'orbs') = 'number' and fx.num(d->'orbs') >= 0
            and case when jsonb_typeof(old->'orbs') = 'number' then fx.num(d->'orbs') < fx.num(old->'orbs') else fx.num(d->'orbs') <= 50 end))
     and not ('premiumUntil' = any(k))
     and (not (k && array['ownedDecorations', 'ownedNameplates', 'ownedProfileEffects', 'ownedProfileFrames', 'ownedThemes', 'ownedBanners', 'ownedMusic', 'ownedPings', 'ownedBadges', 'ownedFonts'])
          or (fx.only_removed(old, d, 'ownedDecorations') and fx.only_removed(old, d, 'ownedNameplates') and fx.only_removed(old, d, 'ownedProfileEffects')
              and fx.only_removed(old, d, 'ownedProfileFrames') and fx.only_removed(old, d, 'ownedThemes') and fx.only_removed(old, d, 'ownedBanners')
              and fx.only_removed(old, d, 'ownedMusic') and fx.only_removed(old, d, 'ownedPings') and fx.only_removed(old, d, 'ownedBadges')
              and fx.only_removed(old, d, 'ownedFonts')))
     and (not (k && array['equippedDecoration', 'equippedMask', 'equippedNameplate', 'equippedProfileEffect', 'equippedProfileFrame', 'equippedTheme', 'equippedBanner', 'equippedMusic', 'equippedPing', 'equippedBadge', 'equippedFont'])
          or (fx.wears(k, d, 'equippedDecoration', 'ownedDecorations') and fx.wears(k, d, 'equippedMask', 'ownedDecorations')
              and fx.wears(k, d, 'equippedNameplate', 'ownedNameplates') and fx.wears(k, d, 'equippedProfileEffect', 'ownedProfileEffects')
              and fx.wears(k, d, 'equippedProfileFrame', 'ownedProfileFrames') and fx.wears(k, d, 'equippedTheme', 'ownedThemes')
              and fx.wears(k, d, 'equippedBanner', 'ownedBanners') and fx.wears(k, d, 'equippedMusic', 'ownedMusic')
              and fx.wears(k, d, 'equippedPing', 'ownedPings') and fx.wears(k, d, 'equippedBadge', 'ownedBadges')
              and fx.wears(k, d, 'equippedFont', 'ownedFonts')))
$$;

-- ---------- 2. Server-only buffs ----------
-- (019's fx.self_edit, with buffs, shopGiftIn, chess and chessIn added to the fields you can't change on your own
-- profile.)
create or replace function fx.self_edit(m fx.person, k text[], username text, old jsonb, d jsonb) returns boolean language sql stable as $$
  select m.name = username
     and not (k && array['authUid', 'owner', 'coowner', 'op', 'username', 'createdAt', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                         'refCode', 'referredBy', 'referral',
                         'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                         'buffs', 'shopGiftIn', 'chess', 'chessIn'])
     and (not ('bannerImage' = any(k)) or not (d ? 'bannerImage'))
     and (not (k && array['banned', 'banReason', 'bannedUntil']) or fx.clearing_expired_ban(old, d))
     and (not (k && array['redirectUrl', 'redirectNonce']) or not (d ?| array['redirectUrl', 'redirectNonce']))
     and (not ('terminated' = any(k)) or not (d ? 'terminated'))
     and not (d ? 'password')
     and fx.plain_colors(k, d, fx.premium_now(old))
     and fx.economy_ok(k, old, d)
     and fx.stats_ok(k, old, d)
$$;

-- A new profile can't start with them, a chess rating or fonts (019's fx.user_create_ok, with those added).
create or replace function fx.user_create_ok(username text, d jsonb) returns boolean language sql stable set search_path = '' as $$
  select fx.sub() is not null
     and not exists (select 1 from public.accounts a where a.id = fx.sub())
     and fx.str(d->'username') = username
     and fx.str(d->'authUid') = fx.sub()
     and not (fx.keys(d) && array['password', 'owner', 'coowner', 'terminated', 'redirectUrl', 'redirectNonce', 'mutedUntil', 'muteReason', 'purgePerm', 'cracker', 'casino', 'infOrbs', 'bannerImage', 'customRank', 'credit', 'loanWith', 'loanNext', 'staffBadges', 'securityLog',
                                  'refCode', 'referredBy', 'referral',
                                  'subPlan', 'subUntil', 'subMigrated', 'subAutoRenew', 'cfOwner', 'ownerGrantedBy', 'bankBricked',
                                  'buffs', 'shopGiftIn', 'chess', 'chessIn'])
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

-- ---------- 3. Chess ----------
-- chessGames/{id}: an online game or a challenge (g...) = { kind: 'game', players, status (challenge, declined,
-- cancelled, active, over), from, to, tc, white, black, moves, fen, reps, clock, turnSince, drawOffer, result, reason,
-- ratings, delta, at, bet, stakes, pot, payout }, or someone waiting in the public queue (q_<username>) = { kind:
-- 'queue', players, status, tc, bet, at, rating, game }. Orb bets (v4.86): bet is the Orbs each player puts in (0 or
-- missing: no bet), stakes { w, b } what was taken from each side when the game started (0 for infinite Orbs), pot
-- 'held' while it's played and 'paid' once it ends, and payout { w, b } what each side got back. Only
-- functions/api/admin (chess) writes them, after checking every move; the people in one can read it, and the page
-- watches an open game live.
create table if not exists public.chess_games (id text primary key, data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
insert into fx.routes (pattern, tbl, cols) values ('chessGames/*', 'chess_games', '{id}')
on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols;
alter table public.chess_games enable row level security;
grant all on public.chess_games to service_role;
grant select on public.chess_games to authenticated;
drop policy if exists chess_games_read on public.chess_games;
create policy chess_games_read on public.chess_games for select to authenticated
  using ((select fx.who()).ok and jsonb_typeof(data->'players') = 'array' and (data->'players') ? (select fx.who()).name);
create or replace trigger stamp before insert or update on public.chess_games for each row execute function fx.stamp();
-- (the public queue looks up who is waiting, by status and clock)
create index if not exists chess_games_status_idx on public.chess_games ((data #> '{status}'::text[]), (data #> '{tc}'::text[]));
-- (the lobby lists your games and challenges by player, and so does deleting an account. fx_query turns array-contains
-- into a jsonb @> on (data #> '{players}'), which a GIN index answers, the same way as 017's on dms and servers. Each
-- expression here is written exactly as fx_query writes it, or Postgres won't use the index.)
create index if not exists chess_games_players_gin_idx on public.chess_games using gin ((data #> '{players}'::text[]));
-- (sending a challenge counts the ones you have waiting, by who sent them and their status)
create index if not exists chess_games_from_idx on public.chess_games ((data #> '{from}'::text[]), (data #> '{status}'::text[]));
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.chess_games;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
