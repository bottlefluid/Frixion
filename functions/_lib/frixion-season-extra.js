// What makes a month's Seasonal Pass different from every other one (the user, 2026-12-28: "I want to make every pass
// unique somehow"). A season names its part, and frixion-season.js calls the functions here:
//   goals   steps with a reward each. of: 'all' (February: the levels of all players together, counted in one document,
//           referralCodes/seasonall_<season>) or 'golden' (April: how many Golden Hours you were there for)
//   path    March: steps beside the normal levels. Step n opens at level n * 10, once its puzzle is solved. The puzzle is made
//           from the player's name, so nothing about it is saved, and a solution is played through here before it counts
//   golden  April: one hour a day in which all XP counts double. The hour is picked from the date, the same for everyone
//   choose  May: { level: [three items] } on the free row. You take one, and the two you left come back after the last level,
//           one pair with each endless reward
//   dig     June: a field with as many squares as the pass has levels. Every level is one dig, and you pick the square. Where
//           everything lies is rolled once for each player and kept in their document, so the page only ever learns what's
//           under a square after it was dug up. Whoever finishes the pass has dug up all of it
//   grow    July: items everyone gets at level 1 that change their look at the levels in `at`. Each look is a limited item of its
//           own, and you only ever have the newest one: the server swaps it, also where you wear it
//   counter August: every level pays tickets, and they buy prizes in any order. A finished pass has paid for all of them. What
//           someone didn't spend buys the cheapest ones left once the pass is over, and the rest becomes Orbs
//   raids   September: air raids on the tower of Frixion HQ, played in 3D on the page (games/hq). The server says what comes, keeps
//           which ones are won, and only believes a win that can have happened in that time. After every loss a raid gets easier
//   haggle  November: a bargain at every 10th level. Its item is yours either way, and you talk about how many Orbs come with it.
//           How high he really goes is rolled once for each player and bargain and kept in their document. The page learns it
//           only once the bargain is closed, so nobody can look it up first
//   globe   December: a snow globe everyone fills themselves, with what the levels bring. It stays for good, also once the pass is
//           over: others see it on the profile and can shake it. What's in it is checked here and kept in the player's document
// Server-only, like the months themselves: the page learns about all of it from the status answer.
import { hash32, rng } from '../../holiday-data.js';

const DAY = 86400000, HOUR = 3600000;
const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

// ---------- Rewards of goals and of the path ----------
const listOf = (season, row) => (row === 'g' ? season.goals : row === 'h' ? season.path : null);
export function extraReward(season, row, n) {
  const l = listOf(season, row), x = l && l.steps[n - 1];
  return !x ? null : x.item ? { t: 'item', id: x.item } : x.units ? { t: 'gubby', units: x.units } : { t: 'orbs', n: x.orbs };
}
// Every limited item a season has beside its two rows and its title
export const extraItems = season => [...Object.values(season.choose || {}).flat(), ...['g', 'h'].flatMap(r => (listOf(season, r) || { steps: [] }).steps.map(x => x.item).filter(Boolean)), ...(season.dig ? [...season.dig.finds, ...season.dig.ones].map(x => x.item).filter(Boolean) : []), ...(season.grows ? season.grows.items.flatMap(x => x.looks) : []), ...(season.counter ? season.counter.prizes.map(x => x.item) : []), ...(season.raids ? season.raids.list.map(x => x.item) : []), ...(season.haggle ? season.haggle.map(x => x.item) : [])];

// ---------- What a player's document keeps of it ----------
// c: the level already added to everyone's total. g: goals claimed. h: steps of the path opened. m: what was chosen, by level.
// gh / gk: Golden Hours you were there for, and the last one's day. dg: the squares dug up, in that order. df: what lies where
// (at: the first square of each find, o: what the other squares hold, a letter each). v: the look of the growing items you have.
// pz: the prizes you got at the counter, tx: tickets that became Orbs
// hg: bargains that are on (o: his offer, t: how high he goes, p: his patience, w: you went to the door, m: how he took it),
// hx: bargains that are closed, by number: the Orbs, and how high he would have gone
// gl: your globe (t: its things, 'key,x,y,size,flipped' each, k: its sky, b: its stand, w: its snow, on: it's on your profile,
//     n: how often it was shaken, sd and sb: who has shaken it today, so that everybody counts once a day)
// rw: raids won, rf: how often each one was lost, rk: jets shot down, rn: the raid that is on (n, at)
export function keptExtras(v) {
  const o = {};
  if (Array.isArray(v.g)) o.g = v.g.filter(n => Number.isInteger(n) && n > 0);
  for (const k of ['c', 'h', 'gh', 'gk', 'v', 'tx']) if (v[k] !== undefined) o[k] = Math.floor(num(v[k]));
  if (v.m && typeof v.m === 'object' && !Array.isArray(v.m)) o.m = Object.fromEntries(Object.entries(v.m).filter(([k, id]) => /^\d+$/.test(k) && typeof id === 'string'));
  if (Array.isArray(v.rw)) o.rw = [...new Set(v.rw.filter(n => Number.isInteger(n) && n > 0))];
  if (v.rk !== undefined) o.rk = Math.floor(num(v.rk));
  if (v.rf && typeof v.rf === 'object' && !Array.isArray(v.rf)) o.rf = Object.fromEntries(Object.entries(v.rf).filter(([k]) => /^\d+$/.test(k)).map(([k, n]) => [k, Math.floor(num(n))]));
  if (v.rn && Number.isInteger(v.rn.n)) o.rn = { n: v.rn.n, at: num(v.rn.at) };
  const byNo = (m, f) => Object.fromEntries(Object.entries(m && typeof m === 'object' && !Array.isArray(m) ? m : {}).filter(([k, x]) => /^\d+$/.test(k) && x && typeof x === 'object').map(([k, x]) => [k, f(x)]));
  if (v.hg) o.hg = byNo(v.hg, x => ({ o: num(x.o), t: num(x.t), p: num(x.p), w: x.w ? 1 : 0, m: String(x.m || '') }));
  if (v.hx) o.hx = byNo(v.hx, x => ({ o: num(x.o), t: num(x.t) }));
  if (v.gl && Array.isArray(v.gl.t)) o.gl = { t: v.gl.t.filter(x => typeof x === 'string').slice(0, 16), k: String(v.gl.k), b: String(v.gl.b), w: String(v.gl.w), on: v.gl.on ? 1 : 0, n: Math.floor(num(v.gl.n)), ...(Array.isArray(v.gl.sb) && v.gl.sb.length ? { sd: String(v.gl.sd), sb: v.gl.sb.filter(Number.isInteger).slice(-SHAKERS) } : {}) };
  if (Array.isArray(v.pz)) o.pz = [...new Set(v.pz.filter(id => typeof id === 'string'))];
  if (Array.isArray(v.dg)) o.dg = [...new Set(v.dg.filter(n => Number.isInteger(n) && n >= 0))];
  if (v.df && Array.isArray(v.df.at) && v.df.at.every(n => Number.isInteger(n) && n >= 0) && typeof v.df.o === 'string') o.df = { at: v.df.at, o: v.df.o };
  return o;
}

// ---------- Goals ----------
export const allPath = id => `referralCodes/seasonall_${id}`;
export const goalTotal = (season, st, all) => (!season.goals ? 0 : season.goals.of === 'golden' ? num(st.gh) : num(all));
// The goals that can be claimed. (Everyone's goals are for those who played along: from level 1)
export const goalsReady = (season, st, level, all) => (!season.goals || (season.goals.of === 'all' && level < 1) ? []
  : season.goals.steps.map((x, i) => i + 1).filter(n => season.goals.steps[n - 1].at <= goalTotal(season, st, all) && !(st.g || []).includes(n)));

// ---------- Air Raids ----------
// What comes in raid n: jets with their health, wave by wave, and the boss. Lost before: easier each time, down to half
export function raidPlan(season, n, lost = 0) {
  const R = season.raids, r = R && R.list[n - 1];
  if (!r) return null;
  const ease = Math.max(.5, .88 ** num(lost)), more = 1 + .045 * (n - 1);
  return {
    n, name: r.name, sky: r.sky, harm: Math.round(R.harm * (1 + .04 * (n - 1)) * ease * 10) / 10, tasks: r.tasks,
    waves: r.waves.map(w => w.map(([k, c]) => [k, c, Math.round(R.hp[k] * more * ease)])), boss: r.boss.map(([k, hp]) => [k, Math.round(hp * ease)]),
  };
}
const raidJets = p => [...p.waves.flat(), ...p.boss.map(([k, hp]) => [k, 1, hp])];
export const raidCount = p => raidJets(p).reduce((a, [, c]) => a + c, 0);
// Can this raid have been won like that? ms: since it began. hits: shells that hit, rockets: guided missiles that hit
export function raidFair(p, ms, { hits, rockets, down }) {
  const hp = raidJets(p).reduce((a, [, c, h]) => a + c * h, 0);
  return down === raidCount(p) && ms >= (p.waves.length + 1) * 4000 + hp / .42 && ms < 3600000 && hits <= ms / 1000 * 26 && rockets <= 4 + ms / 8000 && hits * 24 + rockets * 170 >= hp * .97;
}

// ---------- The Golden Hour ----------
// On weekdays it begins at one of the hours from 3 PM to 8 PM (Eastern time), on weekends from noon on.
export function goldenAt(season, now) {
  if (!season || !season.golden || now >= season.until) return null;
  const start = i => {
    const day = season.from + i * DAY, free = [0, 6].includes(new Date(day + 12 * HOUR).getUTCDay()), first = free ? 12 : 15;
    return day + (first + Math.floor(rng(hash32(`golden|${season.id}|${i}`))() * (21 - first))) * HOUR;
  };
  let i = Math.max(0, Math.floor((now - season.from) / DAY)), from = start(i);
  if (now >= from + HOUR) from = start(++i);
  return from >= season.until ? null : { i, from, until: from + HOUR, on: now >= from };
}
export const goldenMult = (season, now) => { const g = goldenAt(season, now); return g && g.on ? 2 : 1; };

// ---------- Choose 1 of 3 ----------
export const chooseLevels = season => Object.keys(season.choose || {}).map(Number).sort((a, b) => a - b);
// The two items left at one level come back with an endless reward: the first pair with the first one, and so on
export function leftAt(season, st, k) {
  const lv = chooseLevels(season)[k - 1], took = lv && (st.m || {})[lv];
  return took ? season.choose[lv].filter(id => id !== took) : [];
}

// ---------- Treasure Dig ----------
// season.dig: { w, h, finds: [{ id, name, w, h, item }], ones: [{ n: how many squares, orbs | units | item }] }. A find covers
// several squares, and you get its item once all of them are dug up.
export const digsLeft = (season, st, level) => (season.dig ? Math.max(0, Math.min(level, season.dig.w * season.dig.h) - (st.dg || []).length) : 0);
const overAll = ({ w }, find, at) => Array.from({ length: find.w * find.h }, (_, j) => at + Math.floor(j / find.w) * w + j % find.w);
// A new field: the biggest find first, each one anywhere it still fits. roll: true luck, 0 to 1
export function newField(dig, roll) {
  const { w, h, finds, ones } = dig, any = n => Math.floor(roll() * n), order = finds.map((_, k) => k).sort((a, b) => finds[b].w * finds[b].h - finds[a].w * finds[a].h);
  for (;;) {
    const at = [], full = new Set();
    for (const k of order) {
      const f = finds[k], free = Array.from({ length: w * h }, (_, i) => i).filter(i => i % w + f.w <= w && Math.floor(i / w) + f.h <= h && !overAll(dig, f, i).some(j => full.has(j)));
      if (!free.length) break;
      at[k] = free[any(free.length)]; overAll(dig, f, at[k]).forEach(j => full.add(j));
    }
    if (full.size !== finds.reduce((a, f) => a + f.w * f.h, 0)) continue;     // (one didn't fit: once more from the start)
    const left = ones.flatMap((x, k) => Array(x.n).fill(k.toString(36)));
    for (let i = left.length - 1; i > 0; i--) { const j = any(i + 1); [left[i], left[j]] = [left[j], left[i]]; }
    return { at, o: left.join('') };
  }
}
// What's under each square: { k, x, y } (a piece of find k) or { one: a small reward }
export function squaresOf(dig, df) {
  const all = Array(dig.w * dig.h).fill(null); let n = 0;
  dig.finds.forEach((f, k) => overAll(dig, f, df.at[k]).forEach((i, j) => { all[i] = { k, x: j % f.w, y: Math.floor(j / f.w) }; }));
  return all.map(s => s || { one: dig.ones[parseInt(df.o[n++], 36)] });
}
const oneReward = x => (x.item ? { t: 'item', id: x.item } : x.units ? { t: 'gubby', units: x.units } : { t: 'orbs', n: x.orbs });
const wholeFind = (dig, st, k) => overAll(dig, dig.finds[k], st.df.at[k]).every(i => st.dg.includes(i));
// Digs these squares up (none of them was yet) -> the rewards that gives
export function digUp(season, st, list, roll) {
  if (!st.df) st.df = newField(season.dig, roll);
  const all = squaresOf(season.dig, st.df), out = [];
  for (const i of list) {
    st.dg = [...(st.dg || []), i];
    const s = all[i];
    if (s.one) out.push(oneReward(s.one)); else if (wholeFind(season.dig, st, s.k)) out.push({ t: 'item', id: season.dig.finds[s.k].item });
  }
  return out;
}
export const closedSquares = (season, st) => Array.from({ length: season.dig.w * season.dig.h }, (_, i) => i).filter(i => !(st.dg || []).includes(i));

// ---------- Growing Items ----------
// season.grows: { at: the level each look begins at, places: what each one shows, items: [{ name, field, wear, looks: [ids] }] }
// (field: the list on your profile they are in, wear: what you have equipped of that kind)
export const lookAt = (season, level) => (season.grows ? season.grows.at.filter(lv => level >= lv).length : 0);
// Brings the growing items of one season up to a level. -> null, or { off: { field: [older looks] }, on: [new ones], wear: { from, to }, text }.
// Only ever forward, and each look is given once: whoever deletes theirs gets the next look, but not the same one again
export function growTo(season, st, level) {
  const to = lookAt(season, level), had = Math.floor(num(st.v));
  if (to <= had) return null;
  st.v = to;
  const { items, places, at } = season.grows;
  return {
    off: Object.fromEntries(items.map(x => [x.field, x.looks.slice(0, to - 1)])), on: items.map(x => x.looks[to - 1]),
    wear: items.map(x => ({ field: x.wear, from: x.looks.slice(0, to - 1), to: x.looks[to - 1] })),
    text: `Level ${at[to - 1]}. ${had ? `Your Growing Items now show ${places[to - 1]}.` : `You got ${items.map(x => `the ${x.name}`).join(' and ')}.`}`,
  };
}

// ---------- The Prize Counter ----------
export const ticketsAt = (season, level) => (season.counter ? level * season.counter.per + season.milestones.filter(m => level >= m).length * season.counter.more : 0);
const costOf = (season, id) => (season.counter.prizes.find(p => p.item === id) || { cost: 0 }).cost;
export const ticketsLeft = (season, st, level) => (season.counter ? Math.max(0, ticketsAt(season, level) - num(st.tx) - (st.pz || []).reduce((a, id) => a + costOf(season, id), 0)) : 0);
export const prizesLeft = (season, st) => (season.counter ? season.counter.prizes.filter(p => !(st.pz || []).includes(p.item)) : []);
// Once the pass is over: the cheapest prizes still left, as many as the tickets buy, then Orbs for the rest. -> { items, orbs, n }
export function closeCounter(season, st, level, dry) {
  let left = ticketsLeft(season, st, level); const items = [];
  for (const p of prizesLeft(season, st).sort((a, b) => a.cost - b.cost)) if (p.cost <= left) { left -= p.cost; items.push(p.item); }
  if (!dry && items.length) st.pz = [...(st.pz || []), ...items];
  if (!dry && left) st.tx = num(st.tx) + left;
  return { items, orbs: left * (season.counter ? season.counter.spare : 0), n: items.length + (left ? 1 : 0) };
}

// ---------- The puzzles of the hidden path ----------
// Each kind: make(n, how much it is mixed, R) -> what the page gets, and key: one way to solve it (only for the tests).
const near = (n, i) => [i, ...(i >= n ? [i - n] : []), ...(i < n * n - n ? [i + n] : []), ...(i % n ? [i - 1] : []), ...(i % n < n - 1 ? [i + 1] : [])];
const turn = (m, k) => { let v = m; for (let i = 0; i < k; i++) v = ((v << 1) & 15) | (v >> 3); return v; };     // (1 up, 2 right, 4 down, 8 left)
const SIDES = [[1, 4, 0, -1], [2, 8, 1, 0], [4, 1, 0, 1], [8, 2, -1, 0]];
const flow = (n, tiles, src) => {     // how many tiles the water reaches
  const seen = new Set([src]), todo = [src];
  while (todo.length) {
    const i = todo.pop(), x = i % n, y = (i - x) / n;
    for (const [out, into, dx, dy] of SIDES) {
      const nx = x + dx, ny = y + dy, j = ny * n + nx;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n || seen.has(j) || !(tiles[i] & out) || !(tiles[j] & into)) continue;
      seen.add(j); todo.push(j);
    }
  }
  return seen.size;
};
const KINDS = {
  // Stones with a rune: pressing one lights or darkens it and the ones next to it. All have to glow.
  runes: {
    make(n, mix, R) {
      const t = Array(n * n).fill(1), key = [], left = t.map((_, i) => i);
      while (key.length < mix || t.every(v => v)) { const i = left.splice(Math.floor(R() * left.length), 1)[0]; key.push(i); near(n, i).forEach(j => { t[j] ^= 1; }); }
      return { t, key };
    },
    done(p, a) { const t = p.t.slice(); for (const i of a) { if (!(i >= 0 && i < t.length)) return false; near(p.n, i).forEach(j => { t[j] ^= 1; }); } return t.every(v => v); },
  },
  // Vines on turning stones: water has to get from the spring to every stone
  vines: {
    make(n, mix, R) {
      const t = Array(n * n).fill(0), src = (n - 1) * n + Math.floor(n / 2), inside = [src], seen = new Set(inside);
      while (inside.length) {
        const at = R() < .7 ? inside.length - 1 : Math.floor(R() * inside.length), i = inside[at], x = i % n, y = (i - x) / n;
        const free = SIDES.filter(([, , dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n && !seen.has((y + dy) * n + x + dx));
        if (!free.length) { inside.splice(at, 1); continue; }
        const [out, into, dx, dy] = free[Math.floor(R() * free.length)], j = (y + dy) * n + x + dx;
        t[i] |= out; t[j] |= into; seen.add(j); inside.push(j);
      }
      const key = t.map(() => Math.floor(R() * 4)), mixed = t.map((m, i) => turn(m, (4 - key[i]) % 4));
      return { t: mixed, src, key };
    },
    done(p, a) { return a.length === p.t.length && a.every(k => k >= 0 && k < 4) && flow(p.n, p.t.map((m, i) => turn(m, a[i])), p.src) === p.t.length; },
  },
  // A picture cut in stones, one is missing: slide them back. t: which piece lies where, 0 for the gap (its home is the last place)
  slide: {
    make(n, mix, R) {
      const t = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n)), way = [n * n - 1];
      for (let k = 0; k < mix || t.every((v, i) => v === (i + 1) % (n * n)); k++) {
        const gap = way[way.length - 1], next = near(n, gap).slice(1).filter(i => i !== way[way.length - 2]), i = next[Math.floor(R() * next.length)];
        t[gap] = t[i]; t[i] = 0; way.push(i);
      }
      return { t, key: way.slice(0, -1).reverse() };
    },
    done(p, a) {
      const t = p.t.slice();
      for (const i of a) { const gap = t.indexOf(0); if (!near(p.n, gap).slice(1).includes(i)) return false; t[gap] = t[i]; t[i] = 0; }
      return t.every((v, i) => v === (i + 1) % t.length);
    },
  },
};
export const pathLevel = n => n * 10;
export function puzzleOf(name, season, n) {
  const s = season.path && season.path.steps[n - 1];
  return s ? { kind: s.kind, n: s.n, ...KINDS[s.kind].make(s.n, s.mix || 0, rng(hash32(`path|${name}|${season.id}|${n}`))) } : null;
}
export const solves = (p, answer) => Array.isArray(answer) && answer.length <= 3000 && answer.every(Number.isInteger) && KINDS[p.kind].done(p, answer);

// ---------- November: Haggling ----------
const tens = v => Math.round(v / 10) * 10, closed = (st, n) => !!(st.hx || {})[n];
export const MOST = 8;     // (nobody has to ask for more than this times his first offer)
export const dealsOpen = (season, st, level) => (season.haggle || []).map((d, i) => i + 1).filter(n => level >= season.haggle[n - 1].level && !closed(st, n));
// One move in bargain n. how: 'ask' (for so many Orbs), 'leave' (go to the door) or 'take' (his offer). roll: true luck, 0 to 1
// Gives { m: how he took it, done: the Orbs once it's closed }
//   deal  you asked for no more than he has in mind: it's yours      near / no / angry  how far over it you were. He goes up a bit,
//   and loses patience (two at once when angry). Without patience left it ends at his last offer.       back  he calls you back from
//   the door, because a lot more was in it. bye  he doesn't, and it ends at his last offer
export function bargain(season, st, n, how, ask, roll) {
  const d = season.haggle[n - 1], all = st.hg || (st.hg = {}), b = all[n] || (all[n] = { o: d.first, t: tens(d.top[0] + roll() * (d.top[1] - d.top[0])), p: d.patience, w: 0, m: '' });
  const up = share => { b.o = Math.min(b.t, Math.max(b.o + 10, tens(b.o + (b.t - b.o) * share))); }, more = () => d.give[0] + roll() * (d.give[1] - d.give[0]);
  const close = orbs => { (st.hx || (st.hx = {}))[n] = { o: orbs, t: b.t }; delete all[n]; return orbs; };
  if (how === 'take') return { m: 'deal', done: close(b.o) };
  if (how === 'leave') {
    if (b.o < b.t * .75) { b.w = 1; up(more()); b.m = 'back'; return { m: b.m }; }
    return { m: 'bye', done: close(b.o) };
  }
  if (ask <= b.t) return { m: 'deal', done: close(ask) };
  const over = ask / b.t; b.m = over <= 1.12 ? 'near' : over <= 1.5 ? 'no' : 'angry';
  b.p -= b.m === 'angry' ? 2 : 1;
  if (b.p <= 0) return { m: 'end', done: close(b.o) };
  up(b.m === 'angry' ? more() / 3 : more());
  return { m: b.m };
}
// Once the pass is over, the bargains you never closed: his offer, and the item. dry: only how many
export function closeDeals(season, st, level, dry) {
  const list = dealsOpen(season, st, level), got = { n: list.length, orbs: 0, items: [] };
  if (!dry) for (const n of list) { got.orbs += bargain(season, st, n, 'take', 0, () => 0).done; got.items.push(season.haggle[n - 1].item); }
  return got;
}
// ---------- Your Globe ----------
// season.globe: { most: things in it, same: of one kind, open: [[level, kind, key]] }. A thing stands at x from the middle and y down
// from the horizon (0 to 60, in front), or hangs above it (below 0), in the numbers of season-art-14.js. No text anywhere
const SHAKERS = 400, THING = /^([a-z]{2,12}),(-?\d{1,3}),(-?\d{1,3}),([012]),([01])$/;
export function globeFrom(season, st, level, b, fail) {
  const { most, same, open } = season.globe, got = (kinds, key) => open.find(([lv, k, x]) => x === key && kinds.includes(k) && lv <= level), count = {};
  if (!Array.isArray(b.t) || b.t.length > most) fail(400, `A globe holds up to ${most} things.`);
  const t = b.t.map(v => {
    const m = typeof v === 'string' && THING.exec(v), x = m && Number(m[2]), y = m && Number(m[3]);
    if (!m) fail(400, 'That can\'t stand there.');
    const o = got('ts', m[1]) || fail(403, 'You don\'t have that for your globe yet.');
    if (Math.abs(x) > 112 || (o[1] === 's' ? y < -150 || y > 0 : y < 0 || y > 60)) fail(400, 'That can\'t stand there.');
    if ((count[m[1]] = (count[m[1]] || 0) + 1) > same) fail(400, `A globe holds up to ${same} of the same thing.`);
    return [m[1], x, y, m[4], m[5]].join();
  });
  for (const k of ['k', 'b', 'w']) if (!got(k, b[k])) fail(403, 'You don\'t have that for your globe yet.');
  st.gl = { ...(st.gl || { n: 0 }), t, k: b.k, b: b.b, w: b.w, on: b.on === false ? 0 : 1 };
}
// One shake by somebody else: it counts once a day for each person. Gives whether it did
export function shakeGlobe(gl, who, day) {
  const by = gl.sd === day ? gl.sb || [] : [], h = hash32('shake|' + who);
  if (by.includes(h)) return false;
  gl.sd = day; gl.sb = [...by, h].slice(-SHAKERS); gl.n = num(gl.n) + 1;
  return true;
}
// What a globe looks like to the page. file: what draws it
export const globeLook = (season, gl) => ({ js: season.globe.file, t: gl.t, k: gl.k, b: gl.b, w: gl.w, on: !!gl.on, n: num(gl.n) });
export const globeView = (season, level) => { const { most, same, open } = season.globe; return { most, same, level, open }; };

// ---------- What the page sees ----------
// show: how a reward is written for the page (frixion-season.js)
export function extraView(season, st, { name, level, all, now }, show) {
  const out = {};
  if (season.goals) out.goal = { of: season.goals.of, total: goalTotal(season, st, all), got: st.g || [], steps: season.goals.steps.map((x, i) => ({ at: x.at, r: show(extraReward(season, 'g', i + 1)) })) };
  if (season.golden) out.golden = goldenAt(season, now);
  if (season.path) {
    const done = num(st.h), open = done < season.path.steps.length && level >= pathLevel(done + 1), p = open ? puzzleOf(name, season, done + 1) : null;
    out.path = { done, steps: season.path.steps.map((x, i) => ({ level: pathLevel(i + 1), r: show(extraReward(season, 'h', i + 1)) })), puzzle: p && { kind: p.kind, n: p.n, t: p.t, ...(p.src !== undefined ? { src: p.src } : {}) } };
  }
  if (season.dig) {
    const { w, h, finds } = season.dig, dug = st.dg || [], all = st.df ? squaresOf(season.dig, st.df) : [];
    out.dig = {
      w, h, left: digsLeft(season, st, level),
      dug: dug.map(i => (all[i].one ? { i, r: show(oneReward(all[i].one)) } : { i, k: all[i].k, x: all[i].x, y: all[i].y })),
      finds: finds.map((f, k) => ({ id: f.id, name: f.name, w: f.w, h: f.h, have: dug.filter(i => all[i].k === k).length, r: show({ t: 'item', id: f.item }) })),
    };
    out.own = out.dig.left;     // (what waits in the month's own part: the number at the Seasonal Pass's button counts it)
  }
  if (season.counter) {
    const { per, more, prizes } = season.counter, rest = prizesLeft(season, st).length;
    out.counter = { tickets: ticketsLeft(season, st, level), per, more, prizes: prizes.map(p => ({ cost: p.cost, r: show({ t: 'item', id: p.item }), got: (st.pz || []).includes(p.item) })) };
    if (level >= season.levels) out.own = rest;     // (before that you may be saving up: then the button doesn't count it)
  }
  if (season.raids) out.raids = { down: num(st.rk), list: season.raids.list.map((r, i) => { const p = raidPlan(season, i + 1); return { n: i + 1, level: r.level, name: r.name, sky: r.sky, boss: r.boss.map(b => b[0]), jets: raidCount(p), waves: r.waves.length + 1, r: show({ t: 'item', id: r.item }), won: (st.rw || []).includes(i + 1), open: level >= r.level, lost: num((st.rf || {})[i + 1]) }; }) };
  if (season.haggle) {
    out.haggle = { deals: season.haggle.map((d, i) => {
      const n = i + 1, x = (st.hx || {})[n], b = (st.hg || {})[n];
      return { n, level: d.level, r: show({ t: 'item', id: d.item }), mood: d.mood, patience: d.patience, max: d.first * MOST, ...(x ? { done: x.o, top: x.t } : { offer: b ? b.o : d.first, left: b ? b.p : d.patience, went: !!(b && b.w), last: b ? b.m : '' }) };
    }) };
    out.own = dealsOpen(season, st, level).length;
  }
  if (season.globe) out.globe = globeView(season, level);     // (what's in yours comes as keep, in every month: keepOf in frixion-season.js)
  if (season.grows) { const { at, places, items } = season.grows; out.grow = { at, places, look: lookAt(season, level), items: items.map(x => ({ name: x.name, looks: x.looks.map(id => show({ t: 'item', id })) })) }; }
  return out;
}
