// Egg Roll: the numbers, the words and what the server counts. No drawing in here: Frixion's server reads this file too.
export const TRACKS = 40, EACH = 8, OPENS = 6;   // five worlds of eight tracks. six finished tracks open the next world
export const WORLDS = [
  { id: 'meadow', name: 'The Meadow', text: 'Hills, sheep and hay.', color: '#6fae4a' },
  { id: 'canal', name: 'Windmill Canal', text: 'Brick dikes, tulips and turning sails.', color: '#3f8fd0' },
  { id: 'burrow', name: 'The Burrow', text: 'Where the rabbits live, deep under the farm.', color: '#b97842' },
  { id: 'table', name: 'The Kitchen Table', text: 'Everything is bigger than you up here.', color: '#d8452e' },
  { id: 'clouds', name: 'Above the Clouds', text: 'Rainbows, balloons and a long way down.', color: '#8a78c4' },
];
export const worldOf = i => Math.floor(i / EACH);
// what a track can give: 1 reach the nest at the end, 2 all three chicks, 4 without a single crack, 8 in the gold time
export const GOAL = [
  { bit: 1, id: 'done', name: 'Finished', text: 'Reach the big nest at the end.' }, { bit: 2, id: 'chicks', name: 'Three chicks', text: 'Bring all three lost chicks home. They stay found, so it can take several tries.' },
  { bit: 4, id: 'whole', name: 'Whole shell', text: 'Reach the end without a single crack, from the start.' }, { bit: 8, id: 'gold', name: 'Gold time', text: 'Be fast enough.' },
];
export const MOST = TRACKS * GOAL.length, CHICKS = TRACKS * 3;
// gold in seconds for each track (from the real physics: _cloud/lab/bench/egg-roll.mjs), LONG is how long the way is
export const GOLD = [26,30,34,55,39,65,44,53,45,47,48,53,85,53,50,84,44,36,59,40,120,45,55,84,64,58,77,58,51,57,58,78,44,46,66,139,106,88,73,174], LONG = [755,802,942,1014,988,1019,977,1218,972,1039,980,1170,962,1174,1122,1398,1035,1095,1093,1090,1325,1128,1215,1409,1060,1239,1205,1161,1181,1053,1190,1488,1033,1419,1166,1293,1264,1301,1293,3308];
export const SILVER = GOLD.map(t => Math.round(t * 1.35)), BRONZE = GOLD.map(t => Math.round(t * 1.8));
// ---------------- the eggs ----------------
// r: how big, push: how strongly you run, top: how fast it rolls, hop: how high, shell: what it takes, bounce and grip on the ground, w: how heavy (for the wind)
export const EGGS = [
  { id: 'hen', name: 'Hen\'s Egg', at: 0, text: 'The one everybody starts with. Good at everything.', r: 2.3, push: 30, top: 40, hop: 22, shell: 100, bounce: 1, grip: 1, w: 1 },
  { id: 'quail', name: 'Quail Egg', at: 8, text: 'Small and quick off the mark, but the shell is thin.', r: 1.8, push: 36, top: 41, hop: 23, shell: 70, bounce: 1, grip: 1.1, w: 0.75 },
  { id: 'goose', name: 'Goose Egg', at: 18, text: 'Bigger, heavier and harder to blow away.', r: 2.7, push: 26, top: 41, hop: 21, shell: 140, bounce: 0.9, grip: 1, w: 1.5 },
  { id: 'wood', name: 'Wooden Egg', at: 30, text: 'From the hen house. Hardly bounces and takes a beating.', r: 2.3, push: 26, top: 38, hop: 21, shell: 190, bounce: 0.6, grip: 1.15, w: 1.3 },
  { id: 'choco', name: 'Chocolate Egg', at: 45, text: 'Sticks to every surface. Keep it off the hot plates.', r: 2.3, push: 31, top: 40, hop: 22, shell: 80, bounce: 0.6, grip: 1.6, w: 1, melts: 2.4 },
  { id: 'rubber', name: 'Rubber Egg', at: 60, text: 'Jumps higher and bounces off everything.', r: 2.3, push: 29, top: 39, hop: 27, shell: 170, bounce: 2.1, grip: 1.2, w: 0.9 },
  { id: 'stone', name: 'Stone Egg', at: 80, text: 'Nearly nothing cracks it. Nearly nothing moves it either.', r: 2.3, push: 23, top: 39, hop: 19, shell: 280, bounce: 0.4, grip: 1, w: 2.4 },
  { id: 'ostrich', name: 'Ostrich Egg', at: 100, text: 'The biggest one. It rolls over what others go around.', r: 3.1, push: 28, top: 43, hop: 23, shell: 210, bounce: 0.8, grip: 1, w: 1.7 },
  { id: 'robin', name: 'Robin\'s Egg', at: 125, text: 'The fastest egg there is, and the most fragile.', r: 2, push: 37, top: 48, hop: 23, shell: 60, bounce: 1, grip: 1.1, w: 0.8 },
  { id: 'gold', name: 'Golden Egg', at: 150, text: 'Fast, strong and it shines.', r: 2.3, push: 36, top: 46, hop: 25, shell: 180, bounce: 0.9, grip: 1.25, w: 1.2 },
].map((e, i) => ({ ...e, i }));
export const EGG = Object.fromEntries(EGGS.map(e => [e.id, e]));
// the hidden pots of paint: every track has one. The first twenty tracks hide patterns, the others colors
export const BASE = ['#fbf3e4', '#e9c79a', '#c98d5a', '#f7efe2'], COLORS = ['#e2574c', '#f2c23a', '#6fae4a', '#4b97c9', '#e88fb0', '#fbf3e4'];
export const PATTERNS = ['Plain', 'Bands', 'Zigzag', 'Dots', 'Checks', 'Waves', 'Daisies', 'Stripes', 'Diamonds', 'Drips', 'Stars', 'Splashes', 'Hearts', 'Net', 'Rings', 'Leaves', 'Marble', 'Patchwork', 'Old Painting', 'Speckles', 'Sunrise'];
// what track i hides: { pattern } or { color }. DYES are the colors of tracks.js (dye), the server only needs to know which are found
export const potOf = i => (i % 2 ? { color: (i - 1) / 2 } : { pattern: i / 2 + 1 });
// what the old hen says at the fence, by goals
export const HEN = [
  [0, 'There you are. My chicks have run off, a hundred and twenty of them, and I am too old to go after them.'], [0, 'You could walk. But a rolling egg is faster, and they come running when they see one.'],
  [1, 'You are back, and in one piece. That is more than I can say for my cousin.'], [6, 'The rabbits say somebody has left pots of paint all over the place. I don\'t know who. I have an idea, though.'],
  [12, 'Lean into the bends. An egg goes where you look, only later.'], [24, 'At the canal the wind comes off the water. Go when it breathes in.'],
  [40, 'I once rolled all the way to the sea. It was a mistake, but a good one.'], [60, 'My grandmother painted eggs. The pattern with the sunrise is hers.'],
  [80, 'The kitchen is no place for an egg. Remember that when you see the stove.'], [110, 'They say there is a farm above the clouds. The feathers come from somewhere, after all.'],
  [140, 'I have stopped counting your shells. I think the farmer has too.'], [160, 'All of it. Every track, every chick. Sit down for a while, you have earned it.'],
];
export const BIG = [[0, 'It is taller than the barn door and warm to the touch. Nobody knows who laid it.'], [30, 'Something moves in it now and then.'], [70, 'It knocks. If you knock back, it stops, and then it knocks again.'], [120, 'It has hatched.']];

// ---------------- the server's part: v is what stays for one player ----------------
const HEX = '0123456789abcdef', str = s => (typeof s === 'string' && s.length === TRACKS && /^[0-9a-f]+$/.test(s) ? s : '0'.repeat(TRACKS));
export const at = (s, i) => HEX.indexOf(str(s)[i]), put = (s, i, n) => { const q = str(s); return q.slice(0, i) + HEX[n & 15] + q.slice(i + 1); };
const bits = n => { let c = 0; for (; n; n >>= 1) c += n & 1; return c; }, sum = s => { let c = 0; for (const x of str(s)) c += bits(HEX.indexOf(x)); return c; };
export const fresh = () => ({ g: '0'.repeat(TRACKS), c: '0'.repeat(TRACKS), p: '0'.repeat(TRACKS), t: '', roll: 0, day: 0, today: 0, run: null, n: 0, got: [] });
export const goals = v => sum(v.g), chicks = v => sum(v.c), pots = v => sum(v.p), done = v => { let n = 0; for (let i = 0; i < TRACKS; i++) if (at(v.g, i) & 1) n++; return n; };
export const time = (v, i) => (+String(v.t || '').split(',')[i] || 0) / 100;
export const opened = (v, w) => { if (w === 0) return true; let n = 0; for (let i = (w - 1) * EACH; i < w * EACH; i++) if (at(v.g, i) & 1) n++; return n >= OPENS && opened(v, w - 1); };
export const hasEgg = (v, id) => !!EGG[id] && goals(v) >= EGG[id].at;
// the leaderboard: goals first, then how far the Long Roll went
export const score = v => goals(v) * 100000 + Math.min(99999, Math.floor(v.roll || 0));
export const readScore = n => ({ goals: Math.floor(n / 100000), roll: n % 100000 });
export const GOALS = [{ at: 8, orbs: 1000 }, { at: 25, orbs: 3000 }, { at: 50, orbs: 6000 }, { at: 85, orbs: 10000 }, { at: 120, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const s = goals(v), l = GOALS.filter(g => s >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(done(v) >= 8 ? ['lim_x_bd_eggroll'] : []), ...(done(v) >= TRACKS ? ['lim_x_bd_goldennest', 'lim_x_ti_eggroller'] : [])];
export const FASTEST = 62, dayOf = now => Math.floor((now - 4 * 3600000) / 86400000);   // nobody is faster than this on a whole way (studs a second); a new Long Roll every day at midnight Eastern
export const act = {
  // somebody rolls off: i is the track, -1 the Long Roll
  start(v, b, now, fail) { const i = Math.floor(+b.i); if (!(i >= -1 && i < TRACKS)) fail(400, 'That does not exist.'); if (i >= 0 && !opened(v, worldOf(i))) fail(409, 'This world is still closed.'); if (i < 0 && !(at(v.g, 0) & 1)) fail(409, 'Finish the first track before the Long Roll.'); v.run = { i, at: now }; v.n = (v.n || 0) + 1; return { orbs: 0 }; },
  // what was found on the way (chicks c: 1, 2, 4 and the pot p) counts at the end of a nest, the rest at the end of the track
  finish(v, b, now, fail) {
    const i = Math.floor(+b.i), t = +b.t, r = v.run; if (!(i >= 0 && i < TRACKS)) fail(400, 'That does not exist.'); if (!r || r.i !== i) fail(409, 'This run has not started.'); const real = (now - r.at) / 1000; if (!(t >= GOLD[i] * 0.6) || t > real + 3 || real < GOLD[i] * 0.6) fail(409, 'That was too fast.');
    const was = at(v.g, i), c = at(v.c, i) | (Math.floor(+b.c) & 7); v.c = put(v.c, i, c); if (b.p) v.p = put(v.p, i, 1); const now1 = was | 1 | (c === 7 ? 2 : 0) | (b.w === true ? 4 : 0) | (t <= GOLD[i] ? 8 : 0); v.g = put(v.g, i, now1); const T = Array.from({ length: TRACKS }, (_, q) => +String(v.t || '').split(',')[q] || 0), h = Math.round(t * 100), best = !T[i] || h < T[i]; if (best) T[i] = h; v.t = T.join(','); v.run = null;
    return { orbs: pay(v), items: items(v), fresh: now1 & ~was, best, won: !(was & 1) && done(v) === TRACKS };
  },
  // chicks and paint stay found also when the run is given up
  keep(v, b, now, fail) { const i = Math.floor(+b.i), r = v.run; if (!r || r.i !== i || i < 0) fail(409, 'This run has not started.'); if (now - r.at < 3000) fail(409, 'That was too fast.'); const c = at(v.c, i) | (Math.floor(+b.c) & 7); v.c = put(v.c, i, c); if (b.p) v.p = put(v.p, i, 1); if (c === 7 && at(v.g, i) & 1) v.g = put(v.g, i, at(v.g, i) | 2); return { orbs: pay(v), items: items(v) }; },
  // the Long Roll: d is how far, in studs
  roll(v, b, now, fail) { const d = Math.floor(+b.d), r = v.run; if (!r || r.i !== -1) fail(409, 'This run has not started.'); if (!(d >= 0) || d > (now - r.at) / 1000 * FASTEST + 60) fail(409, 'That was too fast.'); const day = dayOf(now); if (v.day !== day) { v.day = day; v.today = 0; } v.today = Math.max(v.today || 0, d); const best = d > (v.roll || 0); if (best) v.roll = d; v.run = null; return { orbs: 0, best }; },
};
export const begin = () => {};
const each = (v, n, f) => { for (let i = 0; i < TRACKS && n > 0; i++) if (f(i)) n--; };
export const gift = {
  tracks: (v, n) => each(v, n, i => !(at(v.g, i) & 1) && !!(v.g = put(v.g, i, at(v.g, i) | 1))), goals: (v, n) => each(v, n, i => { const g = at(v.g, i); if (g === 15) return false; v.g = put(v.g, i, g | (g + 1 & ~g)); if (v.g[i] === 'f' || at(v.g, i) & 2) v.c = put(v.c, i, 7); return true; }),
  chicks: (v, n) => each(v, n, i => { const c = at(v.c, i); if (c === 7) return false; v.c = put(v.c, i, c | (c + 1 & ~c)); if (at(v.c, i) === 7 && at(v.g, i) & 1) v.g = put(v.g, i, at(v.g, i) | 2); return true; }), paint: (v, n) => each(v, n, i => !at(v.p, i) && !!(v.p = put(v.p, i, 1))),
};
