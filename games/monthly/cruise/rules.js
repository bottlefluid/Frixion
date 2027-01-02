// THE JADE EMPRESS, February 2027: every number of the game. The server uses the last part too (functions/_lib/frixion-monthly.js).
export const DAYS = 28, LIGHT = 165, DUSK = 25, NIGHT = 100, CYCLE = LIGHT + DUSK + NIGHT, SEAT = 5;   // seconds
export const harbour = n => n % 4 === 0 && n > 0 && n !== 28, HARBOURS = { 4: 'Lantern Bay', 8: 'Port Marigold', 12: 'Whale Rock', 16: 'Old Saffron', 20: 'Silver Quay', 24: 'The Last Light' }, harbourName = n => HARBOURS[n] || ['Lantern Bay', 'Port Marigold', 'Whale Rock', 'Old Saffron', 'Silver Quay'][(n / 4) % 5];

// ---------------- the ship ----------------
// leak: how much water one hole lets in every second (percent). pump: how much one pump takes out at full steam. boil: how long a full boiler burns
export const SHIP = { leak: 0.13, pump: 0.2, boil: 210, coal: 0.34, fire: 0.05, grow: 24, sink: 100, jam: 95, low: 0.16 };
export const UPGRADES = [
  { id: 'hull', name: 'Iron Hull', most: 3, cost: [260, 620, 1300], text: ['Hits and fires hurt the hull a fifth less.', 'A third less.', 'Half as much.'] },
  { id: 'pump', name: 'Bigger Pumps', most: 3, cost: [200, 480, 1000], text: ['The pumps take out a third more water.', 'Two thirds more.', 'Twice as much.'] },
  { id: 'cannon', name: 'Better Cannons', most: 3, cost: [240, 600, 1400], text: ['Shots hurt a quarter more.', 'Half as much more.', 'Twice as much. The cannons load faster too.'] },
  { id: 'spray', name: 'Sprinklers', most: 2, cost: [320, 900], text: ['Fires below deck go out by themselves.', 'Fires on deck go out slowly too, as long as there is steam.'] },
  { id: 'rod', name: 'Lightning Rod', most: 1, cost: [420], text: ['Lightning no longer takes the power out.'] },
  { id: 'gang', name: 'Crew Quarters', most: 3, cost: [300, 760, 1500], text: ['Room for 4 crew members.', 'Room for 6.', 'Room for all 8.'] },
  { id: 'spa', name: 'Warm Cabins', most: 2, cost: [280, 820], text: ['Comfort in the cabins comes back half as fast again.', 'Twice as fast.'] },
];
export const UPGRADE = Object.fromEntries(UPGRADES.map(u => [u.id, u])), UP = { hull: [1, 0.8, 0.66, 0.5], pump: [1, 1.34, 1.67, 2], cannon: [1, 1.25, 1.5, 2], gang: [2, 4, 6, 8], spa: [1, 1.5, 2] };
export const CREW = [
  { id: 'boat', name: 'Boatswain', cost: 180, text: 'Closes a hole every 40 seconds, with planks from the ship\'s store.' }, { id: 'stoker', name: 'Stoker', cost: 160, text: 'Keeps the boilers burning with coal from the store.' }, { id: 'gunner', name: 'Gunner', cost: 260, text: 'Shoots at the dragon whenever it is above the water.' }, { id: 'warden', name: 'Fire Warden', cost: 220, text: 'Puts out one fire after another.' },
  { id: 'nurse', name: 'Nurse', cost: 200, text: 'Your health comes back twice as fast in the Grand Lobby and in your cabin.' }, { id: 'guard', name: 'Swordfighter', cost: 300, text: 'Fights everything that climbs on board.' }, { id: 'helper', name: 'Kitchen Help', cost: 150, text: 'Brings a warm meal to every cabin each evening.' }, { id: 'netter', name: 'Net Hand', cost: 140, text: 'Pulls in the net at the stern without being asked.' },
];
export const MATE = Object.fromEntries(CREW.map(c => [c.id, c]));
// what lies in the ship's store, for everybody
export const GOODS = { planks: 'Planks', coal: 'Coal', comet: 'Golden Comet', thunder: 'Thunder King', scale: 'Dragon Scales', silk: 'Silk' };
// what the shop and the traders take and give: [how many, coins]
export const PRICE = { planks: [5, 10], coal: [5, 15], comet: [5, 45], thunder: [1, 30] }, SELL = { silk: 45, scale: 18 };

// ---------------- things ----------------
const I = (id, name, o = {}) => ({ id, name, ...o });
// eat: { hp, comfort }. buy: what it costs, at: where it is sold
export const ITEMS = [
  I('bun', 'Pork Bun', { eat: { hp: 14, comfort: 16 }, buy: 6, at: 'stove' }), I('dumplings', 'Dumplings', { eat: { hp: 22, comfort: 22 }, buy: 11, at: 'stove' }), I('soup', 'Noodle Soup', { eat: { hp: 30, comfort: 36 }, buy: 18, at: 'stove' }), I('hotpot', 'Hot Pot', { eat: { hp: 60, comfort: 60 }, buy: 42, at: 'stove' }), I('tea', 'Jasmine Tea', { eat: { hp: 4, comfort: 30 }, buy: 8, at: 'tea' }), I('milktea', 'Milk Tea', { eat: { hp: 8, comfort: 45, fast: 40 }, buy: 16, at: 'tea' }), I('cake', 'Moon Cake', { eat: { hp: 12, comfort: 26 }, buy: 12, at: 'tea' }), I('grilled', 'Grilled Fish', { eat: { hp: 28, comfort: 24 } }),
  I('fish', 'Fish', { cook: 'grilled' }), I('bandage', 'Bandage', { heal: 45, buy: 14, at: 'store' }), I('crackers', 'Firecrackers', { buy: 10, at: 'store', n: 3 }), I('firework', 'Firework Rockets', { buy: 12, at: 'store', n: 6 }),
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i])), FOODS = ITEMS.filter(i => i.eat).map(i => i.id);
// hit: from a blow. wait: seconds between two. scales: dragon scales it costs
export const TOOLS = {
  hammer: { name: 'Hammer', hit: 8, wait: 0.55, reach: 7, fix: 1, text: 'Closes holes in the hull. Every hole takes 2 planks.' }, ext: { name: 'Fire Extinguisher', spray: 0.55, reach: 17, text: 'Puts out fires. It never runs empty.' }, sword: { name: 'Boarding Sword', hit: 20, wait: 0.48, reach: 9, buy: 60, text: 'For everything that climbs on board. It hurts the dragon too, when it is close enough.' }, sword2: { name: 'Jade Sword', hit: 40, wait: 0.44, reach: 9.5, buy: 420, scales: 6, text: 'Twice as strong as the first one.' }, sword3: { name: 'Dragon Sword', hit: 78, wait: 0.42, reach: 10.5, buy: 1200, scales: 22, text: 'Forged from the dragon\'s own scales.' },
  glaive: { name: 'Long Blade', hit: 62, wait: 0.85, reach: 13, wide: 1, buy: 760, scales: 10, text: 'Slow, but it reaches far and hits everybody in front of you.' }, rocket: { name: 'Rocket Launcher', hit: 34, wait: 0.95, shot: 'firework', fast: 150, buy: 340, scales: 2, text: 'Shoots firework rockets from the hand. They reach the dragon.' }, hammer2: { name: 'Brass Hammer', hit: 14, wait: 0.42, reach: 8, fix: 1.8, buy: 240, text: 'Closes holes almost twice as fast.' }, rod: { name: 'Fishing Rod', fish: true, buy: 40, text: 'For the railing at the stern.' }, lamp: { name: 'Hand Lantern', light: 46, buy: 90, text: 'Light when the power is out. The dark takes less of your comfort.' },
};
export const START = ['hammer', 'ext'];
// fuel for the cannons. Red Peony is always there
export const SHELLS = { peony: { name: 'Red Peony', hit: 20, r: 0, colors: ['#ff5a4a', '#ffd27a'] }, comet: { name: 'Golden Comet', hit: 46, r: 0, cost: 9, colors: ['#ffd23c', '#fff2b8'] }, thunder: { name: 'Thunder King', hit: 110, r: 0, cost: 30, colors: ['#8fe0ff', '#ffffff', '#ffd23c'] } }, CANNON = { wait: 2.1, fast: 230 };

// ---------------- the dragon ----------------
// from: the day it first does it. len: seconds. w: how often
export const MOVES = {
  breath: { name: 'Fire', from: 1, len: 12, w: 1, text: 'It is breathing in' }, slam: { name: 'Slam', from: 1, len: 10.4, w: 0.9, text: 'It is going to hit the ship' }, fly: { name: 'Flight', from: 2, len: 16, w: 0.5, text: 'It is flying over the ship' }, storm: { name: 'Lightning', from: 5, len: 18, w: 0.7, text: 'It is calling the storm' }, coil: { name: 'Coil', from: 7, len: 34, w: 0.7, text: 'It has wound itself around the hull' }, wave: { name: 'Great Wave', from: 9, len: 13, w: 0.6, text: 'A great wave is coming. Get inside or hold on to something' },
};
export const DRAGON = { hp: 260, more: 0.1, mate: 0.65, rest: [80, 34], strike: 24, burn: 16, bolt: 28, wave: 26, soft: 1.8 };   // hp: how much it takes until it dives. rest: how long it then stays down, on the first and on the last day
export const dragonHp = (n, people, storm) => Math.round(DRAGON.hp * (1 + DRAGON.more * Math.min(n, 40)) * (1 + DRAGON.mate * (people - 1)) * (n === DAYS ? 5 : storm ? 1.3 : 1));
export const gap = (n, night) => (night ? Math.max(6, 19 - n * 0.45) : Math.max(11, 34 - n * 0.7));   // seconds between two attacks
// how much of everything comes at a ship with that many people on it: hits, fires, the time between attacks
export const load = (people, n = 9) => [0.42, 0.62, 0.8, 0.92, 1][Math.max(0, Math.min(4, people - 1))] * (0.72 + 0.28 * Math.min(1, (n - 1) / 7)), lits = people => 6 + people * 2;
export const hurts = n => 1 + Math.min(n, 40) * 0.024;   // how much harder everything hits

// what climbs on board at night. walls: what it does to the hull every second
export const FOLK = { shrimp: { name: 'Shrimp Soldier', hp: 52, way: 15, hit: 9, wait: 1.3, r: 0.9, hull: 0.045, coins: 5 }, jelly: { name: 'Lantern Jellyfish', hp: 30, way: 8.5, hit: 12, wait: 2.4, r: 1.1, far: 13, hull: 0.02, coins: 6, fly: 5 }, crab: { name: 'Crab General', hp: 340, way: 10, hit: 24, wait: 2, r: 2.4, hull: 0.12, coins: 26 }, turtle: { name: 'Turtle Captain', hp: 820, way: 8, hit: 32, wait: 2.6, r: 2.8, hull: 0.16, coins: 60, shell: 0.4 } };
export function boarders(n, people) { const k = 1 + (people - 1) * 0.55, up = v => Math.max(0, Math.round(v * k)), W = []; if (n < 3) return W; W.push([['shrimp', up(2 + n / 5)]]); if (n > 4) W.push([['shrimp', up(1 + n / 7)], ['jelly', up(n / 6)]]); if (n > 9) W.push([['crab', up(n / 13)], ['shrimp', up(n / 9)]]); if (n > 17) W.push([['turtle', up(n / 24)], ['jelly', up(n / 7)]]); return W.map(w => w.filter(q => q[1] > 0)).filter(w => w.length); }

// ---------------- comfort ----------------
// what every second takes or gives. In your own cabin it comes back by what stands in it
export const EASE = { night: -0.34, day: -0.13, rain: -0.16, dark: -0.3, inside: -0.02, cabin: 0.45, bath: 2.2, pool: 0.7, hit: -7, cat: 8 };
export const cozyOf = L => { const seen = {}; let s = 0; for (const p of L) { const f = PIECE[p.k]; if (!f) continue; seen[p.k] = (seen[p.k] || 0) + 1; s += f.cozy / seen[p.k]; } return Math.round(s); };
export const COZY = [[0, 'Bare'], [30, 'Simple'], [80, 'Homely'], [160, 'Cozy'], [280, 'Very cozy'], [440, 'The coziest on the seven seas']], cozyName = s => COZY.filter(c => s >= c[0]).pop()[1];

// ---------------- furniture ----------------
// w, d: how much floor it takes. on: 'wall'. of: where it comes from ('' the shop, 'quay' only harbours, 'gift' a passenger, 'book' the fish book, 'end' the last day)
const P = (id, name, buy, cozy, w, d, o = {}) => ({ id, name, buy, cozy, w, d, ...o });
export const PIECES = [
  P('bunk', 'Simple Bed', 0, 14, 5, 8.4, { bed: 1 }), P('bed', 'Double Bed', 160, 30, 7.4, 9, { bed: 1 }), P('canopy', 'Canopy Bed', 620, 62, 8.4, 9.6, { bed: 1 }), P('desk', 'Writing Desk', 70, 14, 6, 3.2), P('chair', 'Armchair', 60, 15, 4.4, 4.2), P('sofa', 'Sofa', 130, 24, 8, 4.2), P('chaise', 'Chaise Longue', 210, 30, 8, 3.8), P('tea', 'Tea Table', 90, 20, 5.4, 5.4), P('kotatsu', 'Heated Table', 340, 48, 7.4, 7.4),
  P('wardrobe', 'Wardrobe', 110, 14, 5.4, 2.8), P('shelf', 'Bookcase', 100, 22, 6.6, 2.4), P('chest', 'Sea Chest', 50, 10, 4, 2.6), P('mirror', 'Vanity Table', 140, 18, 5, 2.6), P('screen', 'Folding Screen', 150, 22, 7.4, 1.6), P('stove', 'Ceramic Stove', 280, 42, 3.6, 3.6, { warm: 1 }), P('fire', 'Fireplace', 700, 74, 8, 3.2, { warm: 1 }),
  P('lamp', 'Floor Lamp', 45, 14, 2, 2, { light: 1 }), P('lantern', 'Paper Lantern', 35, 13, 2.4, 2.4, { light: 1 }), P('candles', 'Candles', 25, 9, 1.8, 1.8, { light: 1 }), P('string', 'Lantern String', 80, 20, 10, 1.2, { on: 'wall', light: 1 }), P('rug', 'Round Rug', 40, 12, 7, 7, { flat: 1 }), P('rug2', 'Dragon Carpet', 190, 30, 12, 8, { flat: 1 }), P('cushions', 'Floor Cushions', 30, 11, 4.4, 4.4),
  P('plant', 'Potted Plant', 25, 10, 2.4, 2.4), P('bonsai', 'Bonsai', 95, 20, 2.6, 2.6), P('bamboo', 'Lucky Bamboo', 55, 14, 2, 2), P('orchid', 'Orchids', 70, 16, 2.4, 2.4), P('vase', 'Porcelain Vase', 60, 13, 1.8, 1.8), P('scroll', 'Ink Painting', 50, 13, 5, 0.6, { on: 'wall' }), P('window', 'Sea Painting', 90, 18, 7, 0.6, { on: 'wall' }), P('clock', 'Ship\'s Clock', 85, 15, 2.6, 0.8, { on: 'wall' }),
  P('globe', 'Globe', 120, 18, 2.8, 2.8), P('gramo', 'Gramophone', 260, 32, 3, 3), P('tank', 'Aquarium', 380, 46, 6.4, 2.6, { light: 1 }), P('basket', 'Cat Basket', 65, 22, 3, 3), P('scope', 'Telescope', 170, 22, 3, 3),
  P('koi', 'Koi Tub', 520, 58, 5.4, 5.4, { of: 'quay' }), P('chime', 'Jade Wind Chime', 240, 34, 2, 2, { of: 'quay', on: 'wall' }), P('lion', 'Guardian Lion', 460, 44, 3.4, 4, { of: 'quay' }), P('throne', 'Phoenix Chair', 880, 80, 5, 4.6, { of: 'quay' }), P('tree', 'Money Tree', 640, 60, 3.6, 3.6, { of: 'quay', light: 1 }),
  P('quilt', 'Grandmother\'s Quilt', 0, 40, 6, 5, { of: 'gift', flat: 1 }), P('kite', 'Carp Kite', 0, 34, 6, 0.8, { of: 'gift', on: 'wall' }), P('photo', 'Wall of Photographs', 0, 38, 7, 0.6, { of: 'gift', on: 'wall' }), P('piano', 'Small Piano', 0, 66, 6.6, 3.2, { of: 'gift' }), P('garden', 'Moss Garden', 0, 46, 5, 4, { of: 'gift' }), P('skeleton', 'Sea Dragon Skeleton', 0, 48, 7, 2.6, { of: 'gift' }), P('radio', 'Smuggler\'s Radio', 0, 36, 3.4, 2, { of: 'gift' }), P('screen2', 'Crane Screen', 0, 44, 8, 1.6, { of: 'gift' }), P('trophy', 'Golden Carp', 0, 70, 3.4, 2.6, { of: 'book' }), P('dragon', 'Sleeping Dragon', 0, 120, 7, 5, { of: 'end', light: 1 }),
];
export const PIECE = Object.fromEntries(PIECES.map(p => [p.id, p])), ROOMMOST = 60;
// rooms of the ship that are good for whoever is in them: comfort and health a second
export const RESTS = { Library: { ease: 0.3 }, 'Lantern Parlour': { ease: 0.35 }, Theatre: { ease: 0.45 }, Infirmary: { ease: 0.1, heal: 1.4 } };

// ---------------- fishing ----------------
// c: how often. when: 'day', 'night', 'storm'
export const FISH = [['sardine', 'Sardine', 3, 30], ['mackerel', 'Mackerel', 5, 24], ['squid', 'Squid', 7, 16, 'night'], ['bream', 'Sea Bream', 8, 18, 'day'], ['puffer', 'Pufferfish', 12, 10], ['boot', 'Old Boot', 1, 7], ['tuna', 'Bluefin Tuna', 22, 7], ['ray', 'Lantern Ray', 26, 6, 'night'], ['sword', 'Swordfish', 34, 4.5, 'day'], ['oar', 'Oarfish', 48, 3, 'storm'], ['moon', 'Moonfish', 60, 2.2, 'night'], ['jade', 'Jade Koi', 90, 1.3], ['carp', 'Golden Carp', 200, 0.45]].map(([id, name, coins, c, when]) => ({ id, name, coins, c, when }));
export const FISHES = Object.fromEntries(FISH.map(f => [f.id, f]));

// ---------------- the passengers ----------------
// each has wishes one after another. kind: 'bring' an item, 'find' something lost on the ship, 'do' something n times
export const PEOPLE = [
  { id: 'lin', name: 'Grandma Lin', seat: 0, gift: 'quilt', from: 1, look: 0, hi: ['Sit down for a moment, child. The sea isn\'t going anywhere.', 'I have crossed this sea eleven times. It was never this loud.', 'My grandmother said the dragon was a gentle one once.'], wish: [['bring', 'tea', 1, 'Would you bring me a cup of Jasmine Tea?'], ['find', 'glasses', 1, 'I have lost my reading glasses somewhere on this deck.'], ['bring', 'cake', 2, 'Two Moon Cakes, please. One is for you.'], ['do', 'holes', 6, 'I hear water below my cabin. Close 6 holes, then I can sleep.'], ['bring', 'soup', 1, 'It is cold tonight. A bowl of Noodle Soup would be wonderful.']] },
  { id: 'adler', name: 'Professor Adler', seat: 1, gift: 'skeleton', from: 1, look: 1, hi: ['Fascinating! Did you see how it breathes before the fire?', 'Its scales grow like the rings of a tree. That one is four thousand years old.', 'There is a pattern in all of this. I am sure of it.'], wish: [['do', 'shots', 12, 'I need to see how it reacts. Hit the dragon 12 times with a cannon.'], ['bring', 'fish', 3, 'Bring me 3 fish. I want to know what it eats.'], ['find', 'journal', 1, 'My field journal is gone. It must be somewhere on the ship.'], ['do', 'scales', 5, 'Collect 5 Dragon Scales, for science.'], ['do', 'fires', 10, 'Its fire doesn\'t burn like ours. Put out 10 of its fires and tell me about it.']] },
  { id: 'tao', name: 'Tao', seat: 12, gift: 'kite', from: 1, look: 2, hi: ['Did you see it? It looked right at me!', 'When I\'m big I want to be a captain.', 'I counted its claws. It has five on each foot!'], wish: [['find', 'kite', 1, 'My kite flew away! Can you look for it?'], ['bring', 'bun', 2, 'I\'m hungry. Can I have 2 Pork Buns?'], ['do', 'fish', 4, 'Catch 4 fish and show me how.'], ['bring', 'crackers', 3, 'Can you get me 3 Firecrackers? I won\'t light them inside.'], ['do', 'folk', 8, 'Chase 8 of those shrimp soldiers off the ship!']] },
  { id: 'rosa', name: 'Madame Rosa', seat: 4, gift: 'piano', from: 3, look: 3, hi: ['I sang in every harbour between here and the horizon.', 'A little storm has never stopped a good evening.', 'The gong on the sun deck is out of tune. I can hear it from here.'], wish: [['bring', 'milktea', 1, 'My voice needs a Milk Tea before the show.'], ['do', 'gong', 1, 'Strike the gong on the sun deck. I want to hear if it is out of tune.'], ['find', 'music', 1, 'The sheets with my song are gone. Look for them, please.'], ['bring', 'dumplings', 3, 'Dumplings for the band. 3 portions.'], ['do', 'coil', 1, 'Make that beast let go of the ship once, and I will write a song about you.']] },
  { id: 'okafor', name: 'Mr. Okafor', seat: 10, gift: 'photo', from: 5, look: 4, hi: ['The light is perfect just before the sun goes down.', 'I have photographed volcanoes. This is better.', 'Stand still. No, too late. Never mind.'], wish: [['find', 'lens', 1, 'I dropped a lens when the ship shook. Would you look for it?'], ['do', 'stagger', 1, 'Drive the dragon under the water once. I\'ll take the picture.'], ['bring', 'hotpot', 1, 'I have been up here all day. A Hot Pot would save me.'], ['do', 'shots', 30, 'I want its face lit by fireworks. Hit it 30 times.'], ['bring', 'grilled', 2, 'Two Grilled Fish, and I will tell you where the good spot is.']] },
  { id: 'ana', name: 'Ana', seat: 7, gift: 'garden', from: 7, look: 5, hi: ['The palms in the lobby need more light. So do I.', 'Salt water is bad for roots. And for ships.', 'I talk to them. They grow faster.'], wish: [['find', 'seeds', 1, 'I had a small bag with seeds. It has to be somewhere.'], ['do', 'pumps', 3, 'Start 3 pumps that have stopped. The water is getting to my plants.'], ['bring', 'tea', 3, 'Three cups of tea. One is for the bonsai.'], ['do', 'fires', 15, 'Smoke is poison for leaves. Put out 15 fires.'], ['bring', 'cake', 3, '3 Moon Cakes for a small party in the garden.']] },
  { id: 'nix', name: 'Nix', seat: 13, gift: 'radio', from: 9, look: 6, hi: ['You haven\'t seen me here. Understood?', 'I didn\'t buy a ticket. Neither did the dragon.', 'There is something in the vault below. It hums at night.'], wish: [['bring', 'bun', 4, 'I haven\'t eaten in two days. 4 Pork Buns, quickly.'], ['find', 'key', 1, 'I lost a small key. Don\'t ask what it is for.'], ['do', 'net', 3, 'Pull in the net 3 times. You can keep what is in it.'], ['do', 'folk', 25, 'Those sea soldiers are looking for something. Get rid of 25 of them.'], ['bring', 'firework', 6, '6 rockets, and I will show you a trick with the radio.']] },
  { id: 'sato', name: 'Dr. Sato', seat: 5, gift: 'screen2', from: 11, look: 7, hi: ['You should sleep more. That is a medical opinion.', 'Tea, rest, and a warm room. It cures almost everything.', 'I have bandaged half of the crew. The other half is hiding.'], wish: [['bring', 'bandage', 3, 'I am running out. Bring me 3 Bandages.'], ['find', 'bag', 1, 'My doctor\'s bag is missing. Please look for it.'], ['do', 'holes', 15, 'Wet floors, broken legs. Close 15 holes.'], ['bring', 'soup', 3, '3 Noodle Soups for my patients.'], ['do', 'stagger', 5, 'The best medicine would be a quiet night. Drive the dragon away 5 times.']] },
];
export const FOLKS = Object.fromEntries(PEOPLE.map(p => [p.id, p])), LOSTS = { glasses: 'Reading Glasses', journal: 'Field Journal', kite: 'Kite', music: 'Sheet Music', lens: 'Camera Lens', seeds: 'Bag of Seeds', key: 'Small Key', bag: 'Doctor\'s Bag' }, wishCoins = i => 30 + i * 25;

// ---------------- the logbook ----------------
export const PAGES = [
  { day: 1, title: 'Departure', text: 'We left at noon with 212 passengers and good weather. In the vault lies one crate without an owner. The harbour master said not to open it.' }, { day: 2, title: 'The first night', text: 'Something passed under the ship. The compass turned once around itself. The cook says it was a whale. The cook has never seen a whale.' }, { day: 4, title: 'Lantern Bay', text: 'The people here hang red lanterns on every boat. They looked at our ship and asked what we are carrying. When I told them about the crate they went back into their houses.' },
  { day: 6, title: 'What Adler says', text: 'The professor is sure. It is the Dragon King of the eastern sea. In the old books he brings the rain and guards the fishermen. In the old books he doesn\'t burn ships.' }, { day: 8, title: 'Port Marigold', text: 'An old smith here still works dragon scales. She said he only gives them to those who stand in front of him.' }, { day: 10, title: 'The humming', text: 'The engine room can hear it now. It comes from the vault, always right before he attacks. As if they were talking to each other.' }, { day: 12, title: 'Whale Rock', text: 'The keeper of the lighthouse has counted the storms for forty years. There was none until last spring. That was when somebody sold a pearl as big as a pumpkin.' },
  { day: 15, title: 'I opened the crate', text: 'It is a pearl. It is warm, and it shines without a lamp. I know now what we have stolen, even if it wasn\'t us who stole it.' }, { day: 18, title: 'He is getting weaker', text: 'Without the pearl he can\'t bring rain and he can\'t sleep. He isn\'t hunting us. He is asking for it, the only way that is left to him.' }, { day: 21, title: 'The Dragon Gate', text: 'There is a place where the sea climbs up into the sky. The carp that jumps over it becomes a dragon. That is where we have to give it back.' }, { day: 24, title: 'The Last Light', text: 'The last harbour. From here on there are no maps. I told everybody they could leave the ship. Nobody did.' }, { day: 28, title: 'Today', text: 'He will not let us come close. We have to tire him out first, and then somebody has to be brave enough to walk up to him with the pearl.' },
];

// ---------------- what stays ----------------
// Jade: one for every day survived, five more for every harbour. It buys a travel class, which you pick when a new voyage starts.
export const ROLES = [
  { id: 'none', name: 'Passenger', cost: 0, text: 'Starts with a hammer, a fire extinguisher and 40 coins.' }, { id: 'sailor', name: 'Sailor', cost: 8, text: 'Closes holes a third faster and swims without getting hurt.' }, { id: 'fire', name: 'Firefighter', cost: 15, text: 'Puts out fires twice as fast. Fire hurts half as much.' }, { id: 'gunner', name: 'Gunner', cost: 25, text: 'Cannons and rockets hurt a quarter more.' }, { id: 'fighter', name: 'Swordfighter', cost: 40, text: 'Starts with a Boarding Sword. Blows hurt a quarter more.' }, { id: 'cook', name: 'Cook', cost: 55, text: 'Starts with 3 Dumplings and 2 Jasmine Teas. Food gives half as much again.' }, { id: 'merchant', name: 'Merchant', cost: 80, text: 'Starts with 200 coins and gets a fifth more for everything.' }, { id: 'friend', name: 'Captain\'s Friend', cost: 110, text: 'A Stoker and a Boatswain are on board from the first day.' }, { id: 'first', name: 'First Class', cost: 160, text: 'Starts with a Double Bed, a Sofa, a Fireplace and a Dragon Carpet in the cabin.' },
];
export const ROLE = Object.fromEntries(ROLES.map(r => [r.id, r]));
export const jade = total => 1 + (total % 4 === 0 ? 5 : 0);   // (by your own days. 40 more for the last one)
export const GOALS = [{ at: 4, orbs: 1000 }, { at: 12, orbs: 3000 }, { at: 20, orbs: 5000 }, { at: 28, orbs: 12000 }, { at: 60, orbs: 12000 }, { at: 120, orbs: 20000 }];

// ---------------- the server's part: v is what stays for one player ----------------
export const LEAST = 240;   // a day can only end this many seconds after the one before (it is never shorter)
export const fresh = () => ({ total: 0, best: 0, jade: 0, roles: ['none'], role: 'none', wins: 0, run: 0, at: 0, got: [] });
export const score = v => v.total;
export const act = {
  // n: the day that is over
  day(v, b, now, fail) {
    const n = Math.floor(+b.n); if (!(n >= 1 && n <= DAYS + 400)) fail(400, 'That day does not exist.'); if (now - (v.at || 0) < LEAST * 1000) fail(409, 'That was too fast.'); v.at = now; v.total++; v.best = Math.max(v.best, Math.min(n, v.total)); const won = n === DAYS && v.total >= DAYS * (v.wins + 1), j = jade(v.total) + (won ? 40 : 0); v.jade += j; if (won) v.wins++;
    const orbs = GOALS.filter(g => v.total >= g.at && !v.got.includes(g.at)); for (const g of orbs) v.got.push(g.at); return { jade: j, orbs: orbs.reduce((s, g) => s + g.orbs, 0), won, items: [...(v.total >= 4 ? ['lim_x_bd_jadeship'] : []), ...(v.wins ? ['lim_x_bd_pearl', 'lim_x_ti_dragongate'] : [])] };
  },
  role(v, b, now, fail) { const r = Object.hasOwn(ROLE, String(b.id)) && ROLE[b.id]; if (!r) fail(400, 'That class does not exist.'); if (!v.roles.includes(r.id)) { if (v.jade < r.cost) fail(409, 'You do not have enough Jade.'); v.jade -= r.cost; v.roles.push(r.id); } v.role = r.id; return {}; },
};
export const begin = (v, now) => { v.at ||= now - LEAST * 1000 / 2; };
export const gift = { jade(v, n) { v.jade = Math.min(1e6, v.jade + n); } };
