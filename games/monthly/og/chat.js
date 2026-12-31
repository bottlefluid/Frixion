// The chat of OG Frixion: real people, in the Realtime Database under monthly/og/{room} (database.rules.json, section monthly).
//   chat/{channel}/{id}         u: who (their own name only), v: their version, t: when, x: text, and optional k: kind, r: the message it
//                               answers, d: data (a poll, a sticker), e: edited. Everybody may delete what is older than 7 days
//   like/{channel}/{id}/{emoji}/{name}, vote/{channel}/{id}/{name}, here/{name}: who is in, last/{name}: when somebody last wrote and which message it was (one a second)
//   fx: the Owner's effects, for everybody
export function createChat({ rtdb, firebase, room, name, on }) {
  const root = rtdb.ref('monthly/og/' + room), stamp = firebase.database.ServerValue.TIMESTAMP, still = p => Promise.resolve(p).catch(() => {}); let off = 0, open = null, gone = false, tail = 0; const subs = [];
  const listen = (r, ev, f, list = subs) => { r.on(ev, f, () => on.lost && on.lost()); list.push(() => r.off(ev, f)); };
  listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { off = s.val() || 0; }); const now = () => Date.now() + off;
  const mine = root.child('here/' + name); let last = null;
  listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val() && !gone) { still(mine.onDisconnect().remove()); if (last) still(mine.set({ ...last, t: stamp })); } on.line && on.line(!!s.val()); });
  { const h = root.child('here'), all = new Map(), put = s => { all.set(s.key, s.val()); on.here(all); }; listen(h, 'child_added', put); listen(h, 'child_changed', put); listen(h, 'child_removed', s => { all.delete(s.key); on.here(all); }); }
  { let first = true; listen(root.child('fx'), 'value', s => { const v = s.val(); if (!first && v && now() - v.t < 15000) on.fx(v); first = false; }); }
  return {
    now, room,
    here(d) { last = d; still(mine.set({ ...d, t: stamp })); },
    // the channel on the screen: its last messages, reactions and votes
    show(ch) {
      if (open) open.forEach(f => f()); open = []; tail++; if (!ch) return; const c = root.child('chat/' + ch).limitToLast(60), l = root.child('like/' + ch), v = root.child('vote/' + ch), me = tail; const get = f => s => { if (me === tail) f(s); };
      listen(c, 'child_added', get(s => on.add(ch, s.key, s.val())), open); listen(c, 'child_changed', get(s => on.change(ch, s.key, s.val())), open); listen(c, 'child_removed', get(s => on.gone(ch, s.key)), open);
      for (const ev of ['child_added', 'child_changed']) { listen(l.limitToLast(80), ev, get(s => on.likes(ch, s.key, s.val() || {})), open); listen(v.limitToLast(20), ev, get(s => on.votes(ch, s.key, s.val() || {})), open); } listen(l.limitToLast(80), 'child_removed', get(s => on.likes(ch, s.key, {})), open);
      still(c.once('value').then(s => { if (me === tail) on.ready(ch, s.numChildren()); }));
      still(root.child('chat/' + ch).orderByChild('t').endAt(now() - 7 * 864e5).limitToFirst(10).once('value').then(s => s.forEach(k => { still(k.ref.remove()); still(root.child(`like/${ch}/${k.key}`).remove()); still(root.child(`vote/${ch}/${k.key}`).remove()); })));
    },
    // the newest message of a channel that isn't open
    peek: (ch, f) => listen(root.child('chat/' + ch).limitToLast(1), 'child_added', s => { const v = s.val(); if (v) f(v); }),
    send(ch, m) { const id = root.child('chat/' + ch).push().key, d = { u: name, t: stamp, v: m.v, x: String(m.x || '').slice(0, 500) }; for (const k of ['k', 'r', 'd']) if (m[k]) d[k] = m[k]; return root.update({ [`chat/${ch}/${id}`]: d, ['last/' + name]: { t: stamp, i: `${ch}/${id}` } }).then(() => id); },
    edit: (ch, id, x) => root.child(`chat/${ch}/${id}`).update({ x: String(x).slice(0, 500), e: true }), remove: (ch, id) => root.child(`chat/${ch}/${id}`).remove(),
    like: (ch, id, emo, yes) => root.child(`like/${ch}/${id}/${emo}/${name}`)[yes ? 'set' : 'remove'](...(yes ? [true] : [])), vote: (ch, id, n) => root.child(`vote/${ch}/${id}/${name}`).set(n),
    fx: d => root.child('fx').set({ ...d, t: stamp }),
    stop() { gone = true; if (open) open.forEach(f => f()); subs.forEach(f => f()); still(mine.onDisconnect().cancel()); still(mine.remove()); },
  };
}
