// The word filter on the server (request 147, functions/_lib/frixion-filter.js): same results as the page's
// applyMessageFilter, Owner and Co-Owner exempt, master switch, and that the routes that carry text use it.
// No database needed: node supabase/tests/t-filter.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { censor, censorFor, censorWord, filterExempt, buildFilterRegex, resetFilterCache } from '../../functions/_lib/frixion-filter.js';

let bad = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) { bad++; if (extra !== undefined) console.log('     ', extra); } };
const read = p => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

// 1. the same matching as script.js (its functions are pulled out of the file and run)
const src = read('../../script.js');
const grab = re => { const m = src.match(re); if (!m) throw new Error('not found in script.js: ' + re); return m[0]; };
const pageCode = [grab(/const LEET_CLASSES = [^\n]*/), grab(/const filterLetters = [^\n]*/), grab(/const SHORT_FORM_RE = [^\n]*/), grab(/function buildFilterRegex\(word\) \{[\s\S]*?\n\}/), grab(/function censorWord\(text, word\) \{[\s\S]*?\n\}/)].join('\n');
const { pageRegex, pageCensor } = new Function(pageCode + '\nreturn { pageRegex: buildFilterRegex, pageCensor: censorWord };')();
const words = ['zorbo', 'b4d word', 'Ass', '!!!'];
const samples = ['zorbo', 'Z0RB0 rocks', 'z o r b o', 'zzorrbboo', 'a zorbo. and b4dword', 'bad word', 'class assist', 'ASS', 'a$$ hat', 'plain', 'zorboz', '1zorbo'];
for (const s of samples) for (const w of words) {
  const a = pageRegex(w), b = buildFilterRegex(w);
  check(`same match as the page: "${w}" in "${s}"`, (a ? s.replace(a, '#') : s) === (b ? s.replace(b, '#') : s));
}
for (const [word, text, want] of [
  ['hell', "he'll be there, h3ll", "he'll be there, [CENSORED]"], ['ass', '4 $55, a$$', '4 $55, [CENSORED]'], ['a$$', 'I have a dog, ass', 'I have a dog, [CENSORED]'],
  ['zorbot', "zorbo't, can't, 4:55", "[CENSORED], can't, 4:55"], ['ass', "as's @$$ 4$$ $4.55", '[CENSORED] [CENSORED] [CENSORED] $4.55'], ['were', "we're here", "we're here"],
  ['1488', '1488 x', '[CENSORED] x'], ['\u043f\u0440\u0438\u0432\u0435\u0442', '\u041f\u0440\u0438\u0432\u0435\u0442, x', '[CENSORED], x'], ['ass', '\u00e9ass', '\u00e9ass'],
]) check(`"${word}" in "${text}"`, pageCensor(text, word) === want && censorWord(text, word) === want, [pageCensor(text, word), censorWord(text, word)]);

// 2. censor()
const cfg = { words: ['zorbo', 'ass'], disabledWords: ['ass'], enabled: true };
check('a listed word is censored', censor(cfg, 'hi Z0rb0!') === 'hi [CENSORED]!');
check('a disabled word is left', censor(cfg, 'ass') === 'ass');
check('whole words only', censor(cfg, 'zorboz class') === 'zorboz class');
check('master switch off', censor({ ...cfg, enabled: false }, 'zorbo') === 'zorbo');
check('no config = no filtering', censor(null, 'zorbo') === 'zorbo' && censor({}, 'zorbo') === 'zorbo');
check('non-strings pass through', censor(cfg, undefined) === undefined && censor(cfg, 5) === 5);

// 3. who is exempt
check('Owner and Co-Owner are exempt', filterExempt({ owner: true }) && filterExempt({ coowner: true }));
check('...but not while /sfmode is on', !filterExempt({ owner: true, sfMode: true }) && !filterExempt({ coowner: true, sfMode: true }));
check('Admins and everyone else are not', !filterExempt({ op: true }) && !filterExempt({}) && !filterExempt(null));

// 4. censorFor reads config/filter, keeps it a short while, and survives a failed read
let reads = 0, doc = { words: ['zorbo'], enabled: true };
const fsGet = async (env, path) => { reads++; if (path !== 'config/filter') throw new Error('wrong path ' + path); if (doc === 'boom') throw new Error('db down'); return doc; };
resetFilterCache();
check('a player\'s text is censored', await censorFor({}, fsGet, {}, 'a zorbo note') === 'a [CENSORED] note');
await censorFor({}, fsGet, {}, 'again'); await censorFor({}, fsGet, null, 'webhook zorbo');
check('config/filter is read once for a burst of requests', reads === 1, reads);
check('a webhook (no sender) is censored', await censorFor({}, fsGet, null, 'zorbo') === '[CENSORED]');
check('an Owner\'s text is left alone, with no read needed', await censorFor({}, fsGet, { owner: true }, 'zorbo') === 'zorbo');
check('empty text stays empty', await censorFor({}, fsGet, {}, '') === '');
resetFilterCache(); doc = 'boom';
check('if config/filter can\'t be read the text still goes through (nothing to filter with)', await censorFor({}, fsGet, {}, 'zorbo') === 'zorbo');

// 5. the routes that carry text use it (the server route tests need the local stack: supabase/tests/t-server.mjs)
const admin = read('../../functions/api/admin/[[path]].js');
const count = re => (admin.match(re) || []).length;
check('Orb gift notes use the filter', /const text = await censorFor\(env, fsGet, u, rawNote\);[^\n]*\n[\s\S]{0,2500}note: text, status: 'gift'/.test(admin));
check('loan request notes use the filter', /const text = await censorFor\(env, fsGet, u, rawNote\);[^\n]*\n\s*assertNotBricked[\s\S]{0,1500}note: text, status: 'asked'/.test(admin));
check('trade offer and counter notes use the filter', /const note = await censorFor\(env, fsGet, u, rawNote\)/.test(admin) && /const text = await censorFor\(env, fsGet, u, rawNote\);[^\n]*\n\s*made = /.test(admin));
check('webhook text and names use the filter', /const text = await censorFor\(env, fsGet, null, rawText\)/.test(admin) && /const name = await censorFor\(env, fsGet, null, named/.test(admin));
check('the notes are only built once, then filtered', count(/rawNote = String\(/g) === 4, count(/rawNote = String\(/g));

console.log(bad ? `\n${bad} FAILED` : '\nall passed');
process.exit(bad ? 1 : 0);
