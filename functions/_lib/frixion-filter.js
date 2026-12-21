// The word filter on the server (request 147). The page already censors chat messages with config/filter
// (applyMessageFilter in script.js); any text that goes through a server route before other people see it
// (loan and gift notes, trade notes, webhook posts) has to go through the same rules here, or the filter is easy to skip.
// Keep buildFilterRegex and the leet table in step with script.js.
const LEET_CLASSES = { a: 'a4@', b: 'b8', e: 'e3', g: 'g9', i: 'i1!|', l: 'l1', o: 'o0', s: 's5$', t: 't7', z: 'z2' };

export function buildFilterRegex(word) {
  const chars = String(word).toLowerCase().split('').filter(c => /[a-z0-9]/.test(c));
  if (!chars.length) return null;
  const parts = chars.map(c => (LEET_CLASSES[c] ? `[${LEET_CLASSES[c]}]` : c) + '+');
  try { return new RegExp(`(?<![a-z0-9])${parts.join('[^a-z0-9]*')}(?![a-z0-9])`, 'gi'); } catch (e) { return null; }
}

// cfg is config/filter: { words, disabledWords, enabled }. Off when enabled is false.
export function censor(cfg, text) {
  const d = cfg || {};
  if (d.enabled === false || typeof text !== 'string' || !text) return text;
  const words = Array.isArray(d.words) ? d.words : [], off = Array.isArray(d.disabledWords) ? d.disabledWords : [];
  let out = text;
  for (const w of words) {
    if (off.includes(w)) continue;
    const re = buildFilterRegex(w);
    if (re) out = out.replace(re, '[CENSORED]');
  }
  return out;
}

// Owner and Co-Owner are exempt, unless /sfmode is on (then they act like a normal player, as on the page).
export const filterExempt = u => !!(u && !u.sfMode && (u.owner === true || u.coowner === true));

// config/filter changes rarely, so each server instance keeps it for a short while instead of reading it every time.
const TTL = 20000;
let cache = null;
export function resetFilterCache() { cache = null; }
async function loadFilter(env, fsGet) {
  if (cache && Date.now() - cache.at < TTL) return cache.cfg;
  let cfg = null;
  try { cfg = await fsGet(env, 'config/filter'); } catch (e) { cfg = cache ? cache.cfg : null; }
  cache = { at: Date.now(), cfg };
  return cfg;
}

// The text, censored for this sender (u is their profile; null for text with no sender, like a webhook).
export async function censorFor(env, fsGet, u, text) {
  if (typeof text !== 'string' || !text || filterExempt(u)) return text;
  return censor(await loadFilter(env, fsGet), text);
}
