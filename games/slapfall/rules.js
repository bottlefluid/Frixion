// Slapfall's numbers: gloves, prices, slap effects, daily rewards, coconuts and tournaments.
// The game (games/slapfall/) and Frixion's server (functions/_lib/frixion-slapfall.js) both read this file, so what
// the game shows is what the server charges and pays. No three.js and no page in here.

// ---------- gloves ----------
// power: how many studs one slap throws someone (below 0: the other way, towards the slapper and past them).
// speed: 10 is one slap a second, 20 would be two, and with 0 it can't slap at all.
// kind: how you get it ('slaps', 'paid', or 'badge': badge says which one). cooldown: the ability's, in seconds.
// second: what E does beside a passive ability. damage: what one slap takes from their health.
// Everywhere the order is paid gloves, badge gloves, slaps gloves, each by price, so a new glove always lands between the right two.
// (The lobby has the paid and badge ones on the left of the walk and the slaps ones on the right.)
const LIST = [
  { id: 'default', name: 'Default', kind: 'slaps', cost: 0, power: 30, speed: 10, ability: 'Fart Blast', cooldown: 5,
    text: 'Press E to dash forward. Jump first and it takes you much farther.' },
  { id: 'twin', name: 'Twin', kind: 'slaps', cost: 40, power: 50, speed: 12, ability: 'x2 Slaps', passive: true,
    text: 'Every hit counts as 2 slaps. With x2 Slaps it counts as 3.' },
  { id: 'frostbite', name: 'Frostbite', kind: 'slaps', cost: 85, power: 48, speed: 14, ability: 'Cold Hands', passive: true,
    text: 'Slows whoever you hit. If they use OVERKILL, it goes out for 12 seconds.' },
  { id: 'phantom', name: 'Phantom', kind: 'slaps', cost: 666, power: 44, speed: 16, ability: 'Invisibility', cooldown: 25,
    text: 'Press E to turn invisible until you slap someone or press E again.' },
  { id: 'underkill', name: 'UNDERKILL', kind: 'badge', badge: 'frost', cost: 0, power: -20, speed: 24, ability: 'Cold Touch', passive: true,
    text: 'Whoever slaps you is knocked back, and OVERKILL goes out. If you slap someone, you freeze for 5 seconds. Nobody can slap you while you are frozen.' },
  { id: 'flex', name: 'The Flex', kind: 'slaps', cost: 100000, power: 20, speed: 32, damage: 100, ability: 'Gold Touch', passive: true,
    text: 'One slap empties their health bar and turns them into gold.' },
  { id: 'spectator', name: 'SPECTATOR', kind: 'paid', cost: 0, item: 'spectator', power: 0, speed: 0, ability: 'Invincibility', passive: true, second: 'Fly',
    text: 'Nobody can slap you, and you can\'t slap anyone. Press E to fly, and press E again to stop.' },
  { id: 'overkill', name: 'OVERKILL', kind: 'paid', cost: 0, item: 'overkill', power: Infinity, speed: Infinity, damage: 100, ability: 'Hot Touch', passive: true,
    text: 'One touch empties their health bar and throws them. No limit on how fast you slap.' },
];
const usdOf = g => (g.kind === 'paid' ? ITEM[g.item].usd : 0);
export const KINDS = { slaps: 'Slaps Glove', paid: 'Paid Glove', badge: 'Badge Glove' };
export const COLD = { ms: 3000, slow: 0.5, out: 12000 };   // Frostbite: how long and how much it slows, how long OVERKILL stays out
export const FROZEN = 5000, BACK = 20;                     // UNDERKILL: how long it freezes itself after a slap, and with which power whoever slaps it is thrown back
export const HP = 100;

// ---------- what Gubbycoin buys ----------
// gubby: the price in Gubbycoin (1 Gubbycoin = $653,353.053), written out so page and server never round differently
export const SHOP = [
  { id: 'overkill', name: 'OVERKILL', glove: 'overkill', usd: 25, gubby: '0.0000382642', text: 'A glove. One touch empties their health bar and throws them.' },
  { id: 'spectator', name: 'SPECTATOR', glove: 'spectator', usd: 4, gubby: '0.0000061223', text: 'A glove. Nobody can slap you, and you can fly.' },
  { id: 'x2', name: 'x2 Slaps', x2: true, usd: 10, gubby: '0.0000153057', text: 'Every slap counts twice, forever. Frixion Pro, Ultra and Max have this too.' },
  { id: 'slaps50', name: '50 Slaps', slaps: 50, usd: 7.5, gubby: '0.0000114792' },
  { id: 'slaps250', name: '250 Slaps', slaps: 250, usd: 30, gubby: '0.0000459170' },
  { id: 'slaps1000', name: '1,000 Slaps', slaps: 1000, usd: 90, gubby: '0.0001377509' },
  { id: 'slaps10000', name: '10,000 Slaps', slaps: 10000, usd: 600, gubby: '0.0009183396' },
];
export const ITEM = Object.fromEntries(SHOP.map(i => [i.id, i]));

const ROW = { paid: 0, badge: 1, slaps: 2 };
export const GLOVES = LIST.slice().sort((a, b) => ROW[a.kind] - ROW[b.kind] || usdOf(a) - usdOf(b) || a.cost - b.cost);
export const GLOVE = Object.fromEntries(GLOVES.map(g => [g.id, g]));
export const isGlove = id => typeof id === 'string' && Object.hasOwn(GLOVE, id);
export const knocksOut = id => (GLOVE[id].damage || 0) >= HP;   // (one slap and they're out)
export const outFor = id => (id === 'flex' ? 2600 : 2000);   // ms until they're back in the lobby (The Flex: they stand there in gold for a moment)
// how long until you can slap again, in milliseconds (speed 0: Infinity, so never)
export const waitOf = id => (GLOVE[id].speed === Infinity ? 0 : 10000 / GLOVE[id].speed);
// how many slaps one hit is worth. x2: the pass, or Frixion Pro and up
export const slapsPerHit = (glove, x2) => 1 + (x2 ? 1 : 0) + (glove === 'twin' ? 1 : 0);
export const X2_RANK = 3;   // Frixion Go 1, Plus 2, Pro 3, Ultra 4, Max 5
// the gloves these slaps are enough for
export const unlockedBy = slaps => GLOVES.filter(g => g.kind === 'slaps' && slaps >= g.cost).map(g => g.id);

// ---------- badges ----------
// Given once, by the server, when it can tell that it's true. glove: what comes with it.
export const BADGES = [
  { id: 'frost', name: 'Frozen Flame', text: 'Slap a player with Frostbite while their OVERKILL is burning. Bots do not count.', glove: 'underkill' },
];
export const BADGE = Object.fromEntries(BADGES.map(b => [b.id, b]));

// ---------- being thrown ----------
export const GRAVITY = 90;                 // studs a second, each second
export const REACH = { far: 7.5, side: 70, high: 7, touch: 3.4 };   // studs, degrees to each side, studs up or down; touch: OVERKILL's Hot Touch
export const HIGH = 58;                    // studs: only the Castle is higher than this
export const GUN = { every: 10000, reach: 9, power: 45, near: 9.5 };   // the Castle's cannon: how long between two shots (everybody's), how wide the circle is, how hard a cannonball throws, how close you have to stand
const FARTHEST = 400;                      // OVERKILL
// how fast someone leaves the ground, up and out, so that they land about `power` studs away. A power below 0 throws them
// the other way (out is below 0 then), towards the slapper.
export function launch(power) {
  const p = Math.min(Math.abs(power), FARTHEST), up = Math.min(95, 16 + p * 0.5), out = p / (2 * up / GRAVITY);
  return { up, out: power < 0 ? -out : out };
}

// ---------- slap effects ----------
// what flies off when your slap lands. Out of a crate that costs Shards; odds are percent and add up to 100.
export const CRATE = { name: 'Effect Crate', price: 20, again: 5 };   // again: Shards back for one you already have
export const EFFECTS = [
  { id: 'dust', name: 'Dust', tier: 'Common', odds: 16 }, { id: 'feathers', name: 'Feathers', tier: 'Common', odds: 16 },
  { id: 'leaves', name: 'Leaves', tier: 'Common', odds: 16 }, { id: 'bubbles', name: 'Bubbles', tier: 'Common', odds: 12 },
  { id: 'confetti', name: 'Confetti', tier: 'Rare', odds: 10 }, { id: 'sparks', name: 'Sparks', tier: 'Rare', odds: 9 },
  { id: 'petals', name: 'Petals', tier: 'Rare', odds: 9 },
  { id: 'ink', name: 'Ink', tier: 'Epic', odds: 5 }, { id: 'thunder', name: 'Thunder', tier: 'Epic', odds: 4 },
  { id: 'meteor', name: 'Meteor', tier: 'Legendary', odds: 3 },
];
export const EFFECT = Object.fromEntries(EFFECTS.map(e => [e.id, e]));
// roll: 0 to just under 100
export function effectFor(roll) { let n = 0; for (const e of EFFECTS) if (roll < (n += e.odds)) return e.id; return EFFECTS[0].id; }

// ---------- daily rewards ----------
// one a day (the day starts at midnight UTC, like the daily Orb limit), in a row of five that starts over
export const DAILY = [{ slaps: 10 }, { slaps: 20 }, { shards: 5 }, { slaps: 35 }, { slaps: 50, shards: 10 }];

// ---------- the same everywhere, from a number ----------
export function hash(a, b = 0) {
  let t = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) | 0;
  t = Math.imul(t ^ (t >>> 15), 0x2C1B3C6D); t = Math.imul(t ^ (t >>> 12), 0x297A2D39); return (t ^ (t >>> 15)) >>> 0;
}

// ---------- coconuts ----------
// Slap a palm on Palm Island and its coconut falls, with slaps in it. It grows back. (wait: how long it takes until the
// same player can pick the next one)
export const PALMS = { n: 8, again: 90000, wait: 30000 };
export const ONE_NUT = `You can pick one coconut every ${PALMS.wait / 1000} seconds.`;
// The server rolls (0 to just under 1) and says what was in it; the game only shows it.
export const nut = roll => { const h = Math.floor(roll * 12000); return h % 12 === 0 ? { slaps: 15, golden: true } : { slaps: 2 + Math.floor(h / 12) % 4, golden: false }; };

// ---------- tournaments ----------
// One starts every 10 minutes on the clock if at least 2 players joined. Everyone wears Default, the floor falls
// away piece by piece, and the last one standing wins the prize that was shown a minute before.
export const TOUR = { every: 600000, soon: 60000, min: 2, max: 150000 };   // max: the whole floor is gone by then
export const slotAt = now => Math.floor(now / TOUR.every);                  // the tournament that started last
export const startOf = slot => slot * TOUR.every;
export const prizeOf = slot => ({ slaps: 100 + hash(slot, 1) % 101, shards: 10 + hash(slot, 2) % 16 });

// ---------- places ----------
export const AREAS = { lobby: 'Lobby', normal: 'Normal Arena', solo: 'Default Only Arena', stage: 'Tournament', bots: 'BOT MODE' };
// the glove that counts in a place, whatever someone wears
export const gloveIn = (area, glove) => (area === 'solo' || area === 'stage' ? 'default' : glove);
// Where someone (or a bot) is, from { m, room }: in BOT MODE everybody who opens it has a room of their own, called like them.
export const placeOf = d => (d.m === 'bots' ? 'bots:' + d.room : d.m);

// ---------- bots ----------
// BOT MODE is the Normal Arena full of bots. They run in the game of whoever opened it, nothing in there counts (no slaps,
// no coconuts), and friends can come in. It closes together with the New Years Event. n: how many there are (few: on a phone
// or with low graphics). own: how many the Owner can have in the arenas. rare: how often one of them has OVERKILL
export const BOTS = { n: 8, few: 6, own: 10, rare: 1 / 500, until: Date.UTC(2027, 0, 15, 5) };   // (midnight Eastern after January 14)
export const botsOpen = now => now < BOTS.until;
const ORDINARY = GLOVES.filter(g => !knocksOut(g.id) && g.speed > 0).map(g => g.id);
// the glove a bot in there gets. roll: 0 to just under 1
export const botGlove = roll => (roll < BOTS.rare ? 'overkill' : ORDINARY[Math.floor((roll - BOTS.rare) / (1 - BOTS.rare) * ORDINARY.length)] || 'default');
