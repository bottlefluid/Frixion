// Inviting a friend into a 3D game: a notice on their profile (slapIn: only the server writes it, and nobody but them can read it).
// Their page shows it with a Join button (gameNotice in script.js), and their devices get it as a notification
// (functions/api/push, kind 'invite').
//   POST /api/admin/game-invite { token, to, game }
//     game   ocrng | slapfall | unusual | hall, or a monthly game that is open now and can be played together
// What is written: { from, t, game, name }. Slapfall's also has at: pages from before this only know that one.
import { gameTogether } from './frixion-monthly.js';
const AGAIN = 30000, ALWAYS = { ocrng: 'Overcontrol RNG', slapfall: 'Slapfall', unusual: 'Unusual Events', hall: 'The Main Hall' };
const list = v => (Array.isArray(v) ? v : []);
const lately = new Map();   // who invited whom, and when (kept per copy of this function, so it costs no reads)

export async function inviteRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, docName, encAny, fail, slowDown, bannedNow, resolveEffectiveUser, USERNAME } = deps, b = body && typeof body === 'object' ? body : {};
  const me = await caller(env, b.token), to = String(b.to || '').trim(), game = String(b.game || '');
  if (!USERNAME.test(to) || to === me.name) fail(400, 'Pick a friend to invite.');
  const name = Object.hasOwn(ALWAYS, game) ? ALWAYS[game] : gameTogether(env, game); if (!name) fail(404, 'This game is not open right now.');
  slowDown('invite:' + me.name, 20);
  const [prof, them, theirBlocks, myBlocks] = await fsGetMany(env, [`users/${me.name}`, `users/${to}`, `users/${to}/meta/blocks`, `users/${me.name}/meta/blocks`]), u = await resolveEffectiveUser(env, me.name, mine(prof, me)), blocked = (doc, who) => !!doc && list(doc.data.list).includes(who);
  if (bannedNow && bannedNow(u)) fail(403, 'You are banned.');
  if (!them || them.data.terminated || !list(u.friends).includes(to) || !list(them.data.friends).includes(me.name)) fail(403, 'You can only invite friends.');
  if (blocked(myBlocks, to)) fail(403, 'You blocked them. Unblock them first.');
  if (blocked(theirBlocks, me.name)) fail(403, 'You can\'t invite them.');
  const now = Date.now(), key = me.name + ' ' + to, was = them.data.slapIn;
  if (now - (lately.get(key) || 0) < AGAIN || (was && was.from === me.name && now - (Number(was.t) || Number(was.at) || 0) < AGAIN)) fail(429, 'You just invited them. Wait half a minute.');
  if (lately.size > 5000) lately.clear(); lately.set(key, now);
  const done = await fsCommit(env, [{ update: { name: docName(env, `users/${to}`), fields: { slapIn: encAny({ from: me.name, t: now, game, name, ...(game === 'slapfall' ? { at: now } : {}) }) } }, updateMask: { fieldPaths: ['slapIn'] }, currentDocument: { exists: true } }]);
  if (!done) { lately.delete(key); fail(503, 'That did not work. Try again.'); }
  return { ok: true, invited: to, at: now };
}
