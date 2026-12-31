// Sand Kingdom: the numbers, the words and what the server counts. No drawing in here: Frixion's server reads this file too.
export const BEACHES = [
  { id: 'shell', name: 'Shell Bay', text: 'A calm bay with fine sand. A good place for a first castle.', boss: 'pinch', color: '#e8c07a' },
  { id: 'drift', name: 'Driftwood Cove', text: 'A creek runs along one side, so they come from two directions.', boss: 'tin', color: '#c79a62' },
  { id: 'pools', name: 'The Rock Pools', text: 'Dark rocks and deep pools. Some of them come up in the middle of the beach.', boss: 'eight', color: '#7f8f8a' },
  { id: 'pier', name: 'Under the Pier', text: 'Flat sand between the posts, where the water runs far. The gulls live up there.', boss: 'gullking', color: '#8a6b4a' },
  { id: 'moon', name: 'Moon Island', text: 'A sandbank with water on every side. Under the full moon the tide is highest.', boss: 'red', color: '#8fa3c9' },
];
export const DAYS = 8, ALL = BEACHES.length * DAYS;
export const slot = (b, d) => b * DAYS + d - 1;   // d: 1 to 8
export const GOAL = [
  { bit: 1, id: 'held', name: 'Held', text: 'The keep still stands in the morning.' }, { bit: 2, id: 'whole', name: 'Not a scratch', text: 'Nothing touches the keep all evening.' }, { bit: 4, id: 'find', name: 'The buried thing', text: 'Dig up what the tide has buried that day.' },
];
export const MOST = ALL * GOAL.length;

// ---------------- what you build ----------------
export const STOCK = { sand: 'Sand', shell: 'Shells', wood: 'Sticks', stone: 'Pebbles', glass: 'Sea glass' };
// at: after how many held evenings it is there. hp, cost, water and claw: how much of the harm of waves and of claws it takes. Levels follow in up: [cost, hp]
export const PIECES = {
  wall: { name: 'Wall', group: 'castle', at: 0, cost: { sand: 6 }, hp: 110, water: 1, claw: 1, names: ['Sand wall', 'Shell wall', 'Pebble wall'], up: [[{ shell: 2, sand: 2 }, 240, 0.55, 3], [{ stone: 2, sand: 2 }, 460, 0.4, 12]], text: 'Keeps crabs and water out. Claws are no big matter, waves are.' },
  tower: { name: 'Tower', group: 'castle', at: 0, cost: { sand: 18 }, hp: 200, water: 0.8, claw: 0.9, names: ['Sand tower', 'Shell tower', 'Pebble tower'], up: [[{ shell: 5, sand: 6 }, 420, 0.5, 3], [{ stone: 5, sand: 6 }, 800, 0.35, 12]], text: 'A machine on top of it reaches a quarter further.' },
  gate: { name: 'Gate', group: 'castle', at: 0, cost: { sand: 10, wood: 2 }, hp: 130, water: 0.8, claw: 1.1, text: 'Opens for you and your people, and for nobody else.' },
  steps: { name: 'Steps', group: 'castle', at: 0, cost: { sand: 6 }, hp: 90, water: 1, claw: 1, text: 'The way up onto your walls. They go up where you look.' },
  fence: { name: 'Stick fence', group: 'castle', at: 1, cost: { wood: 2 }, hp: 90, water: 0.12, claw: 1.7, text: 'Ice cream sticks. Waves run through it, but claws break it fast.' },
  shell: { name: 'Clam shield', group: 'castle', at: 10, cost: { shell: 7, stone: 2 }, hp: 420, water: 0.25, claw: 0.6, text: 'Half a clam, dug in upright. The best there is against waves.' },
  cottage: { name: 'Cottage', group: 'folk', at: 1, cost: { sand: 14, wood: 3, shell: 3 }, hp: 120, water: 1, claw: 1, text: 'One sand person moves in. They collect by day and repair in the evening.' },
  kitchen: { name: 'Soup kitchen', group: 'folk', at: 8, cost: { sand: 16, shell: 6, stone: 3 }, hp: 140, water: 1, claw: 1, text: 'Your people work half as fast again. One is enough.' },
  store: { name: 'Storehouse', group: 'folk', at: 4, cost: { sand: 20, wood: 6 }, hp: 160, water: 1, claw: 1, text: 'What washes ashore in the morning is a quarter more. Up to two count.' },
  lantern: { name: 'Lantern', group: 'nice', at: 0, cost: { wood: 1, glass: 1 }, hp: 50, water: 0.5, claw: 1, joy: 2, text: 'A glass bead on a stick that glows at night.' },
  flag: { name: 'Pennant', group: 'nice', at: 0, cost: { wood: 1 }, hp: 50, water: 0.3, claw: 1, joy: 1, text: 'A strip of beach towel.' },
  garden: { name: 'Shell garden', group: 'nice', at: 3, cost: { shell: 6 }, hp: 60, water: 1, claw: 1, joy: 3, text: 'Seaweed and small shells around a pool.' },
  wheel: { name: 'Pinwheel', group: 'nice', at: 6, cost: { wood: 3, glass: 1 }, hp: 60, water: 0.5, claw: 1, joy: 4, text: 'It turns in the wind.' },
  statue: { name: 'Statue', group: 'nice', at: 14, cost: { sand: 20, stone: 4 }, hp: 160, water: 1, claw: 1, joy: 6, text: 'You, made of sand.' },
  fountain: { name: 'Fountain', group: 'nice', at: 20, cost: { sand: 16, shell: 8, glass: 4 }, hp: 160, water: 0.6, claw: 1, joy: 9, text: 'Three clams on top of each other, with fresh water.' },
};
// r: how far, cd: seconds between two shots, dmg: harm, low: only things on the ground, high: only things in the air
export const MACHINES = {
  sling: { name: 'Pebble slinger', at: 0, cost: { wood: 4, shell: 3 }, r: 36, cd: 1.15, dmg: 14, fly: 46, text: 'A spoon on a clothes peg. Throws at everything, also into the air.' },
  pistol: { name: 'Water pistol', at: 2, cost: { wood: 3, shell: 3, glass: 1 }, r: 26, cd: 0.22, dmg: 2.6, slow: 0.45, low: 1, text: 'Hits all the time and makes them slow. Only on the ground.' },
  lolly: { name: 'Melting lolly', at: 5, cost: { wood: 2, shell: 5, glass: 1 }, r: 11, cd: 0.5, dmg: 2.4, slow: 0.55, low: 1, puddle: 1, text: 'Everything around it sticks to the ground. Has to stand on the sand.' },
  peg: { name: 'Peg crossbow', at: 7, cost: { wood: 9, stone: 3 }, r: 54, cd: 2.5, dmg: 66, fly: 90, pierce: 1, text: 'Slow, but it goes through any armor and reaches far.' },
  kite: { name: 'Kite', at: 9, cost: { wood: 5, glass: 1, shell: 2 }, r: 46, cd: 0.85, dmg: 36, high: 1, text: 'Keeps gulls away and does nothing else.' },
  mortar: { name: 'Shell mortar', at: 13, cost: { shell: 12, stone: 5 }, r: 46, min: 11, cd: 3.1, dmg: 42, splash: 9, fly: 30, low: 1, text: 'Hits a whole crowd, but nothing that stands right in front of it.' },
  drum: { name: 'Tin drum', at: 18, cost: { wood: 6, shell: 6, stone: 4 }, r: 17, help: 0.3, text: 'Every machine around it works a third faster.' },
  lens: { name: 'Burning glass', at: 22, cost: { glass: 6, wood: 6, stone: 3 }, r: 38, cd: 0.1, dmg: 1, grow: 6, beam: 1, text: 'A beam that gets hotter the longer it stays on the same one.' },
};
export const HARD = [1, 1.6, 2.5], REACH = [1, 1.08, 1.16], BETTER = { at: [6, 16], cost: k => { const c = MACHINES[k].cost, o = {}; for (const i in c) o[i] = Math.ceil(c[i] * 0.8); return [{ ...o, glass: (o.glass || 0) + 1 }, { ...o, stone: (o.stone || 0) + 3, glass: (o.glass || 0) + 3 }]; } };
// the keep: hp, how many machines and cottages it carries, what it costs to get there
export const KEEP = [
  { name: 'Bucket keep', hp: 700, arms: 3, folk: 1 }, { name: 'Twin keep', hp: 1100, arms: 5, folk: 2, cost: { sand: 60, shell: 14, wood: 8 }, at: 2 }, { name: 'Great keep', hp: 1700, arms: 8, folk: 3, cost: { sand: 90, shell: 24, stone: 14 }, at: 6 },
  { name: 'Shell palace', hp: 2600, arms: 11, folk: 5, cost: { sand: 120, shell: 40, stone: 26, glass: 6 }, at: 13 }, { name: 'Palace of the tides', hp: 3900, arms: 15, folk: 7, cost: { sand: 160, shell: 50, stone: 45, glass: 16 }, at: 22 },
];
export const START = b => ({ sand: 60 + b * 50, shell: 14 + b * 22, wood: 16 + b * 20, stone: 2 + b * 13, glass: 1 + b * 4 });   // what a new beach begins with
// ---------------- what comes out of the sea ----------------
// hp, v: how fast, dmg each second to what is in its way, arm: taken off every hit, r: how big, c: how much of an evening it is worth
export const FOES = {
  hopper: { name: 'Sand hopper', hp: 16, v: 10, dmg: 5, r: 1.1, c: 1, text: 'Small, quick and never alone.' }, crab: { name: 'Shore crab', hp: 48, v: 6.4, dmg: 11, r: 2.1, c: 2.2, text: 'Walks sideways, straight at your wall.' },
  fiddler: { name: 'Fiddler crab', hp: 95, v: 5.6, dmg: 32, r: 2.3, c: 4.4, text: 'One claw is as big as the rest of it. Walls don\'t last long.' }, hermit: { name: 'Hermit crab', hp: 130, v: 3.8, dmg: 10, r: 2.4, arm: 7, c: 4.6, text: 'Small shots bounce off its shell.' },
  gull: { name: 'Gull chick', hp: 70, v: 13, dmg: 12, r: 2.2, c: 4.4, air: 1, text: 'Flies over every wall and pecks at your machines.' }, urchin: { name: 'Sea urchin', hp: 80, v: 8.5, dmg: 95, r: 2, c: 4.8, boom: 7, text: 'Rolls into the first wall and bursts.' },
  star: { name: 'Starfish', hp: 170, v: 3.4, dmg: 7, r: 2.6, c: 5.6, heal: 9, text: 'Everything around it heals. Get it first.' }, jelly: { name: 'Moon jelly', hp: 120, v: 5, dmg: 6, r: 2.4, c: 6, air: 1, stun: 3, text: 'Floats in and puts machines to sleep.' }, lobster: { name: 'Lobster', hp: 520, v: 4.4, dmg: 46, r: 3.6, arm: 5, c: 15, text: 'Two claws, and no patience.' },
  pinch: { name: 'Old Pinch', hp: 3200, v: 3.1, dmg: 60, r: 6.5, arm: 4, boss: 1, text: 'The biggest crab of the bay. The ground shakes under it.' }, tin: { name: 'The Tin Hermit', hp: 6400, v: 2.9, dmg: 62, r: 6.5, arm: 13, boss: 1, text: 'Lives in a peach tin and hides in it when it hurts.' },
  eight: { name: 'Eight Arms', hp: 11500, v: 3, dmg: 80, r: 7, arm: 4, boss: 1, text: 'Reaches over walls and blinds machines with ink.' }, gullking: { name: 'The Gull King', hp: 13500, v: 9, dmg: 70, r: 7, arm: 5, boss: 1, air: 1, text: 'Has eaten more ice cream than anybody else on this coast.' }, red: { name: 'The Red King', hp: 20000, v: 3, dmg: 130, r: 8, arm: 9, boss: 1, text: 'An old lobster with a crown of coral. The great wave comes with it.' },
};
const COME = [   // from which day of which beach (0 to 39) each one comes, and how often
  ['hopper', 0, 5], ['crab', 0, 5], ['hermit', 3, 3], ['fiddler', 5, 3], ['gull', 9, 3], ['urchin', 12, 3], ['star', 17, 2], ['lobster', 20, 1.6], ['jelly', 25, 2.4],
];
export const rng = s => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// an evening: { tide: how high the water gets, waves: [{ size: how strong, foes: [kinds], way: which way they come }], hard }
export function evening(b, d) {
  const r = rng(b * 1000 + d * 7 + 3), over = Math.max(0, d - DAYS), D = Math.min(d, DAYS), step = b * DAYS + D - 1, n = Math.min(9, 3 + Math.floor((D + 1) / 2) + (b > 1 ? 1 : 0) + Math.floor(over / 3)), boss = d % DAYS === 0;
  const all = (20 + D * 11) * (1 + b * 0.62) * Math.pow(1.15, over), hard = (1 + step * 0.125 + step * step * 0.0046) * (b ? 0.55 + 0.45 * Math.min(1, (D - 1) / 4) : 1) * Math.pow(1.09, over) * (boss && b === 4 ? 0.8 : 1), kinds = COME.filter(k => step >= k[1]), waves = [];
  for (let i = 0; i < n; i++) {
    let left = all * (0.6 + 0.8 * i / (n - 1)) / n * (boss && i === n - 1 ? 0.8 : 1); const foes = [], pick = [], m = 1 + Math.floor(r() * Math.min(3, kinds.length)); for (let q = 0; q < m; q++) { let s = r() * kinds.reduce((a, k) => a + k[2] * (step - k[1] < 3 ? 1.7 : 1), 0); pick.push((kinds.find(k => (s -= k[2] * (step - k[1] < 3 ? 1.7 : 1)) <= 0) || kinds[0])[0]); }
    let q = 0; while (left > 0.5 && foes.length < 40) { let k = pick[q++ % pick.length]; if (FOES[k].c > left + 2) k = left < 2 ? 'hopper' : 'crab'; foes.push(k); left -= FOES[k].c; } if (boss && i === n - 1) foes.unshift(BEACHES[b].boss);
    waves.push({ size: (0.55 + 0.5 * i / (n - 1) + D * 0.05 + b * 0.07 + over * 0.05) * (boss && i === n - 1 ? 1.35 : 1), foes, way: Math.floor(r() * 97) });
  }
  return { waves, hard, boss, tide: [0.4, 0.5, 0.6, 1.1, 1][b] + (D - 1) * [0.24, 0.24, 0.23, 0.2, 0.27][b] + Math.min(1.6, over * 0.12) };
}
export const REST = 14;   // seconds between two waves at the most
export const least = (b, d) => 8 + evening(b, Math.min(d, 60)).waves.length * 5;   // an evening is never shorter than this
// ---------------- for pearls: stays on every beach ----------------
export const UP = {
  bucket: { name: 'Bigger bucket', text: l => `You carry ${CARRY(l)} of everything, sand included.`, cost: [3, 6, 10, 15, 20] }, spade: { name: 'Sharper spade', text: l => `Every dig gives ${DIG(l)} sand, every hit does ${HIT(l)}.`, cost: [4, 8, 14, 20] }, sling: { name: 'Better slingshot', text: l => `A pebble does ${SHOT(l)}.`, cost: [3, 6, 10, 16, 22] },
  balloon: { name: 'Water balloons', text: l => `You take ${BALLOONS(l)} along every evening.`, cost: [4, 8, 12, 18] }, wall: { name: 'Finer sand', text: l => `Everything you build takes ${Math.round((WALLS(l) - 1) * 100)}% more.`, cost: [5, 9, 14, 20, 26] }, arms: { name: 'Tighter springs', text: l => `Machines do ${Math.round((ARMS(l) - 1) * 100)}% more.`, cost: [5, 9, 14, 20, 26] },
  folk: { name: 'Quicker hands', text: l => `Your people work ${Math.round((HANDS(l) - 1) * 100)}% faster.`, cost: [4, 8, 13, 18] }, luck: { name: 'Friendly tide', text: l => `The sea leaves ${Math.round((LUCK(l) - 1) * 100)}% more in the morning.`, cost: [4, 8, 12, 16] }, boots: { name: 'Light feet', text: l => `You run ${l * 8}% faster.`, cost: [5, 10, 16] }, keep: { name: 'Strong keep', text: l => `The keep takes ${l * 15}% more.`, cost: [5, 10, 15, 22] },
};
export const CARRY = l => [90, 140, 200, 280, 380, 500][l], DIG = l => [8, 11, 14, 18, 23][l], HEAP = 5, HIT = l => [16, 24, 36, 52, 74][l], SHOT = l => [15, 23, 34, 49, 70, 98][l], BALLOONS = l => [3, 4, 6, 8, 10][l], WALLS = l => 1 + l * 0.12, ARMS = l => 1 + l * 0.1, HANDS = l => 1 + l * 0.3, LUCK = l => 1 + l * 0.12;
export const lvl = (v, id) => Math.min(UP[id].cost.length, Math.max(0, Math.floor((v && v.up && v.up[id]) || 0))), priceOf = (v, id) => UP[id].cost[lvl(v, id)];
// ---------------- the buried things: one for every day ----------------
export const FINDS = [
  ['ring', 'Silver ring', 'Engraved on the inside: "Back by five".'], ['coin', 'Old coin', 'Worn smooth on one side.'], ['marble', 'Green marble', 'The whole beach shows in it, upside down.'], ['key', 'Small key', 'For a very small lock, maybe on a diary.'], ['car', 'Toy car', 'Three wheels are left.'], ['button', 'Coat button', 'Four holes, one of them still with thread in it.'], ['whistle', 'Tin whistle', 'Full of sand.'], ['tooth', 'Shark tooth', 'From a small shark.'],
  ['cork', 'Cork with a sail', 'A toy boat made from a bottle cork.'], ['bottle', 'Bottle with a letter', 'The letter says "Hello?" and nothing else.'], ['anchor', 'Toy anchor', 'From a toy ship.'], ['hook', 'Fishing hook', 'Bent straight by something big.'], ['spoon', 'Coffee spoon', 'From the snack bar behind the dunes.'], ['compass', 'Pocket compass', 'It still points north.'], ['horseshoe', 'Horseshoe', 'Horses ran here in the mornings, a hundred years ago.'], ['tag', 'Name tag', 'It says "Biscuit". The number below can\'t be read anymore.'],
  ['fossil', 'Fossil', 'A snail, ninety million years old.'], ['pearlshell', 'Half a pearl oyster', 'Open and empty.'], ['urchinshell', 'Urchin shell', 'What stays when the spines have fallen off.'], ['gem', 'Glass gem', 'Cut glass from a necklace.'], ['frog', 'Rubber frog', 'Left here last summer.'], ['watch', 'Wristwatch', 'Stopped at ten past four, at high tide.'], ['die', 'Red die', 'The sea has rounded its edges.'], ['bead', 'Painted bead', 'Painted by hand.'],
  ['ticket', 'Pier ticket', 'Admits one. Valid on any Sunday in 1964.'], ['token', 'Arcade token', 'For one game in the arcade on the pier.'], ['harmonica', 'Harmonica', 'One note still plays.'], ['soldier', 'Tin soldier', 'Most of the paint is still on.'], ['glasses', 'Doll\'s glasses', 'Pink glass, made for a doll.'], ['bulb', 'Light bulb', 'From the big sign on the pier.'], ['fork', 'Chip fork', 'For chips from the stall on the pier.'], ['medal', 'Swimming medal', 'Fourth place, made by hand.'],
  ['moonstone', 'Moonstone', 'It shimmers blue when you turn it.'], ['spyglass', 'Spyglass', 'The glass is still clear.'], ['map', 'Scrap of a map', 'The part with the cross is missing.'], ['doubloon', 'Gold doubloon', 'Real gold.'], ['skull', 'Fish skull', 'From a mackerel.'], ['bell', 'Ship\'s bell', 'The name of the ship is rubbed off.'], ['crown', 'Paper crown', 'From a birthday party.'], ['heart', 'Heart of sea glass', 'Rounded by forty years in the sea.'],
].map(([id, name, text], i) => ({ id, name, text, i }));

// ---------------- the server's part: v is what stays for one player ----------------
const HEX = '01234567', str = s => (typeof s === 'string' && s.length === ALL && /^[0-7]+$/.test(s) ? s : '0'.repeat(ALL));
export const at = (s, i) => HEX.indexOf(str(s)[i]), put = (s, i, n) => { const q = str(s); return q.slice(0, i) + HEX[n & 7] + q.slice(i + 1); };
const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
export const fresh = () => ({ g: '0'.repeat(ALL), e: [0, 0, 0, 0, 0], p: 0, up: {}, run: null, dug: 0, n: 0, got: [] });
export const goals = v => { let c = 0; for (const x of str(v.g)) c += bits(HEX.indexOf(x)); return c; }, held = v => { let n = 0; for (const x of str(v.g)) n += HEX.indexOf(x) & 1; return n; }, finds = v => { let n = 0; for (const x of str(v.g)) n += HEX.indexOf(x) >> 2 & 1; return n; };
export const heldOn = (v, b) => { let n = 0; while (n < DAYS && at(v.g, slot(b, n + 1)) & 1) n++; return n; };
export const dayOn = (v, b) => { const h = heldOn(v, b); return h < DAYS ? h + 1 : Math.max(DAYS, (v.e || [])[b] || 0) + 1; };   // the evening that is next on beach b
export const opened = (v, b) => b === 0 || heldOn(v, b - 1) >= DAYS;
export const extra = v => (v.e || []).reduce((a, d) => a + Math.max(0, d - DAYS), 0);
export const score = v => goals(v) * 10000 + Math.min(9999, extra(v)), readScore = n => ({ goals: Math.floor(n / 10000), extra: n % 10000 });
export const GOALS = [{ at: 6, orbs: 1000 }, { at: 20, orbs: 3000 }, { at: 42, orbs: 6000 }, { at: 70, orbs: 10000 }, { at: 98, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const s = goals(v), l = GOALS.filter(g => s >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(heldOn(v, 0) >= DAYS ? ['lim_x_bd_sandcastle'] : []), ...(BEACHES.every((_, b) => heldOn(v, b) >= DAYS) ? ['lim_x_bd_palace', 'lim_x_ti_tides'] : [])];
const where = (v, q, fail) => { const b = Math.floor(+q.b), d = Math.floor(+q.d); if (!(b >= 0 && b < BEACHES.length && d >= 1 && d < 1000)) fail(400, 'That does not exist.'); if (!opened(v, b)) fail(409, 'This beach is still closed.'); if (d > dayOn(v, b)) fail(409, 'That evening has not come yet.'); return [b, d]; };
export const pearls = (b, d) => (d > DAYS ? 1 + Math.floor(b / 2) : d === DAYS ? 10 + b * 3 : 3 + b);
export const act = {
  horn(v, q, now, fail) { const [b, d] = where(v, q, fail); v.run = { b, d, at: now }; v.n = (v.n || 0) + 1; return { orbs: 0 }; },
  // the morning after: whole says that nothing touched the keep
  won(v, q, now, fail) {
    const [b, d] = where(v, q, fail), r = v.run; if (!r || r.b !== b || r.d !== d) fail(409, 'This evening has not started.'); if ((now - r.at) / 1000 < least(b, d)) fail(409, 'That was too fast.'); v.run = null; let p = 0, news = 0; const was = held(v);
    if (d <= DAYS) { const i = slot(b, d), g = at(v.g, i), n = g | 1 | (q.whole === true ? 2 : 0); news = n & ~g; v.g = put(v.g, i, n); if (news & 1) p += pearls(b, d); if (news & 2) p += 2; } else { v.e = [0, 1, 2, 3, 4].map(k => Math.floor(+(v.e || [])[k] || 0)); const best = d > v.e[b]; if (best) v.e[b] = d; p += best ? pearls(b, d) : 0; news = best ? 1 : 0; }
    v.p = (v.p || 0) + p; return { orbs: pay(v), items: items(v), fresh: news, pearls: p, won: was < ALL && held(v) === ALL };
  },
  lost(v) { v.run = null; return { orbs: 0 }; },
  // the thing buried on day d. It lies there from the morning of its day on
  find(v, q, now, fail) { const [b, d] = where(v, q, fail); if (d > DAYS) fail(400, 'That does not exist.'); if (now - (v.dug || 0) < 6000) fail(409, 'That was too fast.'); const i = slot(b, d), g = at(v.g, i); if (g & 4) return { orbs: 0, fresh: 0 }; v.dug = now; v.g = put(v.g, i, g | 4); v.p = (v.p || 0) + 2; return { orbs: pay(v), items: items(v), fresh: 4, pearls: 2 }; },
  buy(v, q, now, fail) { const id = String(q.id || ''); if (!Object.hasOwn(UP, id)) fail(400, 'That does not exist.'); const c = priceOf(v, id); if (c === undefined) fail(409, 'You already have the best one.'); if ((v.p || 0) < c) fail(409, 'You don\'t have enough pearls.'); v.p -= c; v.up = { ...(v.up || {}), [id]: lvl(v, id) + 1 }; return { orbs: 0 }; },
};
export const begin = () => {};
const each = (v, n, f) => { for (let i = 0; i < ALL && n > 0; i++) if (f(i)) n--; };
export const gift = { pearls: (v, n) => { v.p = Math.min(99999, (v.p || 0) + n); }, evenings: (v, n) => each(v, n, i => !(at(v.g, i) & 1) && !!(v.g = put(v.g, i, at(v.g, i) | 1))), finds: (v, n) => each(v, n, i => !(at(v.g, i) & 4) && !!(v.g = put(v.g, i, at(v.g, i) | 4))) };
