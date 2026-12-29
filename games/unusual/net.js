// Unusual Events: the others, over Firebase's Realtime Database (the section "unusual" of database.rules.json).
//   roster/{name}   name, m ('lobby' or 'lift'), look, emote, s (which window of yours it is), t. Written when it changes.
//   pos/{name}      m, x, y, z, r, a (0 stands, 1 runs, 2 in the air, 4 down), hp, t. Ten times a second, and only while
//                   somebody else is in the same place.
//   chat            games/ocrng/chat.js
// What happens on a floor is never sent: it comes from the clock, so everyone sees the same. While you're the only one in
// the game nothing of yours is sent either, apart from the one entry that lets others find you.
// (at: the section of the database. The Main Hall uses the same code with its own, "hall")
export function createNet(rtdb, firebase, uid, on, at = 'unusual') {
  const ref = p => rtdb.ref(at + '/' + p), offs = [], roster = {}, names = new Map(), sid = Math.random().toString(36).slice(2, 10);
  const mine = { roster: ref('roster/' + uid), pos: ref('pos/' + uid) }; let info = null, posOff = null, last = 0, lastKey = '', offset = 0, closed = false, kept = false;
  const now = () => Date.now() + offset, quiet = p => p.catch(() => {}), listen = (r, ev, fn) => { r.on(ev, fn, () => {}); offs.push(() => r.off(ev, fn)); };
  const others = () => Object.keys(roster).filter(k => k !== uid), alone = () => !others().length;
  function named(k, v) {   // (their name is the one on their account: a game can send any)
    if (!v || k === uid || !on.nameOf) return v; if (names.has(k)) v.name = names.get(k); else { v.name = k; on.nameOf(k).then(n => { if (!n) return; names.set(k, n); if (roster[k]) { roster[k].name = n; on.changed(k, roster[k]); } }).catch(() => {}); } return v;
  }
  function stream() {
    const near = !closed && info && others().some(k => roster[k].m === info.m); if (near === !!posOff) return; if (posOff) { posOff(); posOff = null; quiet(mine.pos.remove()); return; }
    const r = ref('pos'), add = s => { if (s.key !== uid) on.pos(s.key, s.val()); }, gone = s => { if (s.key !== uid) on.posGone(s.key); }; r.on('child_added', add); r.on('child_changed', add); r.on('child_removed', gone); lastKey = '';
    posOff = () => { r.off('child_added', add); r.off('child_changed', add); r.off('child_removed', gone); };
  }
  const tell = () => { kept = false; return mine.roster.set({ ...info, s: sid, t: firebase.database.ServerValue.TIMESTAMP }); };
  function here() { for (const r of Object.values(mine)) quiet(r.onDisconnect().remove()); tell().catch(e => { if (on.denied) on.denied(e); }); lastKey = ''; }
  return {
    roster, now, get alone() { return alone(); }, get count() { return Math.max(1, Object.keys(roster).length); },
    clock() { listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { offset = s.val() || 0; }); },
    join(data) {
      info = { ...data }; listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val() && !closed) here(); }); const rr = ref('roster');
      listen(rr, 'child_added', s => { const first = s.key !== uid && alone() && kept; roster[s.key] = named(s.key, s.val()); if (first) quiet(tell()); if (s.key !== uid) on.joined(s.key, roster[s.key]); stream(); });
      listen(rr, 'child_changed', s => { const v = roster[s.key] = named(s.key, s.val()); if (s.key !== uid) on.changed(s.key, v); else if (v.s && v.s !== sid && on.elsewhere) on.elsewhere(); stream(); });
      listen(rr, 'child_removed', s => { delete roster[s.key]; if (s.key !== uid) on.left(s.key); stream(); });
    },
    update(part) { if (!info) return; Object.assign(info, part); if (alone()) kept = true; else quiet(mine.roster.update(part)); if (part.m) { lastKey = ''; stream(); } },
    sendPos(p, soon) {
      if (!posOff) return; const n = Date.now(); if (n - last < (soon ? 30 : 95)) return; const f = q => +q.toFixed(2), v = { m: info.m, x: f(p.x), y: f(p.y), z: f(p.z), r: f(p.r), a: p.a, hp: Math.round(p.hp) }, key = Object.values(v).join(); if (key === lastKey && n - last < 5000) return;
      last = n; lastKey = key; v.t = Math.round(now()); quiet(mine.pos.set(v));
    },
    skip(ms) { offset += ms; },   // (for test scripts: another time of the clock)
    leave(silent) { closed = true; offs.forEach(f => f()); offs.length = 0; if (posOff) posOff(); posOff = null; for (const r of Object.values(mine)) { if (!info) continue; quiet(r.onDisconnect().cancel()); if (!silent) quiet(r.remove()); } },   // (without info this window never joined: the entry is another one's)
  };
}
