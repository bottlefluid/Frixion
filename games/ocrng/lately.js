// What comes into a list of the Realtime Database, from a minute ago on: got(snapshot) for each entry once, until the function
// this returns is called. The list's keys begin with the time, by the database's clock, so that is where it starts. (Not with the
// last few entries: one with a made-up late key would stay the last one and hide everybody else's.)
const KEY = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
const keyOf = t => { let key = ''; for (let i = 0; i < 8; i++) { key = KEY[t % 64] + key; t = Math.floor(t / 64); } return key; };

export function lately(rtdb, ref, got) {
  const clock = rtdb.ref('.info/serverTimeOffset'), seen = new Set();
  let q = null, by = 0;
  const add = s => {
    if (seen.has(s.key)) return;
    seen.add(s.key);
    if (seen.size > 2000) seen.delete(seen.values().next().value);
    got(s);
  };
  // (how far this computer's clock is off is known once the database answers, and changes when the clock is set right)
  const tick = s => {
    const off = s.val() || 0;
    if (q && Math.abs(off - by) < 20000) return;
    if (q) q.off('child_added', add);
    by = off; q = ref.orderByKey().startAt(keyOf(Math.floor(Date.now() + off) - 60000));
    q.on('child_added', add);
  };
  clock.on('value', tick);
  return () => { clock.off('value', tick); if (q) q.off('child_added', add); };
}
