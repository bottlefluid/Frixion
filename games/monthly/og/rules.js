// OG Frixion's rules, shared by the page and the server (functions/_lib/frixion-monthly.js): the old versions one after another, what
// has to be done in each of them, and what it pays. Everything else (its own Orbs, items, bests) is only for looking at and lies in the save.
// A task: [key, text, how often, least seconds since the last one]. The last task of every version is the extra one: it isn't needed for
// the update. A key with w: opens a window (play1.js, play2.js), with g: a mini-game of today's Frixion with progress of its own.
const V = (v, title, ...tasks) => ({ v, title, tasks: tasks.map(([k, text, n = 1, s = 3], i) => ({ k, text, n, s, x: i === tasks.length - 1 })) });
export const VERSIONS = [
  V('1.0', 'Frixion launches', ['say', 'Send 3 messages', 3, 6], ['channels', 'Open all 3 channels of the server Frixion', 3], ['server', 'Create a server of your own', 1, 4], ['premium', 'Unlock Frixion Premium and pick one of its themes'], ['themes', 'Try all 5 Premium themes', 5, 4]),
  V('1.1', 'Simpler sign-ups and an Admin Panel', ['w:lock', 'Find the password of the Admin Panel', 1, 8], ['w:pairs', 'Replace every emoji icon with a line icon', 1, 12], ['w:lock:fast', 'Find a password within 5 tries', 1, 6]),
  V('1.2', 'Reactions and custom emoji', ['react', 'React to 5 messages', 5, 6], ['shorts', 'Find :rocket:, :pizza: and :ghost: in the emoji picker', 3, 5], ['w:maker', 'Publish an emoji for the server', 1, 4], ['reacts', 'React with 12 different emoji', 12, 8]),
  V('1.3', 'Visual overhaul and Update Log', ['log', 'Open the Update Log', 1, 2], ['w:bugs:1', 'Find the 10 things that are out of line', 1, 15], ['w:bugs:1:fast', 'Find all 10 in under 90 seconds', 1, 10]),
  V('1.4', 'Title bar, pins, and search', ['find', 'Answer 3 questions about #archive. The search helps', 3, 15], ['pin', 'Pin the oldest message in #archive', 1, 4], ['mute', 'Mute #noise', 1, 2], ['find:all', 'Answer all 8 questions', 8, 15]),
  V('1.5', 'Orbs, Quests, and Premium subscriptions', ['quests', 'Finish 3 Quests', 3, 15], ['w:filter:1', 'Teach the message filter: get through one shift', 1, 25], ['onyx', 'Buy 30 days of Premium and switch to Onyx', 1, 3], ['w:filter:1:clean', 'Finish a shift without a mistake', 1, 25]),
  V('1.6', 'Friends, profiles, group DMs, and gifting', ['profile', 'Give your profile a banner color and a bio', 1, 5], ['w:sort', 'Put 12 channels into their categories', 1, 12], ['codes', 'Redeem 3 codes. They are hidden all over this Frixion', 3, 8], ['codes:all', 'Redeem all 6 codes', 6, 8]),
  V('1.7', 'Mobile support and gradient banners', ['swap', 'Open 4 conversations in the phone layout', 4, 6], ['w:bugs:2', 'Find 8 mistakes in the phone layout', 1, 12], ['gradient', 'Give your profile a gradient banner', 1, 2], ['w:bugs:2:fast', 'Find all 8 in under 60 seconds', 1, 8]),
  V('1.8', 'Online status, uploads, GIFs, and stickers', ['w:pipes:1', 'Connect the uploads: 4 boards', 4, 20], ['stickers', 'Send 3 different stickers', 3, 5], ['status', 'Give yourself a status', 1, 2], ['w:pipes:1:all', 'Finish board 6', 6, 15]),
  V('2.0', 'Custom avatars and swipe gestures', ['w:slide', 'Put your profile picture back together', 1, 12], ['swipe', 'Swipe through 6 conversations', 6, 6], ['w:slide:big', 'Put the big picture back together', 1, 30]),
  V('2.3', 'Editing, replies, and full emoji reactions', ['reply', 'Reply to 2 messages', 2, 5], ['edit', 'Edit one of your messages', 1, 3], ['w:typos', 'Correct 8 messages', 1, 25], ['w:typos:clean', 'Correct 8 messages in under 75 seconds', 1, 20]),
  V('2.8', 'Polls and server discovery', ['poll', 'Make a poll', 1, 5], ['vote', 'Vote in 2 polls', 2, 3], ['lost', 'Find the lost server. Every public server hides one word of its invite', 1, 20], ['servers', 'Say hello in all 6 public servers', 6, 12]),
  V('2.12', 'The Sapphire bot', ['w:purge', 'Clean 5 channels with /purge', 1, 20], ['slash', 'Use 4 different slash commands', 4, 6], ['w:quiz:1', 'Answer 8 of Sapphire\'s 10 questions', 1, 15], ['w:purge:clean', 'Clean 5 channels without a mistake', 1, 18]),
  V('2.13', 'Shop themes with real gradients', ['w:mix', 'Mix 5 gradients', 1, 20], ['shop', 'Buy a theme, a decoration and a nameplate', 3, 5], ['w:mix:clean', 'Mix 5 gradients, each at least 97% right', 1, 25]),
  V('3.0', 'Server Roles', ['w:roles', 'Hand out the roles: 4 servers', 4, 35], ['role', 'Make yourself a role with a color', 1, 4], ['w:roles:all', 'Finish server 7', 7, 30]),
  V('3.1', 'Games, Orbs and bigger menus', ['g:snake:15', 'Snake: reach 15', 15, 10], ['g:cookie:50000', 'Cookie Clicker: bake 50,000 cookies', 50000, 25], ['g:stack:12', 'Stack Tower: reach 12', 12, 10], ['g:connect4:1', 'Connect Four: win a game', 1, 10], ['g:snake:35', 'Snake: reach 35', 35, 20]),
  V('3.4', 'Invites, mutes and bans', ['w:filter:2', 'Work through 2 shifts as a moderator', 2, 50], ['g:sweeper:1', 'Orb Sweeper: clear a board', 1, 15], ['w:filter:2:clean', 'Finish a moderator\'s shift without a mistake', 1, 30]),
  V('3.8', 'Apps and Wordle', ['w:word', 'Solve 3 words', 3, 20], ['g:typing:30', 'Typing Sprint: clear 30 words', 30, 15], ['w:word:fast', 'Solve a word within 3 guesses', 1, 5]),
  V('4.0', 'Grow a Garden, and Null rarity', ['g:growgarden:1500', 'Grow a Garden: own 1,500 Sheckles', 1500, 40], ['g:merge:512', 'Blox Merge: make a 512', 512, 40], ['g:cookie:1000000', 'Cookie Clicker: bake 1,000,000 cookies', 1e6, 40]),
  V('4.1', 'Account Terminated', ['w:appeal', 'Get your account back', 1, 40], ['g:simon:8', 'Color Simon: reach round 8', 8, 25], ['g:simon:14', 'Color Simon: reach round 14', 14, 40]),
  V('4.5', 'Music in the Shop', ['w:rhythm:1', 'Play the first song to its end', 1, 30], ['w:rhythm:2', 'Play the second song to its end', 1, 30], ['w:rhythm:90', 'Hit 90% of any song', 90, 30]),
  V('4.13', 'Liquid glass', ['w:bugs:3', 'Find the 12 cracks in the glass', 1, 20], ['w:pipes:2', 'Connect the glass: boards 7 to 9', 9, 40], ['w:bugs:3:fast', 'Find all 12 in under 2 minutes', 1, 15]),
  V('4.32', 'Text formatting, threads and spoilers', ['w:format', 'Write 8 messages the way they look', 8, 40], ['spoiler', 'Send a message with a spoiler', 1, 4], ['thread', 'Open a thread and write in it', 1, 4], ['w:format:all', 'Write all 14', 14, 30]),
  V('4.35', 'Overcontrol RNG', ['w:roller:1000', 'Roll an aura of 1 in 1,000 or rarer', 1000, 40], ['gear', 'Craft 3 gears', 3, 20], ['w:roller:10000', 'Roll an aura of 1 in 10,000 or rarer', 10000, 40]),
  V('4.45', 'Link a channel with Discord', ['w:pipes:3', 'Build the bridge: boards 10 to 12', 12, 60], ['w:roller:25000', 'Roll an aura of 1 in 25,000 or rarer', 25000, 60], ['w:roller:250000', 'Roll an aura of 1 in 250,000 or rarer', 250000, 60]),
  V('4.55', 'Network bans and one-time passwords', ['w:hack:1', 'Close 5 security holes', 5, 60], ['w:lock:5', 'Work out a one-time password with 5 digits', 1, 15], ['w:hack:1:all', 'Close hole 8', 8, 40]),
  V('4.62', 'Easter eggs', ['eggs', 'Find 10 easter eggs in this Frixion', 10, 40], ['eggs:all', 'Find all 14', 14, 20]),
  V('4.63', 'The Casino', ['w:cards', 'Win 5,000 Orbs in one sitting at the Casino', 5000, 60], ['loan', 'Take a loan and pay it back', 1, 10], ['w:cards:25k', 'Win 25,000 Orbs in one sitting', 25000, 60]),
  V('4.74', 'Harder Liquid Dash and Mouse Maze', ['g:maze:6', 'Mouse Maze: clear 6 levels', 6, 60], ['g:geodash:200', 'Liquid Dash: score 200', 200, 15], ['g:maze:12', 'Mouse Maze: clear 12 levels', 12, 60]),
  V('4.78', 'The Great Shop Rush', ['w:rush', 'Find 12 items in one round of the Shop Rush', 12, 30], ['shop:6', 'Own 6 things from the Shop', 6, 5], ['w:rush:25', 'Find 25 items in one round', 25, 50]),
  V('4.80', 'Frixion Bank', ['w:bank', 'Bring your credit score to 740', 740, 90], ['g:crush:900', 'Orb Crush: score 900', 900, 30], ['w:bank:800', 'Bring your credit score to 800', 800, 60]),
  V('4.83', 'Hacker consoles and the FBI', ['w:hack:2', 'Get through consoles 9 to 12', 12, 90], ['w:filter:3', 'Judge the cases of the FBI: one long shift', 1, 45], ['w:filter:3:clean', 'Judge them without a mistake', 1, 45]),
  V('4.86', 'Chess, the Font Shop and Wish Lists', ['w:mate', 'Win 6 positions', 6, 60], ['font', 'Buy a font and write with it', 1, 4], ['w:mate:all', 'Win all 10 positions', 10, 40]),
  V('4.92', 'Voice calls', ['w:wave', 'Tune in to 6 voices', 6, 45], ['call', 'Stay in the voice channel for a minute', 1, 45], ['w:wave:all', 'Tune in to 10 voices', 10, 30]),
  V('4.97', 'The Main Hall', ['w:quiz:2', 'Answer 12 of 15 questions about Frixion\'s first year', 1, 45], ['say:last', 'Tell everybody how it was', 1, 5], ['w:quiz:2:clean', 'Answer all 15', 1, 40]),
];
export const ALL = VERSIONS.length, MOST = VERSIONS.reduce((n, c) => n + c.tasks.length, 0);
// Several tasks can ask for the same thing (board 4 and board 6): the name of the number they look at
export const keyOf = k => k.replace(/^(w:(?:pipes|hack|roles|format|mate|wave|rush|bank|cards|roller)|g:\w+|find|codes|eggs|shop)(:.*)?$/, '$1');
// g: one character for each version (0-9, a-v): which of its tasks are done. c: the version somebody is on, at: when they came to it,
// t: when their last task was done, got: the goals that are paid
export const fresh = () => ({ g: '0'.repeat(ALL), c: 0, at: 0, t: 0, end: 0, got: [] });
export const bits = (v, i) => parseInt(String(v.g || '')[i] || '0', 32) || 0, has = (v, i, k) => !!(bits(v, i) & 1 << k);
export const ready = (v, i) => VERSIONS[i].tasks.every((t, k) => t.x || has(v, i, k));
export const count = v => VERSIONS.reduce((n, c, i) => n + c.tasks.filter((t, k) => has(v, i, k)).length, 0);
export const score = v => count(v) * 100 + (v.c || 0) + (v.end ? 1 : 0), readScore = n => ({ tasks: Math.floor(n / 100), c: Math.min(ALL - 1, n % 100), end: n % 100 >= ALL });
export const GOALS = [{ at: 12, orbs: 1000 }, { at: 30, orbs: 3000 }, { at: 52, orbs: 6000 }, { at: 78, orbs: 10000 }, { at: 100, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const n = count(v), l = GOALS.filter(g => n >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(v.c > 9 ? ['lim_x_bd_twozero'] : []), ...(v.end ? ['lim_x_bd_today'] : []), ...(count(v) >= 90 ? ['lim_x_ti_sinceone'] : [])];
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
