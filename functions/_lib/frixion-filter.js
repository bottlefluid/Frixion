// The word filter on the server (request 147). The page already censors chat messages with config/filter
// (applyMessageFilter in script.js); any text that goes through a server route before other people see it
// (loan and gift notes, trade notes, webhook posts) has to go through the same rules here, or the filter is easy to skip.
// Keep buildFilterRegex, censorWord and the leet table in step with script.js (and fx.censor_word in supabase/sql).
const LEET_CLASSES = { a: 'a4@', b: 'b8', e: 'e3', g: 'g9', i: 'i1!|', l: 'l1', o: 'o0', s: 's5$', t: 't7', z: 'z2' };

// The letters and numbers of a filtered word, in any alphabet; $ and @ in it count as the s and a they stand for.
const filterLetters = word => [...String(word).toLowerCase().replace(/\$/g, 's').replace(/@/g, 'a')].filter(c => /[\p{L}\p{N}\p{M}]/u.test(c));
export function buildFilterRegex(word) {
  const chars = filterLetters(word);
  if (!chars.length) return null;
  const parts = chars.map(c => (LEET_CLASSES[c] ? `[${LEET_CLASSES[c]}]` : c) + '+');
  try { return new RegExp(`(?<![\\p{L}\\p{N}])${parts.join('[^\\p{L}\\p{N}]*')}(?![\\p{L}\\p{N}])`, 'giu'); } catch (e) { return null; }
}
// "he'll" isn't "hell", and numbers alone ("4 $55") aren't a word made of letters.
const SHORT_FORM_RE = /^(?:(?:s?he|we|i|it|you|they|who|that|there|here|where|what|how|let)['\u2019](?:ll|re|ve|s|d|m)|(?:ca|do|wo|is|are|was|were|has|have|had|did|does|could|would|should|might|must|need|ai)n['\u2019]t)$/i;
export function censorWord(text, word) {
  const re = buildFilterRegex(word);
  if (!re) return text;
  const lettered = /\p{L}/u.test(word), quoted = /['\u2019]/.test(word);
  return text.replace(re, hit => ((lettered && !/\p{L}|[@!|]|\$\$/u.test(hit)) || (!quoted && SHORT_FORM_RE.test(hit)) ? hit : '[CENSORED]'));
}

// cfg is config/filter: { words, disabledWords, enabled }. Off when enabled is false.
export function censor(cfg, text) {
  const d = cfg || {};
  if (d.enabled === false || typeof text !== 'string' || !text) return text;
  const words = Array.isArray(d.words) ? d.words : [], off = Array.isArray(d.disabledWords) ? d.disabledWords : [];
  let out = text;
  for (const w of words) {
    if (off.includes(w)) continue;
    out = censorWord(out, w);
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
