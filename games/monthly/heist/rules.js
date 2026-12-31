// Ten Vaults: the numbers, the words and what the server counts. No drawing in here: Frixion's server reads this file too.
export const BANKS = [
  { id: 'corner', name: 'Corner Savings', text: 'A small bank on a quiet street. One guard and one old safe.', total: 6000, least: 40, police: 90, treasure: 'coin' },
  { id: 'harbour', name: 'Harbour Credit', text: 'An office above a warehouse full of crates. Fog lies over the docks all night.', total: 14000, least: 50, police: 90, treasure: 'compass' },
  { id: 'post', name: 'Old Post Bank', text: 'Letters in front, safe boxes at the back. The belts never stop.', total: 30000, least: 60, police: 85, treasure: 'stamp' },
  { id: 'casino', name: 'Golden Carp Casino', text: 'The tables are closed for tonight. The money is still in the house.', total: 65000, least: 60, police: 85, treasure: 'carp' },
  { id: 'gallery', name: 'Gallery Lindqvist', text: 'Paintings, jewels under glass and red beams between them.', total: 130000, least: 70, police: 80, treasure: 'lantern' },
  { id: 'tower', name: 'Meridian Tower', text: 'The top of the tallest building in the city. Two floors, a lot of glass.', total: 260000, least: 75, police: 80, treasure: 'star' },
  { id: 'train', name: 'The Night Train', text: 'Nine carriages through the dark. The gold rides in the last one.', total: 480000, least: 75, police: 90, treasure: 'crown' },
  { id: 'mint', name: 'The Royal Mint', text: 'Where the coins come from. Loud, hot and never empty.', total: 900000, least: 80, police: 75, treasure: 'die' },
  { id: 'glacier', name: 'Glacier Vault', text: 'Cut into a mountain. Only the cable car goes up there.', total: 1600000, least: 90, police: 75, treasure: 'heart' },
  { id: 'reserve', name: 'Central Reserve', text: 'The biggest vault in the country, and everybody knows it.', total: 3000000, least: 100, police: 70, treasure: 'globe' },
].map((b, i) => ({ ...b, i }));
export const N = BANKS.length, NIGHTS = 3, SLOTS = N * NIGHTS;
export const NIGHT = [{ name: 'Night 1', pay: 1, guards: 0, sees: 1, text: 'The normal watch.' }, { name: 'Night 2', pay: 1.8, guards: 1, sees: 1.12, text: 'More guards, more money.' }, { name: 'Night 3', pay: 3, guards: 2, sees: 1.25, text: 'They are waiting for you.' }];
// what one night can give: 1 half of the money, 2 the treasure, 4 without an alarm, 8 everything
export const GOAL = [
  { bit: 1, id: 'half', name: 'Half of the money', text: 'Drive away with at least half of what is in the building.' }, { bit: 2, id: 'treasure', name: 'The treasure', text: 'Every place has one piece that belongs in your hideout.' },
  { bit: 4, id: 'quiet', name: 'No alarm', text: 'Drive away with at least half of the money, and nobody has pressed the button.' }, { bit: 8, id: 'all', name: 'All of it', text: 'Leave nothing behind.' },
];
export const MOST = SLOTS * GOAL.length;
export const TREASURE = {
  coin: { name: 'The First Coin', text: 'Corner Savings opened with it. It was in the safe for ninety years.' }, compass: { name: 'The Captain\'s Compass', text: 'It points to the harbour, wherever you are.' }, stamp: { name: 'The Blue Stamp', text: 'One was printed upside down. This is that one.' },
  carp: { name: 'The Golden Carp', text: 'It brings luck. It hasn\'t so far.' }, lantern: { name: 'Boy with a Lantern', text: 'Oil on canvas, painted by nobody knows whom.' }, star: { name: 'The Meridian Star', text: 'A diamond as big as a fist.' },
  crown: { name: 'The Night Crown', text: 'It was on its way to a museum.' }, die: { name: 'The Master Die', text: 'Every coin in the country was struck from it.' }, heart: { name: 'The Frozen Heart', text: 'A red stone in ice that doesn\'t melt.' }, globe: { name: 'The Founders\' Globe', text: 'Solid gold. Every country is still where it was in 1790.' },
};
// ---------------- the workbench ----------------
// price of each level (the first level of some is there from the start), what it does at each level
export const GEAR = {
  pick: { name: 'Lockpicks', start: 1, price: [2500, 60000], text: ['Open locked doors.', 'Every lock has one pin less.', 'Every lock has two pins less.'], v: [0, 1, 2] },
  bag: { name: 'Bag', start: 1, price: [1500, 25000, 400000], text: ['Holds 6 weights.', 'Holds 10 weights.', 'Holds 15 weights.', 'Holds 22 weights.'], v: [6, 10, 15, 22] },
  coin: { name: 'Old coins', start: 1, price: [], text: ['Throw one, and guards look where it lands.'], v: [1] },
  shoes: { name: 'Soft shoes', price: [2000, 45000], text: ['Your steps are heard less far.', 'Your steps are hardly heard at all.'], v: [0.7, 0.45] },
  crow: { name: 'Crowbar', price: [3000, 70000], text: ['Crates open three times as fast.', 'Crates open at once, without a sound.'], v: [3, 9] },
  ears: { name: 'Stethoscope', price: [4000, 90000], text: ['The dial of a safe shows when you are close.', 'It also shows which way to turn.'], v: [1, 2] },
  smoke: { name: 'Smoke', uses: [1, 2, 3], price: [8000, 75000, 500000], text: ['Guards lose you in it. 1 for each night.', '2 for each night.', '3 for each night.'], v: [1, 2, 3] },
  cutter: { name: 'Glass cutter', price: [9000, 120000], text: ['Glass opens without breaking.', 'One turn is enough.'], v: [1, 2] },
  jam: { name: 'Jammer', uses: [1, 2, 3], price: [12000, 110000, 700000], text: ['All cameras are blind for 20 seconds. 1 for each night.', '30 seconds, 2 for each night.', '40 seconds, 3 for each night.'], v: [20, 30, 40] },
  cuff: { name: 'Spare key', price: [15000, 200000], text: ['You can be caught once more.', 'You can be caught twice more.'], v: [1, 2] },
  drill: { name: 'Drill', price: [18000, 160000, 900000], text: ['Safe boxes open without picking.', 'Twice as fast, and quieter.', 'Four times as fast. It only hums.'], v: [1, 2, 4] },
  dart: { name: 'Sleep darts', uses: [1, 3, 5], price: [20000, 180000, 1000000], text: ['A guard sleeps for a minute. 1 for each night.', '3 for each night.', '5 for each night.'], v: [1, 3, 5] },
  tablet: { name: 'Tablet', price: [30000, 250000], text: ['Tries out codes for you, so you don\'t need the note.', 'Two numbers are there from the start.'], v: [1, 2] },
  gog: { name: 'Goggles', price: [35000, 300000], text: ['Shows guards through walls for 8 seconds, every 30.', 'Shows them all the time.'], v: [8, 999] },
  van: { name: 'Faster van', price: [50000, 600000], text: ['The police need 20 seconds more.', 'The police need 45 seconds more.'], v: [20, 45] },
};
export const lvl = (v, id) => Math.max(GEAR[id].start || 0, (v.gear && v.gear[id]) || 0), topLvl = id => GEAR[id].price.length + (GEAR[id].start || 0), priceOf = (v, id) => GEAR[id].price[lvl(v, id) - (GEAR[id].start || 0)], val = (v, id, none = 0) => (lvl(v, id) ? GEAR[id].v[lvl(v, id) - 1] : none);
// ---------------- the hideout ----------------
export const HOME = [
  { id: 'rug', name: 'Old carpet', price: 800 }, { id: 'sofa', name: 'Leather sofa', price: 1800 }, { id: 'lamp', name: 'Standing lamps', price: 2600 }, { id: 'plants', name: 'Palms', price: 4200 }, { id: 'fridge', name: 'Fridge', price: 6500 }, { id: 'darts', name: 'Dartboard', price: 9000 },
  { id: 'radio', name: 'Radio set', price: 14000 }, { id: 'books', name: 'Wall of books', price: 22000 }, { id: 'pool', name: 'Pool table', price: 36000 }, { id: 'bar', name: 'Bar', price: 55000 }, { id: 'arcade', name: 'Arcade machines', price: 80000 }, { id: 'fire', name: 'Fireplace', price: 120000 },
  { id: 'tank', name: 'Aquarium', price: 180000 }, { id: 'bike', name: 'Motorcycle', price: 260000 }, { id: 'neon', name: 'Neon sign', price: 390000 }, { id: 'piano', name: 'Grand piano', price: 560000 }, { id: 'light', name: 'Chandelier', price: 800000 }, { id: 'bed', name: 'Four-poster bed', price: 1200000 }, { id: 'car', name: 'Silver sports car', price: 2500000 }, { id: 'throne', name: 'Throne', price: 5000000 },
];
export const PIECE = Object.fromEntries(HOME.map(h => [h.id, h]));
// ---------------- tonight's job: one place, two twists, double pay, once a day ----------------
export const TWIST = {
  dark: { name: 'Power cut', text: 'The lights are out. Guards carry flashlights.' }, more: { name: 'Double watch', text: 'Three more guards.' }, bare: { name: 'Empty pockets', text: 'Only lockpicks, bag and coins.' }, sharp: { name: 'Coffee', text: 'The guards see further.' },
  quick: { name: 'Police next door', text: 'After an alarm they are there in 40 seconds.' }, heavy: { name: 'Bad back', text: 'Your bag holds half.' }, rain: { name: 'Rain', text: 'Your steps are heard less far.' }, rich: { name: 'Payday', text: 'Half as much money again.' },
};
export const DAY0 = Date.UTC(2027, 4, 1, 4), dayOf = now => Math.max(0, Math.floor((now - DAY0) / 86400000));
export function tonight(day) { let s = (day * 7919 + 17) >>> 0; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 >>> 0; return s / 4294967296; }, L = Object.keys(TWIST); r(); const a = L[Math.floor(r() * L.length)]; let b = a; while (b === a || (a === 'dark' && b === 'sharp') || (a === 'sharp' && b === 'dark')) b = L[Math.floor(r() * L.length)]; return { r: r(), tw: [a, b] }; }

// ---------------- the server's part: v is what stays for one player ----------------
const HEX = '0123456789abcdef', str = s => (typeof s === 'string' && s.length === SLOTS && /^[0-9a-f]+$/.test(s) ? s : '0'.repeat(SLOTS));
export const slot = (i, n) => i * NIGHTS + n, at = (s, k) => HEX.indexOf(str(s)[k]), put = (s, k, n) => { const q = str(s); return q.slice(0, k) + HEX[n & 15] + q.slice(k + 1); };
const bits = n => { let c = 0; for (; n; n >>= 1) c += n & 1; return c; };
export const fresh = () => ({ cash: 0, took: 0, g: '0'.repeat(SLOTS), gear: {}, home: [], jobs: 0, quiet: 0, day: -1, run: null, got: [] });
export const goals = v => { let c = 0; for (const x of str(v.g)) c += bits(HEX.indexOf(x)); return c; };
export const open = (v, i) => i === 0 || !!(at(v.g, slot(i - 1, 0)) & 1), nightOpen = (v, i, n) => open(v, i) && (n === 0 || !!(at(v.g, slot(i, n - 1)) & 2)), highest = v => { let h = 0; while (h < N - 1 && open(v, h + 1)) h++; return h; };
export const hasTreasure = (v, i) => { for (let n = 0; n < NIGHTS; n++) if (at(v.g, slot(i, n)) & 2) return true; return false; };
export const job = (v, day) => { const t = tonight(day), i = Math.min(highest(v), Math.floor(t.r * (highest(v) + 1))); return { i, n: nightOpen(v, i, 1) ? 1 : 0, tw: t.tw }; };
export const totalOf = (i, n, tw = []) => Math.round(BANKS[i].total * NIGHT[n].pay * (tw.includes('rich') ? 1.5 : 1) / 10) * 10;
const BASE = 1e10;
export const score = v => goals(v) * BASE + Math.min(BASE - 1, Math.floor(v.took || 0)), readScore = s => ({ goals: Math.floor(s / BASE), took: s % BASE });
export const ORBS = [[60, 90, 90, 120], [90, 130, 130, 170], [130, 180, 180, 240]];
const PRIZES = [['lim_x_bd_tenvaults', v => at(v.g, slot(N - 1, 0)) & 1], ['lim_x_bd_softshoes', v => (v.quiet || 0) >= 15], ['lim_x_ti_vaultbreaker', v => goals(v) >= 60]];
export const prizes = v => PRIZES.filter(([id, f]) => f(v) && !(v.got || []).includes(id)).map(([id]) => id);
const int = (n, a, b) => Math.max(a, Math.min(b, Math.floor(+n) || 0));
export const act = {
  // the van leaves for a place. as: a friend's place, where one can help before it is open for oneself
  go(v, b, now, fail) { const i = int(b.i, 0, N - 1), n = int(b.n, 0, NIGHTS - 1), day = dayOf(now), own = !b.as; let tw = null; if (b.job) { const j = job(v, day); if (own && (j.i !== i || j.n !== n)) fail(409, 'That job is over.'); tw = tonight(day).tw; } else if (own && !nightOpen(v, i, n)) fail(409, 'That place is not open for you yet.'); v.run = { i, n, t: now, tw, day, as: !own }; return {}; },
  // and comes back: took is the money in the van, tre the treasure, alarm whether it rang
  end(v, b, now, fail) {
    const q = v.run; if (!q) fail(409, 'There is no job to end.'); v.run = null; const s = (now - q.t) / 1000; if (s < BANKS[q.i].least * 0.7) fail(409, 'That was too fast.'); const total = totalOf(q.i, q.n, q.tw || []), took = int(b.took, 0, total), mine = nightOpen(v, q.i, q.n), cap = mine ? total : Math.min(total, totalOf(highest(v), 0)), twice = q.tw && v.day !== q.day && took >= total / 2, pay = Math.round(took * (mine ? 1 : cap / total)) * (twice ? 2 : 1);
    if (twice) v.day = q.day; v.cash = Math.min(1e12, (v.cash || 0) + pay); v.took = Math.min(BASE - 1, (v.took || 0) + pay); v.jobs = (v.jobs || 0) + 1; let g = 0; if (took >= total / 2) { g |= 1; if (!b.alarm) { g |= 4; v.quiet = (v.quiet || 0) + 1; } } if (b.tre) g |= 2; if (took >= total * 0.985) g |= 8;
    let orbs = 0; const won = []; if (mine) { const k = slot(q.i, q.n), was = at(v.g, k), add = g & ~was; v.g = put(v.g, k, was | g); GOAL.forEach((o, j) => { if (add & o.bit) { orbs += ORBS[q.n][j] + q.i * 8; won.push(o.id); } }); } return { pay, twice: !!twice, goals: g, news: won, orbs, items: prizes(v) };
  },
  buy(v, b, now, fail) { const id = String(b.id || ''); if (!Object.hasOwn(GEAR, id)) fail(400, 'That is not for sale.'); const p = priceOf(v, id); if (p === undefined) fail(409, 'There is nothing better than that.'); if ((v.cash || 0) < p) fail(409, 'You don\'t have enough money.'); v.cash -= p; v.gear = { ...(v.gear || {}), [id]: lvl(v, id) + 1 }; return {}; },
  home(v, b, now, fail) { const h = Object.hasOwn(PIECE, String(b.id)) && PIECE[b.id]; if (!h) fail(400, 'That is not for sale.'); if ((v.home || []).includes(h.id)) fail(409, 'That is already in your hideout.'); if ((v.cash || 0) < h.price) fail(409, 'You don\'t have enough money.'); v.cash -= h.price; v.home = [...(v.home || []), h.id]; return {}; },
};
export const begin = () => {};
// what the Owner can give on an account
export const gift = { cash: (v, n) => { v.cash = Math.min(1e12, (v.cash || 0) + n); }, places: (v, n) => { for (let i = 0; i < Math.min(N, n); i++) v.g = put(v.g, slot(i, 0), at(v.g, slot(i, 0)) | 1); }, goals: (v, n) => { for (let k = 0; k < SLOTS && n > 0; k++) for (const o of GOAL) if (n > 0 && !(at(v.g, k) & o.bit)) { v.g = put(v.g, k, at(v.g, k) | o.bit); n--; } } };
export const why = id => (id === 'lim_x_bd_tenvaults' ? 'Break into all ten places.' : id === 'lim_x_bd_softshoes' ? 'Drive away 15 times without an alarm.' : 'Reach 60 goals.');
