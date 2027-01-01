// Squadron: what stays. The server runs this file too: it decides what is earned, bought and open. Needs no three.js.
//   AIRCRAFT (fly.js) is how the planes fly, ARMS below is what they carry, MISSIONS what there is to do, act is what a player can ask for
// ---------------- what the planes carry ----------------
// gun: damage of a shot, shots a second, how many barrels beside each other, metres between them. msl: how many, seconds to lock, range, damage, how hard they turn
// and seconds until a new one is there. extra: what R does
const arm = o => ({ gun: { dmg: 4.4, rate: 18, n: 1, wide: 0, heat: 1 }, msl: { n: 6, lock: 1.1, range: 2600, dmg: 62, turn: 62, back: 11 }, flares: 3, extra: null, ...o });
export const BOMB = { n: 4, dmg: 150, r: 42, back: 9 };
export const ARMS = {
  f22: arm({ text: 'Quick in every turn. Six missiles.' }),
  f16: arm({ text: 'Rolls faster than any other. Locks quickly, drops bombs.', msl: { n: 4, lock: .7, range: 2300, dmg: 58, turn: 66, back: 10 }, extra: { id: 'bomb', ...BOMB, n: 2 } }),
  p51: arm({ text: 'Six guns. Missiles can\'t find its small engine.', gun: { dmg: 3.4, rate: 13, n: 6, wide: 1.1, heat: .7 }, msl: { n: 0 }, flares: 0, cold: true, extra: { id: 'rocket', n: 6, dmg: 70, r: 16, back: 5 } }),
  a10: arm({ text: 'A huge gun and thick armor. Best against the ground.', gun: { dmg: 17, rate: 14, n: 1, wide: 0, heat: 1 }, msl: { n: 4, lock: 1, range: 2200, dmg: 80, turn: 56, back: 11 }, extra: { id: 'rocket', n: 14, dmg: 85, r: 18, back: 2.2 } }),
  f18: arm({ text: 'Good at everything. Four bombs.', msl: { n: 6, lock: 1, range: 2500, dmg: 60, turn: 62, back: 11 }, extra: { id: 'bomb', ...BOMB } }),
  f35a: arm({ text: 'Its scanner shows weak spots: missiles hit harder.', msl: { n: 6, lock: .9, range: 3000, dmg: 80, turn: 62, back: 11 }, extra: { id: 'guided', n: 3, dmg: 190, r: 30, back: 12 } }),
  f14: arm({ text: 'Long missiles that reach twice as far.', msl: { n: 6, lock: 1.2, range: 5400, dmg: 78, turn: 52, back: 12 } }),
  f35b: arm({ text: 'Hovers and lands straight down.', msl: { n: 6, lock: .9, range: 2800, dmg: 72, turn: 62, back: 11 }, extra: { id: 'guided', n: 2, dmg: 190, r: 30, back: 12 } }),
  typhoon: arm({ text: 'Eight missiles and a very strong climb.', msl: { n: 8, lock: .75, range: 2600, dmg: 60, turn: 66, back: 8 } }),
  f117: arm({ text: 'Radars and missiles can\'t see it until it shoots.', gun: { dmg: 4, rate: 14, n: 1, wide: 0, heat: 1 }, msl: { n: 2, lock: 1, range: 2400, dmg: 70, turn: 60, back: 14 }, unseen: true, extra: { id: 'guided', n: 4, dmg: 240, r: 34, back: 9 } }),
  su35: arm({ text: 'The Cobra: it stands up in the air and whoever follows flies past.', gun: { dmg: 8, rate: 14, n: 1, wide: 0, heat: 1 }, msl: { n: 8, lock: 1, range: 2700, dmg: 64, turn: 64, back: 10 }, extra: { id: 'cobra', n: 1, back: 7 } }),
  b2: arm({ text: 'A bomb bay for a whole airfield. Slow, and very hard to shoot down.', gun: { dmg: 5, rate: 12, n: 2, wide: 2.4, heat: 1 }, msl: { n: 4, lock: 1.1, range: 2600, dmg: 66, turn: 64, back: 12 }, flares: 5, unseen: true, extra: { id: 'bomb', n: 16, dmg: 170, r: 48, back: 2.5 } }),
  su57: arm({ text: 'Turns tighter than anything else that is this fast.', gun: { dmg: 8, rate: 15, n: 1, wide: 0, heat: 1 }, msl: { n: 6, lock: .8, range: 3000, dmg: 74, turn: 70, back: 9 } }),
  f47: arm({ text: 'Two drones fly along and shoot at what you lock.', msl: { n: 8, lock: .7, range: 3200, dmg: 76, turn: 68, back: 8 }, flares: 4, extra: { id: 'drones', n: 1, back: 30 } }),
  sr72: arm({ text: 'Mach 6. Nothing keeps up with it, nothing stops its spear.', gun: { dmg: 6, rate: 16, n: 1, wide: 0, heat: 1 }, msl: { n: 4, lock: .8, range: 4200, dmg: 90, turn: 50, back: 10 }, extra: { id: 'spear', n: 2, dmg: 260, back: 12 } }),
};
export const PLANES = ['f22', 'f16', 'p51', 'a10', 'f18', 'f35a', 'f14', 'f35b', 'typhoon', 'f117', 'su35', 'b2', 'su57', 'f47', 'sr72'];
// at: how many missions have to be done, cost in credits
export const PRICE = { f22: { at: 0, cost: 0 }, f16: { at: 2, cost: 250 }, p51: { at: 4, cost: 350 }, a10: { at: 6, cost: 550 }, f18: { at: 8, cost: 750 }, f35a: { at: 11, cost: 1000 }, f14: { at: 13, cost: 1250 }, f35b: { at: 15, cost: 1500 }, typhoon: { at: 18, cost: 1900 }, f117: { at: 20, cost: 2200 }, su35: { at: 23, cost: 2700 }, b2: { at: 26, cost: 3200 }, su57: { at: 30, cost: 4000 }, f47: { at: 34, cost: 5000 }, sr72: { at: 38, cost: 6500 } };
// the workshop: every step counts for all planes
export const UP = {
  armor: { name: 'Armor', text: 'More health', by: .12, cost: [120, 260, 480, 800, 1250] }, engine: { name: 'Engine', text: 'Faster, longer boost', by: .05, cost: [120, 260, 480, 800, 1250] }, wings: { name: 'Wings', text: 'Turns tighter', by: .05, cost: [140, 300, 540, 880, 1350] },
  gun: { name: 'Gun', text: 'More damage', by: .12, cost: [120, 260, 480, 800, 1250] }, missile: { name: 'Missiles', text: 'More damage, back sooner', by: .1, cost: [140, 300, 540, 880, 1350] }, flare: { name: 'Flares', text: 'Back sooner, one more at 3 and 5', by: .12, cost: [90, 200, 360, 600, 950] },
};
// paint: body, second colour, how strong it covers the plane's own colours
export const PAINT = [
  { id: 'own', name: 'Factory', a: '#ffffff', b: '#ffffff', k: 0, cost: 0 }, { id: 'navy', name: 'Deep Navy', a: '#2b3f5c', b: '#1a2638', k: .8, cost: 200 }, { id: 'sand', name: 'Desert', a: '#c2a777', b: '#8c6f48', k: .8, cost: 200 }, { id: 'forest', name: 'Forest', a: '#55653f', b: '#333f2a', k: .8, cost: 300 },
  { id: 'ice', name: 'Arctic', a: '#e6edf0', b: '#8fa7b5', k: .85, cost: 400 }, { id: 'red', name: 'Red Arrow', a: '#a92a24', b: '#f0ece4', k: .88, cost: 600 }, { id: 'black', name: 'Blackout', a: '#1c1e22', b: '#0e0f11', k: .9, cost: 800 }, { id: 'sun', name: 'Sunrise', a: '#e0852f', b: '#8f2f2a', k: .88, cost: 1000 }, { id: 'gold', name: 'Gold Leader', a: '#c99a3a', b: '#7d5a1c', k: .92, cost: 2500 },
];

// ---------------- the missions ----------------
// place: an island of map.js or [x, z]. alt: how high the enemy comes in. waves: who comes, one list after another, 'f16*3' is three of them, lvl: how good they are, 1 to 5
// extra: the third goal. time: seconds, gun: that many with the gun, whole: what you protect keeps over 70 percent, clean: no missile hits you, low: never higher than that, fast: that many within 12 seconds, land: fly home and land
const M = (n, kind, place, light, text, o = {}) => ({ n, kind, place, light, text, lvl: 1, waves: [], ...o });
export const TOURS = [
  { name: 'First Wings', boss: 'Rook', who: 'The youngest of them. Turns in circles until somebody is behind him.' }, { name: 'The Teeth', boss: 'Magpie', who: 'Shoots from far away and never comes close.' }, { name: 'Greenfall', boss: 'Anvil', who: 'Armor on every side except the engines.' }, { name: 'Dark Sky', boss: 'Whisper', who: 'No radar sees her. Look for the lights of the engine.' },
  { name: 'Cinder', boss: 'The Twins', who: 'While one runs, the other one is behind you.' }, { name: 'White Cap', boss: 'Comet', who: 'Stops in the middle of the air and lets you fly past.' }, { name: 'Out of Reach', boss: 'Arrow', who: 'Comes once a minute, faster than a missile.' }, { name: 'Fort Null', boss: 'The Null', who: 'A wing as wide as a street, with guns on every side.' },
];
export const MISSIONS = [
  M('First Flight', 'rings', 'home', 'morning', 'Take off, fly through the rings and shoot the three balloons.', { extra: ['time', 120] }),
  M('Uninvited', 'air', 'home', 'day', 'Jets of the Null Wing are on the way to the island, in three waves.', { waves: ['f16*1', 'f16*2', 'f16*3'], extra: ['gun', 1] }),
  M('The Supply Ship', 'guard', [1500, 900], 'noon', 'The Independence brings fuel. Don\'t let anyone near her.', { guard: 'ship', waves: ['a10*2', 'f16*2', 'a10*2 f16*1'], extra: ['whole', 70] }),
  M('Radio Silence', 'strike', 'sands', 'day', 'They built radars on the sandbanks. Take them down.', { targets: 'radar*4 sam*1 aaa*1', waves: ['f16*2'], extra: ['time', 200] }),
  M('Rook', 'boss', 'sands', 'dusk', 'Rook waits over Long Sands.', { boss: 'f16', hp: 900, lvl: 2, waves: ['f16*1'], extra: ['gun', 1] }),

  M('Mountain Patrol', 'air', 'teeth', 'morning', 'Somebody flies around the peaks. Find out who it is.', { waves: ['f16*2', 'f18*2', 'f16*2 f18*1'], lvl: 2, extra: ['clean'] }),
  M('Through the Canyon', 'low', 'teeth', 'noon', 'Stay under their radar all the way through the canyon and blow up the transmitter at its end.', { targets: 'mast*1', roof: 190, extra: ['time', 75] }),
  M('High Places', 'strike', 'teeth', 'day', 'Three radars and two missile sites stand on the peaks.', { targets: 'radar*3 sam*2', waves: ['f18*2'], lvl: 2, peaks: true, extra: ['clean'] }),
  M('Ferry Flight', 'escort', 'teeth', 'day', 'A B-2 comes home with empty tanks. Bring it to the base.', { escort: 'b2*1', from: [-5800, -5200], to: [-900, -900], waves: ['f16*2', 'f18*2'], lvl: 2, extra: ['whole', 70] }),
  M('Magpie', 'boss', 'teeth', 'dusk', 'Magpie circles over The Teeth. Get close to her.', { boss: 'f14', hp: 1000, lvl: 2, waves: ['f18*2'], extra: ['clean'] }),

  M('Lost Patrol', 'scan', 'green', 'fog', 'Four of our pilots had to jump. Find their smoke and mark it.', { spots: 4, waves: ['f16*2'], lvl: 2, extra: ['low', 1300] }),
  M('Pick-up', 'hover', 'green', 'morning', 'Land next to the pilots and bring them out. You get an F-35B for it.', { lend: 'f35b', spots: 3, waves: ['f16*2'], lvl: 2, extra: ['time', 260] }),
  M('Column', 'strike', 'green', 'day', 'Tanks roll through the valley towards the harbor.', { targets: 'tank*8 aaa*2', waves: ['a10*2'], lvl: 2, extra: ['time', 210] }),
  M('Thunderhead', 'air', 'green', 'storm', 'They use the storm. So do we.', { waves: ['f16*3', 'f14*2', 'f18*2'], lvl: 3, with: 'f18*1', extra: ['fast', 2] }),
  M('Anvil', 'boss', 'green', 'day', 'Bullets bounce off Anvil. Hit the engines or use missiles.', { boss: 'a10', hp: 1700, lvl: 3, waves: ['a10*2'], extra: ['gun', 1] }),

  M('Night Shift', 'air', 'home', 'night', 'Lights over the sea, and none of them are ours.', { waves: ['f16*2 f18*1', 'f14*2', 'f16*2 f18*2'], lvl: 3, extra: ['gun', 2] }),
  M('The Silent Ship', 'ships', [-1900, 1500], 'night', 'A destroyer lies off Greenfall with its lights off.', { ships: 'zum*1', waves: ['f18*2'], lvl: 3, extra: ['clean'] }),
  M('Photo Run', 'scan', 'fort', 'night', 'Take pictures of five places in their fort. Their radar is awake.', { spots: 5, targets: 'sam*2 aaa*2', waves: ['f117*2'], lvl: 3, extra: ['time', 240] }),
  M('Lights Out', 'guard', 'home', 'night', 'Bombers come for our base. None of them may get through.', { guard: 'base', waves: ['b2*1 f16*2', 'b2*2 f18*2'], lvl: 3, with: 'f16*2', extra: ['whole', 70] }),
  M('Whisper', 'boss', [-1800, -5200], 'night', 'Whisper is somewhere over the strait.', { boss: 'f117', hp: 1200, lvl: 3, waves: ['f117*1'], extra: ['clean'] }),

  M('Ash Cloud', 'air', 'cinder', 'dusk', 'Typhoons hunt around the volcano.', { waves: ['typhoon*2', 'f16*3', 'typhoon*2 f16*2'], lvl: 3, extra: ['fast', 2] }),
  M('Fuel for Nobody', 'strike', 'cinder', 'day', 'Their tanks stand at the foot of Cinder. They burn well.', { targets: 'fuel*5 sam*2 aaa*1', waves: ['typhoon*2'], lvl: 3, extra: ['time', 180] }),
  M('Hot Landing', 'hover', 'cinder', 'storm', 'Researchers are stuck on the volcano. Get them before it gets worse.', { lend: 'f35b', spots: 3, targets: 'aaa*2', waves: ['typhoon*2'], lvl: 3, extra: ['clean'] }),
  M('Heavy Cargo', 'escort', 'cinder', 'morning', 'Two B-2s fly past Cinder. They will try everything.', { escort: 'b2*2', from: [6500, -5600], to: [1600, 700], waves: ['typhoon*2', 'f14*2 typhoon*1'], lvl: 3, with: 'f18*2', extra: ['whole', 70] }),
  M('The Twins', 'boss', 'cinder', 'dusk', 'Two Typhoons, one plan.', { boss: 'typhoon', twins: true, hp: 950, lvl: 4, waves: [], extra: ['fast', 2] }),

  M('Ice Patrol', 'air', 'white', 'day', 'Flankers over White Cap.', { waves: ['su35*2', 'f18*3', 'su35*2 f18*2'], lvl: 4, extra: ['clean'] }),
  M('Icebreaker', 'guard', [1900, -6700], 'fog', 'The Independence is stuck between the icebergs.', { guard: 'ship', waves: ['a10*3', 'su35*2 a10*1', 'b2*1'], lvl: 4, extra: ['whole', 70] }),
  M('Cold Signals', 'scan', 'white', 'fog', 'Find out where the signals come from.', { spots: 5, targets: 'sam*3', waves: ['su35*2'], lvl: 4, extra: ['low', 1500] }),
  M('The Ice Fleet', 'ships', [4300, -5300], 'morning', 'Two destroyers and their cover.', { ships: 'zum*2', waves: ['su35*2', 'typhoon*2'], lvl: 4, with: 'f35a*2', extra: ['time', 300] }),
  M('Comet', 'boss', 'white', 'dusk', 'Comet shows off over the ice.', { boss: 'su35', hp: 1600, lvl: 4, waves: ['su35*1'], extra: ['gun', 1] }),

  M('Blackout', 'strike', 'fort', 'storm', 'Their power station, in the middle of a storm.', { targets: 'fuel*2 mast*3 sam*3 aaa*2', waves: ['su35*2'], lvl: 4, with: 'f16*2', extra: ['time', 260] }),
  M('The Long Way', 'escort', 'teeth', 'noon', 'Three bombers, the whole way past The Teeth.', { escort: 'b2*3', from: [-1100, 900], to: [-3100, -5600], waves: ['f14*2', 'typhoon*3', 'su35*2'], lvl: 4, with: 'f18*2', extra: ['whole', 70] }),
  M('Canyon at Night', 'low', 'teeth', 'night', 'The same canyon, without any light, and with guns in it.', { targets: 'mast*1 aaa*4', roof: 170, lvl: 4, extra: ['clean'] }),
  M('Aces', 'air', [900, -4600], 'day', 'The best they have, one group after another.', { waves: ['su57*2', 'typhoon*3', 'su57*3'], lvl: 5, with: 'f22*1', extra: ['gun', 2] }),
  M('Arrow', 'boss', [800, -4200], 'dusk', 'Arrow crosses the sea in forty seconds. Be there when it turns.', { boss: 'sr72', hp: 1150, lvl: 4, waves: ['su57*1'], extra: ['time', 260] }),

  M('First Strike', 'strike', 'fort', 'morning', 'Every missile site around Fort Null has to go.', { targets: 'sam*6 radar*2', waves: ['su35*2', 'typhoon*2'], lvl: 5, with: 'f18*2', extra: ['clean'] }),
  M('Runway Zero', 'strike', 'fort', 'day', 'Planes that burn on the ground don\'t take off.', { targets: 'parked*6 hangar*2 aaa*3 sam*1', waves: ['su57*2'], lvl: 5, extra: ['time', 220] }),
  M('The Blockade', 'ships', [-600, -4700], 'storm', 'Three destroyers block the strait.', { ships: 'zum*3', waves: ['su35*2', 'su57*1'], lvl: 4, with: 'f18*4', extra: ['clean'] }),
  M('All of Them', 'air', 'fort', 'dusk', 'Everything that still flies comes up.', { waves: ['f16*4', 'typhoon*2 f14*2', 'su35*3', 'su57*3'], lvl: 5, with: 'f22*2 typhoon*2', extra: ['fast', 3] }),
  M('The Null', 'boss', 'fort', 'night', 'The leader of the Null Wing. Take the guns first.', { boss: 'null', hp: 3000, lvl: 5, waves: ['su57*2'], with: 'f35a*2', extra: ['gun', 1] }),
];
export const ALL = MISSIONS.length, PER = 5, MOST = ALL * 3, PATROL = ALL, FREE = ALL + 1;
export const EXTRA = { time: n => `Done in ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, gun: n => (n === 1 ? 'Shoot one down with the gun' : `Shoot ${n} down with the gun`), whole: n => `What you protect keeps ${n} percent`, clean: () => 'No missile hits you', low: n => `Never fly higher than ${n.toLocaleString('en-US')} ft`, fast: n => `Shoot down ${n} within 12 seconds` };
export const goalsOf = i => { const m = MISSIONS[i]; return [{ rings: 'Fly the course', air: 'Shoot all of them down', guard: 'Protect it', escort: 'Bring them through', strike: 'Destroy every target', ships: 'Sink every ship', low: 'Get through and destroy it', scan: 'Find every place', hover: 'Bring everybody out', boss: `Shoot ${m.boss === 'null' ? 'The Null' : TOURS[Math.floor(i / PER)].boss} down` }[m.kind], 'Keep half of your health', EXTRA[m.extra[0]](m.extra[1])]; };

// ---------------- the server's part: v is what stays for one player ----------------
const HEX = '01234567', str = s => (typeof s === 'string' && s.length === ALL && /^[0-7]+$/.test(s) ? s : '0'.repeat(ALL)), bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
export const at = (s, i) => HEX.indexOf(str(s)[i]), put = (s, i, n) => { const q = str(s); return q.slice(0, i) + HEX[n & 7] + q.slice(i + 1); };
export const fresh = () => ({ g: '0'.repeat(ALL), s: 0, up: {}, own: ['f22', 'own'], run: null, best: 0, kills: 0, got: [] });
export const goals = v => { let c = 0; for (const x of str(v.g)) c += bits(HEX.indexOf(x)); return c; }, done = v => { let n = 0; for (const x of str(v.g)) n += HEX.indexOf(x) & 1; return n; };
// a mission is open when the one before it is done. The patrol opens with Rook
export const open = (v, i) => (i === FREE ? true : i === PATROL ? !!(at(v.g, PER - 1) & 1) : i >= 0 && i < ALL && (i === 0 || !!(at(v.g, i - 1) & 1)));
export const next = v => { for (let i = 0; i < ALL; i++) if (!(at(v.g, i) & 1)) return i; return ALL - 1; };
export const score = v => goals(v) * 10000 + Math.min(9999, v.best || 0), readScore = n => ({ goals: Math.floor(n / 10000), best: n % 10000 });
export const lvl = (v, id) => Math.min(5, Math.max(0, Math.floor((v && v.up && v.up[id]) || 0))), priceOf = (v, id) => UP[id].cost[lvl(v, id)];
export const THINGS = { ...PRICE, ...Object.fromEntries(PAINT.map(p => [p.id, { at: 0, cost: p.cost }])) };
export const GOALS = [{ at: 6, orbs: 1000 }, { at: 24, orbs: 3000 }, { at: 50, orbs: 6000 }, { at: 82, orbs: 10000 }, { at: 106, orbs: 14000 }, { at: MOST, orbs: 20000 }];
const pay = v => { const s = goals(v), l = GOALS.filter(g => s >= g.at && !v.got.includes(g.at)); for (const g of l) v.got.push(g.at); return l.reduce((a, g) => a + g.orbs, 0); };
const items = v => [...(at(v.g, PER - 1) & 1 ? ['lim_x_bd_firstwings'] : []), ...(at(v.g, ALL - 1) & 1 ? ['lim_x_bd_nullwing'] : []), ...(goals(v) >= 100 ? ['lim_x_ti_squadleader'] : [])];
// what a mission pays at all, what its enemies can be worth, and how long it takes at least
export const KILL = { jet: 9, ground: 5, ship: 30, boss: 40 }, reward = i => 90 + i * 14;
const count = l => String(l || '').split(' ').filter(Boolean).reduce((a, x) => a + (+x.split('*')[1] || 1), 0);
export const loose = i => (i === PATROL ? 1e5 : (m => 30 + m.waves.reduce((a, w) => a + count(w), 0) * KILL.jet + count(m.targets) * KILL.ground + count(m.ships) * KILL.ship + (m.boss ? KILL.boss * (m.twins ? 2 : 1) : 0))(MISSIONS[i]));
export const least = i => (i >= ALL ? 0 : { rings: 35, air: 20, guard: 40, escort: 50, strike: 18, ships: 20, low: 25, scan: 22, hover: 45, boss: 18 }[MISSIONS[i].kind]);
// the patrol: every wave takes longer than the one before, and nothing counts after an hour and a half
const waves90 = s => Math.floor(2 * Math.sqrt(81 + Math.min(s, 5400)) - 18), num = (n, a, b) => Math.min(b, Math.max(a, Math.floor(+n || 0)));
export const act = {
  // as: along with a friend. Then the mission doesn't have to be open for oneself, but it pays only up to one's own best one
  go(v, q, now, fail) { const i = Math.floor(+q.i); if (!(i >= 0 && i <= PATROL)) fail(400, 'That does not exist.'); const mine = open(v, i); if (!mine && !q.as) fail(409, 'This mission is still closed.'); v.run = { i, at: now, ...(mine ? {} : { as: 1 }) }; return { orbs: 0 }; },
  end(v, q, now, fail) {
    const r = v.run; if (!r) fail(409, 'This mission has not started.'); const i = r.i, s = (now - r.at) / 1000; v.run = null; const own = r.as ? Math.min(i, next(v)) : i;
    if (i === PATROL) { const w = num(q.wave, 0, waves90(s)), got = Math.min(num(q.credits, 0, 1e5), w * (r.as ? 8 : 26), Math.floor(s * 1.6)); v.s += got; v.kills = (v.kills || 0) + num(q.kills, 0, w * 8); const best = !r.as && w > (v.best || 0); if (best) v.best = w; return { orbs: 0, got, best }; }
    const won = q.won === true; if (won && s < least(i)) fail(409, r.as || q.as ? 'You came too late, this mission doesn\'t count for you.' : 'That was too fast.'); const kills = num(q.kills, 0, Math.floor(s / 2)), pays = won ? reward(own) : 0, home = won && q.home === true && s > least(i) + 25 ? Math.round(pays * .25) : 0, got = Math.min(num(q.credits, 0, 1e5), loose(own), Math.floor(s * 2)) + pays + home; v.s += got; v.kills = (v.kills || 0) + kills; if (!won || r.as) return { orbs: 0, got, home };
    const m = MISSIONS[i], g = at(v.g, i), n = g | 1 | (q.whole === true ? 2 : 0) | (q.extra === true && (m.extra[0] !== 'time' || s <= m.extra[1] + 400) ? 4 : 0), was = done(v); v.g = put(v.g, i, n); return { orbs: pay(v), items: items(v), got, home, fresh: n & ~g, won: was < ALL && done(v) === ALL };
  },
  buy(v, q, now, fail) { const id = String(q.id || ''); if (!Object.hasOwn(UP, id)) fail(400, 'That does not exist.'); const c = priceOf(v, id); if (c === undefined) fail(409, 'You already have the best one.'); if (v.s < c) fail(409, 'You don\'t have enough credits.'); v.s -= c; v.up = { ...v.up, [id]: lvl(v, id) + 1 }; return { orbs: 0 }; },
  thing(v, q, now, fail) { const id = String(q.id || ''); if (!Object.hasOwn(THINGS, id)) fail(400, 'That does not exist.'); if (v.own.includes(id)) fail(409, 'You already have it.'); const t = THINGS[id]; if (done(v) < (t.at || 0)) fail(409, `It is there after ${t.at} missions.`); if (v.s < t.cost) fail(409, 'You don\'t have enough credits.'); v.s -= t.cost; v.own = [...v.own, id]; return { orbs: 0 }; },
};
export const begin = () => {};
const each = (v, n, f) => { for (let i = 0; i < ALL && n > 0; i++) if (f(i)) n--; };
export const gift = { credits: (v, n) => { v.s = Math.min(999999, v.s + n); }, missions: (v, n) => each(v, n, i => !(at(v.g, i) & 1) && !!(v.g = put(v.g, i, at(v.g, i) | 1))), goals: (v, n) => { for (let i = 0; i < ALL && n > 0; i++) for (const b of [1, 2, 4]) if (n > 0 && !(at(v.g, i) & b)) { v.g = put(v.g, i, at(v.g, i) | b); n--; } }, planes: (v, n) => { for (const id of PLANES) if (n > 0 && !v.own.includes(id)) { v.own = [...v.own, id]; n--; } } };
// what the workshop makes of a plane
export const stats = (P, v) => { const k = id => 1 + UP[id].by * lvl(v, id); return { hp: P.hp * k('armor'), top: P.top * k('engine'), fast: P.fast * k('engine'), push: P.push * k('engine'), heat: P.heat * (1 + .1 * lvl(v, 'engine')), turn: P.turn * k('wings') }; };
