// Last Orbit: the numbers of the game. The browser and Frixion's server both use this file; what counts is decided at the end of it, by the server.
// 8 rings around a black hole with 6 stops each, every stop has three goals: 144. Scrap buys what stays on the ship. After the last stop, or
// whenever somebody likes, there is The Fall: waves without an end.
export const RINGS = [
  { id: 'rim', name: 'The Quiet Rim', text: 'Far out, where the light of the black hole is only a small gold dot.', boss: 'warden', color: '#6f9fd8' },
  { id: 'breakers', name: 'The Breakers', text: 'A field of wrecks. Ships came here to be taken apart, until the aliens did it.', boss: 'breaker', color: '#d8935a' },
  { id: 'glass', name: 'Glass Moons', text: 'Three moons of ice, and splinters as long as a street.', boss: 'glasswing', color: '#7fd0c4' },
  { id: 'farms', name: 'The Farms', text: 'Greenhouses over a green giant. Nobody has watered them for a while.', boss: 'mother', color: '#93c06a' },
  { id: 'cinder', name: 'Cinder', text: 'A planet that has cracked open. The stones are still hot.', boss: 'worm', color: '#e2603c' },
  { id: 'dark', name: 'The Long Dark', text: 'A cloud of dust that swallows every light but yours.', boss: 'lamp', color: '#7a86a0' },
  { id: 'bright', name: 'The Bright Ring', text: 'The edge of the glowing disc. Everything here falls, only slowly.', boss: 'twins', color: '#f0b850' },
  { id: 'horizon', name: 'The Horizon', text: 'The last ring. Behind it is the gate they come through.', boss: 'gate', color: '#f4e2b0' },
];
export const PER = 6, ALL = RINGS.length * PER, FALL = ALL, slot = (r, k) => r * PER + k;
const KINDS = ['fight dock run fight guard boss', 'fight run dock nest fight boss', 'dock fight nest run guard boss', 'guard dock fight nest dock boss', 'run fight dock nest fight boss', 'dock nest fight run dock boss', 'fight guard dock run nest boss', 'nest fight dock guard run boss'].map(s => s.split(' '));
const NAMES = [
  ['Buoy Nine', 'Post Station', 'The Ice Lane', 'Old Relay', 'The Milk Run', 'The Warden'], ['Scrap Wind', 'The Hollow Ship', 'Yard Office', 'Rust Nest', 'Two Anchors', 'The Breaker'], ['Moon Hotel', 'Splinter Field', 'The White Comb', 'Between the Moons', 'Ice Haulers', 'Glasswing'], ['The Harvest', 'Greenhouse Three', 'Over the Clouds', 'The Root Nest', 'The Mill', 'Old Mother'],
  ['Ash Rain', 'The Broken Crust', 'Smelter Seven', 'The Ember Nest', 'Hot Stones', 'The Long One'], ['The Lighthouse', 'What Hums', 'Blind Flight', 'The Narrow', 'Sleeping Quarters', 'The Lamp'], ['Gold Dust', 'The Last Convoy', 'The Observatory', 'Against the Stream', 'The Bright Comb', 'The Twins'], ['The Doorstep', 'No Way Around', 'Station Zero', 'The Heart Ship', 'The Slope', 'The Gate'],
];
export const KIND = {
  fight: { name: 'Fight', text: 'Shoot down every wave.', extra: 'time' }, guard: { name: 'Convoy', text: 'Bring the freighters through. One is enough, all are better.', extra: 'all' }, nest: { name: 'Nest', text: 'Destroy all their hives.', extra: 'time' },
  run: { name: 'Flight', text: 'Fly through the field to the gate at its end.', extra: 'marks' }, dock: { name: 'Station', text: 'Go aboard and do what has to be done there.', extra: 'tape' }, boss: { name: 'Boss', text: 'One big one.', extra: 'time' },
};
export const STOPS = RINGS.flatMap((_, r) => KINDS[r].map((kind, k) => ({ i: slot(r, k), r, k, kind, name: NAMES[r][k], id: `${r}${k}`, time: kind === 'fight' ? 170 + r * 14 : kind === 'nest' ? 210 + r * 12 : kind === 'boss' ? 240 + r * 15 : 0 })));
export const EXTRA = { time: s => `Finish in ${Math.floor(s.time / 60)}:${String(s.time % 60).padStart(2, '0')}.`, all: () => 'Lose no freighter.', marks: () => 'Fly through all 10 markers.', tape: () => 'Find the tape somebody left there.' };
export const GOAL = [{ bit: 1, name: 'Done', text: () => 'Finish this stop.' }, { bit: 2, name: 'In one piece', text: s => (s.kind === 'dock' ? 'Never go down.' : 'Keep the hull above half.') }, { bit: 4, name: 'Extra', text: s => EXTRA[KIND[s.kind].extra](s) }], MOST = ALL * 3;
// what a station wants: what to do there, and what one finds on its tape
export const DOCK = ['mail', 'yard', 'hotel', 'green', 'mill', 'smelter', 'light', 'sleep', 'observ', 'zero'];
export const JOBS = { cells: { name: 'Power cells', text: 'Carry 3 power cells to the reactor.', n: 3 }, valves: { name: 'Valves', text: 'Open 4 valves.', n: 4 }, people: { name: 'Survivors', text: 'Find 5 survivors and bring them to the airlock.', n: 5 }, eggs: { name: 'Eggs', text: 'Burn 8 clusters of eggs.', n: 8 }, core: { name: 'Data', text: 'Copy the station\'s data. It takes a minute, and they hear it.', n: 1 } };
const JOB_OF = ['cells', 'eggs', 'people', 'valves', 'eggs', 'core', 'cells', 'people', 'core', 'valves'];
export const TAPES = [
  ['Post Station', 'Shift nine. The sorting machine runs again. A parcel for Ring Four keeps moving by itself. I have put it in the airlock.'], ['Yard Office', 'We bought a ship without a crew today. Its table was still laid. The boss says we cut it up tomorrow.'], ['Moon Hotel', 'Room 12 asks for quieter neighbours. There is nobody in room 13. There has never been a room 13.'], ['Greenhouse Three', 'The tomatoes grow towards the hole now, not towards the lamps. I turned the pots around. In the morning they had turned back.'], ['The Mill', 'Ground flour all night so that I would not hear the wall. It knocks in threes.'],
  ['Smelter Seven', 'We melted one of their shells. It took eleven hours. When it cooled down it had the same shape again.'], ['The Lighthouse', 'The lamp has to stay on. Not for the ships. As long as it burns they stay outside its circle.'], ['Sleeping Quarters', 'Everybody dreams of the same ring of light. We compared drawings. Mine was the only one with somebody standing in it.'], ['The Observatory', 'It is not a hole. I measured it for thirty years. It is a door, and somebody has left it open.'], ['Station Zero', 'If you hear this, the way back is short. Break the ring, not the light. And take the cat with you.'],
];
export const docks = STOPS.filter(s => s.kind === 'dock').map((s, n) => ({ ...s, n, set: DOCK[n], job: JOB_OF[n] })), dockOf = i => docks.find(d => d.i === i);

// ---------------- the aliens ----------------
// c: what one costs when a wave is made up, from: at which stop it first comes. r: how big (for shots), v: how fast
export const CRAFT = {
  dart: { name: 'Dart', text: 'Small and fast. Comes in swarms.', c: 1, from: 0, hp: 70, r: 13, v: 175, dmg: 6, scrap: 2 }, burr: { name: 'Burr', text: 'Drifts closer and blows up. Shoot it early.', c: 1.4, from: 2, hp: 55, r: 12, v: 62, dmg: 95, scrap: 2 },
  stinger: { name: 'Stinger', text: 'Fires rockets. They can be shot down.', c: 2, from: 3, hp: 130, r: 16, v: 140, dmg: 34, scrap: 4 }, leech: { name: 'Leech', text: 'Bores into the hull and lets boarders in.', c: 3, from: 6, hp: 190, r: 17, v: 150, dmg: 25, scrap: 6 },
  lancer: { name: 'Lancer', text: 'Stays far away and burns a line through your shield.', c: 3, from: 9, hp: 210, r: 20, v: 105, dmg: 70, scrap: 6 }, shell: { name: 'Tortoise', text: 'Nothing gets through its front. Hit it from the side.', c: 5, from: 14, hp: 560, r: 26, v: 90, dmg: 14, scrap: 9 },
  weaver: { name: 'Weaver', text: 'Keeps the others alive. Shoot it first.', c: 4, from: 20, hp: 300, r: 19, v: 120, dmg: 0, scrap: 8 }, brood: { name: 'Brood ship', text: 'Big and slow, with darts inside.', c: 9, from: 10, hp: 1500, r: 58, v: 45, dmg: 12, scrap: 18 },
};
export const HIVE = { hp: 900, r: 44, scrap: 16 };
export const BOSS = {
  warden: { name: 'The Warden', text: 'It has kept this ring closed for eleven years.', hp: 5200, r: 70 }, breaker: { name: 'The Breaker', text: 'Throws what it has torn off other ships.', hp: 6800, r: 74 }, glasswing: { name: 'Glasswing', text: 'Its wings send your shots back. Wait until they open.', hp: 7400, r: 60 }, mother: { name: 'Old Mother', text: 'Everything small out here has come out of her.', hp: 10500, r: 105 },
  worm: { name: 'The Long One', text: 'Twenty rings long. Only the glowing ones can be hurt.', hp: 9800, r: 40 }, lamp: { name: 'The Lamp', text: 'You see its light long before you see it.', hp: 10800, r: 72 }, twins: { name: 'The Twins', text: 'If one falls, the other gets angry. Bring them down together.', hp: 12600, r: 58 }, gate: { name: 'The Gate', text: 'The way they come in. Break the ring.', hp: 19000, r: 150 },
};
// those that walk: in stations, and in your ship when a leech has bored through
export const WALKERS = {
  skitter: { name: 'Skitter', text: 'Low, quick and never alone.', c: 1, from: 0, hp: 34, r: 1.3, v: 15, dmg: 8, scrap: 1 }, spitter: { name: 'Spitter', text: 'Spits from a distance. Its shots are slow.', c: 2, from: 0, hp: 62, r: 1.2, v: 9, dmg: 11, scrap: 2 },
  jelly: { name: 'Drifter', text: 'Floats through the room and shocks whoever is close.', c: 2.4, from: 12, hp: 78, r: 1.7, v: 7.5, dmg: 14, scrap: 2 }, brute: { name: 'Ram', text: 'Puts its head down and runs. Step aside.', c: 5, from: 18, hp: 260, r: 2.4, v: 10, dmg: 26, scrap: 5 }, matron: { name: 'Matron', text: 'The one the eggs belong to.', c: 99, from: 99, hp: 720, r: 4.2, v: 7, dmg: 18, scrap: 30 },
};
export const rng = a => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// how much more the aliens take and do at stop i (and in wave w of The Fall)
export const hard = i => 1 + i * 0.046 + i * i * 0.0007, harm = i => 1 + i * 0.026 + i * i * 0.00015;
const made = (r, budget, i, only) => { const kinds = Object.entries(CRAFT).filter(([k, q]) => i >= q.from && (!only || only.includes(k))), out = []; let left = budget; const pick = []; const m = 1 + Math.floor(r() * Math.min(3, kinds.length)); for (let q = 0; q < m; q++) { const l = kinds.map(([k, x]) => [k, i - x.from < 5 ? 2 : 1]), sum = l.reduce((a, b) => a + b[1], 0); let s = r() * sum; pick.push((l.find(b => (s -= b[1]) <= 0) || l[0])[0]); } if (!pick.includes('dart') && r() < 0.7) pick.push('dart'); let n = 0; while (left > 0.5 && out.length < 16) { let k = pick[n++ % pick.length]; if (CRAFT[k].c > left + 1.5 || (k === 'brood' && out.includes('brood')) || (k === 'weaver' && out.filter(x => x === 'weaver').length > 1)) k = 'dart'; out.push(k); left -= CRAFT[k].c; } return out; };
// the waves of a stop: lists of ships
export function waves(i) {
  const s = STOPS[i], r = rng(i * 131 + 17), size = 5 + s.r * 1.7 + s.k * 0.5;
  if (s.kind === 'fight') { const n = 4 + Math.floor(s.r / 3); return Array.from({ length: n }, (_, w) => made(r, size * (0.65 + 0.7 * w / (n - 1)), i)); }
  if (s.kind === 'guard') return Array.from({ length: 5 }, (_, w) => made(r, size * (0.6 + w * 0.12), i)); if (s.kind === 'nest') return Array.from({ length: 12 }, () => made(r, size * 0.5, i)); if (s.kind === 'run') return Array.from({ length: 6 }, () => made(r, size * 0.45, i, ['dart', 'burr', 'stinger', 'leech']));
  if (s.kind === 'boss') return Array.from({ length: 8 }, () => made(r, size * 0.42, i, ['dart', 'burr', 'stinger', 'leech'])); return [];
}
export const fallWave = w => made(rng(w * 977 + 5), 5 + w * 0.9, Math.min(47, w * 2)), fallHard = w => hard(w * 1.6), fallHarm = w => harm(w * 1.4);

// ---------------- what scrap buys ----------------
const lv = (a, b) => l => a + b * l;
export const HULL = lv(1000, 220), SHIELD = lv(320, 110), CHARGE = lv(26, 8), SPEED = lv(150, 11), BOOST = lv(3, 0.7), GUNS = lv(1, 0.24), TURRET = lv(1, 0.24), ROCKETS = lv(4, 2), BOTS = lv(0.4, 0.09), MEND = lv(1, 0.35), SUIT = lv(100, 25), ARMS = lv(1, 0.24);
const more = (f, l) => Math.round((f(l) / f(0) - 1) * 100), step = (a, k) => [0, 1, 2, 3, 4].map(l => Math.round(a * (1 + l * k) / 5) * 5);
export const UP = {
  hull: { name: 'Hull plates', text: l => `The hull takes ${HULL(l)}.`, cost: step(80, 0.85) }, shield: { name: 'Shield', text: l => `The shield takes ${SHIELD(l)} and comes back with ${CHARGE(l)} a second.`, cost: step(80, 0.85) }, engine: { name: 'Engines', text: l => `Top speed ${SPEED(l)}, ${BOOST(l).toFixed(1)} seconds of boost.`, cost: step(60, 0.8) },
  nose: { name: 'Nose guns', text: l => l ? `The guns at the helm do ${more(GUNS, l)}% more.` : 'The guns the ship was built with.', cost: step(90, 0.9) }, turret: { name: 'Turrets', text: l => l ? `Both turrets do ${more(TURRET, l)}% more.` : 'The turrets the ship was built with.', cost: step(90, 0.9) }, rocket: { name: 'Rocket rack', text: l => `${ROCKETS(l)} rockets for every stop.`, cost: step(60, 0.8) },
  bots: { name: 'Gunner robots', text: l => `When nobody sits in a turret, a robot shoots with ${Math.round(BOTS(l) * 100)}% of its power.`, cost: step(70, 0.85) }, mend: { name: 'Repair kit', text: l => l ? `Everything is repaired ${more(MEND, l)}% faster.` : 'A wrench and a welding torch.', cost: step(50, 0.75) }, suit: { name: 'Space suit', text: l => `You take ${SUIT(l)}.`, cost: step(60, 0.8) }, arms: { name: 'Hand weapons', text: l => l ? `Everything you hold does ${more(ARMS, l)}% more.` : 'Weapons as they came out of the crate.', cost: step(70, 0.85) },
};
// what one holds. rate: shots a second, n: how many at once, wide: how far they spread, mag: shots until it has to cool down
export const HAND = {
  pistol: { name: 'Service pistol', text: 'Every crew has one.', dmg: 13, rate: 4.2, wide: 0.012, mag: 14, cool: 1.1, v: 130, cost: 0, at: 0 }, carbine: { name: 'Carbine', text: 'Fast and steady.', dmg: 11, rate: 8.5, wide: 0.03, mag: 32, cool: 1.6, v: 140, cost: 260, at: 4 },
  scatter: { name: 'Scattergun', text: 'Nine pellets. For corridors.', dmg: 10, rate: 1.5, n: 9, wide: 0.1, mag: 6, cool: 1.7, v: 120, cost: 420, at: 10 }, needle: { name: 'Needle rifle', text: 'One long shot through everything in its way.', dmg: 105, rate: 0.95, wide: 0.002, mag: 5, cool: 2, v: 400, pierce: 1, cost: 700, at: 18 }, mortar: { name: 'Plasma thrower', text: 'A slow ball that bursts.', dmg: 70, rate: 1.1, wide: 0.02, mag: 4, cool: 2.3, v: 62, splash: 9, cost: 1100, at: 27 },
};
export const TOP = {
  pulse: { name: 'Pulse guns', text: 'Good against everything.', dmg: 13, rate: 7, v: 900, cost: 0, at: 0 }, flak: { name: 'Flak', text: 'Shells that burst near a target. For swarms.', dmg: 26, rate: 2.6, v: 700, splash: 46, cost: 320, at: 7 }, rail: { name: 'Rail gun', text: 'Slow, far and through any armor.', dmg: 175, rate: 0.75, v: 4000, pierce: 1, cost: 620, at: 15 }, arc: { name: 'Arc', text: 'Lightning that jumps to three more. Only close by.', dmg: 11, rate: 9, arc: 3, reach: 480, cost: 960, at: 24 },
};
export const PAINT = [
  { id: 'white', name: 'White and orange', a: '#e6e2d8', b: '#e07a34', c: '#4a4f57', cost: 0 }, { id: 'navy', name: 'Navy', a: '#33476b', b: '#e8d9a8', c: '#23262e', cost: 90 }, { id: 'red', name: 'Fire red', a: '#b8382c', b: '#efe9dc', c: '#32343a', cost: 90 }, { id: 'olive', name: 'Olive', a: '#6f7550', b: '#d9b04a', c: '#30332c', cost: 90 },
  { id: 'black', name: 'Black and gold', a: '#26282d', b: '#d8a53c', c: '#54585f', cost: 240 }, { id: 'mint', name: 'Mint', a: '#a9d6c2', b: '#f3f0e6', c: '#4d5b57', cost: 160 }, { id: 'sand', name: 'Desert', a: '#cbb189', b: '#7d4a2b', c: '#4a4037', cost: 160 }, { id: 'shark', name: 'Shark', a: '#8c99a6', b: '#c9402f', c: '#3a4048', cost: 320, teeth: 1 },
];

// ---------------- the server's part: v is what stays for one player ----------------
const HEX = '01234567', str = s => (typeof s === 'string' && s.length === ALL && /^[0-7]+$/.test(s) ? s : '0'.repeat(ALL)), bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
export const at = (s, i) => HEX.indexOf(str(s)[i]), put = (s, i, n) => { const q = str(s); return q.slice(0, i) + HEX[n & 7] + q.slice(i + 1); };
export const fresh = () => ({ g: '0'.repeat(ALL), s: 0, up: {}, own: ['pistol', 'pulse', 'white'], run: null, best: 0, kills: 0, got: [] });
export const goals = v => { let c = 0; for (const x of str(v.g)) c += bits(HEX.indexOf(x)); return c; }, done = v => { let n = 0; for (const x of str(v.g)) n += HEX.indexOf(x) & 1; return n; }, tapes = v => docks.filter(d => at(v.g, d.i) & 4).map(d => d.n);
// a stop is open when the one before it is done. The Fall opens with the first ring
export const open = (v, i) => (i === FALL ? !!(at(v.g, PER - 1) & 1) : i >= 0 && i < ALL && (i === 0 || !!(at(v.g, i - 1) & 1)));
export const next = v => { for (let i = 0; i < ALL; i++) if (!(at(v.g, i) & 1)) return i; return ALL - 1; };
export const score = v => goals(v) * 10000 + Math.min(9999, v.best || 0), readScore = n => ({ goals: Math.floor(n / 10000), best: n % 10000 });
export const lvl = (v, id) => Math.min(5, Math.max(0, Math.floor((v && v.up && v.up[id]) || 0))), priceOf = (v, id) => UP[id].cost[lvl(v, id)];
export const THINGS = { ...Object.fromEntries(Object.entries({ ...HAND, ...TOP }).map(([k, q]) => [k, q])), ...Object.fromEntries(PAINT.map(p => [p.id, { ...p, at: 0 }])) };
export const GOALS = [{ at: 6, orbs: 1000 }, { at: 24, orbs: 3000 }, { at: 50, orbs: 6000 }, { at: 82, orbs: 10000 }, { at: 116, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const s = goals(v), l = GOALS.filter(g => s >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(at(v.g, PER - 1) & 1 ? ['lim_x_bd_firstring'] : []), ...(at(v.g, ALL - 1) & 1 ? ['lim_x_bd_lastorbit'] : []), ...(goals(v) >= 100 ? ['lim_x_ti_ringbreaker'] : [])];
// what a finished stop pays at all, how much scrap can lie around there, and how long it takes at least
export const reward = i => 45 + i * 9, loose = i => (i === FALL ? 1e4 : 70 + i * 10), least = i => (i === FALL ? 0 : { fight: 30, guard: 55, nest: 35, run: 18, dock: 22, boss: 22 }[STOPS[i].kind]);
// The Fall: every wave takes longer than the one before, and nothing counts after an hour and a half
const waves90 = s => Math.floor(2 * Math.sqrt(81 + Math.min(s, 5400)) - 18);
const num = (n, a, b) => Math.min(b, Math.max(a, Math.floor(+n || 0)));
export const act = {
  // as: in a friend's ship. Then the stop doesn't have to be open for oneself, but it pays scrap only up to one's own best one
  go(v, q, now, fail) { const i = Math.floor(+q.i); if (!(i >= 0 && i <= FALL)) fail(400, 'That does not exist.'); const mine = open(v, i); if (!mine && !q.as) fail(409, 'This stop is still closed.'); v.run = { i, at: now, ...(mine ? {} : { as: 1 }) }; return { orbs: 0 }; },
  end(v, q, now, fail) {
    const r = v.run; if (!r) fail(409, 'This flight has not started.'); const i = r.i, s = (now - r.at) / 1000; v.run = null; const own = r.as ? next(v) : i;
    if (i === FALL) { const w = num(q.wave, 0, waves90(s)), scrap = Math.min(num(q.scrap, 0, 1e5), w * (r.as ? 6 : 22), Math.floor(s * 1.6)); v.s += scrap; v.kills = (v.kills || 0) + num(q.kills, 0, w * 16); const best = !r.as && w > (v.best || 0); if (best) v.best = w; return { orbs: 0, scrap, best }; }
    const kills = num(q.kills, 0, Math.floor(s)), won = q.won === true; if (won && s < least(i)) fail(409, 'That was too fast.'); const scrap = Math.min(num(q.scrap, 0, 1e5), loose(Math.min(i, own)), Math.floor(s * 2.5)) + (won ? reward(Math.min(i, own)) : 0); v.s += scrap; v.kills = (v.kills || 0) + kills; if (!won || r.as) return { orbs: 0, scrap };
    const g = at(v.g, i), n = g | 1 | (q.whole === true ? 2 : 0) | (q.extra === true && (!STOPS[i].time || s <= STOPS[i].time + 40) ? 4 : 0), was = done(v); v.g = put(v.g, i, n); return { orbs: pay(v), items: items(v), scrap, fresh: n & ~g, won: was < ALL && done(v) === ALL };
  },
  buy(v, q, now, fail) { const id = String(q.id || ''); if (!Object.hasOwn(UP, id)) fail(400, 'That does not exist.'); const c = priceOf(v, id); if (c === undefined) fail(409, 'You already have the best one.'); if (v.s < c) fail(409, 'You don\'t have enough scrap.'); v.s -= c; v.up = { ...v.up, [id]: lvl(v, id) + 1 }; return { orbs: 0 }; },
  thing(v, q, now, fail) { const id = String(q.id || ''); if (!Object.hasOwn(THINGS, id)) fail(400, 'That does not exist.'); if (v.own.includes(id)) fail(409, 'You already have it.'); const t = THINGS[id]; if (done(v) < (t.at || 0)) fail(409, `It is there after ${t.at} stops.`); if (v.s < t.cost) fail(409, 'You don\'t have enough scrap.'); v.s -= t.cost; v.own = [...v.own, id]; return { orbs: 0 }; },
};
export const begin = () => {};
const each = (v, n, f) => { for (let i = 0; i < ALL && n > 0; i++) if (f(i)) n--; };
export const gift = { scrap: (v, n) => { v.s = Math.min(999999, v.s + n); }, stops: (v, n) => each(v, n, i => !(at(v.g, i) & 1) && !!(v.g = put(v.g, i, at(v.g, i) | 1))), goals: (v, n) => { for (let i = 0; i < ALL && n > 0; i++) for (const b of [1, 2, 4]) if (n > 0 && !(at(v.g, i) & b)) { v.g = put(v.g, i, at(v.g, i) | b); n--; } } };
