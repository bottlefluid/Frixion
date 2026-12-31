// The chat of OG Frixion: real people, in the Realtime Database under monthly/og/{room} (database.rules.json, section monthly).
//   chat/{channel}/{id}         u: who (their own name only), v: their version, t: when, x: text, and optional k: kind, r: the message it
//                               answers, e: edited. Everybody may delete what is older than 7 days
//   like/{channel}/{id}/{emoji}/{name}, here/{name}: who is in, last/{name}: when somebody last wrote and which message it was (one a second)
//   fx: the Owner's effects, for everybody
export function createChat({ rtdb, firebase, room, name, on }) {
  const root = rtdb.ref('monthly/og/' + room), stamp = firebase.database.ServerValue.TIMESTAMP, still = p => Promise.resolve(p).catch(() => {}); let off = 0, gone = false; const subs = [];
  const listen = (r, ev, f, list = subs) => { r.on(ev, f, () => on.lost && on.lost()); list.push(() => r.off(ev, f)); };
  listen(rtdb.ref('.info/serverTimeOffset'), 'value', s => { off = s.val() || 0; }); const now = () => Date.now() + off;
  const mine = root.child('here/' + name); let last = null;
  listen(rtdb.ref('.info/connected'), 'value', s => { if (s.val() && !gone) { still(mine.onDisconnect().remove()); if (last) still(mine.set({ ...last, t: stamp })); } on.line && on.line(!!s.val()); });
  { const h = root.child('here'), all = new Map(), put = s => { all.set(s.key, s.val()); on.here(all); }; listen(h, 'child_added', put); listen(h, 'child_changed', put); listen(h, 'child_removed', s => { all.delete(s.key); on.here(all); }); }
  { let first = true; listen(root.child('fx'), 'value', s => { const v = s.val(); if (!first && v && now() - v.t < 15000) on.fx(v); first = false; }); }
  return {
    now, room,
    here(d) { last = d; still(mine.set({ ...d, t: stamp })); },
    // the channels: their last messages and reactions
    show(list) {
      for (const ch of list) {
        const c = root.child('chat/' + ch).limitToLast(60), l = root.child('like/' + ch);
        listen(c, 'child_added', s => on.add(ch, s.key, s.val())); listen(c, 'child_changed', s => on.change(ch, s.key, s.val())); listen(c, 'child_removed', s => on.gone(ch, s.key));
        for (const ev of ['child_added', 'child_changed']) listen(l.limitToLast(80), ev, s => on.likes(ch, s.key, s.val() || {})); listen(l.limitToLast(80), 'child_removed', s => on.likes(ch, s.key, {}));
        still(root.child('chat/' + ch).orderByChild('t').endAt(now() - 7 * 864e5).limitToFirst(10).once('value').then(s => s.forEach(k => { still(k.ref.remove()); still(root.child(`like/${ch}/${k.key}`).remove()); })));
      }
    },
    send(ch, m, id = root.child('chat/' + ch).push().key) { const d = { u: name, t: stamp, v: m.v, x: String(m.x || '').slice(0, 500) }; for (const k of ['k', 'r', 'd']) if (m[k]) d[k] = m[k]; return root.update({ [`chat/${ch}/${id}`]: d, ['last/' + name]: { t: stamp, i: `${ch}/${id}` } }).then(() => id); },
    edit: (ch, id, x) => root.child(`chat/${ch}/${id}`).update({ x: String(x).slice(0, 500), e: true }), remove: (ch, id) => root.child(`chat/${ch}/${id}`).remove(),
    like: (ch, id, emo, yes) => root.child(`like/${ch}/${id}/${emo}/${name}`)[yes ? 'set' : 'remove'](...(yes ? [true] : [])),
    fx: d => root.child('fx').set({ ...d, t: stamp }),
    stop() { gone = true; subs.forEach(f => f()); still(mine.onDisconnect().cancel()); still(mine.remove()); },
  };
}
