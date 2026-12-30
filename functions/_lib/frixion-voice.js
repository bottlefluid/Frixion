// Voice calls and screenshares: who may be in which room. Sound and pictures go straight from person to person (WebRTC,
// see voice.js), so the server never hears a call. What it decides is who someone is and where they may go: a page only
// talks to people who show a ticket from here.
//   POST /api/admin/voice { token, action, ... }      every answer has { now }
//     look { rooms: [room] }             where to see who is in these rooms, only for the ones you may see:
//                                        { until, feeds: { 'dm:..' / 'gdm:..' / 'srv:..': [topic] }, keys: { 'ch:..' / 'th:..': [key] } }
//     join { room, use, key, s, alone }  a ticket for one room, and where to meet the others. use: 'call' (the call of a DM
//                                        or group, or a voice channel) or 'screen' (sharing a screen or watching one).
//                                        The first one in a DM or group starts its call. alone: nobody was in it just now
//     renew { room, use, key, s }        the same ticket again, before it runs out
//     leave { room, last, lost }         last: nobody is left in a DM's or group's call, so it's over (lost: it had been
//                                        over for a while, nobody knows since when)
//     decline { room }                   a call that rings and isn't taken
//     order { room, who, what, to }      Mute Members, Deafen Members and Move Members, in a voice channel
// A room is dm:<id>, gdm:<id>, ch:<server>:<channel> or th:<server>:<channel>:<thread>. srv:<server> is only for look.
//
// A ticket says who (u) may be where (r) with which key (k) until when (e), and is signed. Everything two people say to
// each other to get connected is encrypted with the keys on their tickets, so a copied ticket is worth nothing, and
// nobody else sees their addresses. Realtime's topics are open to whoever knows their name, so the names are made here
// too: nobody can guess them, and they change every day, so someone who was removed doesn't keep them.
// Kept in referralCodes/, which only the server can read or write: voice_at_<name> (the session you're in a call with,
// one per person) and voice_srv_<server> (who is muted or deafened there).
const COLL = 'referralCodes/', atPath = name => COLL + 'voice_at_' + name, modPath = sid => COLL + 'voice_srv_' + sid;
const DAY = 86400000, EDGE = 20 * 60000;      // around midnight (UTC) two days' topics count, so nobody misses anybody
const TICKET = 10 * 60000, LIMIT = 10;        // how long a ticket lasts, and how many people one call holds
const LONGEST = 24 * 3600000, AGAIN = 60000;  // a call older than this is over; calling again this soon doesn't add a message
const PARTS = { dm: 2, gdm: 2, srv: 2, ch: 3, th: 4 }, ID = /^[A-Za-z0-9_-]{1,128}$/;
const ORDERS = { mute: 'muteMembers', unmute: 'muteMembers', deafen: 'deafenMembers', undeafen: 'deafenMembers', kick: 'moveMembers', move: 'moveMembers' };
// what @everyone may do in a server that never saved its own list (DEFAULT_EVERYONE_PERMISSIONS in script.js)
const EVERYONE = ['viewChannels', 'connect', 'speak', 'useVAD'];

const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
const map = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const te = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const newId = () => [...crypto.getRandomValues(new Uint8Array(20))].map(x => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz012345'[x % 58]).join('');

// ---------- the server's keys ----------
// Both come from the service account's private key: the one that signs tickets, and the one topics are made with. What is
// signed starts with a word of its own, so it can never be read as a Google or Firebase token.
let keys = null;
async function keysOf(env, fail) {
  let pem = '';
  try { pem = env.FIREBASE_SERVICE_ACCOUNT ? String(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT).private_key || '') : String(env.VOICE_KEY || ''); } catch (e) {}
  if (!pem) fail(503, 'Voice calls aren\'t set up on this site.');
  if (!keys || keys.pem !== pem) {
    const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
    const sign = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, true, ['sign']);
    const { n, e } = await crypto.subtle.exportKey('jwk', sign);
    const mac = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', te.encode('frixion rooms\n' + pem)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    keys = { pem, sign, mac, pub: { n, e } };
  }
  return keys;
}
async function signed(k, kind, o) {
  const text = b64url(te.encode(JSON.stringify(o)));
  return text + '.' + b64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.sign, te.encode(`frixion-${kind}.${text}`))));
}
const made = async (k, text) => b64url(new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, te.encode(text))));
const daysOf = now => { const d = Math.floor(now / DAY), at = now - d * DAY; return at < EDGE ? [d, d - 1] : at > DAY - EDGE ? [d, d + 1] : [d]; };
const untilOf = now => { const d = Math.floor(now / DAY), at = now - d * DAY; return at < EDGE ? d * DAY + EDGE : (d + 1) * DAY + (at > DAY - EDGE ? EDGE : -EDGE + Math.random() * EDGE / 2); };
const namesOf = (k, kind, room, now) => Promise.all(daysOf(now).map(d => made(k, `${kind}:${room}:${d}`)));   // (a topic or key for each day that counts)

// Strict networks (some schools) let nobody connect straight to anybody. With a TURN key from Cloudflare in TURN_KEY_ID
// and TURN_KEY_TOKEN, sound takes the way through Cloudflare there. Without one, calls work everywhere else.
let turn = null;
async function iceOf(env, get) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return undefined;
  if (turn && turn.until > Date.now()) return turn.ice;
  try {
    const r = await get(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`,
      { method: 'POST', headers: { Authorization: 'Bearer ' + env.TURN_KEY_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) });
    const got = r.ok ? (await r.json()).iceServers : null, ice = (Array.isArray(got) ? got : got ? [got] : []).filter(x => x && x.urls)
      .map(x => ({ ...x, urls: [].concat(x.urls).filter(l => !/:53(\?|$)/.test(l)) })).filter(x => x.urls.length);   // (browsers don't open port 53)
    if (ice.length) { turn = { ice, until: Date.now() + 6 * 3600000 }; return ice; }
    console.error('turn', r.status);
  } catch (e) { console.error('turn', e); }
  return undefined;
}

// ---------- rooms ----------
export function roomOf(v) {
  const p = typeof v === 'string' ? v.split(':') : [], kind = p[0];
  if (!Object.hasOwn(PARTS, kind) || p.length !== PARTS[kind] || !p.slice(1).every(x => ID.test(x))) return null;
  return { kind, room: v, id: p[1], cid: p[2], tid: p[3], talk: kind === 'dm' || kind === 'gdm' };
}
export const mainPath = R => (R.kind === 'dm' ? 'dms/' : R.kind === 'gdm' ? 'groupDMs/' : 'servers/') + R.id;
const chPath = R => `servers/${R.id}/channels/${R.cid}`, thPath = R => `servers/${R.id}/threads/${R.tid}`;
export const pathsOf = R => [mainPath(R), ...(R.cid ? [chPath(R)] : []), ...(R.tid ? [thPath(R)] : [])];

// Channel permissions, as channelPermissionsFor() in script.js works them out: the server's roles, then the channel's
// @everyone override, then the overrides of the member's roles (denies, then allows).
const ALL = { has: () => true };
function permsOf(s, ch, name, rank) {
  if (s.ownerId === name || rank >= 1) return ALL;
  const roles = (Array.isArray(s.roles) ? s.roles : []).filter(r => r && typeof r === 'object');
  const ids = list(map(s.memberRoles)[name]).filter(id => id !== 'everyone' && roles.some(r => r.id === id));
  const base = roles.find(r => r.id === 'everyone'), p = new Set(base && base.permsV2 === true ? [] : EVERYONE);
  for (const r of roles) if (r === base || ids.includes(r.id)) list(r.permissions).forEach(x => p.add(x));
  if (p.has('administrator')) return ALL;
  const ow = map(ch.overwrites), ev = map(ow.everyone);
  list(ev.deny).forEach(x => p.delete(x)); list(ev.allow).forEach(x => p.add(x));
  ids.forEach(id => list(map(ow[id]).deny).forEach(x => p.delete(x)));
  ids.forEach(id => list(map(ow[id]).allow).forEach(x => p.add(x)));
  const only = list(ch.visibleToRoles);
  if (only.length && !only.some(id => ids.includes(id))) p.delete('viewChannels');
  return p;
}
// What someone may do in a room, or null when they may not even see it. docs: path -> the document
export function mayIn(R, docs, name, rank) {
  const d = docs.get(mainPath(R));
  if (!d) return null;
  if (R.talk) return list(d.participants).includes(name) ? ALL : null;
  if (d.ownerId !== name && !list(d.members).includes(name)) return null;
  if (!R.cid) return ALL;
  const ch = docs.get(chPath(R));
  if (!ch) return null;
  const p = permsOf(d, ch, name, rank);
  if (!p.has('viewChannels')) return null;
  if (!R.tid) return p;
  const th = docs.get(thPath(R));
  if (!th || th.channelId !== R.cid) return null;
  return th.private !== true || d.ownerId === name || list(th.members).includes(name) || p.has('manageThreads') ? p : null;
}
const topOf = (s, name) => (s.ownerId === name ? Infinity
  : Math.max(0, ...(Array.isArray(s.roles) ? s.roles : []).filter(r => r && (r.id === 'everyone' || list(map(s.memberRoles)[name]).includes(r.id))).map(r => Number(r.position) || 0)));

// a deleted account's session
export const voiceAccountGone = (env, name, { fsCommit, docName }) => fsCommit(env, [{ delete: docName(env, atPath(name)) }]);

export async function voiceRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, docFields, setDocWrite, fail, slowDown, authorityRank, resolveEffectiveUser, assertNotBricked, jailCheck,
    walletPath, hackUserPath, externalFetch, USERNAME, eggEarned } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || '');
  const me = await caller(env, b.token);
  slowDown('voice:' + me.name, 120);
  const k = await keysOf(env, fail), now = Date.now();
  // the documents behind these paths, my own profile among them, and who I am with it
  const read = async paths => {
    const all = [...new Set([`users/${me.name}`, ...paths])], got = await fsGetMany(env, all);
    const docs = new Map(all.map((p, i) => [p, got[i] && got[i].data])), when = new Map(all.map((p, i) => [p, got[i] && got[i].updateTime]));
    const u = await resolveEffectiveUser(env, me.name, mine(got[0], me));
    docs.set(`users/${me.name}`, u);
    return { docs, when, u, rank: authorityRank(env, me.name, u) };
  };
  const mutedNow = u => Number(u.mutedUntil) > now;

  if (action === 'look') {
    const rooms = [...new Set(list(b.rooms))].slice(0, 90).map(roomOf).filter(Boolean);
    const { docs, rank } = await read(rooms.flatMap(pathsOf)), feeds = {}, seen = {};
    await Promise.all(rooms.map(async R => {
      if (!mayIn(R, docs, me.name, rank)) return;
      if (R.cid) seen[R.room] = await namesOf(k, 'key', R.room, now);
      else feeds[R.room] = await namesOf(k, 'who', R.room, now);
    }));
    return { now, until: untilOf(now), pub: k.pub, feeds, keys: seen };
  }

  const R = roomOf(b.room);
  if (!R || R.kind === 'srv') fail(400, 'That call doesn\'t exist.');

  if (action === 'join' || action === 'renew') {
    const use = b.use === 'screen' ? 'screen' : 'call', key = String(b.key || ''), s = String(b.s || '');
    if (!/^[A-Za-z0-9_-]{87}$/.test(key) || !/^[A-Za-z0-9]{16,32}$/.test(s)) fail(400, 'Something is missing.');
    if (action === 'join') slowDown('voicejoin:' + me.name, 25);
    for (let t = 0; t < 6; t++) {
      const { docs, when, u, rank } = await read([hackUserPath(me.name), walletPath(me.name), atPath(me.name), `eggs/${me.name}`, ...pathsOf(R), ...(R.talk ? [] : [modPath(R.id)])]);
      const may = mayIn(R, docs, me.name, rank), d = docs.get(mainPath(R));
      if (!may) fail(403, R.talk ? 'You aren\'t in this chat anymore.' : 'You can\'t see that channel.');
      const jailed = what => jailCheck({ data: docs.get(hackUserPath(me.name)) }, u, env, me.name, what);
      const out = !R.talk && Number(map(d.timeouts)[me.name]) > now && !may.has('administrator');
      const ticket = { r: R.room, u: me.name, s, k: key, i: now, e: now + TICKET };
      let call = null, fresh = false;
      const writes = [];
      if (use === 'screen') {
        if (!R.talk) jailed('chat in servers');
        ticket.w = 's';
        if (!out && !mutedNow(u)) ticket.sh = 1;   // (may share, not only watch)
        const eggs = map(docs.get(`eggs/${me.name}`));   // (an easter egg, noted here once so it can be claimed)
        if (action === 'join' && ![...list(eggs.found), ...list(eggs.earned)].includes('watchparty')) writes.push(...eggEarned(env, me.name, 'watchparty'));
      } else {
        ticket.w = 'c';
        if (mutedNow(u)) fail(403, 'You are muted on Frixion, so you can\'t join calls.');
        if (R.talk) {
          jailed('join calls');
          assertNotBricked(u, docs.get(walletPath(me.name)));
          const by = list(d.blockedBy);
          if (R.kind === 'dm' && by.includes(me.name)) fail(403, 'Unblock them to call them.');
          if (R.kind === 'dm' && by.length && !(rank >= 3)) fail(403, 'You can\'t call them.');
          ticket.sp = ticket.va = 1;
        } else {
          const ch = docs.get(chPath(R));
          if (R.tid || ch.type !== 'voice') fail(400, 'That isn\'t a voice channel.');
          jailed('chat in servers');
          if (out) fail(403, 'You are timed out in this server.');
          if (!may.has('connect')) fail(403, 'You don\'t have permission to join this voice channel.');
          if (may.has('speak')) ticket.sp = 1;
          if (may.has('useVAD')) ticket.va = 1;
          const mod = map(docs.get(modPath(R.id)));
          if (map(mod.mute)[me.name]) ticket.m = 1;
          if (map(mod.deaf)[me.name]) ticket.d = 1;
        }
        // one call at a time: whoever joins on another device takes over
        const at = map(docs.get(atPath(me.name)));
        if (action === 'join') writes.push(setDocWrite(env, atPath(me.name), { s, room: R.room, at: now }));
        else if (at.s && at.s !== s) fail(409, 'You joined a call on another device.', { elsewhere: true });
        if (R.talk && action === 'join') {
          const cur = map(d.call), had = list(cur.had), here = `${mainPath(R)}/messages/`;
          // (alone: their page sees nobody in it. Not believed right after someone else started it: the news of that takes a moment)
          const running = !!cur.id && !cur.end && now - Number(cur.at) < LONGEST && (b.alone !== true || (!had.includes(me.name) && now - Number(cur.at) < 10000));
          if (running) call = had.includes(me.name) ? cur : { ...cur, had: [...had, me.name], no: list(cur.no).filter(x => x !== me.name) };
          else {
            slowDown('voicecall:' + me.name, 8);
            fresh = true;
            const again = t < 2 && !!cur.id && cur.by === me.name && had.length < 2 && now - (Number(cur.end) || Number(cur.at)) < AGAIN;
            const old = t < 2 && cur.id && !cur.end && !again ? { update: { name: docName(env, here + cur.id), fields: docFields({ call: { at: cur.at, end: cur.at, had, lost: true } }) },
              updateMask: { fieldPaths: ['call'] }, currentDocument: { exists: true } } : null;
            call = { id: again ? cur.id : newId(), by: me.name, at: now, had: [me.name] };
            if (again) call.again = true;
            const msg = { system: 'call', place: R.kind === 'dm' ? 'dm' : 'group', uid: me.name, username: me.name, createdAt: new Date(now), call: { at: now, had: call.had } };
            writes.push(again ? { update: { name: docName(env, here + call.id), fields: docFields({ call: msg.call }) }, updateMask: { fieldPaths: ['call'] }, currentDocument: { exists: true } }
              : { ...setDocWrite(env, here + call.id, msg, { exists: false }) });
            if (old) writes.push(old);
          }
          if (call !== cur) {
            const fields = { call, ...(fresh ? { updatedAt: new Date(now), lastMessage: { text: 'Started a call', username: me.name, call: true } } : {}) };
            writes.push({ update: { name: docName(env, mainPath(R)), fields: docFields(fields) }, updateMask: { fieldPaths: Object.keys(fields) }, currentDocument: { updateTime: when.get(mainPath(R)) } });
          }
        }
      }
      if (writes.length && !await fsCommit(env, writes)) {
        // (someone changed the chat at the same moment: read it all again. The old call's message may have been deleted, so
        // the third try leaves it alone)
        continue;
      }
      const [tk, line, feed, seen, ice] = await Promise.all([signed(k, 'ticket', ticket), namesOf(k, 'line:' + use, R.room, now),
        namesOf(k, 'who', R.talk ? R.room : 'srv:' + R.id, now), R.talk ? null : namesOf(k, 'key', R.room, now), iceOf(env, externalFetch)]);
      return { now, ticket: tk, line, feed, ...(seen ? { keys: seen } : {}), until: untilOf(now), pub: k.pub, limit: LIMIT, ...(ice ? { ice } : {}), ...(call ? { call, fresh } : {}) };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  if (action === 'leave' || action === 'decline') {
    if (!R.talk || (action === 'leave' && b.last !== true)) return { now };
    for (let t = 0; t < 5; t++) {
      const { docs, when } = await read(pathsOf(R)), d = docs.get(mainPath(R));
      if (!d || !list(d.participants).includes(me.name)) fail(403, 'You aren\'t in this chat anymore.');
      const cur = map(d.call), had = list(cur.had), path = mainPath(R), pre = { currentDocument: { updateTime: when.get(path) } };
      if (!cur.id || cur.end) return { now };
      if (action === 'decline') {
        if (list(cur.no).includes(me.name)) return { now };
        if (await fsCommit(env, [{ update: { name: docName(env, path), fields: docFields({ call: { ...cur, no: [...list(cur.no), me.name] } }) }, updateMask: { fieldPaths: ['call'] }, ...pre }])) return { now };
        continue;
      }
      const lost = b.lost === true, end = lost ? Number(cur.at) || now : now;
      const over = { update: { name: docName(env, path), fields: docFields({ call: { ...cur, end } }) }, updateMask: { fieldPaths: ['call'] }, ...pre };
      const msg = { update: { name: docName(env, `${path}/messages/${cur.id}`), fields: docFields({ call: { at: cur.at, end, had, ...(lost ? { lost: true } : {}) } }) }, updateMask: { fieldPaths: ['call'] }, currentDocument: { exists: true } };
      // (its message may have been deleted: then only the chat is told)
      if (await fsCommit(env, [over, msg]) || (t >= 2 && await fsCommit(env, [over]))) return { now };
    }
    return { now };
  }

  if (action === 'order') {
    const what = String(b.what || ''), who = String(b.who || ''), to = what === 'move' ? roomOf(`ch:${R.id}:${b.to}`) : null;
    if (R.kind !== 'ch' || !Object.hasOwn(ORDERS, what) || !USERNAME.test(who) || (what === 'move' && !to)) fail(400, 'Something is missing.');
    for (let t = 0; t < 5; t++) {
      const { docs, when, rank } = await read([...pathsOf(R), modPath(R.id), `users/${who}`, ...(to ? [chPath(to)] : [])]);
      const s = docs.get(mainPath(R)), them = docs.get(`users/${who}`), theirs = them ? authorityRank(env, who, them) : 0;
      const may = mayIn(R, docs, me.name, rank);
      if (!may || !may.has(ORDERS[what])) fail(403, 'You don\'t have permission to do that.');
      if (who === me.name || s.ownerId === who || (rank >= 1 ? theirs >= rank : theirs > 0 || topOf(s, who) >= topOf(s, me.name))) fail(403, 'You can only do that to members below your highest role.');
      if (to) {
        const there = mayIn(to, docs, who, theirs);
        if (docs.get(chPath(to))?.type !== 'voice' || !mayIn(to, docs, me.name, rank)) fail(400, 'That isn\'t a voice channel.');
        if (!there || !there.has('connect')) fail(403, 'They don\'t have permission to join that voice channel.');
      }
      if (/mute|deafen/.test(what)) {
        const f = /mute/.test(what) ? 'mute' : 'deaf', mod = map(docs.get(modPath(R.id))), l = { ...map(mod[f]) }, was = when.get(modPath(R.id));
        if (what.startsWith('un')) delete l[who]; else l[who] = now;
        const keep = Object.fromEntries(Object.entries(l).sort((x, y) => y[1] - x[1]).slice(0, 300));
        if (!await fsCommit(env, [setDocWrite(env, modPath(R.id), { ...mod, [f]: keep }, was ? { updateTime: was } : { exists: false })])) continue;
      }
      return { now, order: await signed(k, 'order', { o: what, r: R.room, u: who, b: me.name, i: now, e: now + TICKET, ...(to ? { to: b.to } : {}) }), line: await namesOf(k, 'line:call', R.room, now) };
    }
    fail(409, 'Frixion is busy. Try again.');
  }
  fail(400, 'Something is missing.');
}
