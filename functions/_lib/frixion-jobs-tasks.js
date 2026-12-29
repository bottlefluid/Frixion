// The tasks of a shift (Jobs). make(kind, level) gives { q: what the page shows, a: the right answer }. Only q leaves the
// server; right(kind, a, answer) checks what came back. Everything is drawn with crypto, so no task can be known before.
const rnd = n => { const b = new Uint32Array(1), top = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(b); while (b[0] >= top); return b[0] % n; };   // 0 to n - 1
const from = (a, b) => a + rnd(b - a + 1), pick = l => l[rnd(l.length)], mix = l => { const x = [...l]; for (let i = x.length - 1; i > 0; i--) { const j = rnd(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const whole = (v, most = 1e6) => (Number.isInteger(v) && v >= 0 && v <= most ? v : -1);

export const FOOD = ['Burger', 'Fries', 'Soda', 'Pancakes', 'Coffee', 'Pie', 'Soup', 'Salad'];
const GOODS = ['Bread', 'Milk', 'Apples', 'Cheese', 'Rice', 'Soap', 'Tea', 'Batteries', 'Candles', 'Honey', 'Paper', 'Oranges'];
const THINGS = ['Chairs', 'Lamps', 'Paper', 'Cables', 'Boxes', 'Tables', 'Pens', 'Screens', 'Keys', 'Clocks', 'Mugs', 'Folders'];
const TOWNS = ['Ashby', 'Brook', 'Calder', 'Dunmore', 'Elmsford', 'Farrow', 'Glenholt', 'Harwick', 'Ironbridge', 'Kestrel', 'Larkhill', 'Millbrook'];
const FIRST = ['Mara', 'Theo', 'Nadia', 'Oscar', 'Lena', 'Victor', 'Ines', 'Caleb', 'Ruth', 'Silas', 'Petra', 'Hugo', 'Wren', 'Felix'], LAST = ['Holt', 'Vance', 'Okoro', 'Lindqvist', 'Marsh', 'Keller', 'Duarte', 'Novak', 'Pryce', 'Sato', 'Boone', 'Ferrand'];
const PARTS = ['Kitchen', 'Office', 'Lab', 'Storage'];

// Sentences for the Proofreader. The mistake is put in by swapping, dropping or doubling a letter
const LINES = [
  'The harbor was quiet until the first ferry arrived in the morning', 'Everyone at the market wanted a basket of fresh strawberries', 'The museum opens a new exhibition about ancient bridges tomorrow', 'Rain delayed the final match for almost three hours',
  'The mayor promised to repair the old railway station', 'A small bakery on Orchard Street won the national prize', 'Scientists discovered a new species of beetle in the forest', 'The orchestra practiced all evening for the winter concert',
  'Volunteers planted two hundred trees along the river', 'The library will stay open until midnight during exams', 'Farmers expect a better harvest after the warm summer', 'The lighthouse keeper waved at the passing sailors',
  'Police returned the stolen bicycle to its grateful owner', 'The new elevator carries visitors to the highest platform', 'Children built an enormous snowman behind the school', 'A sudden storm damaged several gardens near the coast',
  'The company announced a cheaper version of its telephone', 'Travelers waited patiently while the engine was repaired', 'The committee will discuss the budget on Thursday', 'Her grandmother collected postcards from every continent',
  'The theater sold every ticket within twenty minutes', 'Engineers tested the bridge with forty heavy trucks', 'The chef explained how to prepare the perfect omelette', 'Astronomers watched the comet through a powerful telescope',
  'The village celebrates its anniversary with a lantern parade', 'A curious raccoon opened the kitchen window last night', 'The captain thanked the crew for their careful work', 'Workers finished painting the hospital before the weekend',
];
// The wrong word is already in these: [sentence, which word]
const TRICKY = [
  ['The players left there shoes beside the door', 3], ['Nobody knew weather the train would arrive', 2], ['The dog hurt it\'s paw on the fence', 3], ['She has more books then her brother', 4], ['Your going to love the new café', 0], ['The medicine had a strong affect on him', 5],
  ['We past the old mill on our way', 1], ['The teacher could of explained it twice', 3], ['He was to tired to finish the race', 2], ['The brakes of the car where broken', 5], ['Please except our invitation to the wedding', 1], ['The library is quite during the summer', 3],
  ['They walked passed the bakery this morning', 2], ['The principle of our school retired in June', 1], ['I would like a peace of cake', 4], ['The team new the answer at once', 2],
];
function spoil(word) {
  const w = word, at = 1 + rnd(w.length - 2), kind = rnd(3);
  if (kind === 0) for (let i = 0; i < w.length; i++) { const k = 1 + ((at + i) % (w.length - 2)); if (w[k] !== w[k + 1]) return w.slice(0, k) + w[k + 1] + w[k] + w.slice(k + 2); }
  if (kind === 1 && w[at] !== w[at - 1] && w[at] !== w[at + 1]) return w.slice(0, at) + w[at] + w.slice(at);
  return w.slice(0, at) + (w[at] === 'e' ? 'a' : 'e') + w.slice(at + 1);
}

const MAKE = {
  // An order in the diner: put exactly this on the tray
  order(L) {
    const kinds = mix(FOOD.map((_, i) => i)).slice(0, L + 2), a = FOOD.map(() => 0), lines = kinds.map(i => { const n = from(1, L === 1 ? 2 : 3); a[i] = n; return [i, n]; }), notes = [];
    if (L >= 2) { const [i] = pick(lines); if (rnd(2)) { a[i]++; notes.push(`One more ${FOOD[i]}`); } else { a[i] = 0; notes.push(`No ${FOOD[i]}`); } }
    if (L >= 3) { const [i, n] = pick(lines.filter(x => !notes.some(t => t.endsWith(FOOD[x[0]])))); a[i] = n * 2; notes.push(`Twice the ${FOOD[i]}`); }
    return { q: { table: from(1, 24), lines, notes }, a };
  },
  // At the till: how much comes back
  change(L) {
    const lines = mix(GOODS).slice(0, L === 1 ? 1 : L + 1).map(g => [g, L === 3 ? from(2, 19) * 10 : from(3, L === 1 ? 48 : 39)]), sum = lines.reduce((n, x) => n + x[1], 0), off = L === 3 ? pick([10, 20, 50]) : 0, due = sum - sum * off / 100, notes = [5, 10, 20, 50, 100, 200, 500, 1000].filter(n => n > due);
    let paid = notes[Math.min(notes.length - 1, rnd(2))]; if (L > 1 && rnd(3) === 0 && due % 10) paid += due % 10;   // (some hand over the small coins too)
    return { q: { lines, off, sum: L === 1 ? due : null, paid }, a: paid - due };
  },
  // Parcels to the right dock. Fragile ones have a dock of their own
  sort(L) {
    void L; const cuts = [from(20, 34) * 100, from(45, 58) * 100, from(68, 82) * 100], docks = [[1000, cuts[0] - 1], [cuts[0], cuts[1] - 1], [cuts[1], cuts[2] - 1], [cuts[2], 9999]], n = rnd(4), code = rnd(4) === 0 ? pick(docks[n]) : from(...docks[n]), fragile = rnd(5) === 0;
    return { q: { code, docks, fragile, to: pick(TOWNS), size: rnd(3) }, a: fragile ? 4 : docks.findIndex(d => code >= d[0] && code <= d[1]) };
  },
  // The shortest way from the depot to the customer: rows of towns with a road from each one to each of the next row
  route(L) {
    const rows = L >= 3 ? [3, 3, 3] : [3, 3], names = mix(TOWNS); let n = 0; const towns = rows.map(k => Array.from({ length: k }, () => names[n++])), roads = [], sizes = [1, ...rows, 1];
    for (let r = 0; r + 1 < sizes.length; r++) roads.push(Array.from({ length: sizes[r] }, () => Array.from({ length: sizes[r + 1] }, () => from(2, L >= 3 ? 19 : 12))));
    let best = [0]; for (const step of roads) best = step[0].map((_, j) => Math.min(...best.map((d, i) => d + step[i][j])));
    return { q: { towns, roads }, a: { roads, best: best[0] } };
  },
  // A page of the books: one sum is wrong
  ledger(L) {
    const rows = mix(THINGS).slice(0, L + 3).map(what => { const n = L === 1 ? from(2, 9) : from(3, L === 2 ? 19 : 29), each = L === 1 ? from(2, 12) * 5 : L === 2 ? from(6, 49) : from(12, 99); return [what, n, each, n * each]; }), fine = L > 1 && rnd(5) === 0, at = rnd(rows.length);
    if (!fine) { const r = rows[at], by = pick([10, -10, r[1], -r[1], r[2], -r[2], 1, 100].filter(x => r[3] + x > 0 && x)); r[3] += by; }
    return { q: { rows, clean: L > 1 }, a: fine ? rows.length : at };
  },
  // One word is wrong
  proof(L) {
    if (L >= 2 && rnd(L === 2 ? 3 : 2) === 0) { const [line, at] = pick(TRICKY); return { q: { words: line.split(' ') }, a: at }; }
    const words = (L >= 3 ? mix(LINES).slice(0, 2).join('. ') : pick(LINES)).split(' '), can = words.map((w, i) => [w, i]).filter(([w]) => /^[a-z]{6,}$/.test(w)), [w, i] = pick(can); words[i] = spoil(w);
    return { q: { words }, a: i };
  },
  // Somebody at the door with a badge. May they go in?
  badge(L) {
    const people = mix(FIRST).slice(0, L + 3).map((f, i) => ({ name: `${f} ${mix(LAST)[i % 12]}`, no: from(1000, 9999), part: pick(PARTS) })), who = pick(people), today = from(10, 20), card = { ...who, until: L >= 2 ? from(today, 28) : null }, ok = rnd(2) === 0, door = L >= 3 ? who.part : null;
    if (!ok) { const why = pick(['no', 'name', ...(L >= 2 ? ['until', 'until'] : []), ...(L >= 3 ? ['part', 'part'] : [])]);
      if (why === 'no') { const d = String(card.no).split(''), i = rnd(3); if (d[i] !== d[i + 1] && !(i === 0 && d[1] === '0')) [d[i], d[i + 1]] = [d[i + 1], d[i]]; else d[3] = String((Number(d[3]) + 1 + rnd(8)) % 10); card.no = Number(d.join('')); }
      if (why === 'name') { const [f, l] = card.name.split(' '); let g = f; while (people.some(p => p.name === `${g} ${l}`)) g = pick(FIRST); card.name = `${g} ${l}`; }
      if (why === 'until') card.until = from(1, today - 1); if (why === 'part') card.part = pick(PARTS.filter(p => p !== door)); }
    const list = people.map(p => ({ name: p.name, no: p.no })); return { q: { card, list, today: L >= 2 ? today : null, door, face: rnd(6) }, a: ok ? 1 : 0 };
  },
  // A few lines of code: what do they print?
  code(L) {
    const x = from(2, 9), y = from(2, 9), z = from(2, 6), p = from(3, 6); let lines, a;
    if (L === 1) [lines, a] = pick([
      () => [[`let a = ${x}`, `let b = a + ${y}`, `a = b * ${z}`, 'print(a)'], (x + y) * z], () => [[`let a = ${x * 3}`, `let b = ${y}`, `if (a > ${x * 3 - z}) b = b + a`, 'print(b)'], y + x * 3], () => [[`let a = ${x}`, `let b = ${y}`, 'let c = a', 'a = b', 'b = c', 'print(a - b)'], y - x],
      () => [[`let a = ${x * 2}`, `if (a > ${x * 2}) a = a + ${y}`, `else a = a - ${z}`, 'print(a)'], x * 2 - z], () => [[`let s = "${'frixion'.slice(0, z + 1)}"`, `print(s.length + ${y})`], z + 1 + y]])();
    else if (L === 2) [lines, a] = pick([
      () => [['let sum = 0', `for (let i = 1; i <= ${p}; i++)`, `  sum = sum + i * ${z}`, 'print(sum)'], p * (p + 1) / 2 * z], () => [[`let list = [${x}, ${y}, ${z}, ${p}]`, 'list[1] = list[0] + list[2]', 'print(list[1] + list[3])'], x + z + p],
      () => [[`let n = ${2 ** p}`, 'let steps = 0', 'while (n > 1) {', '  n = n / 2', '  steps++', '}', `print(steps + ${x})`], p + x], () => [['let sum = 0', `for (let i = 0; i < ${p + 3}; i++)`, '  if (i % 2 === 0) sum = sum + i', 'print(sum)'], [...Array(p + 3).keys()].filter(i => i % 2 === 0).reduce((n, i) => n + i, 0)], () => [[`function f(n) { return n * ${z} - ${y} }`, `print(f(${x}) + f(1))`], x * z - y + z - y]])();
    else [lines, a] = pick([
      () => [['let n = 0', `for (let i = 0; i < ${p}; i++)`, '  for (let j = i; j < ' + p + '; j++)', '    n++', 'print(n)'], p * (p + 1) / 2], () => [['function f(n) {', '  if (n < 2) return 1', '  return n * f(n - 1)', '}', `print(f(${p - 1}) - ${x})`], [...Array(p - 1).keys()].reduce((n, i) => n * (i + 1), 1) - x],
      () => [[`let list = [${x}, ${y}, ${z}, ${p}, ${x + 1}]`, 'let best = 0', 'for (const n of list)', '  if (n > best) best = n', `print(best * list.length)`], Math.max(x, y, z, p, x + 1) * 5], () => { let u = 1, v = 1; for (let i = 0; i < p; i++) [u, v] = [v, u + v]; return [['let a = 1, b = 1', `for (let i = 0; i < ${p}; i++) {`, '  const c = a + b', '  a = b', '  b = c', '}', 'print(a)'], u]; },
      () => [['let list = []', `for (let i = 1; i <= ${p + 2}; i++)`, '  if (i % 3 !== 0) list.push(i * i)', 'print(list[list.length - 1])'], ((p + 2) % 3 === 0 ? p + 1 : p + 2) ** 2]])();
    const near = new Set([a]); for (const d of mix([1, -1, x, -x, y, -y, z, -z, 2, -2, 10])) if (near.size < 4) near.add(a + d); const picks = mix([...near]); return { q: { lines, picks }, a: picks.indexOf(a) };
  },
};
export const KINDS = Object.keys(MAKE);
export const make = (kind, level) => MAKE[kind](level);
export function right(kind, a, v) {
  if (kind === 'order') return Array.isArray(v) && v.length === FOOD.length && v.every((n, i) => n === a[i]);
  if (kind === 'route') { if (!Array.isArray(v) || v.length !== a.roads.length - 1) return false; let at = 0, sum = 0; for (let r = 0; r < a.roads.length; r++) { const to = r < v.length ? v[r] : 0, d = whole(to, 9) >= 0 && a.roads[r][at] ? a.roads[r][at][to] : undefined; if (d === undefined) return false; sum += d; at = to; } return sum === a.best; }
  return whole(v) >= 0 ? v === a : kind === 'code' && v === a;
}
