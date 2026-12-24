// Tests for supabase/sql/019_security.sql (2026-12-20): server-only profile fields, config/siteBroadcast for the Owner
// only, role order for kick/ban/timeout/nicknames, channel stamps that match their message, and no `ext` from the page.
import { makeDb, as, uidOf, section, allow, deny, check, summary } from './harness.mjs';

const db = await makeDb();
const PEOPLE = { Owner: { owner: true }, Coo: { coowner: true }, Ann: { op: true }, Bob: {}, Cat: {}, Dan: {}, Eve: {}, Zed: {} };
for (const [name, extra] of Object.entries(PEOPLE)) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 100, ...extra }]);
}
const J = x => JSON.stringify(x);
const now = () => ({ $t: Date.now() });
const setMe = (who, patch, target = who) => as(db, who, 'update public.users set data = data || $2::jsonb where id = $1', [target, J(patch)]);

section('1. Server-only profile fields');
for (const [f, v] of [['subPlan', 'max'], ['subUntil', Date.now() + 9e11], ['subMigrated', true], ['subAutoRenew', true],
                      ['cfOwner', true], ['ownerGrantedBy', 'Owner'], ['bankBricked', false]]) {
  await deny(`Bob can't write ${f} on his own profile`, setMe('Bob', { [f]: v }));
}
await allow('Bob still changes his bio', setMe('Bob', { bio: 'hi' }));
await deny('A new account can\'t start with subPlan max', as(db, 'New1', 'insert into public.users (id, data) values ($1, $2)',
  ['New1', J({ username: 'New1', authUid: uidOf('New1'), createdAt: { $t: Date.now() }, orbs: 50, subPlan: 'max', subUntil: Date.now() + 9e11 })]));
await deny('...or with cfOwner', as(db, 'New1', 'insert into public.users (id, data) values ($1, $2)',
  ['New1', J({ username: 'New1', authUid: uidOf('New1'), createdAt: { $t: Date.now() }, orbs: 50, cfOwner: true })]));
await allow('...but a plain new account is fine', as(db, 'New1', 'insert into public.users (id, data) values ($1, $2)',
  ['New1', J({ username: 'New1', authUid: uidOf('New1'), createdAt: { $t: Date.now() }, orbs: 50 })]));
await deny('A Co-Owner can\'t make themself root Owner (cfOwner)', setMe('Coo', { cfOwner: true }));
await deny('...or write ownerGrantedBy on someone', setMe('Coo', { ownerGrantedBy: 'Coo' }, 'Bob'));
await deny('The Owner can\'t write cfOwner from the page either', setMe('Owner', { cfOwner: true }));
await deny('An Admin can\'t give someone a subscription', setMe('Ann', { subPlan: 'ultra' }, 'Bob'));
await allow('A Co-Owner still can (staff powers are unchanged)', setMe('Coo', { subPlan: 'plus', subUntil: Date.now() + 864e5 }, 'Bob'));
await allow('The server (service role) writes subPlan', as(db, 'server', "update public.users set data = data || '{\"subPlan\":\"max\"}'::jsonb where id = 'Eve'"));
await allow('...and cfOwner', as(db, 'server', "update public.users set data = data || '{\"cfOwner\":true}'::jsonb where id = 'Owner'"));

section('2. config/siteBroadcast: the Owner only');
const putConfig = (who, id, data) => as(db, who, 'insert into public.config (id, data) values ($1, $2) on conflict (id) do update set data = excluded.data', [id, J(data)]);
await deny('An Admin can\'t send an announcement', putConfig('Ann', 'siteBroadcast', { announcement: { id: 'a1', title: 'x', message: 'y' } }));
await deny('...or force-refresh everyone', putConfig('Ann', 'siteBroadcast', { forceRefreshNonce: 'n1' }));
await deny('A Co-Owner can\'t either', putConfig('Coo', 'siteBroadcast', { forceRefreshNonce: 'n2' }));
await deny('Bob (not staff) can\'t', putConfig('Bob', 'siteBroadcast', { forceRefreshNonce: 'n3' }));
await allow('The Owner can', putConfig('Owner', 'siteBroadcast', { announcement: { id: 'a2', title: 'Hi', message: 'All good' } }));
await deny('An Admin can\'t delete it', as(db, 'Ann', "delete from public.config where id = 'siteBroadcast'"));
await allow('An Admin still edits the word filter (unchanged)', putConfig('Ann', 'filter', { words: ['bad'] }));
await deny('An Admin still can\'t edit ranks (unchanged)', putConfig('Ann', 'ranks', { x: 1 }));
await allow('A Co-Owner still edits ranks (unchanged)', putConfig('Coo', 'ranks', { x: 1 }));

section('3. Kick, ban, timeout and nicknames follow the role order');
const EVERYONE = ['viewChannels', 'sendMessages', 'readMessageHistory', 'addReactions'];
const S1 = {
  name: 's1', ownerId: 'Bob', members: ['Ann', 'Bob', 'Cat', 'Coo', 'Dan', 'Eve', 'Zed'], inviteCode: 's1inv', createdAt: now(),
  roles: [
    { id: 'everyone', name: '@everyone', permissions: EVERYONE, position: 0, permsV2: true },
    { id: 'r-mod', name: 'Mod', permissions: ['kickMembers', 'banMembers', 'timeoutMembers', 'manageNicknames', 'mentionEveryone'], position: 2 },
    { id: 'r-help', name: 'Helper', permissions: ['kickMembers', 'banMembers', 'timeoutMembers', 'manageNicknames'], position: 1 },
  ],
  memberRoles: { Cat: ['r-mod'], Dan: ['r-help'] },
};
await db.query('insert into public.servers (id, data) values ($1, $2)', ['s1', S1]);
const reset = () => db.query("update public.servers set data = $1 where id = 's1'", [S1]);
const without = (list, x) => list.filter(n => n !== x);
const kick = (who, target) => as(db, who, "update public.servers set data = jsonb_set(data, '{members}', $1::jsonb) where id = 's1'", [J(without(S1.members, target))]);
const ban = (who, target) => as(db, who, "update public.servers set data = data || $1::jsonb where id = 's1'",
  [J({ members: without(S1.members, target), bannedUsers: [target], banInfo: { [target]: { by: who, at: Date.now(), reason: '' } } })]);
const timeout = (who, target, until = 9999999999999) => as(db, who, "update public.servers set data = data || $1::jsonb where id = 's1'", [J({ timeouts: { [target]: until } })]);
const nick = (who, target, name) => as(db, who, "update public.servers set data = data || $1::jsonb where id = 's1'", [J({ nicknames: { [target]: name } })]);

await reset(); await deny('Dan (Helper, position 1) can\'t kick Cat (Mod, position 2)', kick('Dan', 'Cat'));
await reset(); await deny('...or the server\'s owner', kick('Dan', 'Bob'));
await reset(); await allow('...but kicks Eve (no roles)', kick('Dan', 'Eve'));
await reset(); await deny('Cat can\'t ban the server\'s owner', ban('Cat', 'Bob'));
await reset(); await deny('...or Ann (Frixion staff)', ban('Cat', 'Ann'));
await reset(); await allow('...but bans Dan (below her)', ban('Cat', 'Dan'));
await reset(); await deny('Dan can\'t ban someone at his own level or above (Cat)', ban('Dan', 'Cat'));
await reset(); await deny('Eve (no Kick Members) still can\'t kick Zed', kick('Eve', 'Zed'));
await reset(); await allow('Bob (the server\'s owner) kicks Cat', kick('Bob', 'Cat'));
await reset(); await deny('...but not Frixion staff (Ann), as /kick already says', kick('Bob', 'Ann'));
await reset(); await allow('Ann (Admin) kicks Eve from any server', kick('Ann', 'Eve'));
await reset(); await deny('...but not a Co-Owner', kick('Ann', 'Coo'));
await reset(); await allow('A Co-Owner kicks an Admin', kick('Coo', 'Ann'));
await reset(); await deny('Cat can\'t time out Ann (staff)', timeout('Cat', 'Ann'));
await reset(); await deny('...or the server\'s owner', timeout('Cat', 'Bob'));
await reset(); await deny('Dan can\'t time out Cat (above him)', timeout('Dan', 'Cat'));
await reset(); await allow('Cat times out Zed', timeout('Cat', 'Zed'));
await allow('...and Dan can take that timeout away (removing needs only the permission)',
  as(db, 'Dan', "update public.servers set data = jsonb_set(data, '{timeouts}', '{}'::jsonb) where id = 's1'"));
await reset(); await deny('Cat can\'t rename the server\'s owner', nick('Cat', 'Bob', 'lol'));
await reset(); await deny('Dan can\'t rename Cat (above him)', nick('Dan', 'Cat', 'lol'));
await reset(); await allow('Cat renames Zed', nick('Cat', 'Zed', 'Z'));
await reset(); await allow('Cat renames herself', nick('Cat', 'Cat', 'Kitty'));
await reset(); await allow('Dan unbans someone (permission only)',
  (async () => { await db.query("update public.servers set data = data || '{\"bannedUsers\":[\"Old\"]}'::jsonb where id = 's1'"); return as(db, 'Dan', "update public.server_private set data = jsonb_set(data, '{bannedUsers}', '[]'::jsonb) where server_id = 's1' and id = 'bans'"); })());
await reset(); await allow('Eve still leaves on her own', as(db, 'Eve', 'select public.fx_commit($1::jsonb) as r', [J([{ path: 'servers/s1', update: { members: without(S1.members, 'Eve') } }])]));

section('4. Channel stamps match their message');
await reset();
await db.query("insert into public.channels (server_id, id, data) values ('s1', 'c1', '{\"name\":\"general\"}')");
let n = 0;
const post = async (who, extra = {}) => {
  const id = 'm' + (++n);
  const r = await as(db, who, "insert into public.channel_messages (server_id, channel_id, id, data) values ('s1', 'c1', $1, $2)", [id, J({ uid: who, text: 'hello', createdAt: now(), ...extra })]);
  return { id, r };
};
const stamp = (who, st) => as(db, who, "update public.channels set data = data || $1::jsonb where server_id = 's1' and id = 'c1'", [J({ lastMessageAt: now(), lastMessage: st })]);
const e1 = await post('Eve');
await allow('Eve posts a message', Promise.resolve(e1.r));
await allow('...and stamps the channel with it', stamp('Eve', { uid: 'Eve', mid: e1.id, text: 'hello', everyone: false }));
await deny('Eve can\'t stamp it as an @everyone ping', stamp('Eve', { uid: 'Eve', mid: e1.id, text: 'hello', everyone: true }));
await deny('...or as ping-anyway (through Do Not Disturb)', stamp('Eve', { uid: 'Eve', mid: e1.id, text: 'hello', pingAnyway: true }));
await deny('...or with a 300-character preview', stamp('Eve', { uid: 'Eve', mid: e1.id, text: 'x'.repeat(300) }));
const e2 = await post('Eve', { text: '@everyone look', everyoneBlocked: true });
await allow('Eve posts "@everyone" with everyoneBlocked (no Mention @everyone)', Promise.resolve(e2.r));
await deny('...but can\'t stamp it as an @everyone ping', stamp('Eve', { uid: 'Eve', mid: e2.id, text: '@everyone look', everyone: true }));
const c1 = await post('Cat', { text: '@everyone meeting now' });
await allow('Cat (Mention @everyone) posts "@everyone meeting now"', Promise.resolve(c1.r));
await allow('...and stamps it as an @everyone ping', stamp('Cat', { uid: 'Cat', mid: c1.id, text: '@everyone meeting now', everyone: true }));
const e3 = await post('Eve', { text: 'wake up', pingAnyway: true });
await allow('Eve sends a /ping message', Promise.resolve(e3.r));
await allow('...and stamps it as ping-anyway', stamp('Eve', { uid: 'Eve', mid: e3.id, text: 'wake up', pingAnyway: true }));

section('5. No ext from the page');
const fake = { ext: { src: 'webhook', id: 'w1', name: 'Owner', avatar: 'https://example.com/a.png' } };
const e4 = await post('Eve', fake);
await deny('Eve can\'t post a message that looks like a webhook', Promise.resolve(e4.r));
const e5 = await post('Eve');
await allow('Eve posts a plain message', Promise.resolve(e5.r));
await deny('...and can\'t edit ext into it', as(db, 'Eve', "update public.channel_messages set data = data || $2::jsonb where server_id = 's1' and channel_id = 'c1' and id = $1", [e5.id, J(fake)]));
await allow('...but can edit its text', as(db, 'Eve', "update public.channel_messages set data = data || $2::jsonb where server_id = 's1' and channel_id = 'c1' and id = $1", [e5.id, J({ text: 'hello again', edited: true })]));
await db.query("insert into public.dms (id, data) values ('Eve_Zed', $1)", [{ participants: ['Eve', 'Zed'] }]);
await deny('Eve can\'t send a DM that looks like someone else', as(db, 'Eve', "insert into public.dm_messages (conv_id, id, data) values ('Eve_Zed', 'd1', $1)", [J({ uid: 'Eve', text: 'hi', createdAt: now(), ...fake })]));
await allow('...but sends a normal DM', as(db, 'Eve', "insert into public.dm_messages (conv_id, id, data) values ('Eve_Zed', 'd2', $1)", [J({ uid: 'Eve', text: 'hi', createdAt: now() })]));
await allow('The server still writes webhook messages', as(db, 'server', "insert into public.channel_messages (server_id, channel_id, id, data) values ('s1', 'c1', 'w1', $1)", [J({ uid: 'webhook:w1', username: 'Hook', createdAt: now(), text: 'hi', ...fake })]));

section('6. The one-time cleanup (and running 019 twice)');
{
  const { readFileSync } = await import('node:fs');
  await db.query(`update public.users set data = data || '{"cfOwner": true, "ownerGrantedBy": "Zed"}'::jsonb where id in ('Owner', 'Eve', 'Coo')`);
  await db.query(`update public.users set data = data || '{"cfOwner": false, "ownerGrantedBy": null}'::jsonb where id = 'Dan'`);
  await db.exec(readFileSync(new URL('../sql/019_security.sql', import.meta.url), 'utf8'));
  const { rows } = await db.query("select id, data ? 'cfOwner' as cf, data ? 'ownerGrantedBy' as gb from public.users where id in ('Owner', 'Eve', 'Coo', 'Dan') order by id");
  const got = Object.fromEntries(rows.map(r => [r.id, r.cf || r.gb]));
  check('019 runs a second time without errors', true);
  check('the Owner keeps their cfOwner flag', got.Owner === true);
  check('Eve (a member) loses the cfOwner she wrote herself', got.Eve === false);
  check('a Co-Owner loses one too (only an Owner can be the root Owner)', got.Coo === false);
  check('leftover false/null flags go as well', got.Dan === false);

  // part 7: every table gets into the live-updates list, and another run skips the ones already there (t-live.mjs has what's in it since 026)
  let pubErr = null;
  try {
    const sql = readFileSync(new URL('../sql/019_security.sql', import.meta.url), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
  } catch (e) { pubErr = e.message; }
  check('019 fills the live-updates list and runs again over it', !pubErr, pubErr);
  const { rows: [pc] } = await db.query("select (select count(distinct tbl) from fx.routes) as want, (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename <> 'gone') as got");
  check('every table with a route is in it', Number(pc.got) === Number(pc.want) && Number(pc.want) > 40, pc);
}

process.exit(summary() ? 1 : 0);
