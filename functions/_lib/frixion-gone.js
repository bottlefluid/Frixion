// What a deleted account leaves in places that aren't its own (2026-12-27; the user: "ALL information related to that
// account also gets deleted to not waste space"). terminateAccount in functions/api/admin asks for this first, before it
// deletes DMs, friends, servers and the account's own records.
//   goes:    its messages in channels, threads and groups, its private notes about people, the pings it sent, the events and
//            empty threads it made, its typing signs and slow mode marks, its finished chess games, its garden trades
//   comes out of: reactions, poll votes, replies that quote it, block lists, saved messages, server bans, timeouts,
//            nicknames, roles and logs, private threads, event lists, devices and networks, referrals, invites, redeem codes, hack alerts
// Bans of a device or network stay (without the name). So does what staff made for everybody: Shop items, emojis, codes.
// Where the account is: the tables are asked directly, because the messages of one person are spread over every channel.
// Only what has to be deleted or changed is read. Changes go through fx_commit like every other write, so open pages hear of them.
const PAGE = 400, CHAT = 300, FRESH = 5000;
export const goneMarkPath = name => `referralCodes/gone_user_${name}`;   // (when everything here was found clean)
const PLACE = {      // a table's key columns, and the document they stand for
  channel_messages: ['server_id,channel_id,id', r => `servers/${r.server_id}/channels/${r.channel_id}/messages/${r.id}`],
  thread_messages: ['server_id,thread_id,id', r => `servers/${r.server_id}/threads/${r.thread_id}/messages/${r.id}`],
  group_messages: ['conv_id,id', r => `groupDMs/${r.conv_id}/messages/${r.id}`],
  channel_typing: ['server_id,channel_id,id', r => `servers/${r.server_id}/channels/${r.channel_id}/typing/${r.id}`],
  thread_typing: ['server_id,thread_id,id', r => `servers/${r.server_id}/threads/${r.thread_id}/typing/${r.id}`],
  group_typing: ['conv_id,id', r => `groupDMs/${r.conv_id}/typing/${r.id}`],
  dm_typing: ['conv_id,id', r => `dms/${r.conv_id}/typing/${r.id}`],
  channel_slow: ['server_id,channel_id,id', r => `servers/${r.server_id}/channels/${r.channel_id}/slow/${r.id}`],
  user_notes: ['user_id,id', r => `users/${r.user_id}/privateNotes/${r.id}`],
  user_mentions: ['user_id,id', r => `users/${r.user_id}/mentions/${r.id}`],
  user_meta: ['user_id,id', r => `users/${r.user_id}/meta/${r.id}`],
  servers: ['id', r => `servers/${r.id}`],
  server_private: ['server_id,id', r => `servers/${r.server_id}/private/${r.id}`],
  server_events: ['server_id,id', r => `servers/${r.server_id}/events/${r.id}`],
  server_webhooks: ['server_id,id', r => `servers/${r.server_id}/webhooks/${r.id}`],
  channels: ['server_id,id', r => `servers/${r.server_id}/channels/${r.id}`],
  threads: ['server_id,id', r => `servers/${r.server_id}/threads/${r.id}`],
  group_dms: ['id', r => `groupDMs/${r.id}`],
  devices: ['id', r => `devices/${r.id}`],
  ips: ['id', r => `ips/${r.id}`],
  garden_trades: ['id', r => `gardenTrades/${r.id}`],
  chess_games: ['id', r => `chessGames/${r.id}`],
  users: ['id', r => `users/${r.id}`],
  referral_codes: ['id', r => `referralCodes/${r.id}`],
  redeem_codes: ['id', r => `redeemCodes/${r.id}`],
};
const list = v => (Array.isArray(v) ? v : []), map = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const quoted = s => '"' + String(s).replace(/[\\"]/g, '\\$&') + '"';                  // a value inside or=( )
const anywhere = s => quoted('*' + s.replace(/[\\_%]/g, '\\$&') + '*');               // (_ and % mean "anything" in a like)
const plain = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One round. { left: something is still there (ask again), n: how much went }
export async function sweepAccount(env, name, deps) {
  const { fsCommit, docName, enc, encAny, fail, chessGone, busyText } = deps, now = Date.now();
  let left = false, n = 0, asked = 0;   // (one call of the server may make 50 requests)
  const ask = async (table, conds, { more = '', limit = PAGE } = {}) => {
    const key = env.SUPABASE_SECRET_KEY, [cols] = PLACE[table];
    asked++;
    const r = await fetch(`${String(env.SUPABASE_URL).replace(/\/+$/, '')}/rest/v1/${table}?select=${encodeURIComponent(cols + (more ? ',' + more : ''))}&or=${encodeURIComponent(`(${conds.join(',')})`)}&limit=${limit}`,
      { headers: { apikey: key, Authorization: 'Bearer ' + key } });
    if (r.status === 402 || r.status === 429) fail(503, busyText);
    const rows = r.ok ? await r.json().catch(() => null) : null;
    if (!Array.isArray(rows)) { console.error('gone:', table, r.status, r.ok ? '' : await r.text().catch(() => '')); fail(502, 'Could not read Frixion.'); }
    return rows;
  };
  const said = JSON.stringify(name), eq = col => `${col}.eq.${quoted(name)}`, has = col => `${col}.cs.${quoted(JSON.stringify([name]))}`, says = col => `${col}.like.${anywhere(said)}`;
  const at = (...way) => way.map(x => '`' + x + '`').join('.');
  const save = async writes => {
    for (let i = 0; i < writes.length; i += PAGE) {
      const part = writes.slice(i, i + PAGE);
      asked++;
      if (await fsCommit(env, part)) n += part.length; else left = true;   // (something in it changed meanwhile: the next round)
    }
  };
  const goes = (path, when) => ({ delete: docName(env, path), ...(when ? { currentDocument: { updateTime: when } } : {}) });
  // drop: fields to delete, cut: lists the name comes out of, set: new values (only if the document is still as it was read)
  const edit = (path, { drop = [], cut = [], set = {} }, when) => (drop.length || cut.length || Object.keys(set).length ? [{
    update: { name: docName(env, path), fields: Object.fromEntries(Object.entries(set).map(([k, v]) => [k, encAny(v)])) },
    updateMask: { fieldPaths: [...drop, ...Object.keys(set)] },
    ...(cut.length ? { updateTransforms: cut.map(fieldPath => ({ fieldPath, removeAllFromArray: { values: [enc(name)] } })) } : {}),
    currentDocument: when ? { updateTime: when } : { exists: true },
  }] : []);

  // ---- what it wrote ----
  const own = [['channel_messages', eq('data->>uid')], ['thread_messages', eq('data->>uid')], ['group_messages', eq('data->>uid')], ['user_notes', eq('id')], ['user_mentions', eq('data->>from')],
    ['channel_slow', eq('id')], ['channel_typing', eq('id')], ['thread_typing', eq('id')], ['group_typing', eq('id')], ['dm_typing', eq('id')]];
  const [games, ...mine] = await Promise.all([ask('chess_games', [has('data->players')], { more: 's:data->>status,u:updated_at::text' }), ...own.map(([table, cond]) => ask(table, [cond]))]);
  await save(mine.flatMap((rows, i) => { if (rows.length >= PAGE) left = true; return rows.map(r => goes(PLACE[own[i][0]][1](r))); }));
  // Games that still run end first (the other player wins), and stay a moment so that their page hears it.
  if (games.some(g => ['queue', 'challenge', 'active', 'bets'].includes(g.s))) { await chessGone(env, name); return { left: true, n }; }
  const over = games.filter(g => now - Date.parse(g.u.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')) > FRESH);
  await save(over.map(g => goes(`chessGames/${g.id}`)));
  if (games.length >= PAGE || over.length < games.length) left = true;
  if (left || asked > 14) return { left: true, n };

  // ---- where others have it ----
  const without = v => (Array.isArray(v) ? v.filter(x => x !== name).map(without) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, without(x)])) : v);
  const keysOf = (o, field) => (Object.hasOwn(map(o), name) ? [`${field}.${at(name)}`] : []);
  const byStaff = new RegExp(`^(?:un)?(?:kicked|banned|muted) ${plain(name)}(?![A-Za-z0-9_])|^changed ${plain(name)}'s nickname`);
  const message = r => ({ cut: Object.entries(map(r.r)).filter(([e, who]) => !e.includes('`') && list(who).includes(name)).map(([e]) => `reactions.${at(e)}`),
    drop: [...keysOf(r.v, 'poll.votes'), ...(r.q === name ? ['replyTo'] : []), ...(r.l === name ? ['lastReaction'] : [])] });
  const chat = [[says('data->>reactions'), says('data->poll->>votes'), eq('data->replyTo->>uid'), eq('data->lastReaction->>by')], 'r:data->reactions,v:data->poll->votes,q:data->replyTo->>uid,l:data->lastReaction->>by', message];
  const seen = [[has('data->accounts')], 'a:data->accounts,b:data->banned,v:data->vmAllowed,u:updated_at::text', r => (r.a.length === 1 && r.b !== true && r.v !== true ? null : { cut: ['accounts'] })];
  const traces = {     // table: [how to find it, what to read, what to do with a row (null: delete it)]
    channel_messages: chat, thread_messages: chat, group_messages: chat,
    user_meta: [[has('data->list'), says('data->>items')], 'l:data->list,i:data->items,u:updated_at::text', r => {
      const items = list(r.i).filter(x => !(x && x.uid === name)).map(without);
      return { cut: list(r.l).includes(name) ? ['list'] : [], when: true, set: Array.isArray(r.i) && JSON.stringify(items) !== JSON.stringify(r.i) ? { items } : {} };
    }],
    servers: [[says('data->>memberRoles'), says('data->>nicknames'), says('data->>timeouts'), has('data->vanished')], 'm:data->memberRoles,n:data->nicknames,t:data->timeouts,v:data->vanished',
      r => ({ drop: [...keysOf(r.m, 'memberRoles'), ...keysOf(r.n, 'nicknames'), ...keysOf(r.t, 'timeouts')], cut: list(r.v).includes(name) ? ['vanished'] : [] })],
    server_private: [[has('data->bannedUsers'), says('data->>banInfo'), `data->>auditLog.like.${anywhere(name)}`], 'b:data->bannedUsers,i:data->banInfo,a:data->auditLog,u:updated_at::text', r => {
      const log = list(r.a).filter(e => !(e && (e.by === name || byStaff.test(String(e.action || '')))));
      return { when: true, cut: list(r.b).includes(name) ? ['bannedUsers'] : [], set: log.length < list(r.a).length ? { auditLog: log } : {},
        drop: [...keysOf(r.i, 'banInfo'), ...Object.entries(map(r.i)).filter(([who, x]) => who !== name && x && x.by === name).map(([who]) => `banInfo.${at(who, 'by')}`)] };
    }],
    threads: [[eq('data->>createdBy'), eq('data->>starterUid'), has('data->members')], 'c:data->>createdBy,s:data->>starterUid,m:data->members', r => (empty.has(r.id) ? null
      : { drop: [...(r.c === name ? ['createdBy'] : []), ...(r.s === name ? ['starterUid'] : [])], cut: list(r.m).includes(name) ? ['members'] : [] })],
    server_events: [[eq('data->>createdBy'), has('data->interested')], 'c:data->>createdBy', r => (r.c === name ? null : { cut: ['interested'] })],
    server_webhooks: [[eq('data->>createdBy')], '', () => ({ drop: ['createdBy'] })],
    channels: [[eq('data->lastMessage->>uid')], '', () => ({ drop: ['lastMessage'] })],
    group_dms: [[eq('data->lastMessage->>username')], '', () => ({ drop: ['lastMessage'] })],
    devices: seen, ips: seen,
    // (a trade whose sender still has to collect something stays for them, turned down if it was open)
    garden_trades: [[eq('data->>from'), eq('data->>to')], 'f:data->>from,s:data->>status,d:data->fromDone', r => (r.f === name || r.d === true || r.s === 'cancelled' ? null : { set: { to: 'Deleted account', ...(r.s === 'open' ? { status: 'declined', decidedAt: now } : {}) } })],
    users: [[eq('data->>referredBy'), eq('data->slapIn->>from'), eq('data->chessIn->>from')], 'r:data->>referredBy,s:data->slapIn->>from,c:data->chessIn->>from',
      r => ({ drop: [...(r.r === name ? ['referredBy'] : []), ...(r.s === name ? ['slapIn'] : []), ...(r.c === name ? ['chessIn'] : [])] })],
    // a code stays as used as it was
    redeem_codes: [[eq('data->>createdBy'), has('data->usedBy'), eq('data->>redeemedBy')], 'c:data->>createdBy,b:data->usedBy,l:data->>redeemedBy,n:data->uses,u:updated_at::text', r => {
      const used = Array.isArray(r.b) ? r.b : r.l ? [r.l] : [];
      return { when: true, drop: [...(r.c === name ? ['createdBy'] : []), ...(r.l === name ? ['redeemedBy'] : [])],
        set: used.includes(name) ? { uses: Math.max(Number(r.n) || 0, used.length), usedBy: used.filter(x => x !== name) } : {} };
    }],
    // voice mutes of a server, and who hacked whom (whoever gets the name next must not have to pay for it)
    referral_codes: [[says('data->>mute'), says('data->>deaf'), `data->hackAlerts.cs.${quoted(JSON.stringify([{ attackerName: name }]))}`, `data->trail.cs.${quoted(JSON.stringify([{ victim: name }]))}`],
      'm:data->mute,d:data->deaf,h:data->hackAlerts,t:data->trail,u:updated_at::text', r => {
        const swap = (l, k) => (list(l).some(x => x && x[k] === name) ? l.map(x => (x && x[k] === name ? { ...x, [k]: '' } : x)) : null), h = swap(r.h, 'attackerName'), t = swap(r.t, 'victim');
        return { when: true, drop: [...keysOf(r.m, 'mute'), ...keysOf(r.d, 'deaf')], set: { ...(h ? { hackAlerts: h } : {}), ...(t ? { trail: t } : {}) } };
      }],
  };
  const tables = Object.keys(traces), found = await Promise.all(tables.map(t => ask(t, traces[t][0], { more: traces[t][1], limit: CHAT })));
  // threads it made or started that nobody else wrote in
  const threads = found[tables.indexOf('threads')].filter(r => (r.c === name || r.s === name) && /^[A-Za-z0-9_-]+$/.test(r.id)).slice(0, 100), empty = new Set();
  if (threads.length) {
    const talk = await ask('thread_messages', threads.map(r => `thread_id.eq.${quoted(r.id)}`), { limit: 1000 });
    if (talk.length < 1000) { threads.forEach(r => empty.add(r.id)); talk.forEach(m => empty.delete(m.thread_id)); }
  }
  const all = [];
  for (let i = 0; i < tables.length; i++) {
    const writes = found[i].flatMap(r => {
      const path = PLACE[tables[i]][1](r), x = traces[tables[i]][2](r);
      return x ? edit(path, x, x.when && Object.keys(x.set || {}).length ? r.u : null) : [goes(path, r.u)];
    });
    if (writes.length && found[i].length >= CHAT) left = true;     // (a full page that nothing had to be done on isn't asked for again)
    all.push(...writes);
  }
  await save(all);
  return { left, n };
}
// What the other person of a deleted DM kept about it: read marks, pins, closed DMs, saved and planned messages.
const DM_KEPT = ['read', 'pinnedDMs', 'closedDMs', 'bookmarks', 'scheduledMsgs'];
export async function dmLeftovers(env, dms, target, { fsGetMany, docName, enc, encAny }) {
  const pairs = dms.map(d => [d.id, list(d.data.participants).find(p => p !== target)]).filter(([, who]) => typeof who === 'string' && who && !/[/`\\]/.test(who));
  const docs = pairs.length ? await fsGetMany(env, pairs.flatMap(([, who]) => DM_KEPT.map(k => `users/${who}/meta/${k}`))) : [], writes = [];
  pairs.forEach(([id, who], i) => {
    const [read, pins, closed, saved, planned] = docs.slice(i * 5, i * 5 + 5), name = k => docName(env, `users/${who}/meta/${k}`), key = '`' + id + '`';
    const drop = (k, fieldPath) => writes.push({ update: { name: name(k), fields: {} }, updateMask: { fieldPaths: [fieldPath] }, currentDocument: { exists: true } });
    const keep = (k, doc, f) => { const was = list(doc && doc.data.items), items = was.filter(f); if (items.length < was.length) writes.push({ update: { name: name(k), fields: { items: encAny(items) } }, updateMask: { fieldPaths: ['items'] }, currentDocument: { updateTime: doc.updateTime } }); };
    writes.push({ delete: docName(env, `dms/${id}/typing/${who}`) });
    if (read && Object.hasOwn(read.data, id)) drop('read', key);
    if (closed && Object.hasOwn(map(closed.data.map), id)) drop('closedDMs', 'map.' + key);
    if (pins && list(pins.data.list).includes('dm:' + id)) writes.push({ transform: { document: name('pinnedDMs'), fieldTransforms: [{ fieldPath: 'list', removeAllFromArray: { values: [enc('dm:' + id)] } }] }, currentDocument: { exists: true } });
    keep('bookmarks', saved, b => String((b && b.id) || '').split('|')[3] !== id);
    keep('scheduledMsgs', planned, m => !JSON.stringify(m || {}).includes(`"dmId":${JSON.stringify(id)}`));
  });
  return writes;
}
