// Slapfall: everyone in the game at the same time, on Firebase's Realtime Database (the section "slapfall" of
// database.rules.json).
//   roster/{name}   name, glove, slaps, m (the place), look, emote, fx (slap effect), ghost, out (until when OVERKILL is
//                   out), ice (until when they are frozen), room (whose BOT MODE they are in), nap (their window is
//                   hidden), s (which window of yours it is), t. Only written when something changes. b0 to b17: their bots,
//                   each one as "glove|place|ghost|out until|frozen until" (botWord).
//   pos/{name}      m, x, y, z, r, a (0 stands, 1 runs, 2 in the air, 3 tumbling, 4 knocked down), hp, t. Ten times a
//                   second, and only while someone else is in the same place. b0 to b17: the bots', "m,x,y,z,r,a,hp".
//   hits/{victim}   a slap: the one who was hit checks it, throws themselves, and answers in ok/{slapper}.
//   fx              what others should see: swings, slaps, dashes. Each one deletes itself after 4 seconds.
//   palms/{i}       when a coconut was picked and by whom.       tour/in, tour/out: who joined which tournament, who is out.
// Everything of yours goes away when you leave or disconnect.
// While you're the only one in Slapfall it all stays in your own game: your entry in the roster (so that others can find
// you) is written when you come in, and again, with everything that has changed, as soon as somebody else is there. The
// same for bots in BOT MODE while nobody else is in there.
import { placeOf } from './rules.js';

export const botWord = b => [b.glove, b.m, b.ghost ? 1 : '', b.out || '', b.ice || ''].join('|');
// the bots in somebody's roster entry
export const botsOf = d => Object.keys(d).filter(k => /^b\d\d?$/.test(k) && typeof d[k] === 'string').map(k => { const [glove, m, ghost, out, ice] = d[k].split('|'); return { i: +k.slice(1), glove, m, room: d.room, ghost: ghost === '1', out: +out || 0, ice: +ice || 0 }; });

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
  let kept = false; const picked = {}, fresh = new Set();   // kept: something of yours has changed that nobody was told
  const alone = () => !Object.keys(roster).some(k => k !== uid);
  const now = () => Date.now() + offset, quiet = p => p.catch(() => {});
  const listen = (r, ev, fn) => { r.on(ev, fn, () => {}); offs.push(() => r.off(ev, fn)); };

  // positions are only sent and read while someone else is in your place (or their bot is there, or someone where yours is)
  let people = new Set();   // the places the others are in
  const company = () => { const at = placeOf(info), theirs = Object.keys(roster).filter(k => k !== uid).map(k => roster[k]); people = new Set(theirs.map(placeOf)); return people.has(at) || theirs.some(v => botsOf(v).some(b => placeOf(b) === at)) || botsOf(info).some(b => people.has(placeOf(b))); };
  function stream() {
    if (closed || company() === !!posOff) return;
    if (posOff) { posOff(); posOff = null; quiet(mine.pos.remove()); return; }
    const r = ref('pos'), add = s => { if (s.key !== uid) on.pos(s.key, s.val()); }, gone = s => { if (s.key !== uid) on.posGone(s.key); };
    r.on('child_added', add); r.on('child_changed', add); r.on('child_removed', gone); lastKey = '';
    posOff = () => { r.off('child_added', add); r.off('child_changed', add); r.off('child_removed', gone); };
  }
  function tell() { kept = false; return mine.roster.set({ ...info, s: sid, t: firebase.database.ServerValue.TIMESTAMP }); }
  function here() {   // (again after the connection was lost: the database has removed everything of ours by then)
    for (const r of Object.values(mine)) quiet(r.onDisconnect().remove());
    tell().catch(e => { if (on.denied) on.denied(e); });
    if (tin) quiet(mine.in.set(tin)); if (tout) quiet(mine.out.set(tout));
    lastKey = '';
  }
  return {
    roster, tour, now, get alone() { return alone(); }, fresh: k => fresh.has(k) || Object.keys(roster).length > 2, get streaming() { return !!posOff; }, get count() { return Object.keys(roster).length; },
    join(data) {
      info = { ...data }; for (const k of ['hits', 'ok', 'in', 'out']) quiet(mine[k].remove());   // (left over from last time)
      listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { offset = s.val() || 0; });
      listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val() && !closed) here(); });
      const rr = ref('roster'); let settled = false;   // (who was here before you is added quietly)
      listen(rr, 'child_added', s => { const first = s.key !== uid && alone() && (settled || kept); if (first) { quiet(tell()); for (const i in picked) { quiet(ref('palms/' + i).set(picked[i])); delete picked[i]; } } roster[s.key] = named(s.key, s.val()); if (s.key !== uid) on.joined(s.key, roster[s.key], !settled); stream(); });
      rr.once('value').then(() => { settled = true; }, () => { settled = true; });
      listen(rr, 'child_changed', s => {
        const v = roster[s.key] = named(s.key, s.val());
        if (s.key !== uid) { fresh.add(s.key); on.changed(s.key, v); } else if (v.s && v.s !== sid && on.elsewhere) on.elsewhere();
        stream();
      });
      listen(rr, 'child_removed', s => { delete roster[s.key]; fresh.delete(s.key); if (s.key !== uid) on.left(s.key); stream(); });
      listen(mine.hits, 'child_added', s => { const h = s.val(); quiet(s.ref.remove()); if (h && Math.abs(now() - (h.t || 0)) < 5000) on.hit(h); });
      listen(mine.ok, 'child_added', s => { const h = s.val(); quiet(s.ref.remove()); if (h && Math.abs(now() - (h.t || 0)) < 8000) on.ok(h); });
      const fx = ref('fx');   // (keys go up with time: only what is made from now on)
      listen(fx.orderByKey().startAt(fx.push().key), 'child_added', s => { const f = s.val(); if (f && f.uid !== uid && Math.abs(now() - (f.t || 0)) < 4000) on.fx(f); });
      const palm = s => on.palm(+s.key, s.val() || {});
      listen(ref('palms'), 'child_added', palm); listen(ref('palms'), 'child_changed', palm);
      for (const k of ['in', 'out']) listen(ref('tour/' + k), 'value', s => { tour[k] = s.val() || {}; });
    },
    update(part) { if (!info) return; Object.assign(info, part); if (alone()) kept = true; else quiet(mine.roster.update(part)); if (part.m || Object.keys(part).some(k => /^b\d/.test(k))) { lastKey = ''; stream(); } },
    with: d => people.has(placeOf(d)),   // (is somebody else there?)
    // soon: don't wait for the next tenth of a second (you were just thrown). p: null while only your bots are to be seen.
    // Many bots at once go a little less often.
    sendPos(p, soon, bots = []) {
      if (!posOff) return; const n = Date.now(), wait = n - last, seen = bots.filter(b => people.has(placeOf(b))); if (wait < (soon ? 30 : seen.length > 3 ? 130 : 95)) return; const f = q => +q.toFixed(2);
      const v = p ? { m: info.m, x: f(p.x), y: f(p.y), z: f(p.z), r: f(p.r), a: p.a, hp: p.hp } : { m: '-', x: 0, y: 0, z: 0, r: 0, a: 0, hp: 0 }; for (const b of seen) v['b' + b.i] = [b.m, f(b.x), f(b.y), f(b.z), f(b.r), b.a, b.hp].join(); const key = Object.values(v).join(); if (key === lastKey && wait < 3000) return;
      last = n; lastKey = key; v.t = Math.round(now()); quiet(mine.pos.set(v));
    },
    hidePos() { lastKey = ''; quiet(mine.pos.remove()); },
    hit(to, h) { quiet(ref('hits/' + to).push({ ...h, from: uid, t: Math.round(now()) })); },
    ok(to) { quiet(ref('ok/' + to).push({ by: uid, t: Math.round(now()) })); },
    fx(f, d = info) { if (!people.has(placeOf(d))) return; const r = ref('fx').push(); quiet(r.set({ ...f, uid, m: d.m, ...(d.m === 'bots' ? { room: d.room } : {}), t: Math.round(now()) })); setTimeout(() => quiet(r.remove()), 4000); },
    palm(i, golden) { const v = { by: uid, t: Math.round(now()), golden: !!golden }; if (alone()) picked[i] = v; else quiet(ref('palms/' + i).set(v)); },
    tourIn(slot) { tin = slot || 0; if (slot) tout = 0; quiet(slot ? mine.in.set(slot) : mine.in.remove()); if (slot) quiet(mine.out.remove()); },
    tourOut(slot) { tout = slot || 0; quiet(slot ? mine.out.set(slot) : mine.out.remove()); },
    leave(silent) {   // silent: another window of yours has taken over, so what is there now is its
      closed = true; offs.forEach(f => f()); offs.length = 0; if (posOff) posOff(); posOff = null;
      for (const r of Object.values(mine)) { quiet(r.onDisconnect().cancel()); if (!silent) quiet(r.remove()); }
    },
  };
}
