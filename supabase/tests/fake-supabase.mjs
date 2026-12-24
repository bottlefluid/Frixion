// A stand-in for supabase-js, for testing fdb.js on PGlite: rpc() runs the database function as the given person
// (with Firebase-style claims, like the real site), and a small hub plays the part of Supabase Realtime: after each
// fx_commit it sends every subscriber the rows that changed, but only rows that person's read policies let them see.
// As in Supabase the publication decides what is sent: deletes (until SQL 025) go to everyone whose filter matches, and
// since SQL 026 what was deleted comes as new rows of public.gone. A channel with a table that isn't in it gets nothing.
import { as } from './harness.mjs';

// (PGlite is one connection: each request runs on its own, in turn)
let turn = Promise.resolve();
const inTurn = fn => { const p = turn.then(fn); turn = p.catch(() => {}); return p; };

export function makeHub(db) {
  const subs = new Set();
  const told = new Set(), rowsOf = (sql, params) => inTurn(() => db.query(sql, params)).then(r => r.rows);
  let routes = null;
  const live = async () => (await rowsOf("select pubdelete as del, array(select tablename::text from pg_publication_tables where pubname = p.pubname) as tables from pg_publication p where pubname = 'supabase_realtime'"))[0] || { tables: [] };
  async function route(path) {
    routes = routes || await rowsOf('select pattern, tbl, cols from fx.routes');
    const segs = path.split('/');
    const pattern = segs.map((s, i) => (i % 2 ? '*' : s)).join('/');
    const r = routes.find(x => x.pattern === pattern);
    return r && { tbl: r.tbl, cols: r.cols, ids: segs.filter((_, i) => i % 2) };
  }
  const hub = {
    sent: 0,
    channel(who, name) {
      const ch = {
        who, name, bindings: [],
        on(type, filter, cb) { ch.bindings.push({ type, filter, cb }); return ch; },
        subscribe(cb) {
          subs.add(ch); ch.status = cb; setTimeout(() => cb && cb('SUBSCRIBED'), 5);
          live().then(l => {
            const ok = ch.bindings.every(b => b.type !== 'postgres_changes' || l.tables.includes(b.filter.table));
            if (!ok) subs.delete(ch);
            const said = { extension: 'postgres_changes', status: ok ? 'ok' : 'error', message: ok ? 'Subscribed to PostgreSQL' : 'Unable to subscribe to changes with given parameters' };
            setTimeout(() => { for (const b of ch.bindings) if (b.type === 'system') b.cb(said); }, 10);
          });
          return ch;
        },
      };
      return ch;
    },
    remove(ch) { subs.delete(ch); },
    async afterCommit(writes) {
      const { del, tables } = await live();
      for (const w of writes) {
        if (w.verify) continue;
        const r = await route(w.path);
        if (!r || !tables.includes(r.tbl)) continue;
        const where = r.cols.map((c, i) => `"${c}" = $${i + 1}`).join(' and ');
        const row = (await rowsOf(`select * from public."${r.tbl}" where ${where}`, r.ids))[0];
        const keys = Object.fromEntries(r.cols.map((c, i) => [c, r.ids[i]]));
        for (const ch of [...subs]) for (const b of ch.bindings) {
          if (b.filter.table !== r.tbl) continue;
          if (b.filter.filter) { const [col, val] = b.filter.filter.split('=eq.'); if (String(keys[col]) !== val) continue; }
          if (!row && !del) continue;
          if (!row) { hub.sent++; b.cb({ eventType: 'DELETE', old: keys, new: null, commit_timestamp: new Date().toISOString() }); continue; }
          const seen = await inTurn(() => as(db, ch.who, `select data from public."${r.tbl}" where ${where}`, r.ids));
          if (!seen.ok || !seen.rows.length) continue;
          hub.sent++;
          b.cb({ eventType: 'UPDATE', new: { ...keys, data: row.data, updated_at: row.updated_at && row.updated_at.toISOString() }, old: keys, commit_timestamp: new Date().toISOString() });
        }
      }
      if (!tables.includes('gone')) return;
      const rows = (await rowsOf('select * from public.gone order by at, id')).filter(x => !told.has(x.id));
      for (const x of rows) told.add(x.id);
      for (const row of rows) for (const ch of [...subs]) for (const b of ch.bindings) {
        if (b.filter.table !== 'gone' || (b.filter.filter && b.filter.filter !== 'place=eq.' + row.place)) continue;
        const seen = await inTurn(() => as(db, ch.who, 'select 1 from public.gone where id = $1', [row.id]));
        if (!seen.ok || !seen.rows.length) continue;
        hub.sent++;
        b.cb({ eventType: 'INSERT', new: { ...row, at: row.at.toISOString() }, old: {}, commit_timestamp: new Date().toISOString() });
      }
    },
  };
  return hub;
}

export function fakeSupabase(db, who, hub) {
  return {
    async rpc(name, args) {
      const keys = Object.keys(args);
      const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`;
      const params = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      const r = await inTurn(() => as(db, who, sql, params));
      if (!r.ok) return { data: null, error: { message: r.error, code: r.code }, status: 400 };
      // (live changes go out before the answer, unless hub.lag is set: then that many ms after it, as on the real
      // Supabase, where Realtime is the slower of the two)
      if (name === 'fx_commit' && hub) { if (hub.lag != null) setTimeout(() => hub.afterCommit(args.writes), hub.lag); else await hub.afterCommit(args.writes); }
      return { data: r.rows[0].r, error: null, status: 200 };
    },
    channel(name) { return hub.channel(who, name); },
    removeChannel(ch) { hub.remove(ch); },
  };
}
