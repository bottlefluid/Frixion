// OG Frixion: Frixion's own server in the closed frame. Every version from 4.53 on brought its server's code along (functions/api/admin, as
// it was in git, packed by _cloud/og/pack.py), and here that code runs as it is: the Shop, the Casino, the Bank, titles, chess, jail, jobs and
// the rest do what they did. Its database is the one of this page (stand.js), reached the way the server reached Supabase.
// Nothing in here is worth anything outside of the frame.
(function () {
  'use strict';
  const { IN, docs, vers, pack, unpack, put, doIt, tell, Coll, FieldPath, Do, answer, scope, graph, settle, bring, out, bump } = window.__ogParts;
  const DB = 'https://db.og', FIRE = 'https://firestore.googleapis.com/v1/projects/liquidalt/databases/(default)/documents', ADMIN = 'functions/api/admin/[[path]].js', LIB = 'functions/_lib/firestore-on-supabase.js';
  const env = { FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', SUPABASE_URL: DB, SUPABASE_SECRET_KEY: 'og' };
  let mod = null, lib = null; const start = () => mod || (mod = bring('server').then(async f => { const of = graph(f); lib = await import(of(LIB)); const m = await import(of(ADMIN)); await settle(); await prices(); return m; }).catch(e => { mod = null; out('err', { m: 'server ' + String((e && e.stack) || e).slice(0, 400) }); throw e; }));

  // the Shop's prices, which an Owner's page used to hand to the server
  async function prices() { const p = await scope(`(async () => { if (typeof builtinShopPrices !== 'function') return null; try { if (typeof loadAvatarKit === 'function') await loadAvatarKit(); } catch (e) {} return { v: UPDATES[0].v, p: builtinShopPrices() }; })()`); if (p) { docs.set('shopPrices/builtin', unpack(JSON.parse(JSON.stringify(p)))); bump('shopPrices/builtin'); } }

  // ---------- the database's own functions (supabase/sql), over the documents of this page ----------
  const no = (code, m, status = 400) => Object.assign(new Error(m), { code, status }), stampOf = p => new Date(1767225600000 + (vers.get(p) || 0)).toISOString(), tidy = v => (v && typeof v === 'object' && '$ref' in v ? v.$ref.split('/').pop() : Array.isArray(v) ? v.map(tidy) : unpack(v));
  const get = path => (docs.has(path) ? { exists: true, data: pack(docs.get(path)), updatedAt: stampOf(path) } : { exists: false }), at = (o, n) => n.reduce((q, k) => (q === undefined || q === null ? undefined : q[k]), o);
  function change(w) {
    const p = w.path, was = docs.get(p); if (w.exists === true && was === undefined) throw no('P0002', 'No document to update: ' + p); if (w.exists === false && was !== undefined) throw no('23505', 'Document already exists: ' + p); if (w.updatedAt && (was === undefined || w.updatedAt !== stampOf(p))) throw no('FX409', 'The document changed: ' + p);
    let next; if (!w.delete) {
      next = w.set ? unpack(w.set) : { ...(was || {}) }; for (const [n, v] of w.updatePaths || []) put(next, n, unpack(v));
      for (const t of w.transforms || []) { const v = at(next, t.field), n = typeof v === 'number' ? v : 0; put(next, t.field, t.delete ? new Do('del') : t.serverTime ? new Do('time') : 'increment' in t ? n + Number(t.increment) : 'maximum' in t ? (typeof v === 'number' ? Math.max(v, t.maximum) : t.maximum) : 'minimum' in t ? (typeof v === 'number' ? Math.min(v, t.minimum) : t.minimum) : new Do(t.arrayUnion ? 'add' : 'cut', (t.arrayUnion || t.arrayRemove).map(unpack))); }
      docs.set(p, next);
    } else docs.delete(p);
    bump(p); return { path: p, was, next, op: w.delete ? 'delete' : was ? 'update' : 'set' };
  }
  const RPC = {
    fx_get: a => get(a.path), fx_get_many: a => a.paths.map(get),
    fx_query(a) { let q = new Coll(a.coll); for (const [n, op, v] of a.filters || []) q = q.where(new FieldPath(...n), op, tidy(v)); for (const [n, d] of a.orders || []) q = q.orderBy(new FieldPath(...n), d); if (a.lim) q = a.last ? q.limitToLast(a.lim) : q.limit(a.lim); return q.list().map(s => ({ id: s.id, data: pack(s.v), updatedAt: stampOf(s.ref.path) })); },
    fx_commit(a) { const done = [], undo = []; try { for (const w of a.writes) { undo.push([w.path, docs.get(w.path)]); done.push(change(w)); } } catch (e) { for (const [p, v] of undo.reverse()) { if (v === undefined) docs.delete(p); else docs.set(p, v); } throw e; } tell(done); return done.map(d => (d.next === undefined ? {} : { data: pack(d.next), updatedAt: stampOf(d.path) })); },
  };
  const INF = '\u0000inf\u0000', big = v => JSON.stringify(v, (k, x) => (x === Infinity || x === -Infinity ? (x > 0 ? INF : '-' + INF) : x)).replace(/"(-?)\\u0000inf\\u0000"/g, (m, s) => s + '1e309'), say = (o, s = 200) => new Response(big(o === undefined ? null : o), { status: s, headers: { 'Content-Type': 'application/json' } });
  const rpc = (n, body) => { if (!RPC[n]) { out('net', { u: 'rpc ' + n }); return say({ code: 'FX501', message: n }, 500); } try { return say(RPC[n](JSON.parse(body || '{}'))); } catch (e) { return say({ code: e.code || 'XX000', message: String(e.message) }, e.status || 500); } };

  const flat = v => { try { if (typeof v === 'string') v = JSON.parse(v); } catch (e) { v = null; } const q = {}; for (const [k, x] of Object.entries(v && typeof v === 'object' ? v : {}).slice(0, 60)) if (k !== 'token' && (typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string' && x.length < 60)) q[k] = x; else if (k === 'done' && x) q.over = true; return q; };

  window.__ogRoom = {
    // what the server itself fetches: its database (in either language) and the sign-in service
    db(u, o) {
      if (u.startsWith(DB + '/rest/v1/rpc/')) return rpc(u.slice(DB.length + 13), o && o.body);
      if (u.startsWith(FIRE)) return lib.firestoreFetch(env, u, o); if (u.startsWith('https://identitytoolkit.googleapis.com/')) return answer({ users: [{ localId: IN.uid, email: IN.uid + '@og', createdAt: String(Date.now() - 864e5), lastLoginAt: String(Date.now()) }] });
      if (u.startsWith(DB)) return answer([]); return null;
    },
    async ask(u, o) {
      const p = new URL(u, 'https://frixionbeta.pages.dev/'), path = p.pathname.replace(/^\/api\/admin\/?/, ''), m = await start().catch(() => null); if (!m) return answer({ error: 'This is off in OG Frixion.' }, 503); const method = (o && o.method) || 'GET';
      const r = await m.onRequest({ request: new Request(p.href, { method, headers: { 'Content-Type': 'text/plain', 'CF-Connecting-IP': '10.0.0.1' }, ...(method === 'GET' ? {} : { body: (o && o.body) || '{}' }) }), env, params: { path: path.split('/') }, waitUntil: q => { Promise.resolve(q).catch(() => {}); } });
      if (!r.ok) r.clone().text().then(t => out('net', { u: `admin/${path} ${r.status} ${t.slice(0, 160)} < ${String((o && o.body) || '').replace(/"token":"[^"]*",?/, '').slice(0, 120)}` })).catch(() => {});
      else r.clone().json().then(v => out('srv', { n: path, b: flat(o && o.body), r: flat(v) })).catch(() => {});   // (tasks.js reads off it what somebody did)
      return r;
    },
    ready: () => start(), docs,
  };
})();
