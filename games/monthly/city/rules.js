// Lost City: the numbers, the words and what the server counts. No drawing in here: Frixion's server reads this file too.
export const TOOLS = {
  machete: { name: 'Machete', text: 'Cuts vines and ropes, and breaks the stone of the Watchers.' },
  torch: { name: 'Torch', text: 'Lights the dark, sets fire to roots and webs, and lights braziers.' },
  hook: { name: 'Grappling Hook', text: 'Pulls you to bronze rings.' },
  glider: { name: 'Glider', text: 'Hold jump in the air to glide. Warm air lifts you up.' },
  mirror: { name: 'Sun Mirror', text: 'Stand in a ray of sunlight and turn it wherever you look.' },
};
export const START = [];
// the five temples, in the order their tools need
export const TEMPLES = [
  { id: 'roots', name: 'House of Roots', gift: 'torch', needs: 'machete', disc: 'Disc of Roots', color: '#7fa347', text: 'A fig tree has grown through its roof. The door faces the market.' },
  { id: 'night', name: 'House of Night', gift: 'hook', needs: 'torch', disc: 'Disc of Night', color: '#7a6fc4', text: 'Black stone among the tombs in the east. It is dark inside, bring the torch.' },
  { id: 'rain', name: 'House of Rain', gift: 'glider', needs: 'hook', disc: 'Disc of Rain', color: '#3fa3c4', text: 'It stands in the flooded quarter in the west. The bridges are gone, the bronze rings are not.' },
  { id: 'wind', name: 'House of Wind', gift: 'mirror', needs: 'glider', disc: 'Disc of Wind', color: '#d8d2b8', text: 'At the top of the terraces in the north-east.' },
  { id: 'sun', name: 'House of the Sun', gift: 'heart', needs: 'mirror', disc: 'Disc of the Sun', color: '#f0b03c', text: 'On the hill of the observatory in the north-west.' },
];
TEMPLES.forEach((t, i) => { t.i = i; });
export const TEMPLE = Object.fromEntries(TEMPLES.map(t => [t.id, t]));
export const FROGS = 60, FLOWERS = 8;
export const RELICS = [
  ['cup', 'Sun Cup', 'For the first water of the year.'], ['comb', 'Shell Comb', 'Two teeth are missing. Somebody kept it anyway.'], ['flute', 'Bone Flute', 'It still plays three of its five notes.'], ['dice', 'Stone Dice', 'One of them always lands on four.'], ['bird', 'Clay Bird', 'A child has painted it. The blue is fingerprints.'],
  ['mask', 'Rain Mask', 'Worn by whoever opened the canals.'], ['knife', 'Obsidian Knife', 'Never used. The edge is perfect.'], ['ring', 'Ring with a Frog', 'Too small for any grown finger.'], ['lamp', 'Oil Lamp', 'There is still a drop of oil in it.'], ['bowl', 'Mended Bowl', 'It broke three times and was mended with gold each time.'],
  ['bell', 'Wind Bell', 'It hung in the House of Wind.'], ['seal', 'Merchant\'s Seal', 'A fish, a scale and a name nobody can read.'], ['doll', 'Wooden Doll', 'Its dress is new cloth on old cloth.'], ['calendar', 'Pocket Calendar', 'It stops in the middle of a year.'], ['spoon', 'Long Spoon', 'For a very deep pot, or a joke.'],
  ['necklace', 'Jade Necklace', 'Forty-one beads, all from the same stone.'], ['jaguar', 'Jaguar', 'It sits like a cat at a door.'], ['moon', 'Moon Plate', 'It shows a face when the light comes from the side.'], ['key', 'Key without a Door', 'The door is gone. The key shines from being held.'], ['crown', 'Crown of Leaves', 'Gold, and light enough to forget.'],
].map(([id, name, text], i) => ({ id, name, text, i }));
export const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));
// what the expedition before you has written. The pages lie along the way
export const PAGES = [
  ['The river', 'Third day on the river. The pilot says there is no city here. He has said that at every bend, and he looks away each time.'],
  ['The gate', 'He was wrong. A gate as tall as a church, and behind it a street as wide as ours at home. All of it green. We cut for six hours to get ten steps in.'],
  ['The name', 'The city is called Solmira. It stands on every wall. The same sign means sun, breath and home, so we argue every evening over what the name really says.'],
  ['The frogs', 'Little golden frogs everywhere, behind doors and on roofs. Nobody hid them. I think the children did, as a game, on the last day.'],
  ['The water', 'The canals are dry from the hill down to the market, and drowned in the west. Something has been shut that was meant to stay open.'],
  ['The statues', 'I counted eleven statues on the square this morning. Yesterday there were ten.'],
  ['The Watchers', 'They walk. Slowly, and only when we take something. They stop when we put it back. Arno says we dream. Arno sleeps in the boat now.'],
  ['The discs', 'Five temples and five discs. They fit into the door of the great pyramid. The people of Solmira took them out themselves and hid them well.'],
  ['The Keeper', 'A picture in the House of Night: the whole city in front of one stone giant, giving it something round and bright. They aren\'t afraid of it in the picture. They are asking.'],
  ['The dry year', 'I can read enough now. The spring failed. They had to go. They gave the heart of the city to the Keeper, so that it would still be warm when somebody came back.'],
  ['Going home', 'We leave tomorrow. I had one disc in my bag and I have put it back. It isn\'t ours to open. It is for somebody who means to stay a while.'],
  ['For you', 'If you read this, you have come farther than we did. Don\'t take the heart. Wake it. Edda Falk, 1921.'],
].map(([name, text], i) => ({ i, name, text }));
// runs against the clock, from an altar through rings of light. gold and silver in seconds
export const TRIALS = [
  { id: 'avenue', name: 'The Avenue', needs: null, gold: 14, silver: 20 }, { id: 'roofs', name: 'Over the Roofs', needs: null, gold: 27, silver: 38 }, { id: 'tombs', name: 'Between the Tombs', needs: null, gold: 24, silver: 33 }, { id: 'canal', name: 'Ring to Ring', needs: 'hook', gold: 24, silver: 34 },
  { id: 'steps', name: 'Up the Pyramid', needs: null, gold: 16, silver: 23 }, { id: 'terrace', name: 'Down the Terraces', needs: 'glider', gold: 20, silver: 29 }, { id: 'aqueduct', name: 'The Aqueduct', needs: 'hook', gold: 27, silver: 37 }, { id: 'sky', name: 'From the Top', needs: 'glider', gold: 30, silver: 42 },
].map((t, i) => ({ ...t, i }));
export const TRIAL = Object.fromEntries(TRIALS.map(t => [t.id, t]));
export const HP = 100, FLOWER_HP = 20, BREATH = 100, SEED_BREATH = 20;   // a flower: more health for good. gold in a run: more breath for good (climbing and gliding)
export const WATCHER = { small: { hp: 3, hit: 16, speed: 9, see: 26, name: 'Watcher' }, big: { hp: 7, hit: 28, speed: 6.4, see: 30, name: 'Great Watcher' } };
export const CYCLE = 900, NIGHT = 0.8;   // seconds a day takes, and from when on it is night

// ---------------- what everything is worth on the leaderboard ----------------
export const WORTH = { frog: 1, page: 1, relic: 2, flower: 2, trial: 2, temple: 10, end: 20 };
export const MOST = FROGS + PAGES.length + RELICS.length * 2 + FLOWERS * 2 + TRIALS.length * 2 + TEMPLES.length * 10 + 20;
export const GOALS = [{ at: 12, orbs: 1000 }, { at: 35, orbs: 3000 }, { at: 65, orbs: 6000 }, { at: 100, orbs: 10000 }, { at: 140, orbs: 14000 }, { at: MOST, orbs: 20000 }];

// ---------------- the server's part: v is what stays for one player ----------------
const LIST = { frog: FROGS, page: PAGES.length, relic: RELICS.length, flower: FLOWERS, trial: TRIALS.length };
export const fresh = () => ({ frog: '', page: '', relic: '', flower: '', trial: '', temples: 0, end: 0, n: 0, from: 0, at: 0, last: 0, got: [] });
const has = (s, i) => String(s || '').split(',').includes(String(i)), count = s => (s ? String(s).split(',').length : 0);
export const score = v => count(v.frog) * WORTH.frog + count(v.page) * WORTH.page + count(v.relic) * WORTH.relic + count(v.flower) * WORTH.flower + count(v.trial) * WORTH.trial + (v.temples || 0) * WORTH.temple + (v.end ? WORTH.end : 0);
const pay = v => { const s = score(v), l = GOALS.filter(g => s >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(v.temples >= 1 ? ['lim_x_bd_golden_frog'] : []), ...(v.end ? ['lim_x_bd_solmira', 'lim_x_ti_pathfinder'] : [])];
export const EACH = 7, ROOM = 240;   // finds come at most every 7 seconds on average, a temple takes at least four minutes
export const act = {
  // several at once (somebody was offline): l: [[kind, number], ...]
  find(v, b, now, fail) {
    v.from ||= now; const l = Array.isArray(b.l) ? b.l.slice(0, 40) : []; if (!l.length) fail(400, 'There is nothing to write down.'); let n = 0;
    for (const q of l) { const [k, i] = Array.isArray(q) ? q : []; if (!Object.hasOwn(LIST, String(k)) || !Number.isInteger(i) || i < 0 || i >= LIST[k]) fail(400, 'That does not exist.'); if (has(v[k], i)) continue; if ((v.n + 1) * EACH * 1000 > now - v.from + 60000) { if (!n) fail(409, 'That was too fast.'); break; } v[k] = v[k] ? v[k] + ',' + i : String(i); v.n++; n++; }
    v.at = now; return { orbs: pay(v), items: items(v), n };
  },
  temple(v, b, now, fail) {
    const i = Math.floor(+b.i); if (!(i >= 0 && i < TEMPLES.length)) fail(400, 'That temple does not exist.'); if (i < v.temples) return { orbs: 0, items: items(v) }; if (i !== v.temples) fail(409, 'Another temple comes first.'); v.from ||= now;
    if (now - (v.last || v.from) < ROOM * 1000) fail(409, 'That was too fast.'); v.last = now; v.temples++; v.at = now; return { orbs: pay(v), items: items(v) };
  },
  end(v, b, now, fail) { if (v.end) return { orbs: 0, items: items(v) }; if (v.temples < TEMPLES.length) fail(409, 'The door is still closed.'); if (now - v.last < ROOM * 1000) fail(409, 'That was too fast.'); v.end = 1; v.at = now; return { orbs: pay(v), items: items(v), won: true }; },
};
export const begin = (v, now) => { v.from ||= now; };
const more = (v, k, n) => { const l = v[k] ? String(v[k]).split(',') : []; for (let i = 0; i < LIST[k] && n > 0; i++) if (!l.includes(String(i))) { l.push(String(i)); n--; } v[k] = l.join(','); };
export const gift = { temples(v, n) { v.temples = Math.min(TEMPLES.length, v.temples + n); }, frog: (v, n) => more(v, 'frog', n), relic: (v, n) => more(v, 'relic', n), flower: (v, n) => more(v, 'flower', n) };
