// The monthly games: playing together, up to 5 people in one room. A room belongs to whoever opened it (the host) and has their
// name. Their browser runs the world, the others get what it looks like and say what they do. Realtime Database, section "monthly":
//   open/{host}                 g (which game), name, n (how many), t, all (everybody may join, not only friends)
//   rooms/{host}/info           g, name, t. Gone when the host leaves, and then the room is over
//   rooms/{host}/ok/{name}      the host's friends: with everybody let in nobody has to be in this list, otherwise only they can see the room
//   rooms/{host}/roster/{name}  who is in it: name, look, s (which window), t, d (what the game says about them)
//   rooms/{host}/pos/{name}     one line of text, eight times a second, only while somebody else is in the room
//   rooms/{host}/st/{key}       the world, written by the host only
//   rooms/{host}/ev/{name}/{i}  what somebody did: t|n|to|type|json, 24 places in turn
//   rooms/{host}/chat           games/ocrng/chat.js
export const MOST = 6;
// on.over(why): the room is over for you. 'host': its host closed it. 'out': the host took you out. 'lost': the connection was gone for a moment, and
// Firebase takes everybody out who is away. 'elsewhere': the same account has taken your place on another page, and what stands there now is theirs
const LATE = 120000;   // (the server notices a lost connection up to this much later)
export function createRoom(rtdb, firebase, uid, game, on) {
  const root = rtdb.ref('monthly'), stamp = firebase.database.ServerValue.TIMESTAMP, quiet = p => p.catch(() => {}), sid = Math.random().toString(36).slice(2, 10);
  const clock = []; let offs = [], evs = new Map(), host = null, at = null, info = null, offset = 0, joined = 0, last = 0, lastKey = '', evN = 0, names = new Map(), pub = null, let1 = new Set(), moved = false, cut = -1e12, turn = 0, opening = false, missing = 0, linked = false; const roster = {}, kept = {};   // (moved: see 'elsewhere'. turn: goes up with every start and every leaving, so that whatever is still on its way stops)
  const now = () => Date.now() + offset, listen = (r, ev, fn, list = offs, end = () => {}) => { r.on(ev, fn, end); list.push(() => r.off(ev, fn)); };
  listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { offset = s.val() || 0; }, clock); listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val()) linked = true; else if (linked) { linked = false; cut = Date.now(); } }, clock);
  const same = n => { if (n !== turn) throw Object.assign(new Error('That did not work. Try again.'), { left: true }); }, offline = () => Date.now() - cut < LATE;
  function named(k, v) { if (!v || k === uid || !on.nameOf) return v; if (names.has(k)) v.name = names.get(k); else { v.name = k; on.nameOf(k).then(n => { if (!n) return; names.set(k, n); if (roster[k]) { roster[k].name = n; on.changed(k, roster[k]); } }).catch(() => {}); } return v; }
  const alone = () => !Object.keys(roster).some(k => k !== uid);
  function hear(k) {
    if (evs.has(k) || k === uid) return; const list = [], r = at.child('ev/' + k), got = s => { const v = String(s.val() || ''), p = v.split('|'); if (p.length < 5 || !(+p[0] > joined - 400) || (p[2] && p[2] !== uid)) return; let d = null; try { d = JSON.parse(p.slice(4).join('|')); } catch (e) { return; } on.event(k, p[3], d); };
    listen(r, 'child_added', got, list); listen(r, 'child_changed', got, list); evs.set(k, list);
  }
  // you aren't in your own room anymore. Did another page of this account take it (then that one is in it in a moment), or was it only the connection?
  function gone1() { if (host !== uid) { on.over(offline() ? 'lost' : 'out'); return; } clearTimeout(missing); missing = setTimeout(() => { missing = 0; if (host === uid) on.over('lost'); }, 4000); }
  const watch = () => { for (const k of ['roster', 'pos', 'ev']) quiet(at.child(`${k}/${uid}`).onDisconnect().remove()); }, own = v => { if (v && v.s && v.s !== sid) { moved = true; clearTimeout(missing); missing = 0; on.over('elsewhere'); } };
  async function enter(id, data, n) {
    host = id; opening = false; moved = false; at = root.child('rooms/' + id); info = { ...data, s: sid, t: stamp }; joined = now(); watch(); await at.child('roster/' + uid).set(info); same(n);
    const rr = at.child('roster'); listen(rr, 'child_added', s => { const mine = s.key === uid; roster[s.key] = named(s.key, s.val()); if (mine) { if (s.val().s !== sid) { own(s.val()); return; } if (missing) { clearTimeout(missing); missing = 0; R.forget(); watch(); if (host === uid) { quiet(at.onDisconnect().remove()); quiet(root.child('open/' + uid).onDisconnect().remove()); } } } else { hear(s.key); on.joined(s.key, roster[s.key]); lastKey = ''; } count(); }); listen(rr, 'child_changed', s => { const v = roster[s.key] = named(s.key, s.val()); if (s.key !== uid) on.changed(s.key, v); else own(v); });
    listen(rr, 'child_removed', s => { if (s.key === uid) { if (host && !moved) gone1(); return; } delete roster[s.key]; for (const f of evs.get(s.key) || []) f(); evs.delete(s.key); on.left(s.key); count(); });
    const pp = at.child('pos'), p = s => { if (s.key !== uid) on.pos(s.key, String(s.val() || '')); }; listen(pp, 'child_added', p); listen(pp, 'child_changed', p);
    if (host !== uid) { const st = at.child('st'), g = s => { try { on.state(s.key, JSON.parse(s.val())); } catch (e) {} }; listen(st, 'child_added', g); listen(st, 'child_changed', g); const over = () => { if (host === id) on.over('host'); }; listen(at.child('info'), 'value', s => { if (!s.val()) over(); }, offs, over); }   // (gone, or not to be seen anymore)
  }
  const count = () => { if (host === uid && pub) quiet(root.child('open/' + uid).update({ n: Object.keys(roster).length })); };
  const R = {
    roster, now, get on() { return !!host; }, get opening() { return opening; }, get host() { return host; }, get isHost() { return !host || host === uid; }, get alone() { return alone(); }, get size() { return Math.max(1, Object.keys(roster).length); }, chatPath: () => `monthly/rooms/${host}/chat`,
    // name: the host's name on their account. all: everybody may join, not only friends
    // ok: the host's friends (rules older than 503 don't know that list: the game opens all the same)
    // again: it was open already and is opened once more after a lost connection, but not if another page has it by now
    async open(data, { name, all, ok = [], again = false }) {
      const n = ++turn, r = root.child('rooms/' + uid), o = root.child('open/' + uid), lobby = /-lobby$/.test(game), taken = t => Object.assign(new Error(t), { said: true, taken: true });
      // (the lobby's room and the game's lie in the same place. Somebody who is in a lobby on one page doesn't close their camp on the other)
      if (lobby || again) { const [i, s] = (await Promise.all([r.child('info').once('value'), r.child(`roster/${uid}/s`).once('value')])).map(x => x.val()); same(n); if (lobby ? i && i.g !== game : s ? s !== sid : !!i) throw taken('This account has a game open somewhere else.'); }
      opening = true; try { await r.remove(); same(n); quiet(r.onDisconnect().remove()); quiet(o.onDisconnect().remove()); await r.child('info').set({ g: game, name, t: stamp }); same(n); let1 = new Set(ok.filter(k => k && !/[.#$/[\]]/.test(k)).slice(0, 1000)); if (let1.size) await r.child('ok').set(Object.fromEntries([...let1].map(k => [k, true]))).catch(() => {}); same(n); pub = { all: !!all }; await o.set({ g: game, name, n: 1, t: stamp, all: !!all }); same(n); await enter(uid, data, n); } catch (e) { if (n === turn) R.leave(true); throw e; }
    },
    // somebody became a friend while the game is open (only what changed is written)
    allow(list) { if (host !== uid || !pub || pub.all) return; const now1 = new Set(list.filter(k => k && !/[.#$/[\]]/.test(k)).slice(0, 1000)), up = {}; for (const k of now1) if (!let1.has(k)) up[k] = true; for (const k of let1) if (!now1.has(k)) up[k] = null; let1 = now1; if (Object.keys(up).length) quiet(root.child(`rooms/${uid}/ok`).update(up)); },
    async join(id, data) {
      const n = ++turn, [i, r] = await Promise.all([root.child(`rooms/${id}/info`).once('value'), root.child(`rooms/${id}/roster`).once('value')]).catch(async e => { if (!/denied/i.test(`${e && e.code} ${e && e.message}`)) throw e; const o = (await root.child('open/' + id).once('value').catch(() => null) || { val() {} }).val(); throw Object.assign(new Error(o && o.g === game ? 'Only friends can join this game.' : 'This game is over.'), { said: true }); }), v = i.val(); same(n); if (!v || v.g !== game) throw Object.assign(new Error('This game is over.'), { said: true }); if (Object.keys(r.val() || {}).filter(k => k !== uid).length >= MOST) throw Object.assign(new Error(`This game is full. ${MOST} people can play together.`), { said: true }); await enter(id, data, n);
    },
    // the rooms one can see: { host, name, n, all, t }
    list: async () => { const v = (await root.child('open').once('value')).val() || {}; return Object.entries(v).filter(([k, q]) => q && q.g === game && k !== uid && now() - q.t < 16 * 3600000).map(([k, q]) => ({ host: k, name: q.name, n: q.n || 1, all: !!q.all, t: q.t })); },
    // whose room somebody is in: their own, or one they are a guest in (only rooms you may look into)
    async find(id) { const l = await R.list(); if (l.some(r => r.host === id)) return id; const in1 = await Promise.all(l.slice(0, 40).map(r => root.child(`rooms/${r.host}/roster/${id}`).once('value').then(s => (s.exists() ? r.host : null), () => null))); return in1.find(Boolean) || null; },
    all(v) { if (pub) { pub.all = v; quiet(root.child('open/' + uid).update({ all: v })); } }, get isAll() { return !!(pub && pub.all); },
    update(part) { if (!host) return; Object.assign(info, part); if (!missing && !moved) quiet(at.child('roster/' + uid).update(part)); },
    pos(text) { if (!host || alone()) return; const n = Date.now(); if (n - last < 120 || (text === lastKey && n - last < 5000)) return; last = n; lastKey = text; quiet(at.child('pos/' + uid).set(`${Math.round(now())},${text}`)); },
    // the host's: the world. Written again only when it has changed
    state(key, v) { if (!host || host !== uid || alone()) return; const s = JSON.stringify(v); if (kept[key] === s) return; kept[key] = s; quiet(at.child('st/' + key).set(s)); }, forget() { for (const k in kept) delete kept[k]; },
    // to: one person, or nobody in particular (everybody)
    send(type, data, to = '') { if (!host || alone()) return; evN++; quiet(at.child(`ev/${uid}/${evN % 24}`).set(`${Math.round(now())}|${evN}|${to}|${type}|${JSON.stringify(data ?? null)}`)); },
    kick(name) { if (host === uid) quiet(at.child('roster/' + name).remove()); },
    // (the game is closed: nothing listens anymore)
    end() { R.leave(); for (const f of clock) f(); clock.length = 0; },
    // (also while it's only just being opened: then nothing of it stays. keep: nothing is taken away, somebody else or the next open() sees to it)
    leave(keep) {
      turn++; if (!host && !opening) return; const was = host || uid, r = root.child('rooms/' + was); if (moved) keep = true; host = null; opening = false; clearTimeout(missing); missing = 0; for (const f of offs) f(); offs = []; for (const l of evs.values()) for (const f of l) f(); evs = new Map(); for (const k in roster) delete roster[k]; R.forget(); lastKey = ''; info = null; at = null;
      if (was === uid) { const o = root.child('open/' + uid); pub = null; quiet(o.onDisconnect().cancel()); quiet(r.onDisconnect().cancel()); if (!keep) { quiet(o.remove()); quiet(r.remove()); } } else for (const k of ['roster', 'pos', 'ev']) { quiet(r.child(`${k}/${uid}`).onDisconnect().cancel()); if (!keep) quiet(r.child(`${k}/${uid}`).remove()); }
    },
  };
  return R;
}
