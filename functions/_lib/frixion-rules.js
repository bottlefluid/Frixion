// The Realtime Database's rules: the Publish Rules button in the Owner Panel's Database tab (2026-12-29, the user: "Build the button").
// POST /api/admin/rules { token, action: 'check' | 'publish' }, for OWNER_USERNAME only.
// What gets published is always the file database.rules.json this very site was built with, byte for byte. Nothing from the
// request goes in, so the worst a stolen sign-in could do here is publish the right rules again.
// It never goes back to older rules (rulesVersion), and stops if the live rules have a part the file doesn't, or can't be read.
// Since 2026-12-31 it also happens by itself (the user: "Build auto publish"), see rulesAuto at the end.
const LIVE = 'https://liquidalt-default-rtdb.firebaseio.com/.settings/rules.json';
const SCOPE = 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
const BY_HAND = 'Publish them by hand with the two links.';

// (a copy without a service account, FIRESTORE_BEARER, never asks the real database)
const rulesUrl = env => env.RTDB_RULES_URL || (env.FIRESTORE_BEARER ? '' : LIVE);
// the rules as data, or null. Rules typed into Firebase's page may have comments and a comma too many, which JSON doesn't: they
// go first, and what stands inside quotes stays.
const plain = text => String(text).replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, q) => q || ' ').replace(/("(?:[^"\\]|\\.)*")|,(?=\s*[}\]])/g, (_, q) => q || '');
const read = text => { try { const r = JSON.parse(plain(text)).rules; return r && typeof r === 'object' && !Array.isArray(r) ? r : null; } catch (_) { return null; } };
const sorted = v => (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const same = (a, b) => !!a && !!b && JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const versionOf = rules => Number((/'(\d+)'/.exec(String((((rules || {}).rulesVersion || {}).$v || {})['.read'] || '')) || [])[1]) || 0;

// A rule that lets anyone in: one of its ways in (what stands between the outer ||) never asks who it is (auth), it's for those
// who aren't signed in, or a plain "true" stands in it (what's compared with true is fine)
const anyone = x => {
  if (/^[\s(]*false[\s)]*$/.test(x)) return false;
  const bare = x.replace(/'(?:[^'\\]|\\.)*'/g, '').replace(/[!=]==?\s*(?:true|false)\b/g, '');
  if (/\btrue\b/.test(bare) || /\bauth\s*===?\s*null\b|\bnull\s*===?\s*auth\b/.test(bare)) return true;
  const ways = s => {
    s = s.trim();
    let deep = 0, from = 0, closes = -1; const out = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') deep++;
      else if (s[i] === ')') { if (!--deep && closes < 0) closes = i; }
      else if (!deep && s[i] === '|' && s[i + 1] === '|') { out.push(s.slice(from, i)); from = i + 2; i++; }
    }
    if (out.length) return [...out, s.slice(from)].flatMap(ways);
    return s[0] === '(' && closes === s.length - 1 ? ways(s.slice(1, -1)) : [s];   // (the whole in brackets: look inside)
  };
  return ways(bare).some(w => !/\bauth\b/.test(w));
};
// Why the file must not go out, or '' if it may: Frixion's rules never open the whole database and never say just "true"
export function rulesProblem(rules) {
  if (!rules) return 'it can\'t be read';
  if (!versionOf(rules)) return 'it has no number';
  if (Object.keys(rules).some(k => k.startsWith('.'))) return 'it has a rule for the whole database';
  const open = v => Object.entries(v).some(([k, x]) => (x && typeof x === 'object' ? open(x) : (k === '.read' || k === '.write') && anyone(String(x))));
  return open(rules) ? 'a part of it is open for everyone' : '';
}
// What the live rules have and the file doesn't, as paths. With a raised number only whole sections count (inside one, things may
// go); with the same number everything does, because then the file could be an older one whose number nobody raised.
export function rulesLost(live, file) {
  const deep = versionOf(live) === versionOf(file), out = [];
  const go = (a, b, at) => { for (const k of Object.keys(a)) { const n = a[k]; if (!b || typeof b !== 'object' || !(k in b)) out.push(at + k); else if (deep && n && typeof n === 'object') go(n, b[k], at + k + '/'); } };
  go(live, file, ''); return out;
}
// the live rules next to the file: 'published' (the same), 'old', or 'newer' (another site has a newer Frixion already)
export function rulesState(live, file) {
  if (same(live, file)) return 'published';
  return versionOf(live) > versionOf(file) ? 'newer' : 'old';
}

// Compares the live rules with the file and publishes it ('check' only compares). `said.n` is the file's number, also when it stops
async function work(env, request, { fail, googleToken }, action, who, said = {}) {
  const url = rulesUrl(env);
  if (!url || !env.ASSETS) fail(503, 'This site can\'t publish rules. ' + BY_HAND);
  const own = await env.ASSETS.fetch(new Request(new URL('/database.rules.json', request.url)));
  const text = own.ok ? await own.text() : '', file = read(text), problem = rulesProblem(file), n = versionOf(file);
  said.n = n;
  if (problem) { console.error('rules: the file is refused,', problem); fail(500, `The rules file on this site is wrong: ${problem}. Nothing was changed.`); }

  const ask = async init => {
    let r = null, why = '';
    try {
      r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await googleToken(env, SCOPE) } });
      if (r.ok) return await r.text();
      why = (await r.text().catch(() => '')).slice(0, 300);
    } catch (e) { why = String((e && e.message) || e); }
    console.error('rules:', (init && init.method) || 'GET', r ? r.status : 'no answer', why);
    if (r && r.status === 400) fail(502, 'Firebase refused the rules file. Nothing was changed. Tell Claude.');
    if (r && (r.status === 401 || r.status === 403)) fail(502, 'Frixion\'s Google key isn\'t allowed to change the rules. ' + BY_HAND, { code: 'rules-key' });
    fail(502, 'Firebase didn\'t answer. Try again in a minute.');
  };
  const live = read(await ask()), state = rulesState(live, file);
  if (action === 'check' || state === 'published') return { ok: true, state, n };
  // (by itself only with a raised number: the same number with other words means somebody changed the live rules by hand)
  if (action === 'auto' && versionOf(live) >= n) return { ok: true, state, n };
  if (state === 'newer') fail(409, 'The published rules are newer than this site. Nothing was changed.');
  if (!live) fail(409, 'The published rules can\'t be read, so nothing was changed. Tell Claude.');
  const lost = rulesLost(live, file);
  if (lost.length) fail(409, `The published rules have a part that isn't in Frixion's file: ${lost.slice(0, 5).join(', ').slice(0, 200)}. Nothing was changed. Tell Claude.`);
  await ask({ method: 'PUT', body: text });
  if (!same(read(await ask()), file)) fail(502, 'Firebase took the rules but doesn\'t show them yet. Press Check Again in a minute.');
  console.log('rules: published', n, 'by', who);
  return { ok: true, state: 'published', n, done: true };
}

export async function rulesRoute(env, request, { token, action }, D) {
  const { caller, mine, fsGetMany, resolveEffectiveUser, isRoot, fail, slowDown, fsGet } = D;
  const me = await caller(env, token);
  const [prof] = await fsGetMany(env, [`users/${me.name}`]);
  const u = await resolveEffectiveUser(env, me.name, mine(prof, me));
  if (!isRoot(env, me.name) || u.sfMode === true) fail(403, 'Only the Owner of Frixion can publish rules.');
  if (action !== 'check' && action !== 'publish') fail(400, 'Unknown action.');
  slowDown('rules:' + me.name, 20);

  const r = await work(env, request, D, action, me.name);
  if (action === 'check') r.auto = await fsGet(env, AUTO).catch(() => null);
  return r;
}

// ---------- By itself (2026-12-31) ----------
// POST /api/admin/rules-auto asks for a look, and so does every opened Frixion (GET /api/admin/ip). The Discord bridge's timer
// sends the first one every minute (functions/api/discord, askRules), so nobody has to be on Frixion.
// Neither needs a sign-in: nothing from the request goes in, and all that can come of it is that the right rules are online.
// Only the main site itself does it, never a branch's preview. To take something back: change the file and raise the number again.
const MAIN = 'frixionbeta.pages.dev', MIN = 60000;
// What happened last, for the Owner's Database tab and for whoever asks the database: { n: the file's number, at, ok: these
// rules are online, self: published by itself, why: what stopped it }. Only the server reads it.
const AUTO = 'referralCodes/rules_auto';
let next = 0, told = '';
export async function rulesAuto(env, request, D) {
  const now = Date.now();
  if (env.RTDB_RULES_URL ? !env.RULES_AUTO : new URL(request.url).hostname !== MAIN) return { ok: true, state: 'off' };   // (a test says so with RULES_AUTO)
  if (now < next) return { ok: true, state: 'waiting' };
  next = now + 5 * MIN;   // (after something went wrong)
  const said = { n: 0 };
  let why = '', r = null;
  try {
    r = await work(env, request, D, 'auto', 'itself', said);
    next = now + 60 * MIN;   // (a new version of Frixion starts this file anew, and with it the clock)
    if (r.state !== 'published') return { ok: true, state: r.state };
  } catch (e) {
    if (!(e && e.status)) console.error('rules: by itself,', e);
    why = e && e.status ? e.message : 'Something went wrong.';
  }
  // (written down once: not again by every start of this file, and not the same trouble every 5 minutes)
  const key = said.n + why, self = !!(r && r.done);
  if (self || key !== told) {
    const was = self ? null : await D.fsGet(env, AUTO);
    if (!was || was.n !== said.n || was.why !== why) await D.fsPatch(env, AUTO, { n: said.n, at: now, ok: !why, self, why });
    told = key;
  }
  return { ok: !why, state: why ? 'stopped' : 'published', ...(self ? { done: true } : {}) };
}
