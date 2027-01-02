// THE LONG FREEZE, January 2027: every number of the game. The server uses the last part too (functions/_lib/frixion-monthly.js).
export const NIGHTS = 99, DAY = 150, DUSK = 22, NIGHT = 96, CYCLE = DAY + DUSK + NIGHT, SEAT = 5;   // seconds. A person you have saved makes the days a little shorter (HASTE)
export const HASTE = 5;

// ---------------- the fire ----------------
// need: how much has to be burnt in all for the level. clear: how far around the storm stays away. most: how long it can burn on (seconds)
export const FIRE = [{ need: 0, clear: 118, most: 260 }, { need: 14, clear: 178, most: 340 }, { need: 50, clear: 246, most: 430 }, { need: 120, clear: 316, most: 520 }, { need: 240, clear: 388, most: 620 }, { need: 420, clear: 462, most: 760 }];
export const fireLevel = burnt => { let l = 0; while (l < FIRE.length - 1 && burnt >= FIRE[l + 1].need) l++; return l; };
export const FUEL = { wood: 26, coal: 90, oil: 200, boot: 40 }, WARM = { r: 34, more: 5 };   // seconds of burning for one, and how far its warmth goes (more: a level)

// ---------------- things ----------------
// bag: takes one place in the bag. hold: something for the bar. eat: { food, hp }
const I = (id, name, o = {}) => ({ id, name, ...o });
export const ITEMS = [
  I('wood', 'Wood'), I('scrap', 'Scrap'), I('cloth', 'Cloth'), I('pelt', 'Pelt'), I('coal', 'Coal'), I('oil', 'Oil'), I('shard', 'Frost Shard'), I('bearpelt', 'Bear Pelt'), I('arrow', 'Arrows', { light: 5 }), I('flare', 'Flares', { light: 2 }), I('battery', 'Battery'), I('boot', 'Old Boot'),
  I('meat', 'Raw Meat', { eat: { food: 8, hp: -6 }, cook: 'steak' }), I('fish', 'Fish', { eat: { food: 6, hp: -4 }, cook: 'cooked' }), I('steak', 'Steak', { eat: { food: 38 } }), I('cooked', 'Grilled Fish', { eat: { food: 30 } }), I('berries', 'Berries', { eat: { food: 9 } }), I('can', 'Canned Beans', { eat: { food: 26 } }), I('carrot', 'Carrot', { eat: { food: 14 } }), I('stew', 'Stew', { eat: { food: 85, warm: 40 } }), I('tea', 'Hot Tea', { eat: { food: 6, warm: 60 } }), I('bandage', 'Bandage', { heal: 45 }), I('medkit', 'Medkit', { heal: 100 }),
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i])), FOODS = ITEMS.filter(i => i.eat).map(i => i.id), COOK = 7;   // (seconds over the fire)
// What a pot over a fire takes: 2 of MEATS and 2 of GREENS make 2 stews
export const MEATS = ['meat', 'fish'], GREENS = ['carrot', 'berries'], potTakes = (b, k) => { const l = MEATS.includes(k) ? MEATS : GREENS.includes(k) ? GREENS : null; return !!l && l.reduce((n, q) => n + ((b.in || {})[q] || 0), 0) < 2; };
// Nothing is picked up by itself: you hold the Sack and put things into it
export const SACKS = ['Old Sack', 'Good Sack', 'Big Sack', 'Giant Sack'], BAGS = [14, 24, 40, 70], COATS = [{ name: 'Thin jacket', cold: 1 }, { name: 'Warm Coat', cold: 0.7 }, { name: 'Fur Coat', cold: 0.46 }, { name: 'Expedition Suit', cold: 0.26, armor: 0.25 }];
// chop: how much a blow takes from a tree. hit: from an animal. wait: seconds between two. reach in studs. two: hold back
export const TOOLS = {
  axe1: { name: 'Old Axe', chop: 1, hit: 9, wait: 0.62, reach: 7 }, axe2: { name: 'Good Axe', chop: 1.7, hit: 14, wait: 0.58, reach: 7 }, axe3: { name: 'Strong Axe', chop: 3, hit: 21, wait: 0.55, reach: 7.5 }, axe4: { name: 'Frost Axe', chop: 6, hit: 36, wait: 0.5, reach: 8, slow: true },
  spear: { name: 'Spear', hit: 25, wait: 0.5, reach: 10.5 }, spear2: { name: 'Steel Spear', hit: 48, wait: 0.46, reach: 11.5 }, bow: { name: 'Bow', hit: 30, wait: 0.85, shot: 'arrow', fast: 120 }, crossbow: { name: 'Crossbow', hit: 78, wait: 1.15, shot: 'arrow', fast: 190 }, flaregun: { name: 'Flare Gun', hit: 60, wait: 1.6, shot: 'flare', fast: 95, burst: 15 },
  torch: { name: 'Torch', hit: 6, wait: 0.6, reach: 6, light: 30, warm: 0.45, burns: 150 }, lantern: { name: 'Lantern', light: 44, warm: 0.12 }, rod: { name: 'Fishing Rod', fish: true }, hammer: { name: 'Hammer', build: true },
};
export const TREE = { hp: 6, wood: [3, 4], back: 3, birch: 4 };   // back: how many mornings until a new one stands there

// ---------------- the workbench ----------------
// bench: which level it needs. cost: what it takes. gives: an item and how many, tool, coat, bag or something to put up
const R = (id, name, bench, cost, o) => ({ id, name, bench, cost, ...o });
export const RECIPES = [
  R('torch', 'Torch', 1, { wood: 3, cloth: 1 }, { tool: 'torch', text: 'Light, a little warmth, and wolves are afraid of it. It burns for two and a half minutes.' }), R('bandage', 'Bandage', 1, { cloth: 2 }, { item: 'bandage', n: 1, text: 'Gives back 45 health.' }), R('coat1', 'Warm Coat', 1, { pelt: 4, cloth: 3 }, { coat: 1, text: 'The cold gets to you a third slower.' }), R('bag1', 'Good Sack', 1, { cloth: 5, pelt: 1 }, { bag: 1, text: 'Holds 24 things.' }), R('spear', 'Spear', 1, { wood: 10, scrap: 6 }, { tool: 'spear', text: 'Hits hard and from farther away than an axe.' }),
  R('axe2', 'Good Axe', 1, { wood: 8, scrap: 8 }, { tool: 'axe2', text: 'Trees fall almost twice as fast.' }), R('rod', 'Fishing Rod', 1, { wood: 6, cloth: 2 }, { tool: 'rod', text: 'For the holes in the ice of the lake.' }), R('shoes', 'Snowshoes', 1, { wood: 12, cloth: 3 }, { gear: 'shoes', text: 'You run faster on snow.' }),
  R('bench2', 'Workbench level 2', 1, { wood: 24, scrap: 14 }, { level: 2, text: 'More things to make.' }),
  R('bow', 'Bow', 2, { wood: 18, cloth: 5, pelt: 2 }, { tool: 'bow', text: 'Shoots arrows, also at what you would rather not get close to.' }), R('arrow', '10 Arrows', 2, { wood: 3, scrap: 2 }, { item: 'arrow', n: 10, text: 'For the bow and the crossbow.' }), R('axe3', 'Strong Axe', 2, { wood: 20, scrap: 24, pelt: 2 }, { tool: 'axe3', text: 'Two blows for most trees.' }), R('lantern', 'Lantern', 2, { scrap: 16, cloth: 2, oil: 1 }, { tool: 'lantern', text: 'Bright light that never goes out.' }), R('coat2', 'Fur Coat', 2, { pelt: 12, bearpelt: 1, cloth: 8 }, { coat: 2, text: 'Less than half of the cold gets through.' }), R('bag2', 'Big Sack', 2, { cloth: 14, pelt: 6 }, { bag: 2, text: 'Holds 40 things.' }),
  R('bench3', 'Workbench level 3', 2, { wood: 60, scrap: 46, pelt: 6 }, { level: 3, text: 'More things to make.' }),
  R('spear2', 'Steel Spear', 3, { wood: 16, scrap: 50, shard: 2 }, { tool: 'spear2', text: 'Almost twice as strong as the first one.' }), R('crossbow', 'Crossbow', 3, { wood: 34, scrap: 46, shard: 3 }, { tool: 'crossbow', text: 'Hits more than twice as hard as the bow.' }), R('flaregun', 'Flare Gun', 3, { scrap: 34, oil: 2 }, { tool: 'flaregun', text: 'A burst of fire. The Rime runs from it.' }), R('flare', '3 Flares', 3, { scrap: 4, coal: 2 }, { item: 'flare', n: 3, text: 'For the flare gun.' }), R('bag3', 'Giant Sack', 3, { cloth: 30, scrap: 26, pelt: 14 }, { bag: 3, text: 'Holds 70 things.' }), R('medkit', 'Medkit', 3, { cloth: 6, berries: 6, scrap: 3 }, { item: 'medkit', n: 1, text: 'Gives back all of your health.' }),
  R('bench4', 'Workbench level 4', 3, { wood: 130, scrap: 120, shard: 8 }, { level: 4, text: 'The last level.' }),
  R('axe4', 'Frost Axe', 4, { scrap: 70, shard: 14, bearpelt: 2 }, { tool: 'axe4', text: 'One blow for a tree. What it hits gets slower.' }), R('coat3', 'Expedition Suit', 4, { cloth: 46, bearpelt: 4, shard: 12 }, { coat: 3, text: 'Only a quarter of the cold gets through, and claws hurt less.' }),
];
// what you put up with the hammer. w, d: how much ground it takes. most: how many. hp: it can be broken
const B = (id, name, bench, cost, o) => ({ id, name, bench, cost, w: 4, d: 4, ...o });
export const BUILDS = [
  B('wall', 'Palisade', 1, { wood: 5 }, { w: 9, d: 1.6, hp: 220, most: 60, text: 'Keeps wolves and the Frostbound out, for a while.' }), B('gate', 'Gate', 1, { wood: 8, scrap: 3 }, { w: 9, d: 1.6, hp: 260, most: 6, text: 'Opens for people only.' }), B('spikes', 'Spikes', 1, { wood: 7 }, { w: 8, d: 3, hp: 160, most: 24, text: 'Hurts whatever runs into it.' }), B('post', 'Torch Post', 1, { wood: 4, cloth: 1 }, { w: 1.6, d: 1.6, most: 16, text: 'Light for as long as the campfire burns. The Rime stays away from it.' }), B('bed', 'Bunk Tent', 1, { wood: 16, cloth: 7 }, { w: 9, d: 9, most: 5, text: 'A place for somebody you have saved. Sleeping in it at night heals you.' }),
  B('dial', 'Sun Dial', 1, { wood: 4, scrap: 6 }, { w: 3.4, d: 3.4, most: 1, text: 'Stand next to it and it tells you how long it is until night or morning.' }), B('table', 'Map Table', 1, { wood: 12, cloth: 3 }, { w: 6, d: 4, most: 1, text: 'Shows every place on the map, not only the ones you have seen.' }), B('pot', 'Stew Pot', 2, { wood: 8, scrap: 14 }, { w: 5, d: 5, most: 1, text: 'Makes stew out of 2 raw meat or fish and 2 carrots or berries.' }), B('garden', 'Greenhouse', 2, { wood: 26, scrap: 14, cloth: 8 }, { w: 9, d: 7, most: 3, text: '4 carrots every morning.' }), B('rack', 'Smokehouse', 2, { wood: 22, scrap: 8 }, { w: 7, d: 6, most: 1, text: 'Cooks the raw meat and fish in the supply crate, one every 12 seconds.' }), B('stove', 'Field Stove', 2, { scrap: 18, coal: 4 }, { w: 3, d: 3, most: 6, far: true, text: 'Warmth and light anywhere in the valley. Burns for two nights.' }),
  B('saw', 'Sawmill', 3, { wood: 40, scrap: 44 }, { w: 10, d: 7, most: 2, text: '14 wood every morning.' }), B('tower', 'Watchtower', 3, { wood: 56, scrap: 34, shard: 2 }, { w: 7, d: 7, hp: 420, most: 4, text: 'A big crossbow on top shoots by itself at whatever attacks the camp.' }), B('radio', 'Radio Mast', 4, { wood: 40, scrap: 110, shard: 10, battery: 3 }, { w: 7, d: 7, most: 1, text: 'A plane hears you and drops a supply crate every third morning.' }),
];
export const BUILD = Object.fromEntries(BUILDS.map(b => [b.id, b])), RECIPE = Object.fromEntries(RECIPES.map(r => [r.id, r])), CAMP = 74;   // (how far from the fire you can build)

// ---------------- animals and worse ----------------
// day: how many of them at what time, see plan(). way: how fast. see: from how far away they notice you
export const BEASTS = {
  hare: { name: 'Snow Hare', hp: 8, way: 25, flee: 24, r: 0.8, drop: { meat: 1 } }, deer: { name: 'Reindeer', hp: 46, way: 27, flee: 30, r: 1.6, drop: { meat: 3, pelt: 1 } },
  wolf: { name: 'Wolf', hp: 44, way: 19.5, hit: 9, wait: 1.3, see: 46, r: 1.3, drop: { pelt: 1, meat: 1 } }, alpha: { name: 'Alpha Wolf', hp: 130, way: 21, hit: 17, wait: 1.25, see: 60, r: 1.7, drop: { pelt: 3, meat: 2 } }, bear: { name: 'Ice Bear', hp: 340, way: 18, hit: 30, wait: 1.8, see: 38, r: 2.7, drop: { bearpelt: 1, meat: 5 } },
  frost: { name: 'Frostbound', hp: 80, way: 10.5, hit: 12, wait: 1.6, see: 120, r: 1, walls: 14, drop: { scrap: 1 }, rare: { shard: 0.25 } }, thrower: { name: 'Frostbound Thrower', hp: 60, way: 10, hit: 11, wait: 2.6, see: 120, r: 1, far: 44, drop: { scrap: 1 }, rare: { shard: 0.35 } }, brute: { name: 'Frostbound Brute', hp: 330, way: 8.5, hit: 28, wait: 2.4, see: 120, r: 2.2, walls: 60, drop: { scrap: 4, shard: 1 } },
  elk: { name: 'The Hollow Elk', boss: true, hp: 1500, way: 24, hit: 34, wait: 2.2, see: 400, r: 3.6, walls: 120, drop: { shard: 8, bearpelt: 1 } }, giant: { name: 'The Glacier', boss: true, hp: 3400, way: 9.5, hit: 42, wait: 2.8, see: 400, r: 5, walls: 200, far: 70, drop: { shard: 14, battery: 1 } }, mother: { name: 'The White Mother', boss: true, hp: 5200, way: 22, hit: 46, wait: 2, see: 400, r: 4.6, walls: 160, drop: { shard: 20, bearpelt: 3, battery: 1 } }, king: { name: 'The Rime', boss: true, hp: 7600, way: 15, hit: 52, wait: 2.4, see: 600, r: 3, walls: 200, drop: {} },
};
export const RIME = { way: 13.5, fast: 25, hit: 34, light: 9 };   // (it can't be killed before the last night. light: how far it stays away from the edge of any light)

// ---------------- what happens in which night ----------------
const mix = (a, b) => { let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
export const KINDS = {
  quiet: { name: 'A quiet night', text: '' }, wolves: { name: 'Wolves', text: 'A pack is on its way to the camp.' }, raid: { name: 'The Frostbound', text: 'They have seen the light of your fire.' }, blizzard: { name: 'Blizzard', text: 'The fire burns down twice as fast. Stay close to it.' }, hunt: { name: 'The Rime is hunting', text: 'Do not leave the light tonight.' }, bears: { name: 'Hungry bears', text: 'Ice bears have smelled your food.' }, aurora: { name: 'Northern lights', text: 'It is calm, and less cold than usual.' }, drop: { name: 'Supply drop', text: 'A plane has lost a crate over the valley. Look for the red smoke.' }, boss: { name: '', text: '' },
};
export const BOSS = { 25: 'elk', 50: 'giant', 75: 'mother', 99: 'king' };
export function nightOf(n, seed) {   // n: 1 to 99
  if (BOSS[n]) return 'boss'; const first = { 1: 'quiet', 2: 'wolves', 3: 'hunt', 4: 'quiet', 5: 'raid', 6: 'aurora', 7: 'wolves', 8: 'drop', 9: 'blizzard', 10: 'raid' }; if (first[n]) return first[n]; if (n % 10 === 0) return 'raid'; if (n % 10 === 8) return 'drop';
  const r = mix(seed, n * 31), l = n < 25 ? [['quiet', 0.14], ['wolves', 0.36], ['raid', 0.2], ['blizzard', 0.12], ['hunt', 0.1], ['aurora', 0.08]] : [['quiet', 0.06], ['wolves', 0.24], ['raid', 0.3], ['blizzard', 0.14], ['hunt', 0.1], ['bears', 0.1], ['aurora', 0.06]]; let a = 0; for (const [k, w] of l) { a += w; if (r < a) return k; } return 'wolves';
}
// who comes to the camp in night n when `people` play: [[kind, how many], ...], in waves
export function waves(n, kind, people) {
  const k = 1 + (people - 1) * 0.55, up = v => Math.max(1, Math.round(v * k)), W = []; if (kind === 'wolves') { W.push([['wolf', up(2 + n / 9)]]); if (n > 6) W.push([['wolf', up(1 + n / 12)], ['alpha', n > 12 ? up(n / 22) : 0]]); if (n > 34) W.push([['alpha', up(n / 20)]]); }
  if (kind === 'raid') { W.push([['frost', up(2 + n / 8)]]); W.push([['frost', up(1 + n / 11)], ['thrower', n > 9 ? up(n / 16) : 0]]); if (n > 19) W.push([['brute', up(n / 26)], ['frost', up(n / 14)]]); if (n > 55) W.push([['brute', up(n / 30)], ['thrower', up(n / 18)], ['frost', up(n / 16)]]); }
  if (kind === 'bears') W.push([['bear', up(1 + n / 34)]], [['bear', up(n / 40)], ['wolf', up(n / 14)]]); if (kind === 'blizzard' && n > 14) W.push([['wolf', up(n / 16)]]); if (kind === 'hunt' && n > 20) W.push([['frost', up(n / 15)]]); if (kind === 'boss') W.push([[BOSS[n], 1]], [[n === 25 ? 'wolf' : 'frost', up(n / 14)]], [[n === 25 ? 'alpha' : 'thrower', up(n / 26)]], ...(n > 60 ? [[['brute', up(n / 40)]]] : [])); return W.map(w => w.filter(([, c]) => c > 0)).filter(w => w.length);
}
export const tougher = n => 1 + n * 0.012, colder = n => 1 + Math.min(1.6, n * 0.02), stronger = n => 1 + n * 0.008;

// ---------------- the four who are lost ----------------
export const LOST = [
  { id: 'mila', name: 'Mila', job: 'Cook', text: 'Cooks what is in the supply crate and makes a stew every morning.', from: 4 }, { id: 'jonas', name: 'Jonas', job: 'Woodcutter', text: 'Brings 10 wood every morning and keeps the fire going at night.', from: 11 }, { id: 'ines', name: 'Ines', job: 'Doctor', text: 'Heals everybody near the fire.', from: 20 }, { id: 'arvid', name: 'Arvid', job: 'Mechanic', text: 'Repairs walls every morning, brings 8 scrap, and the snowmobile uses half the oil.', from: 34 },
];
export const MOBILE = { cost: { scrap: 18, oil: 2 }, way: 58, tank: 100, use: 0.55, oil: 34 };   // the snowmobile

// ---------------- what stays ----------------
// Embers: one for every night survived, five more for every tenth. They buy a role, which you pick when a new game starts.
export const ROLES = [
  { id: 'none', name: 'Survivor', cost: 0, text: 'Starts with an old axe and nothing else.' }, { id: 'cutter', name: 'Woodcutter', cost: 12, text: 'Starts with the Good Axe. Trees give 1 more wood.' }, { id: 'scout', name: 'Scout', cost: 25, text: 'Starts with snowshoes and a torch, and runs 8 percent faster.' }, { id: 'cook', name: 'Camp Cook', cost: 40, text: 'Starts with 5 cans of beans. Food fills you up by a third more.' }, { id: 'hunter', name: 'Hunter', cost: 65, text: 'Starts with a bow and 20 arrows. Shots hurt a quarter more.' }, { id: 'medic', name: 'Medic', cost: 90, text: 'Starts with 4 bandages. Your health comes back twice as fast.' }, { id: 'keeper', name: 'Fire Keeper', cost: 130, text: 'Starts with 8 coal. Everything burns a quarter longer.' }, { id: 'veteran', name: 'Veteran', cost: 220, text: 'Starts with a Warm Coat, a Good Sack and a spear.' },
];
export const ROLE = Object.fromEntries(ROLES.map(r => [r.id, r]));
export const ember = total => 1 + (total % 10 === 0 ? 5 : 0);   // (by your own nights, not by the night's number, which the page says. 30 more when the 99th is over)
// all nights ever survived, together: what they give, once
export const GOALS = [{ at: 10, orbs: 1000 }, { at: 25, orbs: 2500 }, { at: 50, orbs: 5000 }, { at: 75, orbs: 7500 }, { at: 99, orbs: 15000 }, { at: 250, orbs: 25000 }];

// ---------------- the server's part: v is what stays for one player ----------------
export const LEAST = 145;   // a morning can only come this many seconds after the one before (a cycle is never shorter)
export const fresh = () => ({ total: 0, best: 0, embers: 0, roles: ['none'], role: 'none', wins: 0, run: 0, at: 0, got: [], eggs: [] });
// Easter eggs: only in this game's Journal, not in Frixion's own hunt, because the game is gone after January. What to do for each stands in secrets.js.
export const EGGS = [
  { id: 'nose', name: 'Cold Nose', orbs: 250, how: 'You gave the snowman at the Lookout Camp a new nose.', hint: 'Somebody built a snowman at one of the camps. Something is missing from his face.' },
  { id: 'boot', name: 'Catch of the Day', orbs: 100, how: 'You pulled an old boot out of the lake.', hint: 'Not everything in the lake is a fish.' },
  { id: 'dance', name: 'Night Dance', orbs: 250, how: 'You danced under the northern lights, and they danced with you.', hint: 'On some nights the sky moves. Move with it.' },
  { id: 'rap', name: 'Knock, Knock', orbs: 250, how: 'You knocked on the ice in the Coal Mine. Something knocked back.', hint: 'There is light behind the ice at the end of the mine. Be polite.' },
  { id: 'stare', name: 'Eye to Eye', orbs: 500, how: 'You looked at the Rime until it looked away.', hint: 'The Rime is afraid of light. Stand in yours when it comes, and do not look away.' },
  { id: 'feet', name: 'Warm Feet', orbs: 100, how: 'You sat at the fire in the lobby and were in no hurry.', hint: 'Before the trip there is time to get warm. Take a seat.' },
], EGG = Object.fromEntries(EGGS.map(e => [e.id, e]));
export const score = v => v.total;
export const act = {
  // n: the night that is over. (Up to 9 that never got here don't cost the badge: a connection can fail)
  night(v, b, now, fail) {
    const n = Math.floor(+b.n); if (!(n >= 1 && n <= NIGHTS + 400)) fail(400, 'That night does not exist.'); if (now - (v.at || 0) < LEAST * 1000) fail(409, 'That was too fast.'); v.at = now; v.total++; v.best = Math.max(v.best, Math.min(n, v.total)); const won = n === NIGHTS && v.total >= NIGHTS * v.wins + NIGHTS - 9, e = ember(v.total) + (won ? 30 : 0); v.embers += e; if (won) v.wins++;
    const orbs = GOALS.filter(g => v.total >= g.at && !v.got.includes(g.at)); for (const g of orbs) v.got.push(g.at); return { embers: e, orbs: orbs.reduce((s, g) => s + g.orbs, 0), won, items: [...(v.total >= 10 ? ['lim_x_bd_campfire'] : []), ...(v.wins ? ['lim_x_bd_rime', 'lim_x_ti_99nights'] : [])] };   // (what somebody has already isn't given twice)
  },
  // an easter egg: each pays once
  egg(v, b, now, fail) { const e = Object.hasOwn(EGG, String(b.id)) && EGG[b.id]; if (!e) fail(400, 'That easter egg does not exist.'); if (!v.at) fail(409, 'Start a game first.'); v.eggs ||= []; if (v.eggs.includes(e.id)) return { egg: null }; v.eggs.push(e.id); return { egg: e.id, orbs: e.orbs }; },
  role(v, b, now, fail) { const r = Object.hasOwn(ROLE, String(b.id)) && ROLE[b.id]; if (!r) fail(400, 'That role does not exist.'); if (!v.roles.includes(r.id)) { if (v.embers < r.cost) fail(409, 'You do not have enough Embers.'); v.embers -= r.cost; v.roles.push(r.id); } v.role = r.id; return {}; },
};
export const begin = (v, now) => { v.at ||= now - LEAST * 1000 / 2; };   // (the first morning ever can't come at once. Later the time since the last one counts, so nobody loses a night by closing the game)
export const gift = { embers(v, n) { v.embers = Math.min(1e6, v.embers + n); } };
