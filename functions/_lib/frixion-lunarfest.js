// The Lunar New Year Event (asked 2026-12-29: "Build Lunar New Year. The entire month of February. Make it unique."): a night
// market that changes in four parts, lucky envelopes, five games, three riddles a day, and Red Envelopes in chat
// (frixion-envelopes.js). Server-only on purpose, like frixion-easter.js: nothing in here may reach the page before it begins.
import { addLimited, addEvent } from '../../holiday-data.js';
import { LUNARFEST_ITEMS } from './frixion-lunarfest-items.js';

export const OPEN = true;    // (false: the server knows nothing of the event, only of the pass that starts with it)
if (OPEN) addLimited(LUNARFEST_ITEMS);
export { LUNARFEST_ITEMS };

const DAY = 86400000, S = 300000000, feb = d => Date.UTC(2027, 1, d, 5);     // feb: midnight in New York; S: GubbyCoin units, as in frixion-newyears.js

export const LUNARFEST = {
  id: 'lunarfest', name: 'Lunar New Year Event', shop: 'Lunar New Year Shop', from: feb(1), endsAt: Date.UTC(2027, 2, 1, 5), seed: 'lunarfest', tag: 'l',
  deals: ['daily', 'weekly'], upgrades: true, kind: 'envelope', names: ['lucky envelope', 'lucky envelopes'], box: 'Night Market', hello: 'The Lunar New Year Event has started.', greeting: 'Happy Lunar New Year',
  page: './event-6.js?v=1', view: './event-6-view.js?v=1', css: 'event-6.css?v=1',
  // the market's four parts, and the first evening each stall is open
  parts: [['Getting Ready', feb(1)], ['New Year', feb(6)], ['Lantern Festival', feb(13)], ['Last Nights', feb(21)]],
  stalls: { dumpling: feb(1), tangram: feb(1), tiles: feb(3), lion: feb(5), dragon: feb(6), riddles: feb(13) }, lit: feb(20), again: { from: Date.UTC(2027, 1, 21), daily: 20, weekly: 21 },   // (again: the deals of the Last Nights are those from February 1 on, once more)
  regular: [
    ['themes', 'cherry', 'Cherry', 200], ['themes', 'gold', 'Gold', 300], ['themes', 'emerald', 'Emerald', 225], ['themes', 'sakura', 'Sakura', 200], ['themes', 'midnight', 'Midnight Blue', 150], ['themes', 'rose', 'Rose', 175],
    ['nameplates', 'blossom', 'Blossom', 400], ['nameplates', 'blazing', 'Blazing', 500], ['nameplates', 'starfall', 'Starfall', 500], ['nameplates', 'galaxy', 'Galaxy', 700],
    ['profile_effects', 'petals', 'Petals', 500], ['profile_effects', 'sparkles', 'Sparkles', 450], ['profile_effects', 'confetti', 'Confetti', 600], ['profile_effects', 'fx-fireworks', 'Fireworks', 3200], ['profile_effects', 'fx-nightsky', 'Night Sky', 2200],
    ['profile_frames', 'golden', 'Golden', 500], ['profile_frames', 'emerald', 'Emerald', 500], ['profile_frames', 'plasma', 'Plasma', 750],
    ['decorations', 'crown', 'Crown', 650], ['decorations', 'party-hat', 'Party Hat', 400], ['decorations', 'sparkle-ring', 'Sparkle Ring', 500], ['decorations', 'cat-ears', 'Cat Ears', 450],
    ['badges', 'star', 'Star', 300], ['badges', 'moon', 'Crescent', 600], ['badges', 'crown', 'Crown', 2500],
    ['fonts', 'caveat', 'Caveat', 8000], ['fonts', 'cinzel', 'Cinzel', 12000], ['fonts', 'nunito', 'Nunito', 2500],
  ].map(([cat, id, name, price]) => ({ cat, id, name, price })),
};
if (OPEN) addEvent(LUNARFEST);

export const ANIMALS = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
export const animalsOut = now => Math.max(0, Math.min(ANIMALS.length, Math.floor((now - LUNARFEST.from) / (2 * DAY)) + 1));

// Three a day from February 13 to 28. The first answer is the right one; the page only gets them mixed, and the right one
// after you picked.
export const RIDDLES = [
  ['I glow in the street and dance in the wind, with a small flame where my heart would be.', 'A lantern', 'A kite', 'The moon', 'A firefly'],
  ['The more you take away from me, the bigger I get.', 'A hole', 'A bank account', 'A candle', 'A shadow'],
  ['I\'m folded, filled and closed with pleats, then I swim until I\'m done.', 'A dumpling', 'A letter', 'A paper boat', 'A fan'],
  ['I have teeth but never eat.', 'A comb', 'A tiger', 'A dumpling', 'A drum'],
  ['Twelve of us take turns, one year each.', 'The zodiac animals', 'The months', 'The moons of Jupiter', 'The hours'],
  ['I\'m beaten all night and nobody feels sorry for me.', 'A drum', 'An egg', 'A carpet', 'A gong player'],
  ['I climb on the wind, but I\'m always on a string.', 'A kite', 'A bird', 'Smoke', 'A lantern'],
  ['Everyone opens me, and I\'m worth more when I\'m thick and red.', 'A red envelope', 'A book', 'A door', 'A melon'],
  ['I follow you all day and leave when it gets dark.', 'Your shadow', 'Your dog', 'The sun', 'Your echo'],
  ['I have a neck and no head, and I pour without a cloud.', 'A teapot', 'A giraffe', 'A mountain', 'A river'],
  ['I shrink every time I\'m used, and I leave clean hands behind.', 'Soap', 'A pencil', 'Money', 'A towel'],
  ['We\'re two thin brothers who always work together and never touch the soup.', 'Chopsticks', 'Shoes', 'Scissors', 'Oars'],
  ['I sleep in red paper and wake up with a bang.', 'A firecracker', 'A gift', 'A rooster', 'A drum'],
  ['The more I dry, the wetter I get.', 'A towel', 'The sun', 'Tea', 'A sponge cake'],
  ['I come up full once a month and never eat a thing.', 'The moon', 'The tide', 'A calendar', 'A fishing net'],
  ['I open like a peacock and I make my own wind.', 'A fan', 'A window', 'A kite', 'An umbrella'],
  ['I have cities but no houses, rivers but no water.', 'A map', 'A painting', 'A globe of snow', 'A dream'],
  ['Two people carry me, I have one head, and I blink at the crowd.', 'A lion dance costume', 'A camel', 'A sofa', 'A sedan chair'],
  ['I run all day along my bed and never lie down.', 'A river', 'A cat', 'A child', 'A clock'],
  ['I speak every language but only after you.', 'An echo', 'A parrot', 'A book', 'A teacher'],
  ['I get shorter the longer I stand, and I cry while I shine.', 'A candle', 'A snowman', 'A star', 'A lamp post'],
  ['You buy me to eat, but you never eat me.', 'A plate', 'Rice', 'A cookbook', 'Salt'],
  ['I carry my house through the rain and I\'m never in a hurry.', 'A snail', 'A mail carrier', 'A turtle dove', 'A tent'],
  ['I\'m black when you buy me, red when you use me, grey when you throw me out.', 'Charcoal', 'Ink', 'A pan', 'Pepper'],
  ['I drink ink and leave tracks on paper.', 'A brush', 'A squid', 'A crow', 'A stamp'],
  ['I have a hundred legs at the parade and still need people to walk.', 'A dragon dance dragon', 'A centipede', 'A table', 'A train'],
  ['I\'m light as a feather, but nobody can hold me for ten minutes.', 'Your breath', 'A bubble', 'A cloud', 'Snow'],
  ['I have a face and two hands, but no arms and no legs.', 'A clock', 'A mask', 'A coin', 'A doll'],
  ['Break me and nobody gets hurt. Keep me and I\'m worth something.', 'A promise', 'An egg', 'A vase', 'A record'],
  ['I\'m sticky, sweet and round, and I float in warm soup on the last night of the feast.', 'A rice ball', 'A lantern', 'A cherry', 'A pearl'],
  ['I go up and down the mountain but I never move.', 'A path', 'A goat', 'Fog', 'A cable car'],
  ['The one who makes me sells me. The one who buys me gives me away. The one who gets me never asked for me.', 'A gift', 'A ticket', 'A cold', 'A riddle'],
  ['I have leaves but no branches, and I get darker the longer I swim.', 'Tea', 'A book', 'Seaweed', 'A lily'],
  ['I\'m tied in a loop with no beginning and no end, and I hang on the door for luck.', 'A lucky knot', 'A bell', 'A horseshoe', 'A key'],
  ['You can catch me, but you can\'t throw me.', 'A cold', 'A ball', 'A fish', 'A shuttlecock'],
  ['I\'m full of holes and still hold water.', 'A sponge', 'A net', 'A basket', 'A sieve'],
  ['I\'m the only animal of the twelve that nobody has ever fed.', 'The dragon', 'The snake', 'The tiger', 'The rat'],
  ['I have horns and a beard, and this year is mine.', 'The goat', 'The ox', 'The dragon', 'The monkey'],
  ['The race was long and I won it by riding on somebody\'s back.', 'The rat', 'The horse', 'The monkey', 'The rabbit'],
  ['I\'m written upside down on purpose, because then I have arrived.', 'The sign for luck', 'A menu', 'A map', 'A price tag'],
  ['I have one eye and I pull a long tail through every coat.', 'A needle', 'A kite', 'A lighthouse', 'A mouse'],
  ['I stand on one leg with my hat on, and I come up after rain.', 'A mushroom', 'A crane', 'A rainbow', 'An umbrella stand'],
  ['I\'m always in front of you, and you can\'t see me.', 'The future', 'Your nose', 'The wind', 'A window'],
  ['I\'m lighter than what I\'m made of, and more of me is hidden than you see.', 'An iceberg', 'A lantern', 'A cloud', 'A root'],
  ['I\'m paper by day and a small moon by night, and the river carries me.', 'A floating lantern', 'A letter', 'A swan', 'A boat of leaves'],
  ['I blow my own flowers into the sky, and they\'re gone before they fall.', 'Fireworks', 'A cherry tree', 'A dandelion', 'A volcano'],
  ['I have a spine but no bones, and a story but no mouth.', 'A book', 'A snake', 'A statue', 'A fan'],
  ['When the last lantern goes out, I still shine on the market for free.', 'The moon', 'A shop window', 'A candle', 'The baker'],
];
export const RIDDLE_DAYS = RIDDLES.length / 3;
// The three of a day, for one player: the answers in an order of their own. mix(n) gives a number from 0 to 1
export function riddlesOf(day, rng) {
  return RIDDLES.slice(day * 3, day * 3 + 3).map(([text, ...a]) => { const order = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return { text, answers: order.map(i => a[i]), right: order.indexOf(0) }; });
}
export const riddleDay = now => { const d = Math.floor((now - LUNARFEST.stalls.riddles) / DAY); return d >= 0 && d < RIDDLE_DAYS ? d : -1; };

// Lucky envelopes: from the stalls' games, the riddles, Orbs earned in games and the quests. Every 10th one you open has a limited
// item in it, until you have all of them.
export const LUCKY = {
  id: 'n', kind: 'envelope', from: 'From a lucky envelope', earnFrom: LUNARFEST.from, earnUntil: LUNARFEST.endsAt, openUntil: LUNARFEST.endsAt + 7 * DAY,
  daily: true, free: 0, games: { per: 3000, max: 3 }, stalls: LUNARFEST.stalls, best: true, animals: ANIMALS, zodiac: 'lim_t_ti_zodiac',
  // rate: the most points a second a round can bring
  rounds: {
    dumpling: { ms: 45000, max: 1, tiers: [[9, 1]], rate: 1.6 },
    tangram: { ms: 900000, min: 5000, max: 1, tiers: [[1, 1]] },
    tiles: { ms: 300000, min: 12000, max: 1, tiers: [[24, 1]], rate: 1.5 },
    lion: { ms: 45000, max: 1, tiers: [[90, 1]], rate: 4.2 },
    dragon: { ms: 1800000, min: 8000, max: 1, tiers: [[20, 1]], rate: 1.5 },
  },
  every: 10, itemChance: 0.03,
  items: ['lim_t_th_goldingot', 'lim_t_bn_goldtreasury', 'lim_t_np_goldcoins', 'lim_t_pf_goldenknot', 'lim_t_dc_goldenlotus', 'lim_t_bd_ingot'],
  table: [[32, { orbs: 188 }], [28, { orbs: 388 }], [14, { orbs: 888 }], [4, { orbs: 1888 }], [16, { xp: 30 }], [6, { units: S }]],
  quests: [
    { id: 'days', text: 'Open Frixion on 10 different days', need: 10, own: 'days', gives: 2, orbs: 2000 },
    { id: 'won', text: 'Reach the goal in 15 rounds at the stalls', need: 15, own: 'won', gives: 2, orbs: 2000 },
    { id: 'every', text: 'Reach the goal in all 5 games', need: 5, own: 'games', gives: 2, orbs: 2000 },
    { id: 'riddles', text: 'Solve 12 lantern riddles', need: 12, own: 'rl', gives: 3, orbs: 2500 },
    { id: 'animals', text: 'Lay 8 zodiac animals', need: 8, own: 'tn', gives: 2, orbs: 2000 },
    { id: 'pearls', text: 'Catch 200 pearls in Dragon Dance', need: 200, own: 'pl', gives: 2, orbs: 2000 },
    { id: 'open', text: 'Open 30 lucky envelopes', need: 30, own: 'o', per: 8, gives: 2, orbs: 2000 },
    { id: 'min', text: 'Play games for 5 hours', need: 300, c: 'min', gives: 2, orbs: 2000 },
    { id: 'orbs', text: 'Earn 50,000 Orbs from games', need: 50000, c: 'tot', gives: 2, orbs: 2500 },
    { id: 'gift', text: 'Gift people 3 items from the Shop', need: 3, c: 'gifts', gives: 1, orbs: 2000 },
    { id: 'shop', text: 'Get 5 new items from the Shop', need: 5, c: 'items', gives: 1, orbs: 1500 },
    { id: 'mine', text: 'Mine GubbyCoin for 30 minutes', need: 30, c: 'mined', gives: 1, orbs: 1500 },
  ],
  questXp: 100, allDone: 'lim_t_dc_marketnight', allText: 'Every Lunar New Year quest done',
  welcome: { orbs: 2000, gives: 3, item: null, itemUntil: 0 },
  // on New Year's Day itself, once per account
  newyear: { from: feb(6), until: feb(7), orbs: 8888, gives: 2, item: 'lim_t_bd_newyearsday' },
};
