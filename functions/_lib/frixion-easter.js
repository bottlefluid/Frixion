// The Easter Event (asked 2026-12-28: "Egg hunts. Many mini games themed around easter, and shop deals.", for the whole
// Easter season). Server-only on purpose: nothing in here may reach the page before it begins. frixion-season.js reads it,
// and hands EASTER itself to the page together with the month's items once the server's clock says so.
import { addLimited, addEvent } from '../../holiday-data.js';
import { EASTER_ITEMS } from './frixion-easter-items.js';

export const READY = true;    // (false: the server knows nothing of the event, only of the pass that starts with it)
if (READY) addLimited(EASTER_ITEMS);     // (on the server only: the holiday route needs their prices)
export { EASTER_ITEMS };

const DAY = 86400000, S = 300000000;     // S: GubbyCoin units, as in frixion-newyears.js

// From Easter Sunday to Pentecost, both days whole. (the clocks go forward in March, so a day begins at 4:00 UTC)
export const EASTER = {
  id: 'easter', name: 'Easter Event', shop: 'Easter Shop', from: Date.UTC(2027, 2, 28, 4), endsAt: Date.UTC(2027, 4, 17, 4), seed: 'easter', tag: 'e',
  deals: ['daily', 'weekly'], upgrades: true, kind: 'egg', names: ['painted egg', 'painted eggs'], box: 'Egg Hunt', hello: 'The Easter Event has started.', greeting: 'Happy Easter',
  page: './event-5.js?v=2', view: './event-5-view.js?v=6', css: 'event-5.css?v=3',     // its hidden eggs, how it looks in the Shop's tab, the styles of both
  // the Shop's regular items its deals can pick (built-in ones, at script.js's prices; the server charges the live price)
  regular: [
    ['themes', 'rose', 'Rose', 175], ['themes', 'sakura', 'Sakura', 200], ['themes', 'mint', 'Mint', 150], ['themes', 'lavender', 'Lavender', 150],
    ['themes', 'forest', 'Forest', 150], ['themes', 'emerald', 'Emerald', 225], ['themes', 'gold', 'Gold', 300], ['themes', 'cherry', 'Cherry', 200],
    ['nameplates', 'blossom', 'Blossom', 400], ['nameplates', 'aurora', 'Aurora', 650],
    ['profile_effects', 'petals', 'Petals', 500], ['profile_effects', 'sparkles', 'Sparkles', 450], ['profile_effects', 'glitter', 'Glitter', 450],
    ['profile_effects', 'confetti', 'Confetti', 600], ['profile_effects', 'fx-clouds', 'Cotton Clouds', 1500],
    ['profile_frames', 'rosevine', 'Rosevine', 450], ['profile_frames', 'golden', 'Golden', 500], ['profile_frames', 'emerald', 'Emerald', 500], ['profile_frames', 'rainbow', 'Rainbow', 700],
    ['decorations', 'flower-crown', 'Flower Crown', 600], ['decorations', 'bow', 'Bow', 400], ['decorations', 'cat-ears', 'Cat Ears', 450], ['decorations', 'halo', 'Halo', 500],
    ['badges', 'star', 'Star', 300], ['badges', 'moon', 'Crescent', 600], ['badges', 'crown', 'Crown', 2500],
    ['fonts', 'nunito', 'Nunito', 2500], ['fonts', 'caveat', 'Caveat', 8000], ['fonts', 'lobster', 'Lobster', 10000],
  ].map(([cat, id, name, price]) => ({ cat, id, name, price })),
};
if (READY) addEvent(EASTER);

// Where an egg can be hidden, and its hint. The page knows how to find each place (event-5.js, SPOTS, the same ids).
const PLACES = [
  ['friends', 'Where your friends are listed.'],
  ['games', 'Next to the mini-games.'],
  ['customize', 'Where your avatar gets dressed.'],
  ['featured', 'On the Shop\'s first page.'],
  ['bundles', 'Where items are sold in sets.'],
  ['themes', 'Where Frixion\'s colors are sold.'],
  ['favorites', 'With the items you gave a heart.'],
  ['delivery', 'Where your orders arrive.'],
  ['pings', 'Where notification sounds are sold.'],
  ['music', 'Where songs are sold.'],
  ['fonts', 'Where lettering is sold.'],
  ['banners', 'Where pictures for the top of a profile are sold.'],
  ['masks', 'Where faces get covered.'],
  ['titles', 'Where people buy a title.'],
  ['badges', 'Where badges are sold.'],
  ['nameplates', 'Where names get a background.'],
  ['cards', 'Where your bank cards are.'],
  ['makecard', 'Where a new bank card is made.'],
  ['gubby', 'Where the Bank shows your GubbyCoin.'],
  ['inventory', 'In the settings, with everything you own.'],
  ['privacy', 'In the settings, where you choose who can message you.'],
  ['sounds', 'In the settings, where notifications are switched on and off.'],
  ['voice', 'In the settings, where the microphone is.'],
  ['updates', 'In the list of everything that changed.'],
  ['plugins', 'In the settings, where plugins are.'],
  ['easy', 'In the settings, where animations can be turned off.'],
];

// Painted eggs: five are hidden every day, one comes from each of the 8 Easter games a day, more from Orbs earned in games and from
// quests. Every 12th one you open has a limited item in it, until you have all of them.
export const EGGS = {
  id: 'h', kind: 'egg', from: 'From a painted egg', earnFrom: EASTER.from, earnUntil: EASTER.endsAt, openUntil: EASTER.endsAt + 7 * DAY,
  daily: true, free: 0, games: { per: 3000, max: 2 },
  hunt: {
    perDay: 5, all: 1, places: PLACES, done: 'lim_r_ti_egghunter',
    // the 24 eggs, in the order of season-art-5.js's DESIGNS
    kinds: ['Sunny Stripes', 'Blue Dots', 'Pink Zigzag', 'Green Daisies', 'Lilac Hearts', 'Speckled', 'Orange Waves', 'Teal Peaks', 'White Bands', 'Blue Stars', 'Spring Vine', 'Red Zigzag',
      'Chocolate', 'Sky Stripes', 'Pink Blossom', 'Green Hearts', 'Robin', 'Orange Peaks', 'Purple Stars', 'Rainbow', 'Night Sky', 'Rose Ribbon', 'Coral Flowers', 'Golden'],
  },
  // the games: how long a round is (min: it may end this early), how many rounds a day give an egg, and the score it takes
  rounds: {
    catch: { ms: 30000, max: 1, tiers: [[20, 1]] },
    hop: { ms: 40000, max: 1, tiers: [[20, 1]] },
    roll: { ms: 40000, max: 1, tiers: [[20, 1]] },
    garden: { ms: 30000, max: 1, tiers: [[20, 1]] },
    paint: { ms: 60000, max: 1, tiers: [[5, 1]] },
    pairs: { ms: 60000, min: 9000, max: 1, tiers: [[8, 1]] },
    pots: { ms: 45000, max: 1, tiers: [[5, 1]] },
    shoot: { ms: 60000, max: 1, tiers: [[30, 1]] },
  },
  // Bunny Shooter ("where you shoot bunnies to buy guns to shoot more bunnies", 2026-12-28): a round's carrots buy guns.
  // Carrots and guns are kept here and are only good in that game. top: the most carrots a round can bring with that gun.
  arms: {
    game: 'shoot',
    guns: [['glock17', 'Glock 17', 0, 400], ['deagle', 'Desert Eagle', 80, 450], ['r870', 'Remington 870', 200, 700], ['mp5', 'MP5', 420, 800], ['ak47', 'AK-47', 800, 1200],
      ['m4a1', 'M4A1', 1200, 1700], ['m82', 'Barrett M82', 1800, 1800], ['m249', 'M249', 2700, 2700], ['rpg7', 'RPG-7', 4200, 5000], ['minigun', 'M134 Minigun', 7000, 8000]].map(([id, name, price, top]) => ({ id, name, price, top })),
  },
  every: 12, itemChance: 0.03,
  items: ['lim_h_th_goldenmeadow', 'lim_h_bn_goldenhill', 'lim_h_np_goldeneggs', 'lim_h_pf_goldenshell', 'lim_h_pe_goldeneggs', 'lim_h_dc_goldeneggs', 'lim_h_mk_paintedegg', 'lim_h_bd_goldenegg'],
  table: [[32, { orbs: 200 }], [28, { orbs: 400 }], [14, { orbs: 800 }], [4, { orbs: 2000 }], [16, { xp: 30 }], [6, { units: S }]],
  quests: [
    { id: 'days', text: 'Open Frixion on 10 different days', need: 10, own: 'days', gives: 2, orbs: 2000 },
    { id: 'found', text: 'Find 30 hidden eggs', need: 30, own: 'ft', gives: 3, orbs: 2500 },
    { id: 'won', text: 'Reach the goal in 15 rounds of the Easter games', need: 15, own: 'won', gives: 2, orbs: 2000 },
    { id: 'every', text: 'Reach the goal in all 8 Easter games', need: 8, own: 'games', gives: 2, orbs: 2000 },
    { id: 'guns', text: 'Own 4 guns in Bunny Shooter', need: 4, own: 'guns', gives: 2, orbs: 2000 },
    { id: 'open', text: 'Open 40 painted eggs', need: 40, own: 'o', per: 12, gives: 2, orbs: 2000 },
    { id: 'min', text: 'Play games for 5 hours', need: 300, c: 'min', gives: 2, orbs: 2000 },
    { id: 'orbs', text: 'Earn 50,000 Orbs from games', need: 50000, c: 'tot', gives: 2, orbs: 2500 },
    { id: 'chess', text: 'Finish 5 online chess games', need: 5, c: 'chess', gives: 1, orbs: 1500 },
    { id: 'gift', text: 'Gift people 3 items from the Shop', need: 3, c: 'gifts', gives: 1, orbs: 2000 },
    { id: 'shop', text: 'Get 5 new items from the Shop', need: 5, c: 'items', gives: 1, orbs: 1500 },
    { id: 'mine', text: 'Mine GubbyCoin for 30 minutes', need: 30, c: 'mined', gives: 1, orbs: 1500 },
  ],
  questXp: 100, allDone: 'lim_r_dc_goldrabbits', allText: 'Every Easter quest done',
  // The welcome gift, once per account: the badge only on Easter Sunday itself.
  welcome: { orbs: 2000, gives: 3, item: 'lim_r_bd_eastersunday', itemUntil: EASTER.from + DAY },
};
