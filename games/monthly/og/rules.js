// OG Frixion's rules, shared by the page and the server (functions/_lib/frixion-monthly.js): every version of Frixion one after another,
// what has to be done in them, and what it pays. The versions themselves are the real ones (old/, page.js). Everything else (its own Orbs,
// items, bests) is only for looking at and lies in the save.
// A task: [key, text, how often, least seconds since the last one, extra?]. An extra one isn't needed for the update. Versions without a
// task are there to look at: the next update is ready at once. The keys: tasks.js knows how each one is seen.
const X = 1, V = (v, ...tasks) => ({ v, tasks: tasks.map(([k, text, n = 1, s = 3, x = 0]) => ({ k, text, n, s, x: !!x })) });
export const VERSIONS = [
  V('1.0', ['say', 'Send 3 messages', 3, 6], ['chan', 'Open 3 channels of the server Frixion', 3], ['server', 'Create a server of your own', 1, 4], ['prem', 'Unlock Frixion Premium', 1, 2], ['themes', 'Try all 5 Premium themes', 5, 4, X]),
  V('1.1', ['admin', 'Open the Admin Panel. The password is the name of this website, in small letters', 1, 5], ['color', 'Pick another color for your picture', 1, 2], ['say', 'Send 10 messages', 10, 15, X]),
  V('1.2', ['react', 'React to 5 messages', 5, 6], ['emoji', 'Publish an emoji of your own in the Admin Panel', 1, 6], ['emojis', 'React with 10 different emoji', 10, 10, X]),
  V('1.3', ['log', 'Read the Update Log in User Settings', 1, 2], ['newchan', 'Give your server 3 more channels', 3, 8]),
  V('1.4', ['pin', 'Pin a message', 1, 2], ['search', 'Search for a word in a channel', 1, 3], ['mute', 'Mute a channel', 1, 2]),
  V('1.5', ['quest', 'Finish a Quest and take its Orbs', 1, 5], ['quest', 'Finish 3 Quests', 3, 20, X], ['prem2', 'Buy 30 days of Premium with Orbs', 1, 5, X], ['ash', 'Switch to the theme Ash or Onyx', 1, 2, X]),
  V('1.6', ['bio', 'Write something about yourself on your profile', 1, 4], ['cat', 'Make a channel category in your server', 1, 3], ['code', 'Redeem a code', 1, 4, X]),
  V('1.7', ['phone', 'Look at Frixion the way phones see it', 1, 2], ['grad', 'Give your profile a gradient banner', 1, 3, X]),
  V('1.9', ['sticker', 'Publish a sticker in the Admin Panel and send it', 1, 6], ['status', 'Change your status', 1, 2]),
  V('2.0'), V('2.1', ['pic', 'Upload a profile picture', 1, 3]), V('2.2'),
  V('2.3', ['reply', 'Reply to a message', 1, 3], ['edit', 'Edit one of your messages', 1, 3]),
  V('2.5'), V('2.6'), V('2.7'),
  V('2.8', ['poll', 'Make a poll', 1, 5], ['vote', 'Vote in a poll', 1, 2], ['explore', 'Open Explore Servers', 1, 2]),
  V('2.9'),
  V('3.0', ['role', 'Create a role in your server', 1, 4], ['buy', 'Buy something in the Shop', 1, 4], ['own', 'Own 4 Shop items', 4, 10, X]),
  V('3.5', ['g:snake', 'Snake: reach 12', 12, 10], ['g:stack', 'Stack Tower: reach 10', 10, 10], ['g:cookie', 'Cookie Clicker: bake 5,000 cookies', 5000, 20], ['g:snake', 'Snake: reach 30', 30, 20, X], ['g:typing', 'Typing Sprint: reach 30', 30, 15, X]),
  V('4.0', ['g:gg', 'Grow a Garden: earn 500 Sheckles', 500, 30], ['g:merge', 'Blox Merge: make a 256', 256, 30], ['g:gg', 'Grow a Garden: earn 20,000 Sheckles', 20000, 60, X], ['g:merge', 'Blox Merge: make a 1,024', 1024, 60, X]),
  V('4.2', ['g:simon', 'Color Simon: reach round 6', 6, 20], ['g:aim', 'Aim Trainer: hit 20', 20, 15], ['g:brick', 'Brick Breaker: score 300', 300, 20, X]),
  V('4.8', ['g:blast', 'Block Blast: clear 5 lines in one game', 5, 20], ['g:crush', 'Orb Crush: score 500', 500, 30], ['g:blast', 'Block Blast: clear 15 lines in one game', 15, 40, X]),
  V('4.21', ['own', 'Own 8 Shop items', 8, 5], ['own', 'Own 12 Shop items', 12, 10, X]),
  V('4.22', ['file', 'Send a file', 1, 3]), V('4.23'), V('4.24'), V('4.25'), V('4.26'),
  V('4.28'), V('4.29'),
  V('4.30', ['phone', 'Look at the new phone layout', 1, 2]), V('4.31'),
  V('4.32', ['format', 'Send messages in bold, in italics and as a list', 3, 6], ['g:cookie', 'Cookie Clicker: bake 1,000,000 cookies', 1e6, 60, X]),
  V('4.33', ['thread', 'Start a thread', 1, 4], ['spoiler', 'Send a spoiler', 1, 3]),
  V('4.34'),
  V('4.35', ['oc', 'Enter the first Overcontrol RNG', 1, 4], ['ocroll', 'Roll 20 times in it', 20, 15], ['ocroll', 'Roll 100 times in it', 100, 60, X]),
  V('4.36'),
  V('4.37', ['oc', 'Enter Overcontrol RNG 2.0', 1, 4]), V('4.38'), V('4.39'), V('4.40'), V('4.41'), V('4.42'), V('4.43'), V('4.44'), V('4.45'),
  V('4.46', ['oc', 'Enter Overcontrol RNG 2.7', 1, 4], ['ocroll', 'Roll 50 times in it', 50, 30, X]),
  V('4.47'), V('4.48'),
  V('4.49', ['g:geo', 'Liquid Dash: score 60', 60, 20], ['g:geo', 'Liquid Dash: score 150', 150, 40, X]),
  V('4.50'), V('4.51'), V('4.52'), V('4.53'), V('4.54'), V('4.55'),
  V('4.56', ['g:memory', 'Memory Match: finish a board', 1, 10], ['g:simon', 'Color Simon: reach round 12', 12, 30, X]),
  V('4.57'), V('4.58'), V('4.59'),
  V('4.60', ['dnd', 'Switch to Do Not Disturb', 1, 2]), V('4.61'),
  V('4.62', ['eggs', 'Find 5 of the 50 easter eggs', 5, 15], ['eggs', 'Find 12 easter eggs', 12, 60, X], ['eggs', 'Find 25 easter eggs', 25, 90, X]),
  V('4.63'),
  V('4.64', ['g:maze', 'Mouse Maze: clear 3 levels', 3, 20], ['g:maze', 'Mouse Maze: clear 10 levels', 10, 60, X]),
  V('4.65', ['own', 'Own 14 Shop items', 14, 5]), V('4.66'), V('4.67'), V('4.68'),
  V('4.69', ['event', 'Plan an event in your server', 1, 4]), V('4.70'), V('4.71'),
  V('4.72', ['own', 'Own 18 Shop items', 18, 5]), V('4.73'),
  V('4.74', ['g:geo', 'Liquid Dash: score 100', 100, 30], ['g:snake', 'Snake: reach 50', 50, 40, X]), V('4.75'), V('4.76'),
  V('4.77', ['book', 'Bookmark a message', 1, 2], ['forward', 'Forward a message', 1, 3]),
  V('4.78', ['rush', 'Buy 5 items of the Shop Rush', 5, 10], ['rush', 'Buy 20 items of the Shop Rush', 20, 30, X]),
  V('4.79'), V('4.80'), V('4.81'), V('4.82'), V('4.83'),
  V('4.84'), V('4.85'),
  V('4.86', ['font', 'Buy a font', 1, 3], ['chess', 'Beat Sapphire at chess', 1, 60, X]),
  V('4.87'), V('4.88'),
  V('4.89', ['title', 'Wear a title', 1, 3]), V('4.90'), V('4.91'),
  V('4.92'), V('4.94'), V('4.95'), V('4.96'),
  V('4.97', ['own', 'Own 40 Shop items', 40, 10], ['last', 'Tell the others how it was', 1, 5], ['eggs', 'Find 40 easter eggs', 40, 60, X]),
];
export const ALL = VERSIONS.length, MOST = VERSIONS.reduce((n, c) => n + c.tasks.length, 0);
// g: one character for each version (0-9, a-v): which of its tasks are done. c: the version somebody is on, at: when they came to it,
// t: when their last task was done, got: the goals that are paid
export const fresh = () => ({ g: '0'.repeat(ALL), c: 0, at: 0, t: 0, end: 0, got: [] });
export const bits = (v, i) => parseInt(String(v.g || '')[i] || '0', 32) || 0, has = (v, i, k) => !!(bits(v, i) & 1 << k);
export const ready = (v, i) => VERSIONS[i].tasks.every((t, k) => t.x || has(v, i, k));
export const count = v => VERSIONS.reduce((n, c, i) => n + c.tasks.filter((t, k) => has(v, i, k)).length, 0);
export const score = v => count(v) * 100 + (v.c || 0) + (v.end ? 1 : 0), readScore = n => ({ tasks: Math.floor(n / 100), c: Math.min(ALL - 1, n % 100), end: n % 100 >= ALL });
export const GOALS = [{ at: 12, orbs: 1000 }, { at: 30, orbs: 3000 }, { at: 48, orbs: 6000 }, { at: 65, orbs: 10000 }, { at: 80, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const n = count(v), l = GOALS.filter(g => n >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(v.c >= 9 ? ['lim_x_bd_twozero'] : []), ...(v.end ? ['lim_x_bd_today'] : []), ...(count(v) >= 80 ? ['lim_x_ti_sinceone'] : [])];
export const act = {
  // one task is done: of the version somebody is on, or of one before
  task(v, q, now, fail) {
    const i = q.c, k = q.k; if (!Number.isInteger(i) || !Number.isInteger(k) || !(i >= 0 && i < ALL) || !(k >= 0 && k < VERSIONS[i].tasks.length)) fail(400, 'That does not exist.');
    if (i > v.c) fail(409, 'This version is still to come.'); if (has(v, i, k)) return { orbs: 0, items: [] }; if (now - Math.max(v.t, i === v.c ? v.at : 0) < VERSIONS[i].tasks[k].s * 1000) fail(409, 'That was too fast.');
    v.g = v.g.slice(0, i) + (bits(v, i) | 1 << k).toString(32) + v.g.slice(i + 1); v.t = now; return { orbs: pay(v), items: items(v), fresh: 1 };
  },
  next(v, q, now, fail) {
    if (q.c !== v.c || v.end) fail(409, 'That is not your version any more.'); if (!ready(v, v.c)) fail(409, 'Something is still missing for this update.');
    if (v.c < ALL - 1) { v.c++; v.at = now; } else v.end = now; return { orbs: 0, items: items(v) };
  },
};
export const begin = (v, now) => { if (!v.at) v.at = v.t = now; };
export const gift = {
  versions: (v, n) => { for (let i = 0; i < Math.min(n, ALL) && !v.end; i++) { const all = VERSIONS[v.c].tasks.reduce((b, t, k) => b | (t.x ? 0 : 1 << k), bits(v, v.c)); v.g = v.g.slice(0, v.c) + all.toString(32) + v.g.slice(v.c + 1); if (v.c < ALL - 1) { v.c++; v.at = Date.now(); } else v.end = Date.now(); } },
  orbs: (v, n) => { v.gift = (v.gift || 0) + n; },
};
