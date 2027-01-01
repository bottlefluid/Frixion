// Unusual Events: every number of the game. The page and the server (functions/_lib/frixion-unusual.js) use the same ones.
//
// The timetable needs no server: it comes from the clock. Time is cut into blocks, every block has each floor once in an
// order of its own and two shop floors, and so everybody is at the same floor at the same moment.
export const OPEN = true;            // open for everyone since 2027-01-01 (false: only the Owner can see and play it)
export const RIDE = 16;              // seconds between two floors, with the doors shut
export const HP = 100, HEAL = 1, SELF = 50;   // health, how much of it comes back every second, and up to where. The rest takes food or a Medkit
export const LATE = 6000;            // ms after the doors opened in which walking in still counts as being there
export const LOOSE = 3;              // what a bottlecap lying around is worth

// secs: how long the doors stay open. pay: bottlecaps for surviving it. loose: how many are lying around.
// level: 0 nothing can happen, 1 easy, 2 medium, 3 hard. dark: the Flashlight helps.
export const FLOORS = {
  cows:    { name: 'Raining Cows',       secs: 42, pay: 40, loose: 8, level: 2 },
  bath:    { name: 'Bath Time',          secs: 46, pay: 50, loose: 8, level: 2 },
  colors:  { name: 'Color Call',         secs: 48, pay: 65, loose: 0, level: 3 },
  giant:   { name: 'Don\'t Wake Him',    secs: 44, pay: 30, loose: 14, level: 2 },
  night:   { name: 'Night Shift',        secs: 45, pay: 75, loose: 10, level: 3, dark: true },
  quiz:    { name: 'Pop Quiz',           secs: 50, pay: 40, loose: 0, level: 2 },
  belt:    { name: 'Recycling Day',      secs: 40, pay: 60, loose: 6, level: 3 },
  gates:   { name: 'Final Call',         secs: 54, pay: 75, loose: 12, level: 3 },
  dam:     { name: 'Dam Day',            secs: 48, pay: 80, loose: 15, level: 3 },
  cistern: { name: 'The Cistern',        secs: 54, pay: 95, loose: 14, level: 3, dark: true },
  dolls:   { name: 'Closing Time',       secs: 48, pay: 90, loose: 12, level: 3, dark: true },
  golf:    { name: 'Hole in One',        secs: 44, pay: 55, loose: 10, level: 2 },
  moon:    { name: 'Solar Flare',        secs: 46, pay: 65, loose: 12, level: 2 },
  bridge:  { name: 'The Long Bridge',    secs: 46, pay: 85, loose: 14, level: 3 },
  corn:    { name: 'Harvest Night',      secs: 48, pay: 90, loose: 12, level: 3, dark: true },
  fog:     { name: 'Marsh Lights',       secs: 50, pay: 90, loose: 12, level: 3, dark: true },
  station: { name: 'Rush Hour',          secs: 46, pay: 80, loose: 12, level: 3 },
  archive: { name: 'The Archive',        secs: 48, pay: 70, loose: 10, level: 2 },
  clock:   { name: 'Clockwork',          secs: 46, pay: 85, loose: 12, level: 3 },
  fair:    { name: 'Merry-Go-Round',     secs: 44, pay: 60, loose: 12, level: 2 },
  aqua:    { name: 'The Aquarium',       secs: 36, pay: 10, loose: 9,  level: 0 },
  premiere: { name: 'Red Carpet',        secs: 34, pay: 15, loose: 9,  level: 0 },
  tea:     { name: 'Tea at Nana\'s',     secs: 30, pay: 10, loose: 6, level: 0 },
  mirror:  { name: 'The Other Elevator', secs: 30, pay: 15, loose: 4, level: 0 },
  nothing: { name: 'Nothing',            secs: 20, pay: 5,  loose: 1, level: 0 },
  corner:  { name: 'Corner Shop',        secs: 28, pay: 0,  loose: 0, level: 0, shop: true },
  vending: { name: 'Vending Machines',   secs: 28, pay: 0,  loose: 0, level: 0, shop: true },
};
export const isFloor = id => Object.hasOwn(FLOORS, id);
export const EVENTS = Object.keys(FLOORS).filter(id => !FLOORS[id].shop), SHOPS = Object.keys(FLOORS).filter(id => FLOORS[id].shop);

// ---------------- chance that is the same for everyone ----------------
export function mix(a, b = 0) { let h = (a ^ 0x9E3779B9) + Math.imul(b + 1, 0x85EBCA6B) | 0; h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39); return (h ^ h >>> 15) >>> 0; }
export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(list, r) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; }

// ---------------- the timetable ----------------
const COUNT = EVENTS.length + SHOPS.length, SECS = Object.values(FLOORS).reduce((s, f) => s + f.secs + RIDE, 0), BLOCK = SECS * 1000;
const HALF = Math.ceil(EVENTS.length / 2);
function plan(b) {   // the floors of block b, in order: half of the events, a shop, the other half, the other shop
  const r = rng(mix(b, 77)), e = shuffled(EVENTS, r), s = shuffled(SHOPS, r); return [...e.slice(0, HALF), s[0], ...e.slice(HALF), s[1]];
}
let known = { b: -1, list: null };
const planOf = b => (known.b === b ? known.list : (known = { b, list: plan(b) }).list);
// One stop: n (its number), id, seed, and when (ms): from the doors shut and the ride starts, open, shut = the next one's from.
export function stop(n) {
  const b = Math.floor(n / COUNT), i = n - b * COUNT, l = planOf(b); let from = b * BLOCK; for (let k = 0; k < i; k++) from += (RIDE + FLOORS[l[k]].secs) * 1000;
  const id = l[i], open = from + RIDE * 1000; return { n, id, seed: mix(n, 5), from, open, shut: open + FLOORS[id].secs * 1000 };
}
export function stopAt(ms) { const b = Math.floor(ms / BLOCK); for (let n = b * COUNT; ; n++) { const s = stop(n); if (ms < s.shut) return s; } }
export const signOf = n => n % 1000 + 1;   // the number the elevator shows

// ---------------- items ----------------
// kind: 'keep' yours for good, 'use' eaten or used up, 'ride' from a shop floor, gone when you die or leave
// hand: it goes in the bar at the bottom. It works while you hold it, and a click uses it. The others are always on.
// heal: how much health it gives, over: in how many seconds, wait: seconds until it can be used again
export const ITEMS = [
  { id: 'duck',      kind: 'keep', hand: true, name: 'Rubber Duck',        price: 300,  text: 'Squeaks. You float better while you hold it.' },
  { id: 'torch',     kind: 'keep', hand: true, name: 'Flashlight',         price: 450,  text: 'Lights up dark floors.' },
  { id: 'stopwatch', kind: 'keep', hand: true, name: 'Personal Stopwatch', price: 750,  text: 'Shows when events start and end. Use it to keep the time on the screen.' },
  { id: 'umbrella',  kind: 'keep', hand: true, name: 'Umbrella',           price: 950,  text: 'Falling things hurt half as much while it is open.' },
  { id: 'radio',     kind: 'keep', hand: true, name: 'Floor Radio',        price: 1200, text: 'Says which floor is next. Use it to keep that on the screen.' },
  { id: 'sneakers',  kind: 'keep', name: 'Sneakers',           price: 1500, text: 'You run 12% faster.' },
  { id: 'magnet',    kind: 'keep', hand: true, name: 'Cap Magnet',         price: 2000, text: 'Pulls in bottlecaps near you. Use it to pull from far away.', wait: 8 },
  { id: 'sweater',   kind: 'keep', name: 'Thick Sweater',      price: 2500, text: '25 more health.' },
  { id: 'bandage',   kind: 'use',  hand: true, name: 'Bandage',            price: 35,   text: 'Heals 25.', most: 9, heal: 25 },
  { id: 'sandwich',  kind: 'use',  hand: true, name: 'Sandwich',           price: 60,   text: 'Heals 50.', most: 9, heal: 50 },
  { id: 'soup',      kind: 'use',  hand: true, name: 'Noodle Soup',        price: 85,   text: 'Heals 80 over 10 seconds.', most: 9, heal: 80, over: 10 },
  { id: 'cola',      kind: 'use',  hand: true, name: 'Cola',               price: 90,   text: 'You run faster for 20 seconds.', most: 9 },
  { id: 'helmet',    kind: 'ride', name: 'Helmet',             price: 150,  text: 'Takes the next 60 damage.' },
  { id: 'balloon',   kind: 'ride', hand: true, name: 'Balloon',            price: 120,  text: 'You jump higher and fall slower while you hold it. Use it in the air to jump again.' },
  { id: 'cocoa',     kind: 'ride', hand: true, name: 'Hot Cocoa',          price: 140,  text: 'Every sip heals 10. The cup never gets empty.', heal: 10, wait: 5 },
  { id: 'lucky',     kind: 'ride', name: 'Lucky Cap',          price: 260,  text: '50% more bottlecaps.' },
  { id: 'chance',    kind: 'ride', name: 'Second Chance',      price: 500,  text: 'Saves you once when you would die.' },
  { id: 'medkit',    kind: 'ride', hand: true, name: 'Medkit',             price: 100,  text: 'Heals you completely, once.', heal: 999 },
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const SHOP = ITEMS.filter(i => i.kind !== 'ride');
export const stockOf = n => { const r = rng(mix(n, 31)); return shuffled(ITEMS.filter(i => i.kind === 'ride'), r).slice(0, 4).sort((a, b) => a.price - b.price); };   // (what a shop floor sells this time)

// ---------------- pay ----------------
// Every floor in a row after the first is worth 5% more, up to 50%.
export const bonusOf = streak => Math.min(10, Math.max(0, streak - 1)) * 5;
export function payOf(id, { got = 0, inside = false, streak = 1, lucky = false } = {}) {
  const f = FLOORS[id], sum = (inside ? 0 : f.pay) + Math.min(f.loose, Math.max(0, got)) * LOOSE; return Math.round(sum * (100 + bonusOf(streak)) / 100 * (lucky ? 1.5 : 1));
}

// ---------------- the Owner's panel ----------------
// What the Owner can turn on for everyone for a while, and do to one player. The server keeps both (referralCodes/unusual_now).
export const FX = { gold: 'Double bottlecaps', safe: 'No damage', light: 'Low gravity', jump: 'High jumps', fast: 'Super speed', giant: 'Giants', tiny: 'Tiny', dark: 'Lights out', quake: 'Earthquake' };
export const DO = { heal: 'Heal', launch: 'Launch', freeze: 'Freeze', kill: 'Kill', lobby: 'To the lobby' };
export const FOR = [30, 60, 300, 900];   // seconds an effect can last
// The next stop with this floor after the moment ms, or simply the next one
export function nextStop(ms, id = null) { const c = stopAt(ms); for (let n = c.n + 1; ; n++) { const s = stop(n); if (!id || s.id === id) return s; } }
