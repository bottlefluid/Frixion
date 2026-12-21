-- Frixion on Supabase, part 20: the Owner's block bypass from v4.84 (2026-12-07), on its own. Run once in Supabase's
-- SQL Editor, after 019; running it twice does no harm.
-- v4.84 changed these two functions inside 003_users.sql and 006_dms.sql. Run this file instead of pasting those whole
-- files: they also hold older versions of the profile rules that 019_security.sql replaced, so pasting them would bring
-- the old holes back.
--   fx.blocks_me: someone's block doesn't stop the Owner (unless the Owner is in /sfmode).
--   fx.conv_msgs_rules: a DM or group chat where someone blocked the Owner still takes the Owner's messages (same).
-- Both are copied word for word from 003 and 006. If either changes again, change it there and add a new file like this.

-- (from 003_users.sql) someone has blocked me, and isn't ranked below me (Owner not in SF mode always bypasses blocks)
create or replace function fx.blocks_me(m fx.person, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not (m.rank >= 3 and not fx.is_true(m.u->'sfMode'))
     and coalesce((select m.name = any(fx.set_of(b.data, 'list')) from public.user_meta b where b.user_id = name and b.id = 'blocks'), false)
     and fx.rank_of(coalesce(fx.user_data(name), '{}'::jsonb)) >= m.rank
$$;

-- (from 006_dms.sql) messages in DMs and group chats
create or replace function fx.conv_msgs_rules() returns trigger language plpgsql set search_path = '' as $$
declare m fx.person; c jsonb; ok boolean; k text[];
begin
  if fx.trusted() then return coalesce(new, old); end if;
  m := fx.who();
  c := fx.conv_of(tg_table_name, coalesce(new.conv_id, old.conv_id));
  if tg_op = 'INSERT' then
    -- (Sapphire's purge cards here only for whoever can purge: the Owner and those given purge perms)
    ok := fx.in_conv(m, c) and fx.can_post(m)
          and ((m.rank >= 3 and not fx.is_true(m.u->'sfMode'))
               or cardinality(array(select x from unnest(fx.set_of(c, 'blockedBy')) x where x <> m.name)) = 0)
          and (fx.new_author_is_me(m, new.data) or fx.new_bot_message(m, new.data, fx.purger(m)));
  elsif tg_op = 'UPDATE' then
    k := fx.changed(old.data, new.data);
    ok := fx.in_conv(m, c) and (fx.own_edit(m, k, old.data, new.data) or fx.dm_others_edit(m, k, old.data, new.data));
  else
    ok := fx.in_conv(m, c) and (fx.is_mine(m, old.data) or m.rank >= 1 or fx.purge_ok(m)
                                or (fx.is_old(old.data) and coalesce(c->'autoDelete', 'true'::jsonb) <> 'false'::jsonb));
  end if;
  if not coalesce(ok, false) then raise exception 'permission denied' using errcode = '42501'; end if;
  return coalesce(new, old);
end $$;
