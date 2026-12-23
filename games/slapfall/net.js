// Slapfall: everyone in the game at the same time, on Firebase's Realtime Database (the section "slapfall" of
// database.rules.json).
//   roster/{name}   name, glove, slaps, m (the place), look, emote, fx (slap effect), ghost, out (until when OVERKILL is
//                   out), s (which window of yours it is), t. Only written when something changes. The Owner's bot has
//                   bot (its glove), bm, bg and bo there: its place, ghost and out.
//   pos/{name}      m, x, y, z, r, a (0 stands, 1 runs, 2 in the air, 3 tumbling, 4 knocked down), hp, t. Ten times a
//                   second, and only while someone else is in the same place. bm, bx, by, bz, br, ba, bh: the bot's.
//   hits/{victim}   a slap: the one who was hit checks it, throws themselves, and answers in ok/{slapper}.
//   fx              what others should see: swings, slaps, dashes. Each one deletes itself after 4 seconds.
//   palms/{i}       when a coconut was picked and by whom.       tour/in, tour/out: who joined which tournament, who is out.
// Everything of yours goes away when you leave or disconnect.
export function createNet(rtdb, firebase, uid, on) {
  const ref = p => rtdb.ref('slapfall/' + p), offs = [], roster = {}, tour = { in: {}, out: {} };
  // Their name is the one on their account (on.nameOf), not what their game says: anybody can send any name.
  const names = new Map();
  function named(k, v) {
    if (!v || k === uid || !on.nameOf) return v;
    if (names.has(k)) v.name = names.get(k);
    else { v.name = k; on.nameOf(k).then(n => { if (!n) return; names.set(k, n); if (roster[k]) roster[k].name = n; }).catch(() => {}); }
    return v;
  }
  const mine = { roster: ref('roster/' + uid), pos: ref('pos/' + uid), hits: ref('hits/' + uid), ok: ref('ok/' + uid), in: ref('tour/in/' + uid), out: ref('tour/out/' + uid) };
  const sid = Math.random().toString(36).slice(2, 10);
  let info = null, posOff = null, last = 0, lastKey = '', offset = 0, closed = false, tin = 0, tout = 0;   // tin, tout: the tournament you joined, and the one you're out of
  const now = () => Date.now() + offset, quiet = p => p.catch(() => {});
  const listen = (r, ev, fn) => { r.on(ev, fn, () => {}); offs.push(() => r.off(ev, fn)); };

  // positions are only sent and read while someone else is in your place (or a bot is there, or someone where yours is)
  const company = () => Object.keys(roster).some(k => { const v = roster[k]; return k !== uid && (v.m === info.m || (info.bm && v.m === info.bm) || (v.bm && v.bm === info.m)); });
  function stream() {
    if (closed || company() === !!posOff) return;
    if (posOff) { posOff(); posOff = null; quiet(mine.pos.remove()); return; }
    const r = ref('pos'), add = s => { if (s.key !== uid) on.pos(s.key, s.val()); }, gone = s => { if (s.key !== uid) on.posGone(s.key); };
    r.on('child_added', add); r.on('child_changed', add); r.on('child_removed', gone); lastKey = '';
    posOff = () => { r.off('child_added', add); r.off('child_changed', add); r.off('child_removed', gone); };
  }
  function here() {   // (again after the connection was lost: the database has removed everything of ours by then)
    for (const r of Object.values(mine)) r.onDisconnect().remove();
    mine.roster.set({ ...info, s: sid, t: firebase.database.ServerValue.TIMESTAMP }).catch(e => { if (on.denied) on.denied(e); });
    if (tin) quiet(mine.in.set(tin)); if (tout) quiet(mine.out.set(tout));
    lastKey = '';
  }
  return {
    roster, tour, now, get streaming() { return !!posOff; }, get count() { return Object.keys(roster).length; },
    join(data) {
      info = { ...data }; for (const k of ['hits', 'ok', 'in', 'out']) quiet(mine[k].remove());   // (left over from last time)
      listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { offset = s.val() || 0; });
      listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val() && !closed) here(); });
      const rr = ref('roster'); let settled = false;   // (who was here before you is added quietly)
      listen(rr, 'child_added', s => { roster[s.key] = named(s.key, s.val()); if (s.key !== uid) on.joined(s.key, roster[s.key], !settled); stream(); });
      rr.once('value').then(() => { settled = true; }, () => { settled = true; });
      listen(rr, 'child_changed', s => {
        const v = roster[s.key] = named(s.key, s.val());
        if (s.key !== uid) on.changed(s.key, v); else if (v.s && v.s !== sid && on.elsewhere) on.elsewhere();
        stream();
      });
      listen(rr, 'child_removed', s => { delete roster[s.key]; if (s.key !== uid) on.left(s.key); stream(); });
      listen(mine.hits, 'child_added', s => { const h = s.val(); quiet(s.ref.remove()); if (h && Math.abs(now() - (h.t || 0)) < 5000) on.hit(h); });
      listen(mine.ok, 'child_added', s => { const h = s.val(); quiet(s.ref.remove()); if (h && Math.abs(now() - (h.t || 0)) < 8000) on.ok(h); });
      const fx = ref('fx');   // (keys go up with time: only what is made from now on)
      listen(fx.orderByKey().startAt(fx.push().key), 'child_added', s => { const f = s.val(); if (f && f.uid !== uid && Math.abs(now() - (f.t || 0)) < 4000) on.fx(f); });
      const palm = s => on.palm(+s.key, s.val() || {});
      listen(ref('palms'), 'child_added', palm); listen(ref('palms'), 'child_changed', palm);
      for (const k of ['in', 'out']) listen(ref('tour/' + k), 'value', s => { tour[k] = s.val() || {}; });
    },
    update(part) { if (!info) return; Object.assign(info, part); quiet(mine.roster.update(part)); if (part.m || 'bm' in part) { lastKey = ''; stream(); } },
    // soon: don't wait for the next tenth of a second (you were just thrown). p: null while only your bot is to be seen
    sendPos(p, soon, bot) {
      if (!posOff) return; const n = Date.now(), wait = n - last; if (wait < (soon ? 30 : 95)) return; const f = q => +q.toFixed(2);
      const v = p ? { m: info.m, x: f(p.x), y: f(p.y), z: f(p.z), r: f(p.r), a: p.a, hp: p.hp } : { m: '-', x: 0, y: 0, z: 0, r: 0, a: 0, hp: 0 }; if (bot) Object.assign(v, { bm: bot.m, bx: f(bot.x), by: f(bot.y), bz: f(bot.z), br: f(bot.r), ba: bot.a, bh: bot.hp }); const key = Object.values(v).join(); if (key === lastKey && wait < 3000) return;
      last = n; lastKey = key; v.t = Math.round(now()); quiet(mine.pos.set(v));
    },
    hidePos() { lastKey = ''; quiet(mine.pos.remove()); },
    hit(to, h) { quiet(ref('hits/' + to).push({ ...h, from: uid, t: Math.round(now()) })); },
    ok(to) { quiet(ref('ok/' + to).push({ by: uid, t: Math.round(now()) })); },
    fx(f, m = info.m) { if (!company()) return; const r = ref('fx').push(); quiet(r.set({ ...f, uid, m, t: Math.round(now()) })); setTimeout(() => quiet(r.remove()), 4000); },
    palm(i, golden) { quiet(ref('palms/' + i).set({ by: uid, t: Math.round(now()), golden: !!golden })); },
    tourIn(slot) { tin = slot || 0; if (slot) tout = 0; quiet(slot ? mine.in.set(slot) : mine.in.remove()); if (slot) quiet(mine.out.remove()); },
    tourOut(slot) { tout = slot || 0; quiet(slot ? mine.out.set(slot) : mine.out.remove()); },
    leave(silent) {   // silent: another window of yours has taken over, so what is there now is its
      closed = true; offs.forEach(f => f()); offs.length = 0; if (posOff) posOff(); posOff = null;
      for (const r of Object.values(mine)) { quiet(r.onDisconnect().cancel()); if (!silent) quiet(r.remove()); }
    },
  };
}
