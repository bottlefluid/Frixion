// Voice calls, and how two people reach each other for calls and screenshares. This file loads before script.js and uses
// what that one has at its top level (myUid, db, orbsCall, toast ...) once it runs. The server's part, which decides who
// may be in which room, is functions/_lib/frixion-voice.js.
//
// FxRooms: who is in which call and who shares a screen (feeds), and what two people tell each other to get connected
//   (lines). Both go over Supabase's Realtime, where anyone who knows a topic's name can listen. So the names come from
//   the server and can't be guessed, everything is checked against the server's signed tickets, and what one person tells
//   another is encrypted for them alone.
// FxVoice: the calls themselves: ringing, sound, and everything you see of them.
window.FxRooms = typeof RTCPeerConnection === 'function' && window.crypto && crypto.subtle ? (() => {
  const LATE = 30000;            // clocks and messages may be this late
  const RENEW = 6 * 60000;       // a ticket lasts 10 minutes
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { let s = ''; for (const x of new Uint8Array(buf)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz012345';
  const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % ABC.length]).join('');
  let skew = 0, gen = 0;         // the server's clock minus this device's; gen goes up when someone signs out
  const clock = () => Date.now() + skew;
  const idOf = t => t.u + ':' + t.s;
  const feedOf = room => { const p = room.split(':'); return p[0] === 'ch' || p[0] === 'th' ? 'srv:' + p[1] : room; };
  const ok = () => !OVERLAY_WINDOW && !!sbClient;

  // ---------- the server ----------
  let pub = null;                // the key its signatures are checked with
  async function ask(action, body, o) {
    const at = gen, r = await orbsCall('voice', { action, ...body }, o);
    if (at !== gen) throw new Error('You signed out.');
    if (r.now) skew = r.now - Date.now();
    if (r.pub && (!pub || pub.n !== r.pub.n)) {
      opened.clear();
      pub = { n: r.pub.n, key: crypto.subtle.importKey('jwk', { kty: 'RSA', n: r.pub.n, e: r.pub.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']) };
    }
    return r;
  }
  // a ticket or an order: what it says, or null when the server didn't sign it
  const opened = new Map();
  function openSigned(kind, text) {
    if (typeof text !== 'string' || text.length > 3000 || !pub) return Promise.resolve(null);
    const id = kind + ' ' + text;
    let p = opened.get(id);
    if (!p) {
      p = (async () => {
        const [body, sig] = text.split('.');
        const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', await pub.key, unb64(sig), te.encode(`frixion-${kind}.${body}`));
        return good ? JSON.parse(td.decode(unb64(body))) : null;
      })().catch(() => null);
      opened.set(id, p);
      if (opened.size > 500) opened.delete(opened.keys().next().value);
    }
    return p;
  }

  // ---------- topics ----------
  // Two parts of the page can use the same one (someone who shares a screen in a chat and watches another one there).
  const KEY = rand(16), closing = new Map(), open = new Map();
  function topic(name, T) {      // T: { hear(event, data), sync(), up(T) }
    let C = open.get(name);
    if (!C) { open.set(name, C = { users: new Set(), ch: null, on: false, shut: false }); connect(name, C, !!T.sync); }
    C.users.add(T);
    Object.defineProperties(T, { ch: { get: () => C.ch }, on: { get: () => C.on } });
    T.stop = () => {
      if (!C.users.delete(T) || C.users.size) return;
      const ch = C.ch;
      open.delete(name);
      C.shut = true; C.on = false; C.ch = null;
      if (!ch) return;
      const p = Promise.resolve(sbClient.removeChannel(ch)).catch(() => {}).then(() => { if (closing.get(name) === p) closing.delete(name); });
      closing.set(name, p);
    };
    if (C.on && T.up) Promise.resolve().then(() => { if (T.on && C.users.has(T)) T.up(T); });
    return T;
  }
  async function connect(name, C, presence) {
    await closing.get(name);                    // (the library hands out a channel that is still closing)
    if (C.shut) return;
    const ch = C.ch = sbClient.channel('fx-' + name, { config: { broadcast: { self: false }, ...(presence ? { presence: { key: KEY } } : {}) } });
    if (presence) ch.on('presence', { event: 'sync' }, () => C.users.forEach(T => T.sync()));
    else for (const event of ['m', 'o']) ch.on('broadcast', { event }, m => C.users.forEach(T => { if (T.hear) T.hear(event, m.payload); }));
    ch.subscribe(st => {
      if (C.shut || C.ch !== ch) return;
      C.on = st === 'SUBSCRIBED';
      if (C.on) C.users.forEach(T => { if (T.up) T.up(T); });
      else if (st === 'CLOSED') { C.ch = null; setTimeout(() => { if (!C.shut && !C.ch) connect(name, C, presence); }, 3000); }
    });
  }

  // ---------- feeds: who is where ----------
  // One per DM, group and server ('dm:..', 'gdm:..', 'srv:..'). In a server every entry is locked with its channel's key,
  // which only people get who can see that channel.
  const names = new Map();       // a feed or channel -> { list, until }: its topics, or its keys, from the server
  const keys = new Map(), hints = new Map();   // channel -> [{ h, key }] and hint -> { room, key }
  const wants = new Map();       // what for -> [feed]
  const feeds = new Map();       // feed -> { room, topics, people, ready }
  const mine = { c: null, w: null };           // the call I'm in and the screen I share: { room, line, state() }
  let keyRooms = [];             // the channels of the server you look at
  const askFor = new Set();
  let askTimer = 0, askTries = 0, dayTimer = 0, tell = [];
  const changed = room => { for (const f of tell) { try { f(room); } catch (e) { console.error(e); } } };

  async function learn(room, list, until) {
    names.set(room, { list, until });
    if (!/^(ch|th):/.test(room)) return;
    const out = [];
    for (const k of list) {
      const h = b64(await crypto.subtle.digest('SHA-256', te.encode('hint ' + k))).slice(0, 12);
      const key = await crypto.subtle.importKey('raw', unb64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
      hints.set(h, { room, key });
      out.push({ h, key });
    }
    keys.set(room, out);
  }
  function sync() {
    if (!ok() || !myUid) return;
    const want = new Set([...wants.values()].flat()), now = clock();
    for (const [room, f] of [...feeds]) if (!want.has(room)) { feeds.delete(room); f.topics.forEach(T => T.stop()); clearTimeout(f.timer); }
    let next = now + 3600000;
    for (const room of [...want, ...keyRooms]) {
      const n = names.get(room);
      if (!n || n.until <= now) { askFor.add(room); if (!askTimer) askTimer = setTimeout(look, 80); }
      else next = Math.min(next, n.until);
      if (n && want.has(room) && n.list.length) openFeed(room, n.list);
    }
    clearTimeout(dayTimer);
    dayTimer = setTimeout(sync, Math.max(1000, next - now + 500));
  }
  async function look() {
    const at = gen, list = [...askFor].slice(0, 90);
    list.forEach(r => askFor.delete(r));
    try {
      if (list.length && myUid) {
        const r = await ask('look', { rooms: list });
        for (const room of list) { const l = r.feeds[room] || r.keys[room]; await learn(room, l || [], l ? r.until : clock() + 600000); }
        askTries = 0;
      }
    } catch (e) {
      if (at !== gen) return;
      // (signed out or banned: not again until something changes)
      if (e.status >= 400 && e.status < 500 && e.status !== 429) list.forEach(r => names.set(r, { list: [], until: clock() + 600000 }));
      else { list.forEach(r => askFor.add(r)); askTimer = setTimeout(look, Math.min(60000, 3000 * 2 ** askTries++)); return; }
    }
    askTimer = 0;
    if (at !== gen) return;
    sync();
    for (const f of feeds.values()) read(f);    // (with new keys there is more to see)
  }
  function openFeed(room, list) {
    let f = feeds.get(room);
    if (!f) feeds.set(room, f = { room, topics: new Map(), people: [], ready: false, run: 0, sent: [], timer: 0, shown: false });
    for (const [n, T] of [...f.topics]) if (!list.includes(n)) { f.topics.delete(n); T.stop(); }
    for (const n of list) if (!f.topics.has(n)) f.topics.set(n, topic(n, { sync: () => { f.synced = true; read(f); }, up: () => track(f, true) }));
  }
  async function openPart(f, part, o) {
    let room = f.room;
    if (room.startsWith('srv:')) {
      const k = hints.get(o.h);
      if (!k || feedOf(k.room) !== room) return null;
      try { o = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k.key, unb64(o.x)))); } catch (e) { return null; }
      room = k.room;
    }
    const t = await openSigned('ticket', o.t);
    if (!t || t.r !== room || t.w !== (part === 'c' ? 'c' : 's')) return null;
    return { part, t, at: Number(o.at) || t.i, m: !!o.m, sm: !!o.sm, d: !!o.d, sd: !!o.sd, n: Math.max(0, Number(o.n) || 0) };
  }
  async function read(f) {
    const run = ++f.run, got = [];
    for (const T of f.topics.values()) {
      let st = {};
      try { st = (T.ch && T.ch.presenceState()) || {}; } catch (e) {}
      for (const metas of Object.values(st)) {
        const m = Array.isArray(metas) && metas[metas.length - 1];
        for (const part of ['c', 'w']) if (m && m[part] && typeof m[part] === 'object') got.push(openPart(f, part, m[part]));
      }
    }
    const all = (await Promise.all(got)).filter(Boolean), best = new Map();
    if (run !== f.run || feeds.get(f.room) !== f) return;
    for (const p of all) { const id = p.part + idOf(p.t), was = best.get(id); if (!was || was.t.i <= p.t.i) best.set(id, p); }
    f.people = [...best.values()].sort((a, b) => a.at - b.at);
    f.ready = !!f.synced;                       // (only once Realtime has said who is there)
    changed(f.room);
  }
  // who is in a room's call ('c') or shares a screen there ('w'), oldest first
  function people(room, part) {
    const f = room && feeds.get(feedOf(room)), now = clock();
    return f ? f.people.filter(p => p.part === part && p.t.r === room && p.t.e > now - LATE) : [];
  }
  // what I show in a feed. Supabase closes a channel that changes its entry more than 5 times in 30 seconds.
  function track(f, soon) {
    clearTimeout(f.timer);
    const now = Date.now();
    f.sent = f.sent.filter(at => at > now - 32000);
    const wait = f.sent.length >= 4 ? f.sent[f.sent.length - 4] + 32000 - now : soon ? 0 : Math.max(0, (f.sent[f.sent.length - 1] || 0) + 6000 - now);
    f.timer = setTimeout(async () => {
      const out = {};
      for (const part of ['c', 'w']) {
        const me = mine[part];
        if (!me || feedOf(me.room) !== f.room) continue;
        const o = { t: me.line.ticket, ...me.state() };
        if (!f.room.startsWith('srv:')) { out[part] = o; continue; }
        const k = (keys.get(me.room) || [])[0];
        if (!k) continue;
        const iv = crypto.getRandomValues(new Uint8Array(12));
        out[part] = { h: k.h, iv: b64(iv), x: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, te.encode(JSON.stringify(o)))) };
      }
      if (feeds.get(f.room) !== f) return;
      const any = !!(out.c || out.w);
      if (!any && !f.shown) return;
      f.shown = any;
      f.sent.push(Date.now());
      for (const T of f.topics.values()) if (T.on) { try { if (any) T.ch.track(out); else T.ch.untrack(); } catch (e) {} }
    }, wait);
  }
  function want(what, rooms) {
    const list = [...new Set(rooms.filter(Boolean))];
    if (!list.length && !wants.has(what)) return;
    if (list.length) wants.set(what, list); else wants.delete(what);
    sync();
  }
  function publish(part, me) {
    const was = mine[part];
    mine[part] = me;
    for (const x of [was, me]) { const f = x && feeds.get(feedOf(x.room)); if (f) track(f, true); }
    want(part, me ? [feedOf(me.room)] : []);
  }
  const touch = part => { const f = mine[part] && feeds.get(feedOf(mine[part].room)); if (f) track(f); };

  // ---------- lines: what two people tell each other to get connected ----------
  const lines = new Set();
  let myKey = null;              // this page's key pair; its public half stands on my tickets
  function keyPair() {
    if (!myKey) myKey = crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
      .then(async p => ({ secret: p.privateKey, text: b64(await crypto.subtle.exportKey('raw', p.publicKey)) }));
    return myKey;
  }
  // the key only the two of us have
  function pairKey(line, t) {
    const id = idOf(t) + ' ' + t.k;
    let p = line.pairs.get(id);
    if (!p) {
      p = (async () => {
        const theirs = await crypto.subtle.importKey('raw', unb64(t.k), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
        const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, (await keyPair()).secret, 256);
        const base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
        const info = te.encode(['frixion line', line.room, line.use, ...[idOf(line.me), idOf(t)].sort()].join(' '));
        return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      })();
      line.pairs.set(id, p);
    }
    return p;
  }
  function setTopics(line, list) {
    for (const [n, T] of [...line.topics]) if (!list.includes(n)) { line.topics.delete(n); T.stop(); }
    for (const n of list) if (!line.topics.has(n)) line.topics.set(n, topic(n, { hear: (ev, m) => heard(line, ev, m), up: () => { line.up(); for (const x of line.wait.splice(0)) send(line, ...x); } }));
  }
  function send(line, event, payload) {
    const on = [...line.topics.values()].filter(T => T.on);
    if (!on.length) { if (line.wait.length < 50) line.wait.push([event, payload]); return; }
    for (const T of on) { try { T.ch.send({ type: 'broadcast', event, payload }); } catch (e) {} }
  }
  // Joins a room's line with a ticket from the server. o: { alone, hear(ev, ticket, data), order(text), lost(error), renewed() }
  async function join(room, use, o) {
    const at = gen, s = rand(20), key = (await keyPair()).text;
    const r = await ask('join', { room, use, key, s, ...(o.alone ? { alone: true } : {}) });
    const line = { room, use, s, o, ticket: r.ticket, me: await openSigned('ticket', r.ticket), at: r.now, limit: r.limit, ice: r.ice, call: r.call, fresh: !!r.fresh,
      topics: new Map(), pairs: new Map(), sent: new Map(), got: new Map(), known: new Map(), wait: [], inn: Promise.resolve(), out: Promise.resolve(), up: () => {}, shut: false };
    if (!line.me) throw new Error('Something went wrong. Try again.');
    await learn(feedOf(room), r.feed, r.until);
    if (r.keys) await learn(room, r.keys, r.until);
    if (at !== gen) throw new Error('You signed out.');
    lines.add(line);
    const up = new Promise((done, no) => { line.up = done; setTimeout(() => no(new Error('Could not connect. Check your connection and try again.')), 12000); });
    setTopics(line, r.line);
    try { await up; } catch (e) { leave(line); throw e; }
    line.timer = setTimeout(() => renew(line), RENEW);
    return line;
  }
  async function renew(line) {
    if (line.shut) return;
    try {
      const r = await ask('renew', { room: line.room, use: line.use, key: (await keyPair()).text, s: line.s });
      const t = await openSigned('ticket', r.ticket);
      await learn(feedOf(line.room), r.feed, r.until);
      if (r.keys) await learn(line.room, r.keys, r.until);
      if (line.shut) return;
      if (t) { line.ticket = r.ticket; line.me = t; }
      setTopics(line, r.line);
      sync();
      line.timer = setTimeout(() => renew(line), RENEW);
      if (line.o.renewed) line.o.renewed();
    } catch (e) {
      if (line.shut) return;
      if (e.status >= 400 && e.status < 500 && e.status !== 429) line.o.lost(e);
      else line.timer = setTimeout(() => renew(line), 15000);
    }
  }
  function leave(line) {
    if (!line || line.shut) return;
    line.shut = true;
    lines.delete(line);
    clearTimeout(line.timer);
    // (what was said last still goes out)
    line.out.then(() => setTimeout(() => line.topics.forEach(T => T.stop()), 60));
  }
  // Tells one person something. hello: with my ticket, for someone who may not have seen it yet
  function say(line, t, ev, data, hello) {
    line.out = line.out.then(async () => {
      const f = idOf(line.me), to = idOf(t), n = (line.sent.get(to) || 0) + 1, iv = crypto.getRandomValues(new Uint8Array(12));
      line.sent.set(to, n);
      const x = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode([f, to, n].join(' ')) }, await pairKey(line, t), te.encode(JSON.stringify([ev, data])));
      send(line, 'm', { f, to, n, iv: b64(iv), x: b64(x), ...(hello ? { t: line.ticket } : {}) });
    }).catch(e => console.warn('voice', e));
  }
  function heard(line, event, m) {
    if (line.shut || !m) return;
    if (event === 'o') { if (line.o.order) line.o.order(m.o); return; }
    if (m.to !== idOf(line.me)) return;
    line.inn = line.inn.then(async () => {
      if (m.t) { const t = await openSigned('ticket', m.t); if (t && t.r === line.room && t.w === line.me.w && idOf(t) === m.f) line.known.set(m.f, t); }
      const t = line.known.get(m.f);
      if (!t || t.e < clock() - LATE || !(m.n > (line.got.get(m.f) || 0))) return;
      const [ev, data] = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv), additionalData: te.encode([m.f, m.to, m.n].join(' ')) }, await pairKey(line, t), unb64(m.x))));
      line.got.set(m.f, m.n);
      if (!line.shut) line.o.hear(ev, t, data);
    }).catch(e => console.warn('voice', e));
  }
  // An order from the server goes to everyone in a call, also from someone who isn't in it.
  function shout(line, text) { send(line, 'o', { o: text }); }
  function shoutAt(list, text) {
    for (const n of list) {
      if ([...lines].some(l => l.topics.has(n))) continue;
      const T = topic(n, { hear: () => {}, up: () => { T.ch.send({ type: 'broadcast', event: 'o', payload: { o: text } }); setTimeout(T.stop, 1500); } });
    }
  }

  function reset() {
    gen++;
    for (const l of [...lines]) leave(l);
    feeds.forEach(f => { clearTimeout(f.timer); f.topics.forEach(T => T.stop()); });
    feeds.clear(); wants.clear(); names.clear(); keys.clear(); hints.clear(); askFor.clear(); opened.clear();
    mine.c = mine.w = null; keyRooms = []; myKey = null; pub = null; askTries = 0;
    clearTimeout(askTimer); clearTimeout(dayTimer); askTimer = 0;
  }
  return {
    ok, clock, ask, openSigned, idOf, feedOf, people, want, publish, touch, join, leave, say, shout, shoutAt, reset,
    ready: room => { const f = feeds.get(feedOf(room)); return !!(f && f.ready); },
    // the channels whose entries I need to read
    setKeyRooms: rooms => { const list = [...new Set(rooms)].slice(0, 80); if (list.join() !== keyRooms.join()) { keyRooms = list; sync(); } },
    onChange: f => { tell.push(f); },
  };
})() : null;

window.FxVoice = window.FxRooms && navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? (() => {
  const R = window.FxRooms, LIMIT = 10;
  const RING = 45000;            // how long a call rings
  const ALONE = 3 * 60000;       // after that long with nobody else, a DM's or group's call ends
  const $ = id => document.getElementById(id);
  const make = (tag, id, cls, html) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const svg = (inner, n = 20) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const SLASH = '<path class="vc-slash" d="M4 4l16 16"/>';
  const ICON = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>' + SLASH,
    ears: '<path d="M4 15v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.6"/><rect x="17" y="14" width="4" height="6" rx="1.6"/>' + SLASH,
    phone: '<path d="M21 16.6v2.7a2 2 0 0 1-2.2 2A17.6 17.6 0 0 1 2.7 5.2a2 2 0 0 1 2-2.2h2.7a1.7 1.7 0 0 1 1.7 1.4l.6 2.8a1.7 1.7 0 0 1-.5 1.6L7.9 10a14 14 0 0 0 6 6l1.3-1.3a1.7 1.7 0 0 1 1.6-.5l2.8.6a1.7 1.7 0 0 1 1.4 1.8z"/>',
    screen: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M9.5 10.5L12 8l2.5 2.5M12 8v5"/>',
    speaker: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18 6.5a8 8 0 0 1 0 11"/>',
  };

  // ---------- settings, kept on this device ----------
  const SAVE = 'frixion_voice';
  const set = { mic: '', speaker: '', ptt: false, key: { code: 'KeyV', label: 'V' }, ns: true, ec: true, agc: true, muted: false, deaf: false, vol: {}, hush: {} };
  try { Object.assign(set, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}
  const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(set)); } catch (e) {} };

  let call = null;               // the call I'm in: { room, meta, line, peers, mic, at ... }
  let joining = null;            // the one I'm joining: { meta, off }
  let ring = null;               // a call that rings here: { room, meta, by, id }
  let pttDown = false;

  // ---------- people and rooms ----------
  const prof = u => profileNow(u, paint);
  const serverOf = m => (call && call.meta === m && call.server) || (currentServerId === m.sid && currentServerData) || m.server;
  const channelOf = m => (call && call.meta === m && call.channel) || (currentServerId === m.sid && lastChannelsList.find(c => c.id === m.cid)) || m.channel;
  const nameOf = (u, m) => { const s = m && m.sid && serverOf(m); return (s && serverNickFor(u, s)) || displayNameOf(prof(u)) || u; };
  const faceOf = (u, n) => { const p = prof(u); return avatarHTML(n, p.avatarColor, initials(p.username || u), null, p.avatarUrl, p.equippedDecoration, u, p.equippedMask); };
  const isTalk = room => /^g?dm:/.test(room || '');
  function chatOf(room) {        // a DM's or group's document
    const [kind, id] = String(room).split(':');
    return ((kind === 'dm' ? window.__myDMs : kind === 'gdm' ? window.__myGroupDMs : null) || []).find(d => d.id === id) || null;
  }
  function talkMeta(room) {
    const d = chatOf(room), [kind, id] = room.split(':');
    if (!d) return null;
    const other = kind === 'dm' ? d.participants.find(p => p !== myUid) : null;
    return kind === 'dm' ? { key: room, kind, dmId: id, otherUid: other, label: '@' + displayNameOf(prof(other)) } : { key: room, kind, gdmId: id, label: groupDMDisplayName(d) };
  }
  const running = room => { const d = chatOf(room), c = d && d.call; return c && c.id && !c.end ? c : null; };
  // who is in a room's call: [{ id, u, m, sm, d, sd, x }], each person once
  function crowd(room) {
    if (call && call.room === room) {
      const all = new Map([[myUid, { id: R.idOf(call.line.me), u: myUid, me: true, ...myState() }]]);
      for (const x of call.peers.values()) { const was = all.get(x.t.u); if (!was || !was.x || !was.x.live) all.set(x.t.u, { id: x.id, u: x.t.u, x, ...stateOf(x) }); }
      return [...all.values()];
    }
    const by = new Map();
    for (const p of R.people(room, 'c')) by.set(p.t.u, { id: R.idOf(p.t), u: p.t.u, m: p.m, sm: p.sm, d: p.d, sd: p.sd });
    return [...by.values()];
  }

  // ---------- sounds: soft notes, no files ----------
  let ctx = null;
  function sound() {
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (e) {}
    return ctx;
  }
  const NOTES = {                // [pitch, start, length, loudness]
    join: [[392, 0, .18], [523.25, .1, .3]], leave: [[523.25, 0, .18], [392, .1, .3]],
    off: [[330, 0, .1, .05]], on: [[440, 0, .1, .05]],
    ring: [[523.25, 0, .5], [659.25, .18, .5], [783.99, .36, .8], [659.25, 1, .5], [783.99, 1.18, .9]],
    wait: [[440, 0, 1, .03], [554.37, 0, 1, .03]],
  };
  function play(name) {
    const c = sound();
    if (!c || c.state !== 'running') return;
    for (const [f, at, len, v = .07] of NOTES[name]) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .02 + at;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .025); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .05);
    }
  }

  // ---------- the microphone ----------
  const micWants = () => ({ echoCancellation: set.ec, noiseSuppression: set.ns, autoGainControl: set.agc, ...(set.mic ? { deviceId: { ideal: set.mic } } : {}) });
  async function openMic() {
    try { return await navigator.mediaDevices.getUserMedia({ audio: micWants() }); }
    catch (e) {
      toast(e && e.name === 'NotFoundError' ? 'No microphone found. You can listen, but nobody can hear you.'
        : 'Frixion has no access to your microphone. You can listen, but nobody can hear you. Allow it for this site, then join again.', 'error');
      return null;
    }
  }
  const stopTracks = s => { if (s) s.getTracks().forEach(t => { try { t.stop(); } catch (e) {} }); };
  function useMic(c, stream) {
    stopTracks(c.mic);
    c.mic = stream;
    c.track = stream ? stream.getAudioTracks()[0] : null;
    c.ear = null;
    if (!c.track) return;
    c.track.onended = () => { if (call === c && c.mic === stream) openMic().then(s => (call === c && s ? (useMic(c, s), setTracks()) : stopTracks(s))); };   // (unplugged: the next one)
    try { const a = sound().createAnalyser(); a.fftSize = 512; sound().createMediaStreamSource(stream).connect(a); c.ear = { a, buf: new Float32Array(512) }; } catch (e) {}
  }
  const loudness = ear => { ear.a.getFloatTimeDomainData(ear.buf); let s = 0; for (const v of ear.buf) s += v * v; return Math.sqrt(s / ear.buf.length); };
  const pttOn = () => !!call && (set.ptt || !call.line.me.va);
  function micOpen() {
    const f = call && flagsOf(call.line.me);
    return !!(call && call.track && call.line.me.sp && !set.muted && !set.deaf && !f.m && !f.d && (!pttOn() || pttDown));
  }
  function applyMic() { if (call && call.track) call.track.enabled = micOpen(); }
  function myState() {
    const f = call ? flagsOf(call.line.me) : {};
    return { m: set.muted || set.deaf || !call || !call.track || !call.line.me.sp, sm: !!f.m, d: set.deaf, sd: !!f.d };
  }
  const stateOf = x => { const f = flagsOf(x.t); return { m: x.info.m, sm: f.m, d: x.info.d, sd: f.d }; };
  function tellState() {
    applyMic();
    if (!call) { paint(); return; }
    const s = myState();
    for (const x of call.peers.values()) tellPeer(x, s);
    R.touch('c');
    paint();
  }
  const tellPeer = (x, s) => { if (x.dc && x.dc.readyState === 'open') { try { x.dc.send(JSON.stringify({ m: s.m, d: s.d })); } catch (e) {} } };
  function toggleMute() {
    if (set.deaf) { set.deaf = false; set.muted = false; } else set.muted = !set.muted;
    keep(); play(set.muted ? 'off' : 'on'); hearAgain(); tellState();
    if (call && typeof eggCount === 'function') eggCount('micflick', 10, 10000);
  }
  function toggleDeaf() { set.deaf = !set.deaf; keep(); play(set.deaf ? 'off' : 'on'); hearAgain(); tellState(); }

  // ---------- Mute, Deafen and Move Members ----------
  // The server decides and signs. Everyone in the channel keeps to it: nobody plays someone who is muted, and nobody sends
  // anything to someone who is deafened. A newer ticket carries what still holds.
  function flagsOf(t) {
    const o = call && call.flags.get(t.u);
    return o && o.i >= t.i ? o : { m: !!t.m, d: !!t.d, i: t.i };
  }
  const refused = t => { const at = call && call.out.get(t.u); return !!at && t.i <= at; };
  async function obey(text) {
    const c = call, o = await R.openSigned('order', text);
    if (!o || call !== c || o.r !== c.room || o.e < R.clock() - 30000) return;
    if (o.o === 'kick' || o.o === 'move') {
      c.out.set(o.u, Math.max(o.i, c.out.get(o.u) || 0));
      if (o.u !== myUid) { for (const x of [...c.peers.values()]) if (x.t.u === o.u && refused(x.t)) dropPeer(x); paint(); return; }
      if (o.i < c.line.at) return;               // (an old one, played again)
      const to = o.o === 'move' && { key: `ch:${c.meta.sid}:${o.to}`, kind: 'ch', sid: c.meta.sid, cid: o.to, server: serverOf(c.meta), channel: await channelById(c.meta.sid, o.to) };
      if (call !== c) return;
      leave({ why: to ? '' : 'You were disconnected from the voice channel.' });
      if (to && to.channel) { to.label = to.channel.name; toast(`You were moved to ${to.label}.`); join(to); }
      return;
    }
    const was = [...c.peers.values()].find(x => x.t.u === o.u), now = { ...(o.u === myUid ? flagsOf(c.line.me) : was ? flagsOf(was.t) : c.flags.get(o.u) || {}) };
    if ((now.i || 0) > o.i) return;
    if (/mute/.test(o.o)) now.m = o.o === 'mute'; else now.d = o.o === 'deafen';
    now.i = o.i;
    c.flags.set(o.u, now);
    if (o.u === myUid) toast({ mute: 'A moderator muted you.', unmute: 'You are no longer muted.', deafen: 'A moderator deafened you.', undeafen: 'You are no longer deafened.' }[o.o]);
    hearAgain(); setTracks(); tellState();
  }
  async function channelById(sid, cid) {
    if (currentServerId === sid) { const c = lastChannelsList.find(x => x.id === cid); if (c) return c; }
    const d = await db.collection('servers').doc(sid).collection('channels').doc(cid).get().catch(() => null);
    return d && d.exists ? { id: cid, ...d.data() } : null;
  }
  async function order(meta, what, u, to) {
    try {
      const r = await R.ask('order', { room: meta.key, what, who: u, ...(to ? { to } : {}) });
      if (call && call.room === meta.key) { R.shout(call.line, r.order); obey(r.order); }
      R.shoutAt(r.line, r.order);
    } catch (e) { toast(e.message, 'error'); }
  }

  // ---------- one person in the call ----------
  // Two people always find each other the same way: the one whose id comes first calls the other one.
  const first = x => R.idOf(call.line.me) < x.id;
  function addPeer(t) {
    const x = { id: R.idOf(t), t, no: 0, pc: null, tx: null, dc: null, live: false, tries: 0, iceIn: [], iceOut: [], loudAt: 0, talk: false, info: { m: false, d: false }, timer: 0 };
    x.audio = new Audio();
    x.audio.autoplay = true;
    sounds.appendChild(x.audio);
    if (set.speaker && x.audio.setSinkId) x.audio.setSinkId(set.speaker).catch(() => {});
    call.peers.set(x.id, x);
    getProfile(t.u).then(paint).catch(() => {});
    if (first(x)) dial(x);
    else x.timer = setTimeout(() => { if (alive(x) && !x.pc) R.say(call.line, x.t, 'again', null, true); }, 5000);   // (their first message got lost)
    return x;
  }
  const alive = x => !!call && call.peers.get(x.id) === x;
  function closePc(x) {
    clearTimeout(x.timer);
    const pc = x.pc;
    x.pc = x.tx = x.dc = null; x.live = false; x.iceIn = []; x.iceOut = [];
    if (pc) { pc.onicecandidate = pc.onconnectionstatechange = pc.ontrack = null; try { pc.close(); } catch (e) {} }
  }
  function dropPeer(x) {
    closePc(x);
    x.audio.srcObject = null; x.audio.remove();
    if (call && call.peers.get(x.id) === x) call.peers.delete(x.id);
    if (x.met) play('leave');
  }
  function newPc(x, no) {
    closePc(x);
    x.no = no;
    const pc = x.pc = new RTCPeerConnection({ iceServers: call.line.ice || SS_ICE_SERVERS, bundlePolicy: 'max-bundle' });
    const dc = x.dc = pc.createDataChannel('fx', { negotiated: true, id: 0 });
    dc.onopen = () => { if (x.dc === dc) tellPeer(x, myState()); };
    dc.onmessage = e => {
      if (x.dc !== dc) return;
      try { const o = JSON.parse(String(e.data).slice(0, 200)); if (o.bye) { x.bye = true; syncPeers(); return; } x.info = { m: !!o.m, d: !!o.d }; paint(); } catch (err) {}
    };
    pc.ontrack = e => { if (x.pc === pc) { x.audio.srcObject = new MediaStream([e.track]); hearAgain(); startSound(x); } };
    pc.onicecandidate = e => {
      if (!e.candidate || x.pc !== pc) return;
      if (!x.iceOut.length) setTimeout(() => { if (x.pc === pc && alive(x)) R.say(call.line, x.t, 'ice', { no, list: x.iceOut.splice(0) }); }, 200);
      x.iceOut.push(e.candidate.toJSON());
    };
    pc.onconnectionstatechange = () => {
      if (x.pc !== pc) return;
      const st = pc.connectionState;
      if (st === 'connected') { clearTimeout(x.timer); if (!x.met) { x.met = true; play('join'); } x.live = true; x.tries = 0; }
      else if (st === 'disconnected') { clearTimeout(x.timer); x.timer = setTimeout(() => { if (x.pc === pc && pc.connectionState !== 'connected') again(x); }, 5000); }
      else if (st === 'failed') again(x);
      syncPeers();
      paint();
    };
    return pc;
  }
  // The other side is asked for clear sound with little data, and for nothing at all while nobody talks.
  const tuned = sdp => sdp.replace(/a=fmtp:(\d+) ([^\r\n]*useinbandfec=1[^\r\n]*)/g, (all, n, rest) => (/usedtx/.test(rest) ? all : `${all};usedtx=1;maxaveragebitrate=40000`));
  const trackFor = x => (call && call.track && !flagsOf(x.t).d ? call.track : null);
  function setTracks() { if (call) for (const x of call.peers.values()) if (x.tx) x.tx.sender.replaceTrack(trackFor(x)).catch(() => {}); applyMic(); }
  async function dial(x) {
    const no = Math.max(x.no + 1, R.clock()), pc = newPc(x, no);   // (always higher than any call before it)
    x.dialAt = Date.now();
    try {
      x.tx = pc.addTransceiver('audio', { direction: 'sendrecv' });
      await x.tx.sender.replaceTrack(trackFor(x));
      await pc.setLocalDescription(await pc.createOffer());
      if (x.pc !== pc || !alive(x)) return;
      R.say(call.line, x.t, 'offer', { no, sdp: pc.localDescription.sdp }, true);
      x.timer = setTimeout(() => { if (x.pc === pc && pc.connectionState !== 'connected') again(x); }, 12000);
    } catch (e) { console.warn('voice', e); if (x.pc === pc) again(x); }
  }
  async function answer(x, d) {
    const pc = newPc(x, d.no);
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: tuned(String(d.sdp)) });
      if (x.pc !== pc) return;
      x.tx = pc.getTransceivers().find(t => t.receiver.track.kind === 'audio');
      x.tx.direction = 'sendrecv';
      await x.tx.sender.replaceTrack(trackFor(x));
      await pc.setLocalDescription(await pc.createAnswer());
      if (x.pc !== pc || !alive(x)) return;
      R.say(call.line, x.t, 'answer', { no: d.no, sdp: pc.localDescription.sdp }, true);
      takeIce(x);
      x.timer = setTimeout(() => { if (x.pc === pc && pc.connectionState !== 'connected') again(x); }, 15000);
    } catch (e) { console.warn('voice', e); if (x.pc === pc) again(x); }
  }
  function takeIce(x) { for (const c of x.iceIn.splice(0)) x.pc.addIceCandidate(c).catch(() => {}); }
  function again(x) {            // it didn't connect, or the connection broke
    if (!alive(x)) return;
    x.live = false;
    const wait = Math.min(20000, 1500 * ++x.tries);
    clearTimeout(x.timer);
    x.timer = setTimeout(() => {
      if (!alive(x)) return;
      if (first(x)) dial(x);
      else { R.say(call.line, x.t, 'again', null, true); x.timer = setTimeout(() => again(x), 15000); }
    }, wait);
    paint();
  }
  function hear(ev, t, d) {
    if (!call || t.u === myUid || refused(t) || t.r !== call.room) return;
    let x = call.peers.get(R.idOf(t));
    if (!x) {
      if ((ev !== 'offer' && ev !== 'again') || call.peers.size >= LIMIT - 1 || !mayStay(t.u)) return;
      x = addPeer(t);
      if (ev === 'again') return;
    }
    if (t.i > x.t.i) x.t = t;
    if (ev === 'offer' && !first(x) && d && d.no > x.no) answer(x, d);
    else if (ev === 'answer' && x.pc && d && d.no === x.no && !x.pc.remoteDescription) {
      const pc = x.pc;
      pc.setRemoteDescription({ type: 'answer', sdp: tuned(String(d.sdp)) }).then(() => { if (x.pc === pc) takeIce(x); }).catch(() => { if (x.pc === pc) again(x); });
    } else if (ev === 'ice' && x.pc && d && d.no === x.no && Array.isArray(d.list)) {
      x.iceIn.push(...d.list.slice(0, 40));
      if (x.pc.remoteDescription) takeIce(x);
    } else if (ev === 'again' && first(x) && Date.now() - (x.dialAt || 0) > 3000) dial(x);
  }
  // Safari starts sound only inside a tap when this page doesn't use the microphone. Then the call says so, and the next tap
  // anywhere starts it.
  const startSound = x => x.audio.play().then(() => { if (x.tap) { x.tap = false; paint(); } }, e => { if (e && e.name === 'NotAllowedError' && !x.tap) { x.tap = true; paint(); } });
  // who I hear, and how loud
  const hushed = u => !!set.hush[u] || isBlocked(u);
  function hearAgain() {
    if (!call) return;
    const all = set.deaf || flagsOf(call.line.me).d;
    for (const x of call.peers.values()) {
      x.quiet = !x.t.sp || flagsOf(x.t).m || hushed(x.t.u);
      x.audio.muted = all || x.quiet;
      const v = set.vol[x.t.u];
      try { x.audio.volume = v === undefined ? 1 : Math.min(1, Math.max(0, v)); } catch (e) {}
    }
  }
  // The feed says who is in the call.
  function syncPeers() {
    const c = call;
    if (!c || !c.on) return;
    const here = new Set();
    for (const p of R.people(c.room, 'c')) {
      if (p.t.u === myUid) {
        if (p.t.s !== c.line.s && p.at > c.joined) { leave({ quiet: true, why: 'You joined this call on another device.' }); return; }
        continue;
      }
      const id = R.idOf(p.t);
      if (refused(p.t) || !mayStay(p.t.u)) continue;
      here.add(id);
      const x = c.peers.get(id);
      if (x) { if (p.t.i > x.t.i) { x.t = p.t; hearAgain(); } if (!x.live) x.info = { m: p.m, d: p.d }; }
      else if (c.peers.size < LIMIT - 1) addPeer(p.t).info = { m: p.m, d: p.d };
    }
    for (const x of [...c.peers.values()]) {
      // (someone whose connection to the feed broke for a moment can still be heard)
      if (!here.has(x.id) && (x.bye || !x.live || refused(x.t) || !mayStay(x.t.u) || x.t.e < R.clock() - 30000)) dropPeer(x);
    }
    if (c.peers.size) c.aloneAt = 0; else if (!c.aloneAt) c.aloneAt = Date.now();
  }
  // Whoever leaves the server, gets timed out or loses the permission is out right away, not only when their ticket ends.
  function mayStay(u) {
    const c = call;
    if (!c || c.meta.kind !== 'ch') { const d = c && chatOf(c.room); return !d || d.participants.includes(u); }
    if (c.gone) return false;
    if (!c.server || !c.channel || (u !== myUid && !profileCache[u])) return true;
    if (c.server.ownerId !== u && !(c.server.members || []).includes(u)) return false;
    const p = profileCache[u];
    if (p && !p.sfMode && platformRank(p) >= 1) return true;                   // (the server lets Frixion's staff in everywhere)
    return hasChannelPerm(c.channel, c.server, u, 'connect') && (hasServerPerm(c.server, u, 'administrator') || !(timeoutUntil(c.server, u) > Date.now()));
  }
  function watchServer(c) {
    const ref = db.collection('servers').doc(c.meta.sid), check = () => {
      if (call !== c) return;
      if (!mayStay(myUid)) { leave({ why: c.gone ? 'That voice channel was deleted.' : 'You can\'t be in that voice channel anymore.' }); return; }
      syncPeers(); paint();
    }, out = e => { if (call === c && e.code === 'permission-denied') leave({ why: 'You can\'t be in that voice channel anymore.' }); };
    c.stops.push(ref.onSnapshot(s => { if (s.exists) c.server = { id: s.id, ...s.data() }; else if (!s.metadata.fromCache) c.gone = true; check(); }, out));
    c.stops.push(ref.collection('channels').doc(c.meta.cid).onSnapshot(s => { if (s.exists) c.channel = { id: s.id, ...s.data() }; else if (!s.metadata.fromCache) c.gone = true; check(); }, out));
  }

  // ---------- joining and leaving ----------
  const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('frixion-voice') : null;   // (Frixion in several tabs)
  if (tabs) tabs.onmessage = e => { if (call && e.data && e.data.u === myUid && e.data.s !== call.line.s) leave({ quiet: true, why: 'You joined a call in another tab.' }); };
  async function join(meta) {
    if (!meta || joining || !myUid || (call && call.room === meta.key)) return;
    const talk = isTalk(meta.key);
    if (talk && typeof bankGuardAction === 'function' && !bankGuardAction('join calls')) return;
    if (!talk && typeof window.jailGuardNav === 'function' && !window.jailGuardNav('chat in Servers')) return;
    if (crowd(meta.key).filter(p => p.u !== myUid).length >= LIMIT) { toast(`This call is full. It has room for ${LIMIT} people.`, 'error'); return; }
    const j = joining = { meta, off: false };
    let mic = null, line = null, c = null;
    sound(); checkRing(); paint();
    try {
      if (talk || !serverOf(meta) || !channelOf(meta) || hasChannelPerm(channelOf(meta), serverOf(meta), myUid, 'speak')) mic = await openMic();
      if (j.off) return;
      line = await R.join(meta.key, 'call', {
        alone: talk && R.ready(meta.key) && !crowd(meta.key).length,
        hear, order: obey, lost: e => leave({ why: e.message }), renewed: () => { hearAgain(); setTracks(); R.touch('c'); },
      });
      if (j.off || !myUid) return;
      if (call) leave({ quiet: true });
      c = call = { meta, room: meta.key, line, talk, known: talk && !!chatOf(meta.key), peers: new Map(), flags: new Map(), out: new Map(), stops: [], mic: null, track: null, joined: R.clock(), rec: line.call || null, aloneAt: Date.now(), on: false, loudAt: 0 };
      useMic(c, mic);
      applyMic();
    } catch (e) { if (!j.off) toast(e.message || 'Could not join the call.', 'error'); }
    finally {
      if (joining === j) joining = null;
      if (!c) { stopTracks(mic); if (line) { R.leave(line); if (talk && line.fresh) R.ask('leave', { room: meta.key, last: true }).catch(() => {}); } }
      paint();
    }
    if (!c || call !== c) return;
    R.publish('c', { room: c.room, line, state: () => { const s = myState(); return { at: c.joined, ...(s.m ? { m: 1 } : {}), ...(s.sm ? { sm: 1 } : {}), ...(s.d ? { d: 1 } : {}), ...(s.sd ? { sd: 1 } : {}) }; } });
    c.on = true;
    if (!talk) watchServer(c);
    if (tabs) tabs.postMessage({ u: myUid, s: line.s });
    if (line.fresh && line.call && !line.call.again) pushOut({ kind: meta.kind, id: meta.dmId || meta.gdmId, mid: line.call.id });
    c.tick = setInterval(tick, 150);
    c.slow = setInterval(slow, 3000);
    play('join');
    stayAwake();
    syncPeers();
    paint();
    if (typeof eggFindOnce === 'function') eggFindOnce('ringring');
  }
  // nobody else is in the call anymore (whoever just said goodbye may still be in the list for a moment)
  const lastOne = c => c.talk && !R.people(c.room, 'c').some(p => p.t.u !== myUid && !(c.peers.get(R.idOf(p.t)) || {}).bye);
  function leave(o = {}) {
    if (joining && !o.quiet) { joining.off = true; joining = null; checkRing(); }
    const c = call;
    if (!c) { paint(); return; }
    call = null;
    clearInterval(c.tick); clearInterval(c.slow);
    c.stops.forEach(f => { try { f(); } catch (e) {} });
    for (const x of c.peers.values()) {
      if (x.dc && x.dc.readyState === 'open') { try { x.dc.send('{"bye":1}'); } catch (e) {} }
      x.audio.srcObject = null; x.audio.remove();
      const pc = x.pc;
      x.pc = null; clearTimeout(x.timer);
      if (pc) setTimeout(() => { try { pc.close(); } catch (e) {} }, 150);   // (the goodbye goes out first)
    }
    stopTracks(c.mic);
    const last = lastOne(c);
    R.publish('c', null);
    if (last) R.ask('leave', { room: c.room, last: true }).catch(() => {});
    R.leave(c.line);
    if (awake) { awake.release().catch(() => {}); awake = null; }
    pttDown = false;
    if (!o.quiet) play('leave');
    if (o.why) toast(o.why);
    paint();
  }
  // A phone that locks itself would end the call.
  let awake = null;
  async function stayAwake() {
    if (!call || awake || !isMobile() || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { const w = await navigator.wakeLock.request('screen'); if (!call) { w.release(); return; } awake = w; w.addEventListener('release', () => { if (awake === w) awake = null; }); } catch (e) {}
  }

  // ---------- while in a call ----------
  function setTalk(id, on) { document.querySelectorAll(`[data-vp="${CSS.escape(id)}"]`).forEach(e => e.classList.toggle('talk', on)); }
  function tick() {
    if (!call) return;
    const now = Date.now(), hold = epilepsyMode() ? 1400 : 420;
    let any = false;
    for (const x of call.peers.values()) {
      let v = 0;
      try { const s = x.live && x.tx && x.tx.receiver.getSynchronizationSources()[0]; v = (s && s.audioLevel) || 0; } catch (e) {}
      if (v > .012 && !x.quiet && !x.info.m) x.loudAt = now;
      const on = now - x.loudAt < hold;
      if (on !== x.talk) { x.talk = on; any = true; setTalk(x.id, on); }
    }
    if (call.ear && micOpen() && loudness(call.ear) > .014) call.loudAt = now;
    const on = now - call.loudAt < hold;
    if (on !== !!call.talk1) { call.talk1 = on; any = true; setTalk(R.idOf(call.line.me), on); }
    if (any) paintHud();
    const sec = Math.floor((R.clock() - startOf()) / 1000);
    if (sec !== call.sec) { call.sec = sec; const text = lasted(sec); document.querySelectorAll('.vc-time').forEach(e => { e.textContent = text; }); }
  }
  const startOf = () => { const r = call && call.talk && (running(call.room) || call.rec); return Math.min(R.clock(), (r && Number(r.at)) || (call ? call.joined : R.clock())); };
  const lasted = s => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + (s >= 3600 ? String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60) % 60) + ':' + String(s % 60).padStart(2, '0');
  function slow() {
    if (!call) return;
    syncPeers();
    if (!call) return;
    const c = call;
    if (c.talk && waiting(c.room).some(w => w.ringing) && !c.peers.size) play('wait');
    if (c.talk && !c.peers.size && c.aloneAt && Date.now() - c.aloneAt > ALONE + (R.clock() - c.joined < RING + ALONE ? RING : 0)) { leave({ why: 'The call ended because nobody else was in it.' }); return; }
    if (c.talk && c.meta.kind === 'dm' && isBlocked(c.meta.otherUid)) { leave(); return; }
    paint();
  }
  // who hasn't picked up yet
  function waiting(room) {
    const d = chatOf(room), r = running(room) || (call && call.room === room && call.rec);
    if (!d || !r || r.end) return [];
    const inside = new Set(crowd(room).map(p => p.u)), list = l => (Array.isArray(l) ? l : []), no = list(r.no), had = list(r.had);
    const time = Number(r.at) + RING > R.clock();
    return d.participants.filter(u => u !== myUid && !inside.has(u)).map(u => ({ u, ringing: time && !no.includes(u) && !had.includes(u), no: no.includes(u), left: had.includes(u) }));
  }

  // ---------- a call for you ----------
  let ringTimer = 0, tone = 0;
  // Taken out of the group (or it's gone): out of its call. (Looks twice: a list can be empty for a moment)
  function stillThere(sure = false) {
    const c = call;
    if (!c || !c.talk) return;
    if (chatOf(c.room)) c.known = true;
    else if (c.known && sure) leave({ why: c.meta.kind === 'gdm' ? 'You aren\'t in this group anymore.' : 'This DM was deleted.' });
    else if (c.known) setTimeout(() => { if (call === c) stillThere(true); }, 1500);
  }
  function checkRing() {
    let next = null;
    if (myUid && R.ok() && !joining && !PHONE_FRAME) {   // (the Main Hall's phone: the page around it rings)
      const all = [...(window.__myDMs || []).map(d => ['dm', d]), ...(window.__myGroupDMs || []).map(d => ['gdm', d])];
      for (const [kind, d] of all) {
        const c = d.call, room = kind + ':' + d.id, has = l => Array.isArray(l) && l.includes(myUid);
        if (!c || !c.id || c.end || c.by === myUid || has(c.had) || has(c.no) || (call && call.room === room)) continue;
        const left = Number(c.at) + RING - R.clock();
        if (left <= 0 || dndOn() || isConversationMuted(kind, d.id) || isBlocked(c.by)) continue;
        if (!R.people(room, 'c').some(p => p.t.u === c.by)) continue;   // (they are really there)
        if (!next || c.at > next.at) next = { room, by: c.by, id: c.id, at: c.at, left };
      }
    }
    clearTimeout(ringTimer);
    if (next) ringTimer = setTimeout(checkRing, next.left + 50);
    if (next && ring && next.id === ring.id && next.at === ring.at) return;
    if (next || ring) {
      ring = next;
      clearInterval(tone);
      if (ring) {
        play('ring');
        tone = setInterval(() => play('ring'), 3400);
        const open = ring.room.startsWith('dm:') ? { type: 'dm', id: ring.room.slice(3), other: ring.by } : { type: 'gdm', id: ring.room.slice(4) };
        const p = prof(ring.by), group = !ring.room.startsWith('dm:');
        notifyMessage({ key: 'call:' + ring.id + ring.at, title: group ? talkMeta(ring.room).label : displayNameOf(p), body: group ? `${displayNameOf(p)} is calling the group.` : 'Calling you.', icon: p.avatarUrl || DEFAULT_AVATAR_URL, open, pushed: true });
      }
      paintRing();
    }
  }
  function accept() { const m = ring && talkMeta(ring.room); if (!m) return; openRoom(m); join(m); }
  function decline() {
    if (!ring) return;
    const d = chatOf(ring.room), room = ring.room;
    if (d && d.call) d.call = { ...d.call, no: [...(d.call.no || []), myUid] };   // (here at once, the server's answer follows)
    R.ask('decline', { room }).catch(() => {});
    checkRing();
  }

  // ---------- what you see ----------
  const sounds = make('div'), stage = make('section', 'call-stage', 'hidden'), panel = make('div', 'voice-panel', 'hidden'), bar = make('div', 'call-bar', 'hidden');
  const card = make('div', 'call-ring', 'hidden'), hud = make('div', 'call-hud', 'hidden'), pop = make('div', 'vc-pop', 'hidden');
  let painting = 0, built = false;
  const sig = new WeakMap();     // what each part shows, so nothing is drawn twice
  const put = (el, html) => { if (sig.get(el) === html) return false; sig.set(el, html); el.innerHTML = html; return true; };
  const btn = (act, icon, label, cls = '') => `<button type="button" class="vc-btn ${cls}" data-vc="${act}" title="${label}" aria-label="${label}">${svg(ICON[icon])}</button>`;
  const flagOf = p => (p.d || p.sd ? svg(ICON.ears, 14) : p.m || p.sm ? svg(ICON.mic, 14) : '');
  const flagCls = p => 'vc-flag' + (p.sm || p.sd ? ' mod' : '');
  const DRAW = '<svg class="vc-draw" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40"/></svg>';
  // The microphone and headphone buttons change in place, so their line can draw itself.
  function paintButtons() {
    const s = myState(), show = (act, off, mod, label) => document.querySelectorAll(`[data-vc="${act}"]`).forEach(b => {
      b.classList.toggle('off', !!off);
      b.classList.toggle('mod', !!mod);
      if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
    });
    show('mic', s.m || s.sm, s.sm, s.sm ? 'Muted by a moderator' : s.m ? 'Unmute' : 'Mute');
    show('ears', s.d || s.sd, s.sd, s.sd ? 'Deafened by a moderator' : s.d ? 'Undeafen' : 'Deafen');
  }
  // A list of people. Everyone keeps their element, so only what changed about them is drawn again.
  function fill(box, items, tag, cls, parts, room) {
    const had = new Map([...box.children].map(e => [e.dataset.u, e]));
    items.forEach((p, i) => {
      let e = had.get(p.u);
      if (e) had.delete(p.u);
      else { e = make(tag, '', cls); if (tag === 'button') e.type = 'button'; e.dataset.u = p.u; if (room) e.dataset.room = room; }
      parts(p).forEach(([c, html], n) => { const x = e.children[n] || e.appendChild(make('span')); if (x.className !== c) x.className = c; put(x, html); x.hidden = !html; });
      e.dataset.vp = p.id || '';
      e.classList.toggle('talk', isTalking(p));
      e.classList.toggle('wait', !!p.wait);
      if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
    });
    for (const e of had.values()) e.remove();
  }
  const isTalking = p => (p.me ? !!(call && call.talk1) : !!(p.x && p.x.talk));
  function build() {
    if (built || !$('chat-view')) return;
    built = true;
    sounds.hidden = true;
    stage.setAttribute('aria-label', 'Voice call');
    stage.innerHTML = '<div class="vc-people"></div><div class="vc-note"></div><div class="vc-controls"></div>';
    $('chat-view').prepend(stage);
    $('user-panel').before(panel);
    $('screen-away-bar').after(bar);
    document.body.append(sounds, card, hud, pop);
    for (const el of [stage, panel, bar, card, hud]) el.addEventListener('click', onClick);
    $('channel-rows').addEventListener('click', e => { if (e.target.closest('.vc-list')) onClick(e); }, true);
    const inside = `<button type="button" class="vp-where" data-vc="back" title="Open"><span class="vp-state"></span><span class="vp-room"></span></button>`;
    panel.innerHTML = inside + btn('mic', 'mic', 'Mute') + btn('ears', 'ears', 'Deafen') + btn('leave', 'phone', 'Leave Call', 'end');
    bar.innerHTML = inside + btn('mic', 'mic', 'Mute') + btn('leave', 'phone', 'Leave Call', 'end');
    card.setAttribute('role', 'alertdialog');
    const head = $('call-toggle');
    head.innerHTML = svg(ICON.phone, 18);
    head.addEventListener('click', () => { const room = ssCurrentRoomKey(); if (call && call.room === room) leave(); else if (joining) leave(); else join(ssCurrentRoomMeta()); });
    head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); head.click(); } });
  }
  function onClick(e) {
    const b = e.target.closest('[data-vc]'), p = e.target.closest('[data-vp]');
    if (b) {
      e.stopPropagation();
      const act = b.dataset.vc;
      if (act === 'mic') { if (!call || call.track || !call.line.me.sp) toggleMute(); else openMic().then(s => { if (!s) return; if (!call) { stopTracks(s); return; } useMic(call, s); set.muted = false; keep(); setTracks(); tellState(); }); }
      else if (act === 'ears') toggleDeaf();
      else if (act === 'leave') leave();
      else if (act === 'join') join(ssCurrentRoomMeta());
      else if (act === 'screen') ssStartSharing();
      else if (act === 'back') openRoom(call && call.meta);
      else if (act === 'accept') accept();
      else if (act === 'decline') decline();
    } else if (p && p.dataset.u) { e.stopPropagation(); openPop(p); }
  }
  function openRoom(m) { if (m) { if (game3dOpen()) close3dGames(); ssOpenRoom(m); } }
  function paint() { if (!painting) painting = requestAnimationFrame(() => { painting = 0; paintNow(); }); }
  function paintNow() {
    if (!R.ok()) return;
    build();
    if (!built) return;
    paintHeader(); paintStage(); paintPanel(); paintRows(); paintHud(); paintMessages(); paintButtons();
    if (ring) paintRing();
  }
  function paintHeader() {
    const room = ssCurrentRoomKey(), b = $('call-toggle'), talk = isTalk(room), inIt = !!call && call.room === room, live = talk && crowd(room).length > 0;
    b.classList.toggle('hidden', !talk || !myUid);
    b.classList.toggle('is-in', inIt);
    b.classList.toggle('is-live', live && !inIt);
    b.title = inIt ? 'Leave Call' : live ? 'Join Voice Call' : 'Start Voice Call';
    b.setAttribute('aria-label', b.title);
  }
  function paintStage() {
    const room = ssCurrentRoomKey(), m = room && ssCurrentRoomMeta(), ch = m && m.kind === 'ch' ? m.channel : null, voice = !!ch && ch.type === 'voice', talk = isTalk(room);
    const inIt = !!call && call.room === room, going = !!joining && joining.meta.key === room, ppl = talk || voice ? crowd(room) : [];
    const show = !!room && !!myUid && (inIt || going || voice || ppl.length > 0);
    stage.classList.toggle('hidden', !show);
    if (!show) return;
    stage.classList.toggle('slim', !$('screen-stage').classList.contains('hidden'));
    const wait = inIt ? waiting(room).filter(w => w.ringing || (talk && m.kind === 'dm')) : [];
    const [box, note, ctl] = stage.children;
    fill(box, [
      ...ppl.map(p => ({ ...p, wait: !!p.x && !p.x.live, sub: !p.x || p.x.live ? '' : p.x.tries > 1 ? 'Can\'t connect' : 'Connecting' })),
      ...wait.slice(0, 8).map(w => ({ ...w, wait: true, sub: w.ringing ? 'Calling' : w.no ? 'Declined' : w.left ? 'Left the call' : 'No answer' })),
    ], 'button', 'vc-person', p => [['vc-face', faceOf(p.u, 72)], ['vc-around', p.ringing ? DRAW : ''], [flagCls(p), flagOf(p)], ['vc-name', esc(nameOf(p.u, m))], ['vc-sub', p.sub]], room);
    box.classList.toggle('hidden', !box.children.length);
    const may = !voice || !currentServerData || hasChannelPerm(ch, currentServerData, myUid, 'connect');
    const bad = inIt && [...call.peers.values()].some(x => !x.live && x.tries > 2);
    let text = '';
    if (going) text = 'Joining';
    else if (!may) text = 'You don\'t have permission to join this voice channel.';
    else if (voice && !ppl.length) text = 'Nobody is in this voice channel.';
    else if (bad) text = 'Someone can\'t be reached. A strict network, such as some schools have, blocks direct calls.';
    else if (inIt && [...call.peers.values()].some(x => x.tap)) text = 'Tap anywhere to turn on the sound.';
    else if (inIt && !call.line.me.sp) text = 'You don\'t have permission to speak here.';
    else if (inIt && pttOn() && !isMobile()) text = `Hold ${set.key.label} to talk.`;
    note.textContent = text;
    note.classList.toggle('hidden', !text);
    if (inIt) {
      const hold = pttOn() && isMobile();
      if (put(ctl, btn('mic', 'mic', 'Mute') + btn('ears', 'ears', 'Deafen') + (ssCanShare() ? btn('screen', 'screen', 'Share Screen') : '') + btn('leave', 'phone', 'Leave Call', 'end')
        + '<span class="vc-time"></span>' + (hold ? '<button type="button" class="vc-hold" id="vc-hold">Hold to Talk</button>' : ''))) {
        call.sec = -1;
        if (hold) {
          $('vc-hold').addEventListener('pointerdown', e => { e.preventDefault(); setPtt(true); });
          for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('vc-hold').addEventListener(n, () => setPtt(false));
          $('vc-hold').addEventListener('contextmenu', e => e.preventDefault());
        }
      }
    } else put(ctl, may ? `<button type="button" class="vc-join" data-vc="${going ? 'leave' : 'join'}">${going ? 'Cancel' : voice ? 'Join Voice' : 'Join Call'}</button>` : '');
    ctl.classList.toggle('hidden', !ctl.innerHTML);
  }
  function paintPanel() {
    const c = call, m = c && c.meta, room = ssCurrentRoomKey();
    panel.classList.toggle('hidden', !c);
    bar.classList.toggle('hidden', !c || c.room === room || !isMobile());
    if (!c) return;
    const bad = c.peers.size > 0 && ![...c.peers.values()].some(x => x.live), s = m.sid && serverOf(m), ch = m.sid && channelOf(m);
    const where = m.sid ? `${ch ? ch.name : m.label || 'Voice'}${s ? ` / ${s.name}` : ''}` : (talkMeta(c.room) || m).label;
    for (const [el, text] of [[panel, bad ? 'Connecting' : 'Voice Connected'], [bar, 'In a call']]) {
      const [state, name] = el.firstElementChild.children;
      state.textContent = text;
      state.classList.toggle('bad', bad);
      name.textContent = where;
    }
  }
  // the people under a voice channel's row, and the phone next to a DM or group with a call
  function paintRows() {
    if (currentServerId) {
      document.querySelectorAll('#channel-rows .channel-row.is-voice').forEach(row => {
        const room = row.dataset.room, m = { key: room, kind: 'ch', sid: currentServerId, cid: row.dataset.cid };
        let box = row.nextElementSibling;
        const ppl = crowd(room);
        row.classList.toggle('is-in', !!call && call.room === room);
        if (!box || !box.classList.contains('vc-list')) { if (!ppl.length) return; box = make('div', '', 'vc-list'); row.after(box); }
        const live = new Set(ssSharers(room).map(x => x.uid));
        fill(box, ppl, 'button', 'vc-row', p => [['vc-face', faceOf(p.u, 24)], ['vc-name', esc(nameOf(p.u, m))], ['ss-side-live', live.has(p.u) ? 'LIVE' : ''], [flagCls(p), flagOf(p)]], room);
      });
    }
    document.querySelectorAll('#dm-rows .dm-row[data-room]').forEach(row => {
      const live = crowd(row.dataset.room).length > 0;
      let i = row.querySelector('.vc-side');
      if (live && !i) { i = make('span', '', 'vc-side', svg(ICON.phone, 14)); i.title = 'Voice call'; row.insertBefore(i, row.querySelector('.dm-time')); }
      else if (!live && i) i.remove();
    });
  }
  // over a game: who is in the call, the ones who talk lit up
  function paintHud() {
    const show = !!call && (game3dOpen() || !!currentGameId);
    hud.classList.toggle('hidden', !show);
    if (!show) return;
    const all = crowd(call.room), on = all.filter(isTalking), some = [...on, ...all.filter(p => !isTalking(p))].slice(0, 5);
    fill(hud, some.sort((a, b) => all.indexOf(a) - all.indexOf(b)), 'div', 'vc-hud', p => [['vc-face', faceOf(p.u, 24)], ['vc-name', esc(nameOf(p.u, call.meta))], [flagCls(p), flagOf(p)]]);
  }
  function paintRing() {
    card.classList.toggle('hidden', !ring);
    if (!ring) { sig.delete(card); return; }
    const m = talkMeta(ring.room), game = game3dOpen() || !!currentGameId;
    if (!m) return;
    card.classList.toggle('corner', game);
    const group = m.kind === 'gdm', name = displayNameOf(prof(ring.by));
    put(card, `<span class="vc-face">${faceOf(ring.by, game ? 40 : 72)}${DRAW}</span>
      <span class="cr-text"><b>${esc(group ? m.label : name)}</b><span>${group ? `${esc(name)} is calling the group` : 'Voice call'}</span></span>
      <span class="cr-acts"><button type="button" class="vc-btn end" data-vc="decline" title="Decline" aria-label="Decline">${svg(ICON.phone)}</button><button type="button" class="vc-btn go" data-vc="accept" title="Accept" aria-label="Accept">${svg(ICON.phone)}</button></span>`);
    card.setAttribute('aria-label', group ? `${name} is calling ${m.label}` : `${name} is calling you`);
  }

  // ---------- the call's message in the chat ----------
  function messageHTML(m, who, plain) {
    const c = m.call || {}, had = c.had || [], room = ssCurrentRoomKey(), d = chatOf(room);
    const live = !c.end && !!d && !!d.call && d.call.id === m.id && !d.call.end && crowd(room).length > 0;
    if (live) return `${who} started a call.${plain || (call && call.room === room) ? '' : ' <button type="button" class="vc-inline" data-call-join>Join</button>'}`;
    if (!c.end || c.lost) return `${who} started a call.`;
    if (had.length < 2) return m.uid === myUid ? `${who} started a call. Nobody answered.` : `You missed a call from ${who}.`;
    const min = Math.round((c.end - c.at) / 60000), some = n => `${n} minute${n === 1 ? '' : 's'}`;
    const long = min < 1 ? 'less than a minute' : min < 60 ? some(min) : `${Math.floor(min / 60)} hour${min < 120 ? '' : 's'}${min % 60 ? ` ${some(min % 60)}` : ''}`;
    return `${who} started a call that lasted ${long}.`;
  }
  const closedCalls = new Set();
  function paintMessages() {
    const room = ssCurrentRoomKey();
    if (!isTalk(room)) return;
    document.querySelectorAll('#messages .sys-msg.sys-call').forEach(el => {
      const m = (typeof lastRawMessages !== 'undefined' ? lastRawMessages : []).find(x => x.id === el.dataset.mid);
      if (m) put(el.querySelector('.sys-text'), systemTextHTML(m));
    });
    // a call nobody ended (a browser that crashed): once nobody is in it anymore, it's over
    const r = running(room);
    if (r && !closedCalls.has(r.id) && R.ready(room) && !crowd(room).length && !joining && R.clock() - r.at > 90000) { closedCalls.add(r.id); R.ask('leave', { room, last: true, lost: true }).catch(() => {}); }
  }

  // ---------- one person: volume, and what moderators can do ----------
  function openPop(el) {
    const u = el.dataset.u, room = el.dataset.room || ssCurrentRoomKey(), inIt = !!call && call.room === room;
    if (u === myUid) { openProfileModal(u); return; }
    const parts = room.split(':'), srv = parts[0] === 'ch' && currentServerId === parts[1] ? currentServerData : null, ch = srv && lastChannelsList.find(c => c.id === parts[2]);
    const m = { key: room, kind: parts[0], sid: srv ? parts[1] : null, cid: srv ? parts[2] : null }, p = crowd(room).find(x => x.u === u) || {};
    const can = k => !!srv && !!ch && hasChannelPerm(ch, srv, myUid, k) && canModerateMember(srv, u, profileCache[u]);
    const there = p.id, others = srv && can('moveMembers') ? lastChannelsList.filter(c => c.type === 'voice' && c.id !== parts[2]) : [];
    const phone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // (the volume can't be set there)
    const v = Math.round((set.vol[u] === undefined ? 1 : set.vol[u]) * 100);
    pop.innerHTML = `<div class="vc-pop-head">${faceOf(u, 32)}<b>${esc(nameOf(u, m))}</b></div>
      ${inIt && !phone ? `<label class="vc-pop-vol"><span>Volume</span><input type="range" min="0" max="100" value="${v}"></label>` : ''}
      ${inIt ? `<label class="vc-pop-row"><span>Mute for me</span><span class="toggle-switch"><input type="checkbox" data-do="hush"${set.hush[u] ? ' checked' : ''}><span class="toggle-slider"></span></span></label>` : ''}
      ${there && can('muteMembers') ? `<label class="vc-pop-row"><span>Server Mute</span><span class="toggle-switch"><input type="checkbox" data-do="mute"${p.sm ? ' checked' : ''}><span class="toggle-slider"></span></span></label>` : ''}
      ${there && can('deafenMembers') ? `<label class="vc-pop-row"><span>Server Deafen</span><span class="toggle-switch"><input type="checkbox" data-do="deafen"${p.sd ? ' checked' : ''}><span class="toggle-slider"></span></span></label>` : ''}
      ${there && others.length ? `<label class="vc-pop-row"><span>Move to</span><select data-do="move"><option value="">Select</option>${others.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="vc-pop-row" data-do="profile">Profile</button>
      ${there && can('moveMembers') ? '<button type="button" class="vc-pop-row danger" data-do="kick">Disconnect</button>' : ''}`;
    pop.classList.remove('hidden');
    const r = el.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1, W = innerWidth / z, H = innerHeight / z;
    if (isMobile()) pop.style.cssText = '';
    else pop.style.cssText = `left:${Math.max(8, Math.min(r.left / z, W - pop.offsetWidth - 8))}px;top:${Math.max(8, Math.min(r.bottom / z + 6, H - pop.offsetHeight - 8))}px;`;
    const range = pop.querySelector('input[type=range]');
    if (range) range.oninput = () => { set.vol[u] = range.value / 100; hearAgain(); keep(); };
    pop.querySelectorAll('[data-do]').forEach(b => {
      const what = b.dataset.do;
      if (b.tagName === 'BUTTON') b.onclick = () => { closePop(); if (what === 'profile') openProfileModal(u); else order(m, what, u); };
      else b.onchange = () => {
        if (what === 'hush') { if (b.checked) set.hush[u] = 1; else delete set.hush[u]; keep(); hearAgain(); }
        else if (what === 'move') { if (b.value) { order(m, 'move', u, b.value); closePop(); } }
        else order(m, (b.checked ? '' : 'un') + what, u);
      };
    });
  }
  const closePop = () => pop.classList.add('hidden');

  // ---------- Settings, Voice ----------
  let test = null;
  function stopTest() { if (!test) return; cancelAnimationFrame(test.raf); stopTracks(test.mic); test = null; }
  async function settings(box) {
    stopTest();
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []), sinks = typeof HTMLMediaElement.prototype.setSinkId === 'function';
    const pick = (kind, cur) => `<option value="">Default</option>${all.filter(d => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.label).map(d => `<option value="${esc(d.deviceId)}"${d.deviceId === cur ? ' selected' : ''}>${esc(d.label)}</option>`).join('')}`;
    const row = (id, title, desc, on) => `<div class="setting-row vs-row"><div class="setting-row-text"><div class="setting-row-title">${title}</div>${desc ? `<div class="setting-row-desc">${desc}</div>` : ''}</div><label class="toggle-switch"><input type="checkbox" data-vs="${id}"${on ? ' checked' : ''}><span class="toggle-slider"></span></label></div>`;
    box.innerHTML = `<div class="vs-two"><div class="field"><label for="vs-mic">Microphone</label><select id="vs-mic" class="fld-input">${pick('audioinput', set.mic)}</select></div>
      ${sinks ? `<div class="field"><label for="vs-speaker">Speaker</label><select id="vs-speaker" class="fld-input">${pick('audiooutput', set.speaker)}</select></div>` : ''}</div>
      <div class="vs-test"><button type="button" class="btn-accent-inline slim" id="vs-test">Test Microphone</button><div class="vs-meter" aria-hidden="true">${'<i></i>'.repeat(24)}</div></div>
      ${row('ptt', 'Push to Talk', 'Others hear you only while you hold a key. On a phone, the call has a button for it.', set.ptt)}
      <div class="setting-row vs-row${set.ptt ? '' : ' hidden'}" id="vs-key-row"><div class="setting-row-text"><div class="setting-row-title">Push to Talk key</div></div><button type="button" class="btn-secondary slim" id="vs-key">${esc(set.key.label)}</button></div>
      ${row('ns', 'Noise suppression', 'Removes background noise from your microphone.', set.ns)}${row('ec', 'Echo cancellation', 'Keeps others from hearing themselves through your speakers.', set.ec)}${row('agc', 'Automatic volume', 'Keeps your voice at the same loudness.', set.agc)}
      <p class="desc vs-note">In a call, Ctrl + Shift + M mutes you and Ctrl + Shift + D deafens you. Sound goes straight from person to person. Strict networks, such as some schools have, can block calls.</p>`;
    const again = async () => { if (call && call.line.me.sp) { const s = await openMic(); if (!s) return; if (!call) { stopTracks(s); return; } useMic(call, s); setTracks(); tellState(); } };
    $('vs-mic').onchange = e => { set.mic = e.target.value; keep(); again(); if (test) { stopTest(); $('vs-test').click(); } };
    if (sinks) $('vs-speaker').onchange = e => { set.speaker = e.target.value; keep(); if (call) for (const x of call.peers.values()) x.audio.setSinkId(set.speaker).catch(() => {}); };
    box.querySelectorAll('[data-vs]').forEach(i => { i.onchange = () => { set[i.dataset.vs] = i.checked; keep(); if (i.dataset.vs === 'ptt') { $('vs-key-row').classList.toggle('hidden', !i.checked); tellState(); } else again(); }; });
    $('vs-key').onclick = () => {
      const b = $('vs-key');
      b.textContent = 'Press a key';
      const done = e => {
        e.preventDefault(); e.stopPropagation();
        removeEventListener('keydown', done, true);
        if (e.code !== 'Escape') { set.key = { code: e.code, label: e.code.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2') }; keep(); }
        b.textContent = set.key.label;
        paint();
      };
      addEventListener('keydown', done, true);
    };
    $('vs-test').onclick = async () => {
      if (test) { stopTest(); $('vs-test').textContent = 'Test Microphone'; box.querySelectorAll('.vs-meter i').forEach(i => i.classList.remove('on')); return; }
      const mic = await openMic();
      if (!mic) return;
      const a = sound().createAnalyser(), bars = [...box.querySelectorAll('.vs-meter i')], me = test = { mic, raf: 0 };
      a.fftSize = 512;
      sound().createMediaStreamSource(mic).connect(a);
      $('vs-test').textContent = 'Stop Test';
      const ear = { a, buf: new Float32Array(512) };
      let shown = 0;
      const step = () => {
        if (test !== me) return;
        if (!box.isConnected || !box.offsetParent) { stopTest(); return; }
        shown = Math.max(Math.min(1, loudness(ear) * 7), shown * .92);
        bars.forEach((i, n) => i.classList.toggle('on', n < shown * bars.length));
        me.raf = requestAnimationFrame(step);
      };
      step();
      if (!all.some(d => d.label)) settingsNames(box, pick);
    };
  }
  async function settingsNames(box) {            // (devices have names only once the microphone is allowed)
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    for (const [id, kind, cur] of [['vs-mic', 'audioinput', set.mic], ['vs-speaker', 'audiooutput', set.speaker]]) {
      const s = $(id);
      if (s && box.contains(s)) s.innerHTML = `<option value="">Default</option>${all.filter(d => d.kind === kind && d.deviceId && d.deviceId !== 'default').map(d => `<option value="${esc(d.deviceId)}"${d.deviceId === cur ? ' selected' : ''}>${esc(d.label)}</option>`).join('')}`;
    }
  }

  // ---------- keys, and leaving the page ----------
  let pttTimer = 0;
  function setPtt(on) {
    clearTimeout(pttTimer);
    if (on) { if (!pttDown) { pttDown = true; applyMic(); } } else pttTimer = setTimeout(() => { pttDown = false; applyMic(); }, 200);   // (the end of a word)
  }
  addEventListener('keydown', e => {
    if (!call) return;
    if (e.ctrlKey && e.shiftKey && !e.altKey && (e.code === 'KeyM' || e.code === 'KeyD')) { e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyM') toggleMute(); else toggleDeaf(); } return; }
    if (e.code !== set.key.code || !pttOn()) return;
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
    if (!typing || !/^(Key|Digit|Space|Back|Minus|Equal|Bracket|Semi|Quote|Comma|Period|Slash)/.test(e.code)) setPtt(true);
  }, true);
  addEventListener('keyup', e => { if (call && e.code === set.key.code) setPtt(false); }, true);
  addEventListener('blur', () => { if (pttDown && !$('vc-hold')) setPtt(false); });
  document.addEventListener('visibilitychange', () => { stayAwake(); if (document.visibilityState === 'visible' && call) syncPeers(); });
  document.addEventListener('pointerdown', e => { if (!pop.classList.contains('hidden') && !pop.contains(e.target)) closePop(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  addEventListener('pagehide', () => {
    const c = call;
    if (!c) return;
    if (lastOne(c)) navigator.sendBeacon(`${ADMIN_API}/voice`, JSON.stringify({ token: lastIdToken, action: 'leave', room: c.room, last: true }));
    leave({ quiet: true });
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-call-join]')) join(ssCurrentRoomMeta()); });
  for (const ev of ['touchend', 'click']) document.addEventListener(ev, () => { if (call) for (const x of call.peers.values()) if (x.audio.srcObject && x.audio.paused) startSound(x); }, true);
  R.onChange(() => { syncPeers(); checkRing(); paint(); });
  return {
    join, leave, paint, messageHTML, settings, crowd, toggleMute,
    chats: () => { stillThere(); checkRing(); paint(); },    // DMs and groups changed
    busy: () => !!(call || joining),
    room: () => (call ? call.room : null),
    reset: () => { if (joining) joining.off = true; leave({ quiet: true }); ring = null; clearTimeout(ringTimer); clearInterval(tone); closePop(); stopTest(); paintRing(); paint(); },
    icon: ICON, svg,
  };
})() : null;
