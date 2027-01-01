// Venion's Transfer (2026-12-27): the messages Venion logged on one device, copied to the account's other devices.
// Venion's log itself is only on the devices (venionDisk in script.js). A transfer puts a packed copy here, every other
// device of the account takes it, and once the last one has it the copy is deleted, after 3 days at the latest.
//   referralCodes/venion_<name>         { uid, id, from, at, n, parts, got: [part numbers], ready, devs: [{ d, n, at }] }
//   referralCodes/venionpart_<i>_<name> { id, z }    (the packed messages. The server never looks inside)
//   referralCodes/venionindex           { list: { <name>: { at, parts } } }    (what lies here, to limit it and to clear up)
//   users/<name>.vt                     { id, from, k }    (tells the account's open pages that something changed)
// Only the server reads and writes these (the page has no access to referralCodes), and an account only ever gets its own.
export const VENION = { keep: 3 * 86400000, seen: 14 * 86400000, part: 260000, parts: 40, all: 300, devices: 12, idle: 3600000 };   // (all: parts of everybody together, about 75 MB)
export const venionPath = name => `referralCodes/venion_${name}`;
const partPath = (name, i) => `referralCodes/venionpart_${i}_${name}`, INDEX = 'referralCodes/venionindex';
const DEVICE = /^dev_[a-f0-9]{32}$/, ID = /^[a-f0-9]{24}$/;
const list = v => (Array.isArray(v) ? v : []);
const nowOf = env => Date.now() + (Number(env && env.VENION_SHIFT_MS) || 0);   // (the tests move this clock)

const drops = (env, docName, name, parts) => [{ delete: docName(env, venionPath(name)) }, ...Array.from({ length: Math.min(VENION.parts, Math.max(0, parts | 0)) }, (_, i) => ({ delete: docName(env, partPath(name, i)) }))];
const bell = (env, { docName, encAny }, name, vt) => ({ update: { name: docName(env, `users/${name}`), fields: vt ? { vt: encAny(vt) } : {} }, updateMask: { fieldPaths: ['vt'] }, currentDocument: { exists: true } });
// changes the index; f gives back the new list, or null to leave it
async function index(env, { fsGetMany, fsCommit, setDocWrite }, f) {
  for (let t = 0; t < 6; t++) {
    const [doc] = await fsGetMany(env, [INDEX]), next = f({ ...((doc && doc.data.list) || {}) });
    if (!next) return true;
    if (await fsCommit(env, [setDocWrite(env, INDEX, { list: next }, doc ? { updateTime: doc.updateTime } : { exists: false })])) return true;
    await new Promise(r => setTimeout(r, 30 + Math.random() * 90 * t));
  }
  return false;
}
async function clear(env, deps, name, parts, { quiet = false } = {}) {
  await deps.fsCommit(env, drops(env, deps.docName, name, parts));
  if (!quiet) await deps.fsCommit(env, [bell(env, deps, name, null)]);   // (null: the account is gone)
  await index(env, deps, l => { if (!l[name]) return null; delete l[name]; return l; });
}
// a deleted account's copy
export async function venionAccountGone(env, name, deps) { await clear(env, deps, name, VENION.parts, { quiet: true }); }

export async function venionRoute(env, body, deps) {
  const { caller, fsGetMany, fsCommit, fsQueryArrayContains, setDocWrite, docName, fail, slowDown } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'state');
  const me = await caller(env, b.token), path = venionPath(me.name), now = nowOf(env);
  slowDown('venion:' + me.name, 240);
  const here = DEVICE.test(b.device || '') ? b.device : null;
  const viewOf = d => ({ id: d.id, from: d.from, at: d.at, n: d.n, parts: d.parts, ready: d.ready === true, devices: list(d.devs).map(x => ({ d: x.d, name: x.n, done: x.at > 0 })) });
  // the account's transfer: one of whoever had this name before, or one that has been here too long, goes
  async function load() {
    const [doc] = await fsGetMany(env, [path]);
    if (!doc) return null;
    if (doc.data.uid === me.uid && now - doc.data.at < VENION.keep) return doc;
    await clear(env, deps, me.name, doc.data.parts);
    return null;
  }

  if (action === 'state') { const doc = await load(); return doc ? viewOf(doc.data) : { none: true }; }

  if (action === 'start') {
    if (!here) fail(400, 'This device isn\'t known yet. Reload Frixion and try again.');
    const n = Math.floor(Number(b.n)), parts = Math.floor(Number(b.parts));
    if (!(n >= 1 && n <= 5e6 && parts >= 1 && parts <= VENION.parts)) fail(400, 'Nothing to transfer.');
    slowDown('venionstart:' + me.name, 6);
    const devs = (await fsQueryArrayContains(env, 'devices', 'accounts', me.name, 200, true))
      .filter(x => DEVICE.test(x.id) && x.id !== here && x.data.banned !== true && now - Number(x.data.lastSeen || 0) < VENION.seen)
      .sort((a, z) => Number(z.data.lastSeen || 0) - Number(a.data.lastSeen || 0)).slice(0, VENION.devices)
      .map(x => ({ d: x.id, n: [x.data.name, x.data.browser].filter(v => typeof v === 'string' && v).join(', ').slice(0, 60) || 'Another device', at: 0 }));
    if (!devs.length) return { alone: true };
    const [old] = await fsGetMany(env, [path]);
    if (old) await fsCommit(env, drops(env, docName, me.name, VENION.parts));
    let full = false; const late = [];
    const take = () => index(env, deps, l => {
      full = false; late.length = 0;
      for (const [who, x] of Object.entries(l)) if (now - x.at >= VENION.keep) { if (who !== me.name) late.push([who, x.parts]); delete l[who]; }
      delete l[me.name];
      if (Object.values(l).reduce((s, x) => s + x.parts, 0) + parts > VENION.all) { full = true; return l; }
      l[me.name] = { at: now, parts };
      return l;
    });
    let kept = await take();
    if (full && kept) {   // (room somebody took an hour ago and never filled is given back, else a few accounts could keep everybody out)
      const [ix] = await fsGetMany(env, [INDEX]), old = Object.entries((ix && ix.data.list) || {}).filter(([who, x]) => who !== me.name && now - x.at > VENION.idle).slice(0, 30);
      const docs = old.length ? await fsGetMany(env, old.map(([who]) => venionPath(who))) : [], dead = old.filter((o, i) => !docs[i] || docs[i].data.ready !== true);
      for (const [who, x] of dead) await clear(env, deps, who, x.parts); if (dead.length) kept = await take();
    }
    for (const [who, k] of late.slice(0, 10)) {
      const [o] = await fsGetMany(env, [venionPath(who)]);
      if (o && now - o.data.at < VENION.keep) continue;   // (they started a new one meanwhile)
      await fsCommit(env, drops(env, docName, who, k)); await fsCommit(env, [bell(env, deps, who, null)]);
    }
    if (full || !kept) fail(503, 'The cloud is busy with other transfers. Try again later.');
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
    const doc = { uid: me.uid, id, from: here, at: now, n, parts, got: [], ready: false, devs };
    await fsCommit(env, [setDocWrite(env, path, doc)]);
    return viewOf(doc);
  }

  if (action === 'stop') {
    const [doc] = await fsGetMany(env, [path]);
    if (doc) await clear(env, deps, me.name, doc.data.parts);
    return { none: true };
  }

  const i = Number(b.i);
  if (!ID.test(b.id || '')) fail(400, 'That transfer isn\'t there anymore.');
  for (let t = 0; t < 6; t++) {
    const doc = await load();
    if (!doc || doc.data.id !== b.id) return { none: true };
    const d = doc.data, pre = { updateTime: doc.updateTime };
    if (action === 'part') {      // the sending device: one packed part
      if (d.ready || d.from !== here || !Number.isInteger(i) || i < 0 || i >= d.parts) fail(400, 'That part doesn\'t belong here.');
      if (typeof b.z !== 'string' || !b.z || b.z.length > VENION.part || !/^[gj]:/.test(b.z)) fail(400, 'That part is too big.');
      const got = [...new Set([...list(d.got), i])], ready = got.length === d.parts;
      if (await fsCommit(env, [setDocWrite(env, path, { ...d, got, ready }, pre), setDocWrite(env, partPath(me.name, i), { id: d.id, z: b.z }), ...(ready ? [bell(env, deps, me.name, { id: d.id, from: d.from, k: 1 })] : [])])) return viewOf({ ...d, got, ready });
    } else if (action === 'get') {   // another device takes a part
      if (!d.ready || !Number.isInteger(i) || i < 0 || i >= d.parts) return { none: true };
      const [part] = await fsGetMany(env, [partPath(me.name, i)]);
      return part && part.data.id === d.id ? { z: part.data.z } : { none: true };
    } else if (action === 'got') {   // ...and has them all on its disk
      if (!d.ready || !here) return { none: true };
      const devs = list(d.devs).map(x => (x.d === here && !x.at ? { ...x, at: now } : x));
      if (devs.every(x => x.at)) {
        if (await fsCommit(env, [{ delete: docName(env, path), currentDocument: pre }, ...drops(env, docName, me.name, d.parts).slice(1), bell(env, deps, me.name, null)])) {
          await index(env, deps, l => { if (!l[me.name]) return null; delete l[me.name]; return l; });
          return { done: true };
        }
      } else if (await fsCommit(env, [setDocWrite(env, path, { ...d, devs }, pre), bell(env, deps, me.name, { id: d.id, from: d.from, k: 1 + devs.filter(x => x.at).length })])) return viewOf({ ...d, devs });
    } else fail(400, 'Unknown action.');
    await new Promise(r => setTimeout(r, 30 + Math.random() * 80 * t));
  }
  fail(409, 'Frixion is busy. Try again.');
}
