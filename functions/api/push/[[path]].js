// Push notifications: a phone or computer gets a notification for a new message even when Frixion is closed (Web Push:
// iPhones from the home screen app, Android and computer browsers). A Cloudflare Pages Function, served at
// /api/push/* on the main site (frixionbeta); every copy of Frixion calls it there.
//   POST /api/push/send   the sender's Frixion calls this right after a message goes into a DM, a group or a channel.
//                         It works out who should hear about it, the way Frixion's own notifications do (the others in a
//                         DM or group; in a channel, whoever is mentioned or replied to, and @everyone, of the people who
//                         can see it), and sends each of their devices a notification. One call only reaches so many
//                         devices: with more, the answer has { more: true, part, after } and the page asks again with those.
//   GET  /api/push/info   whether push is set up here.
// Each device that turned notifications on has a pushSubs/{id} doc: { uid, endpoint, p256dh, auth, muted, at }, where
// muted lists the chats that device muted ("dm:<id>", "gdm:<id>", "ch:<channel id>"). The service worker (/sw.js) shows
// what arrives.
//
// SETUP, once: Cloudflare > Workers & Pages > frixionbeta > Settings > Variables and Secrets: add a Secret called
// VAPID_PRIVATE_KEY with the private key (a JSON web key; it's kept off the repo, see D:\Downloads\frixion-push-key on
// the owner's computer), then redeploy. Its public half is VAPID_PUBLIC in script.js. Changing the key means everyone
// turns notifications on again. Since v4.51 the database's rules are locked, so it also needs the
// FIREBASE_SERVICE_ACCOUNT secret, the same one as the Discord bridge (see step 5 in functions/api/discord).
//
// Anyone can call this function, so a request is only trusted as far as the database backs it up: the message has to
// exist, be by the sender named, be new, and each message is only sent once (the first request claims it).
// Notifications are encrypted for each device (RFC 8291) and signed with the key (VAPID, RFC 8292).
// For tests, FIRESTORE_URL and FIREBASE_KEY (or FIRESTORE_BEARER) can point at the Firebase emulator.
const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/liquidalt/databases/(default)/documents';
// (Supabase switch) With SUPABASE_URL and SUPABASE_SECRET_KEY set, every Firestore REST request in this file goes to
// Supabase instead and is answered in Firestore's shapes (functions/_lib/firestore-on-supabase.js), so the code below
// stays as it is. ENV is the site's settings, the same for every request.
import { firestoreFetch } from '../../_lib/firestore-on-supabase.js';
let ENV = null;
const fetch = (url, init) => firestoreFetch(ENV, url, init);
const FIREBASE_KEY = 'AIzaSyCaDVRWLOSgC_Nl0YOeoG86G_hd_LKdW2U';   // the site's public web key
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS } });
class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new Fail(status, message); };

// What a request sends, always as an object: anything else (nothing, null, a number, a list) counts as empty instead of as an error.
const bodyOf = request => request.json().then(b => (b && typeof b === 'object' && !Array.isArray(b) ? b : {}), () => ({}));
export async function onRequest({ request, env, params }) {
  ENV = env;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const route = [].concat(params.path || []).join('/');
  try {
    if (route === 'info' && request.method === 'GET') return json(await info(env));
    if (!env.VAPID_PRIVATE_KEY) fail(503, 'Push notifications aren\'t set up on this site yet.');
    if (route === 'send' && request.method === 'POST') {
      const body = await bodyOf(request);   // sent as text/plain, so other sites can call it without a preflight
      return json(await send(env, body, new URL(request.url).origin));
    }
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Push notifications hit a problem.' }, 500);
  }
}

// Ready only once the key works: signing a token with it proves it was pasted whole. key is its public half, to compare
// with VAPID_PUBLIC in script.js.
async function info(env) {
  const db = await dbStatus(env);
  if (!env.VAPID_PRIVATE_KEY) return { ready: false, db };
  try {
    await vapid(env, 'https://push.example/');
    return { ready: true, db, key: signer.pub };
  } catch (e) {
    return { ready: false, db, error: 'VAPID_PRIVATE_KEY is set but isn\'t a valid key. Paste everything in VAPID_PRIVATE_KEY.txt again.' };
  }
}

// ---------------- Frixion's database, through Firestore's REST API ----------------
const fsBase = env => env.FIRESTORE_URL || FIRESTORE;
const docPath = p => p.split('/').map(encodeURIComponent).join('/');
// The database's rules only let Frixion's pages in as whoever is signed in there. This function is nobody's page, so it
// signs in as Frixion itself: a Google service account, whose key is the FIREBASE_SERVICE_ACCOUNT secret. Without one it
// uses the public web key, which only works while the rules leave things open. For tests, FIRESTORE_BEARER can be
// "owner", the emulator's way of skipping the rules. (The same code is in functions/api/discord.)
let gToken = null;   // Google's access token for the service account, kept until a minute before it runs out
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = s => b64url(new TextEncoder().encode(s));
async function dbToken(env) {
  if (env.SUPABASE_URL && env.SUPABASE_SECRET_KEY) return 'supabase';   // (Supabase answers instead: no Google token needed)
  if (env.FIRESTORE_BEARER) return env.FIRESTORE_BEARER;
  if (!env.FIREBASE_SERVICE_ACCOUNT) return null;
  if (gToken && gToken.until > Date.now() + 60000) return gToken.value;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT), now = Math.floor(Date.now() / 1000);
  const head = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: sa.private_key_id }));
  const claims = b64urlText(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claims)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claims + '.' + b64url(sig) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Google refused the service account (' + (j.error_description || j.error || r.status) + ')');
  gToken = { value: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return gToken.value;
}
// A request to the database, signed in as the service account when there is one (or with the public web key).
async function dbFetch(env, url, init = {}) {
  const token = await dbToken(env);
  if (token) return fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: 'Bearer ' + token } });
  const u = new URL(url);
  u.searchParams.set('key', env.FIREBASE_KEY || FIREBASE_KEY);
  return fetch(u, init);
}
// How this function gets into the database, for /info: "service account" once it works, "public key" without one.
async function dbStatus(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT && !env.FIRESTORE_BEARER && !env.SUPABASE_URL) return 'public key';
  try {
    const r = await dbFetch(env, `${fsBase(env)}/config/filter?mask.fieldPaths=enabled`);
    if (env.SUPABASE_URL) return r.ok || r.status === 404 ? 'Supabase' : `Supabase answered ${r.status}: check SUPABASE_URL and SUPABASE_SECRET_KEY`;
    return r.ok || r.status === 404 ? 'service account' : `the service account can't read the database (${r.status}): give it the Cloud Datastore User role`;
  } catch (e) { return e.message; }
}
const dec = v => ('stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue
  : 'timestampValue' in v ? Date.parse(v.timestampValue) : 'mapValue' in v ? decFields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'nullValue' in v ? null : undefined);
const decFields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)]));
const fsName = (env, path) => new URL(fsBase(env)).pathname.replace(/^\/v1\//, '') + '/' + path;
async function fsGet(env, path, mask) {
  const q = new URLSearchParams();
  for (const f of mask || []) q.append('mask.fieldPaths', f);
  const r = await dbFetch(env, `${fsBase(env)}/${docPath(path)}?${q}`);
  if (r.status === 404) return null;
  if (!r.ok) fail(502, 'Could not read Frixion.');
  return decFields((await r.json()).fields);
}
const fsCommit = (env, writes) => dbFetch(env, `${fsBase(env)}:commit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes }) });
// Adds 1 to the message's pushClaim and says what that came to: only the request that gets 1 sends it.
async function claim(env, path, field = 'pushClaim') {
  const r = await fsCommit(env, [{ update: { name: fsName(env, path), fields: {} }, updateMask: { fieldPaths: [] }, updateTransforms: [{ fieldPath: field, increment: { integerValue: '1' } }], currentDocument: { exists: true } }]);
  if (!r.ok) return null;
  const j = await r.json().catch(() => null), v = j && j.writeResults && j.writeResults[0] && (j.writeResults[0].transformResults || [])[0];
  return v ? Number(v.integerValue ?? v.doubleValue) : null;
}
// These people, less anyone with Do Not Disturb on (dnd: true on their profile, Settings > Activity Status, v4.60) and
// anyone who blocked the sender (users/<them>/meta/blocks, v4.61; a block only counts on someone not ranked above
// them, as in firestore.rules). One read each for their profiles and their block lists; if a read fails, nobody is
// left out.
const rankOf = u => (u.owner === true ? 3 : u.coowner === true ? 2 : u.op === true ? 1 : 0);
async function batchRead(env, paths, fields) {
  const names = paths.map(p => fsName(env, p));
  const r = await dbFetch(env, `${fsBase(env)}:batchGet`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields ? { documents: names, mask: { fieldPaths: fields } } : { documents: names }) }).catch(() => null);
  if (!r || !r.ok) return null;
  const got = new Map();
  for (const x of (await r.json().catch(() => [])) || []) if (x.found) got.set(x.found.name, decFields(x.found.fields));
  return names.map(n => got.get(n) || null);
}
// /ping's 5-minute cooldown, here too (2026-12-20): a message's own pingAnyway flag is written by the page, so without
// this anyone could put it on every message and get through Do Not Disturb each time. Kept per copy of this function,
// in memory, so it costs no reads. The Owner and Co-Owners have no cooldown, the same as on the page. (3 seconds on the
// local test stack, so its tests can see it work and still run again right away.)
const pingAnywayAt = new Map();   // sender -> when their last ping-anyway went through, and for which message
function pingAnywayOk(env, sender, senderRank, path) {
  if (senderRank >= 2) return true;
  const now = Date.now(), last = pingAnywayAt.get(sender) || { at: 0 };
  if (last.path === path) return true;   // (the same message's next devices)
  if (now - last.at < (env.TEST_TOKENS === '1' ? 3000 : 5 * 60000)) return false;
  if (pingAnywayAt.size > 5000) pingAnywayAt.clear();
  pingAnywayAt.set(sender, { at: now, path });
  return true;
}
// (noView: those of them who can't see the channel. Only Frixion's Owner and Co-Owners, who see every channel, stay in.)
async function notDisturbing(env, uids, sender, senderRank, bypassDnd = false, noView = new Set()) {
  const both = await batchRead(env, [...uids.map(u => `users/${u}`), ...uids.map(u => `users/${u}/meta/blocks`)], ['dnd', 'owner', 'coowner', 'op', 'list']), blocks = both && both.slice(uids.length);
  return uids.filter((u, i) => {
    const p = both && both[i];
    if (noView.has(u) && rankOf(p || {}) < 2) return false;
    if (!bypassDnd && p && p.dnd === true) return false;
    const list = blocks && blocks[i] && Array.isArray(blocks[i].list) ? blocks[i].list : [];
    return !(list.includes(sender) && rankOf(p || {}) >= senderRank);
  });
}
// The devices of these people that turned notifications on (30 people per question, Firestore's most for "in")
async function subsOf(env, uids) {
  const out = [];
  for (let i = 0; i < uids.length; i += 30) {
    const values = uids.slice(i, i + 30).map(u => ({ stringValue: u }));
    const q = { structuredQuery: { from: [{ collectionId: 'pushSubs' }], where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'IN', value: { arrayValue: { values } } } }, limit: 300 } };
    const r = await dbFetch(env, `${fsBase(env)}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
    if (!r.ok) continue;
    for (const x of (await r.json().catch(() => [])) || []) if (x.document) out.push({ id: x.document.name.split('/').pop(), ...decFields(x.document.fields) });
  }
  return out;
}
// Where browsers get their notifications from. Anyone can write any address into their own pushSubs doc, so nothing is
// sent anywhere else (fx.push_rules has the same list).
const PUSH_HOST = /^(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)+(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com))$/;
function pushAddress(env, endpoint) {
  try {
    const u = new URL(endpoint);
    return env.TEST_TOKENS === '1' || (u.protocol === 'https:' && !u.port && PUSH_HOST.test(u.hostname));
  } catch (e) { return false; }
}
const DEVICES_EACH = 8;   // the newest of a person's devices; older ones are forgotten

// ---------------- who hears about a message ----------------
// (bold, crossed out and spoiler marks may stand in front of the @, and code mentions nobody, as on the page)
const MENTION = /(^|[\s(>*~|_])@([A-Za-z0-9_]{3,24})\b/g;
const CODE = /```[\s\S]*?```|`[^`\n]+`/g;
// Plain text, spoilers hidden: mdPlain() in script.js
function mdPlain(s) {
  return String(s || '')
    .replace(/```(?:[a-z0-9+#-]{1,20}\n)?([\s\S]*?)```/gi, '$1').replace(/`([^`\n]+)`/g, '$1')
    .replace(/\|\|[^\n]*?\|\|/g, '[spoiler]')
    .replace(/^(?:>>> |> |#{1,3} |-# )/gm, '')
    .replace(/\*\*|__|~~/g, '')
    .replace(/(^|[^\w*])\*(?=[^\s*])([^\n*]*?[^\s*])\*/g, '$1$2')
    .replace(/(^|[^\w@])_(?=[^\s_])([^\n_]*?[^\s_])_(?!\w)/g, '$1$2');
}
function preview(m) {
  if (m.system === 'call') return 'Started a call';
  const text = mdPlain(String(m.text || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).trim();
  if (text) return text.slice(0, 180);
  const n = (m.attachments || []).length || (m.attachment ? 1 : 0);
  return n ? (n > 1 ? `Sent ${n} files` : 'Sent a file') : m.sticker ? 'Sent a sticker' : m.gifUrl ? 'Sent a GIF' : m.poll ? `Poll: ${m.poll.question || ''}`.slice(0, 180) : 'Sent a message';
}
// What someone may do in a channel, as channelPermissionsFor() in script.js: @everyone and their roles, then the
// channel's @everyone override, then their roles' overrides, and nothing at all without View Channels.
const listOf = v => (Array.isArray(v) ? v : []);
function channelPerms(server, channel, uid) {
  if (server.ownerId === uid) return new Set(['administrator', 'viewChannels', 'manageThreads']);
  const mine = listOf((server.memberRoles || {})[uid]), roles = listOf(server.roles).filter(r => r && typeof r === 'object');
  const ev = roles.find(r => r.id === 'everyone'), perms = new Set(ev && ev.permsV2 ? [] : ['viewChannels']);   // (@everyone in servers from before that flag has the defaults)
  roles.forEach(r => { if (r.id === 'everyone' || mine.includes(r.id)) listOf(r.permissions).forEach(p => perms.add(p)); });
  if (perms.has('administrator')) return perms.add('viewChannels').add('manageThreads');
  const ow = channel.overwrites || {}, held = roles.filter(r => mine.includes(r.id) && ow[r.id]).map(r => ow[r.id]);
  if (ow.everyone) { listOf(ow.everyone.deny).forEach(p => perms.delete(p)); listOf(ow.everyone.allow).forEach(p => perms.add(p)); }
  held.forEach(o => listOf(o.deny).forEach(p => perms.delete(p)));
  held.forEach(o => listOf(o.allow).forEach(p => perms.add(p)));
  const only = listOf(channel.visibleToRoles);
  return perms.has('viewChannels') && (!only.length || roles.some(r => mine.includes(r.id) && only.includes(r.id))) ? perms : new Set();
}
const nameOf = (p, uid) => (p && (p.displayName || p.username)) || uid;
const iconOf = (p, origin) => (p && /^https:\/\//.test(p.avatarUrl || '') ? p.avatarUrl : `${origin}/default-avatar.png`);

// An invite into a 3D game (functions/_lib/frixion-invite.js wrote it on their profile). id: who was invited, mid: when
async function sendInvite(env, { id, mid, uid }, origin) {
  if (!ID.test(id || '') || !ID.test(uid || '') || !/^\d{13}$/.test(mid || '')) fail(400, 'Something is missing.');
  const them = await fsGet(env, `users/${id}`, ['slapIn']), n = them && them.slapIn;
  if (!n || n.from !== uid || Number(n.t) !== Number(mid) || Math.abs(Date.now() - Number(mid)) > 2 * 60000) return { ok: true, skipped: 'not theirs' };
  if ((await claim(env, `users/${id}`, 'slapIn.sent')) !== 1) return { ok: true, skipped: 'taken' };
  const sender = await fsGet(env, `users/${uid}`, ['username', 'displayName', 'avatarUrl', 'owner', 'coowner', 'op']);
  if (!(await notDisturbing(env, [id], uid, rankOf(sender || {}))).length) return { ok: true, sent: 0, quiet: true };
  const note = { title: nameOf(sender, uid), body: `Invited you to ${n.name}. Join now.`, icon: iconOf(sender, origin), tag: `invite:${uid}`, open: { type: 'game', from: uid, t: Number(mid) } };
  return toDevices(env, await subsOf(env, [id]), note, '', 1);
}

async function send(env, { kind, id, sid, cid, tid, mid, uid, part, after }, origin) {
  if (kind === 'invite') return sendInvite(env, { id, mid: String(mid || ''), uid }, origin);
  if (!ID.test(mid || '') || !ID.test(uid || '')) fail(400, 'Something is missing.');
  // (part: how many calls this message had before, after: the last device they reached)
  part = Number.isInteger(part) && part > 0 && ID.test(after || '') ? part : 0;
  let path, convo;
  if (kind === 'dm' || kind === 'gdm') {
    if (!ID.test(id || '')) fail(400, 'Something is missing.');
    convo = `${kind === 'dm' ? 'dms' : 'groupDMs'}/${id}`;
    path = `${convo}/messages/${mid}`;
  } else if (kind === 'ch') {
    if (!ID.test(sid || '') || !ID.test(cid || '') || (tid && !ID.test(tid))) fail(400, 'Something is missing.');
    path = tid ? `servers/${sid}/threads/${tid}/messages/${mid}` : `servers/${sid}/channels/${cid}/messages/${mid}`;
  } else fail(400, 'Something is missing.');

  // the message, who wrote it and where it stands, in one read
  const got = await batchRead(env, [path, `users/${uid}`, ...(convo ? [convo] : [`servers/${sid}`, `servers/${sid}/channels/${cid}`, ...(tid ? [`servers/${sid}/threads/${tid}`] : [])])]);
  if (!got) fail(502, 'Could not read Frixion.');
  const [m, sender, c, channel, thread = null] = got, server = c;
  if (!m) fail(404, 'That message no longer exists.');
  if (m.uid !== uid || (m.system && m.system !== 'call') || m.ext) return { ok: true, skipped: 'not theirs' };
  if (!m.createdAt || Math.abs(Date.now() - m.createdAt) > 2 * 60000) return { ok: true, skipped: 'old' };

  const body = preview(m), icon = iconOf(sender, origin);
  let to = [], note, mute, noView = new Set();
  if (kind === 'dm' || kind === 'gdm') {
    if (!c || !(c.participants || []).includes(uid)) return { ok: true, skipped: 'not in it' };
    to = c.participants.filter(p => p !== uid);
    mute = `${kind}:${id}`;
    note = kind === 'dm'
      ? { title: nameOf(sender, uid), body, icon, tag: mute, open: { type: 'dm', id, other: uid } }
      : { title: c.name || 'Group message', body: `${nameOf(sender, uid)}: ${body}`, icon, tag: mute, open: { type: 'gdm', id } };
  } else {
    if (!server || !channel || !(server.members || []).includes(uid)) return { ok: true, skipped: 'not in it' };
    if (tid && (!thread || thread.channelId !== cid)) return { ok: true, skipped: 'another channel' };
    // (a message sent with /raw mentions nobody: its text is shown exactly as typed)
    const members = new Set(server.members), targets = new Set(), raw = m.raw === true ? '' : String(m.text || '').replace(CODE, '`');
    let x;
    while ((x = MENTION.exec(raw))) {
      const u = members.has(x[2]) ? x[2] : x[1] === '_' ? x[2].replace(/_+$/, '') : '';   // (_@name_ is slanted text)
      if (members.has(u)) targets.add(u);
    }
    if (m.replyTo && members.has(m.replyTo.uid)) targets.add(m.replyTo.uid);
    // only people who can see the channel, and in a private thread only who is in it (or manages threads there)
    const inThread = u => !thread || thread.private !== true || listOf(thread.members).includes(u);
    const sees = u => { const p = channelPerms(server, channel, u); return p.has('viewChannels') && (inThread(u) || p.has('manageThreads')); };
    noView = new Set([...targets].filter(u => !sees(u)));
    // @everyone reaches everyone who can see the channel (in a private thread: who is in it)
    if (/(^|[\s(>])@(everyone|here)\b/i.test(raw) && m.everyoneBlocked !== true) members.forEach(u => { if (inThread(u) && sees(u)) targets.add(u); });
    targets.delete(uid);
    to = [...targets].slice(0, 300);
    mute = `ch:${cid}`;
    const nick = server.nicknames && server.nicknames[uid];
    const where = thread ? `${thread.name || 'thread'} in #${channel.name || 'channel'}` : `#${channel.name || 'channel'}`;
    note = { title: `${nick || nameOf(sender, uid)} (${where}, ${server.name || 'server'})`, body, icon, tag: `msg:${mid}`, open: { type: 'ch', sid, cid, tid: tid || null } };
  }
  if (!to.length) return { ok: true, sent: 0 };
  // (the message is only marked as sent when somebody has a device to send it to: marking it is a write, and everybody in the chat gets it)
  let devices = await subsOf(env, to);
  if (!devices.length) return { ok: true, sent: 0 };
  // Do Not Disturb (v4.60, bypassed by /ping pingAnyway), and blocks (v4.61): nobody who turned it on, or blocked the sender, gets a push
  const ready = new Set(await notDisturbing(env, to.filter(u => devices.some(d => d.uid === u)), uid, rankOf(sender || {}), m.pingAnyway === true && pingAnywayOk(env, uid, rankOf(sender || {}), path), noView));
  devices = devices.filter(d => ready.has(d.uid));
  if (!devices.length) return { ok: true, sent: 0, quiet: true };
  if ((await claim(env, path)) !== part + 1) return { ok: true, skipped: 'taken' };
  return toDevices(env, devices, note, mute, to.length, part, after);
}
// Sends it to a person's newest devices only, at real push services; the rest are forgotten below
async function toDevices(env, all, note, mute, people, part = 0, after = '') {
  const each = new Map(), keep = new Set();
  for (const s of all.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))) {
    const n = each.get(s.uid) || 0;
    if (n < DEVICES_EACH && pushAddress(env, s.endpoint)) { each.set(s.uid, n + 1); keep.add(s); }
  }
  // One call may only make 50 requests and about a dozen are used by now, so the devices go in parts, in the order of their ids
  const most = 36 - Math.ceil(people / 30);
  const list = all.filter(s => keep.has(s) && s.p256dh && s.auth && !listOf(s.muted).includes(mute) && (!part || s.id > after)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const subs = list.slice(0, most), more = list.length > most;
  const payload = JSON.stringify(note);
  const results = await Promise.all(subs.map(s => pushTo(env, s, payload).catch(() => 0)));
  // a device that unsubscribed (or whose browser was reset) is told apart by 404 or 410: forget it
  const gone = [...subs.filter((s, i) => results[i] === 404 || results[i] === 410), ...all.filter(s => !keep.has(s))];
  if (gone.length) await fsCommit(env, gone.map(s => ({ delete: fsName(env, `pushSubs/${s.id}`) }))).catch(() => {});
  return { ok: true, sent: results.filter(r => r >= 200 && r < 300).length, devices: subs.length, ...(more ? { more: true, part: part + 1, after: subs[subs.length - 1].id } : {}) };
}

// ---------------- Web Push ----------------
const te = s => new TextEncoder().encode(s);
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (String(s).length % 4)) % 4)), c => c.charCodeAt(0));
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

// The VAPID signature (RFC 8292): a short token for the push service, signed with the private key
let signer = null;
async function vapid(env, endpoint) {
  if (!signer || signer.raw !== env.VAPID_PRIVATE_KEY) {
    const jwk = JSON.parse(env.VAPID_PRIVATE_KEY);
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    signer = { raw: env.VAPID_PRIVATE_KEY, key, pub: b64u(concat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y))) };
  }
  const part = o => b64u(te(JSON.stringify(o)));
  const unsigned = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://frixionbeta.pages.dev' });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer.key, te(unsigned));
  return `vapid t=${unsigned}.${b64u(sig)}, k=${signer.pub}`;
}
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
// The message, encrypted so only that device can read it (RFC 8291, aes128gcm: one record)
async function encrypt(sub, payload) {
  const devicePub = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const myPub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', devicePub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(auth, shared, concat(te('WebPush: info\0'), devicePub, myPub), 32);
  const cek = await hkdf(salt, ikm, te('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(te(payload), new Uint8Array([2]))));
  const head = new Uint8Array(21);
  head.set(salt, 0);
  new DataView(head.buffer).setUint32(16, 4096);
  head[20] = myPub.length;
  return concat(head, myPub, sealed);
}
async function pushTo(env, sub, payload) {
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapid(env, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
    body: await encrypt(sub, payload),
  });
  return r.status;
}
