// Red Envelopes in chat (Lunar New Year Event, only while it is on): somebody puts Orbs in an envelope for a number of people,
// and everyone who opens it gets a random share. The shares are drawn here when it is sent, kept where no page can read them,
// and paid out once per person. No Orbs are made: they are taken from the sender first, and what nobody took goes back after
// 24 hours (envelopesBack, called by the sender's next seasonal status; frixion-season.js).
import { LUNARFEST } from './frixion-lunarfest.js';
import { roomOf, pathsOf, mayIn, mainPath } from './frixion-voice.js';
import { seasonNow, seasonPath } from './frixion-season.js';

const HOURS = 24 * 3600000, MOST = 50, LEAST = 10, TOP = 1000000000, OPEN_AT_ONCE = 20, AB = 'BCDFGHJKLMNPQRSTVWXZ23456789', ID = /^[B-DF-HJ-NP-TV-XZ2-9]{12}$/;
const envPath = id => 'referralCodes/redenv_' + id, map = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = v => (Number.isFinite(v) ? v : 0);
const random = k => { const a = new Uint32Array(1), top = Math.floor(4294967296 / k) * k; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % k; };   // 0 to k - 1, each as likely
const newId = () => Array.from({ length: 12 }, () => AB[random(AB.length)]).join('');
// Everybody gets at least 1 Orb and nobody more than twice what is fair at that moment
export function sharesOf(total, people) {
  const out = []; let left = total;
  for (let k = people; k > 1; k--) { const top = Math.max(1, Math.floor(left / k * 2) - 1), s = Math.min(left - (k - 1), 1 + random(Math.min(top, 4000000000))); out.push(s); left -= s; }
  out.push(left);
  for (let i = out.length - 1; i > 0; i--) { const j = random(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const seen = (id, d, me) => ({ id, from: d.from, amount: d.amount, people: d.n, until: d.until, opened: Object.entries(map(d.opened)).map(([name, x]) => ({ name, n: num(x.n), at: num(x.at) })).sort((a, b) => a.at - b.at), mine: num(map(map(d.opened)[me]).n) });

export async function envelopeRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, enc, encAny, setDocWrite, fail, slowDown, authorityRank, resolveEffectiveUser, assertNotBricked, assertNotBlocked, walletPath, hackUserPath, prepareCardCharge, prepareRecipientDeposit, profileTransform, incomeLess } = deps;
  const b = map(body), action = String(b.action || ''), me = await caller(env, b.token), now = seasonNow(env);
  slowDown('envelope:' + me.name, 40);
  // the documents of a room, with me in them
  const read = async (R, more = []) => {
    const paths = [`users/${me.name}`, ...pathsOf(R), ...more], got = await fsGetMany(env, paths), docs = new Map(paths.map((p, i) => [p, got[i] && got[i].data])), u = await resolveEffectiveUser(env, me.name, mine(got[0], me));
    return { prof: got[0], docs, u, may: mayIn(R, docs, me.name, authorityRank(env, me.name, u)), rest: got.slice(1 + pathsOf(R).length) };
  };

  if (action === 'send') {
    if (now < LUNARFEST.from || now >= LUNARFEST.endsAt) fail(403, 'Red Envelopes can only be sent during the Lunar New Year Event.');
    const R = roomOf(b.room), n = Number(b.amount), people = Number(b.people);
    if (!R) fail(400, 'Open a chat first.');
    if (!Number.isInteger(people) || people < 1 || people > MOST) fail(400, `Pick 1 to ${MOST} people.`);
    if (!Number.isInteger(n) || n < people * LEAST || n > TOP) fail(400, `Put in at least ${LEAST} Orbs for each person.`);
    for (let i = 0; i < 5; i++) {
      const { prof, docs, u, may, rest: [sea, ...purse] } = await read(R, [seasonPath(me.name), walletPath(me.name), hackUserPath(me.name)]), d = docs.get(mainPath(R)), all = R.talk ? (d && d.participants) : d && d.members;
      if (prof) prof.purse = purse;
      if (!may || !may.has(R.tid ? 'sendMessagesInThreads' : 'sendMessages')) fail(403, 'You can\'t send messages here.');
      const others = (Array.isArray(all) ? all : []).filter(x => x !== me.name).length;
      if (people > others) fail(400, others ? `Only ${others} ${others === 1 ? 'other person is' : 'other people are'} here.` : 'Nobody else is here.');
      const open = map(sea && sea.data.re); if (Object.keys(open).length >= OPEN_AT_ONCE) fail(429, `You have ${OPEN_AT_ONCE} Red Envelopes out already. Wait until some are done.`);
      const chg = await prepareCardCharge(env, me, prof, u, n, { card: b.card, cardId: b.cardId, label: 'Red Envelope', allowCredit: false, creditMsg: "Credit cards can't pay for Red Envelopes. Pick a debit card or your Main card." });
      const paid = !!chg.selfMainDelta || !!(chg.card && !chg.card.isMain) || chg.extraWrites.some(w => w.transform);     // (infinite Orbs pay nothing)
      const id = newId(), until = now + HOURS;
      const done = await fsCommit(env, [
        setDocWrite(env, envPath(id), { from: me.name, room: R.room, amount: n, n: people, shares: sharesOf(n, people), opened: {}, at: now, until, ...(paid ? {} : { free: true }) }, { exists: false }),
        { update: { name: docName(env, seasonPath(me.name)), fields: { re: encAny({ ...open, [id]: until }) } }, updateMask: { fieldPaths: ['re'] }, currentDocument: sea ? { updateTime: sea.updateTime } : { exists: false } },
        ...(chg.selfMainDelta ? [profileTransform(env, me.name, [{ fieldPath: 'orbs', increment: enc(chg.selfMainDelta) }, ...incomeLess(u, chg.selfMainDelta, enc)], prof.updateTime)] : []),
        ...chg.extraWrites,
      ]);
      if (done) return { ok: true, id, until, paidWith: chg.paidWith };
    }
    fail(409, 'Frixion is busy. Try again.');
  }

  const id = String(b.id || ''); if (!ID.test(id)) fail(404, 'There is no such Red Envelope.');
  const first = (await fsGetMany(env, [envPath(id)]))[0]; if (!first) fail(410, 'This Red Envelope has ended.');
  // The message didn't get out: the Orbs come right back, as long as nobody opened it
  if (action === 'cancel') {
    if (first.data.from !== me.name) fail(403, 'That isn\'t yours.');
    if (Object.keys(map(first.data.opened)).length) fail(409, 'Somebody opened it already.');
    return { ok: true, back: await envelopesBack(env, me.name, now, deps, id) };
  }
  if (action !== 'open' && action !== 'look') fail(400, 'Unknown action.');
  const R = roomOf(first.data.room);
  for (let i = 0; i < 6; i++) {
    const { prof, u, may, rest: [e, blocks, wal] } = await read(R, [envPath(id), `users/${first.data.from}/meta/blocks`, walletPath(me.name)]);
    if (!may) fail(403, 'This Red Envelope belongs to a chat you aren\'t in.');
    if (!e || now >= e.data.until) fail(410, 'This Red Envelope has ended.');
    const d = e.data, opened = map(d.opened), k = Object.keys(opened).length;
    if (action === 'look' || Object.hasOwn(opened, me.name)) return { envelope: seen(id, d, me.name) };
    if (d.from === me.name) return { envelope: seen(id, d, me.name) };
    if (k >= d.n) return { envelope: seen(id, d, me.name), late: true };
    assertNotBricked(u, wal && wal.data);
    const from = (await fsGetMany(env, [`users/${d.from}`]))[0]; if (!from) fail(410, 'This Red Envelope has ended.');
    assertNotBlocked(blocks, me, u, from.data, 'You can\'t open this one.');
    const share = d.shares[k], next = { ...d, opened: { ...opened, [me.name]: { n: share, at: now } } };
    const dep = await prepareRecipientDeposit(env, me.name, prof, share, { senderName: d.from, senderProf: from, label: `Red Envelope from ${d.from}` });
    const done = await fsCommit(env, [
      setDocWrite(env, envPath(id), next, { updateTime: e.updateTime }),
      ...(dep.recipientMainDelta ? [profileTransform(env, me.name, [{ fieldPath: 'orbs', increment: enc(dep.recipientMainDelta) }], prof.updateTime)] : []),
      ...(dep.senderMainDelta ? [profileTransform(env, d.from, [{ fieldPath: 'orbs', increment: enc(dep.senderMainDelta) }], from.updateTime)] : []),
      ...dep.extraWrites,
    ]);
    if (done) return { envelope: seen(id, next, me.name), got: share, depositedTo: dep.dest };
  }
  fail(409, 'Many people are opening it. Try again.');
}

// What nobody took goes back to the sender's Main Orbs (nothing when it cost nothing: whoever had infinite Orbs then). only: this one now (its message never got out). Returns the Orbs given back
export async function envelopesBack(env, name, now, deps, only = '') {
  const { fsGetMany, fsCommit, docName, enc, encAny, infinite, profileTransform } = deps; let back = 0;
  for (let i = 0; i < OPEN_AT_ONCE + 6; i++) {
    const [sea, prof] = await fsGetMany(env, [seasonPath(name), `users/${name}`]), re = map(sea && sea.data.re), id = Object.keys(re).find(x => (only ? x === only : now >= re[x]));
    if (!id || !prof) return back;
    const e = (await fsGetMany(env, [envPath(id)]))[0], d = e && e.data, rest = d ? Math.max(0, d.amount - Object.values(map(d.opened)).reduce((a, x) => a + num(x.n), 0)) : 0, give = d && !d.free && !infinite(prof.data) ? rest : 0;
    if (only && d && Object.keys(map(d.opened)).length) return back;
    const left = { ...re }; delete left[id];
    const done = await fsCommit(env, [
      { update: { name: docName(env, seasonPath(name)), fields: { re: encAny(left) } }, updateMask: { fieldPaths: ['re'] }, currentDocument: { updateTime: sea.updateTime } },
      ...(e ? [{ delete: docName(env, envPath(id)), currentDocument: { updateTime: e.updateTime } }] : []),
      ...(give ? [profileTransform(env, name, [{ fieldPath: 'orbs', increment: enc(give) }], prof.updateTime)] : []),
    ]);
    if (done) back += give;
  }
  return back;
}

// (a deleted account's envelopes go with it)
export const envelopePathsOf = async (env, name, fsGetMany) => { const [sea] = await fsGetMany(env, [seasonPath(name)]); return Object.keys(map(sea && sea.data.re)).filter(id => ID.test(id)).map(envPath); };
