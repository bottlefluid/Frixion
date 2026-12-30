// The seven tangram pieces and the twelve zodiac animals made of them (Lunar New Year Event). A piece is [kind, turn, x, y, corner, flip]:
// turn counts in eighths, x and y are where that corner of it lies. The small triangle's short side is 1.
const Q2 = Math.SQRT2, h = Math.SQRT1_2;
export const SHAPES = { S: [[0, 0], [1, 0], [0, 1]], M: [[0, 0], [Q2, 0], [0, Q2]], L: [[0, 0], [2, 0], [0, 2]], Q: [[0, 0], [1, 0], [1, 1], [0, 1]], P: [[0, 0], [1, 0], [2, 1], [1, 1]] };
export const COLORS = { L: ['#d8342f', '#e8862a'], M: ['#2f8f6b'], S: ['#3b7fd0', '#8a4fb0'], Q: ['#f2b632'], P: ['#e0628f'] };
// the corners of a piece whose own corner 0 lies at x, y
export const corners = (kind, turn, x, y, flip) => { const a = turn * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return SHAPES[kind].map(([px, py]) => { const q = flip ? -py : py; return [x + px * c - q * s, y + px * s + q * c]; }); };
const place = ([kind, turn, x, y, corner = 0, flip = 0]) => { const p = corners(kind, turn, 0, 0, flip)[corner]; return { kind, turn, flip, x: x - p[0], y: y - p[1] }; };
const RAW = [
  // Rat, Ox, Tiger, Rabbit
  [['L', 4, 2, 2], ['L', 6, 2, 2], ['M', 7, 3, 1], ['Q', 0, 4, 1], ['S', 6, 5, 2], ['S', 6, 4, 1], ['P', 4, 0, 2]],
  [['L', 0, 0, 1], ['L', 4, 2, 3], ['Q', 0, 2, 1], ['M', 5, 2.5, 1], ['S', 0, 0, 3], ['S', 2, 2, 3], ['P', 2, 0, 1]],
  [['L', 2, 2, 0], ['L', 6, 2, 2], ['Q', 1, 3, 1, 3], ['S', 7, 3 + h, 1 - h], ['S', 3, 3 + h, 1 - h], ['M', 3, 1, 1], ['P', 6, 0, 0, 0, 1]],
  [['L', 4, 2, 3], ['L', 6, 2, 3], ['M', 5, 3, 2], ['Q', 0, 3, 0], ['P', 4, 4, 0], ['S', 3, 0, 3, 1], ['S', 2, 4, 2]],
  // Dragon, Snake, Horse, Goat
  [['L', 1, 0, 0], ['L', 5, Q2, Q2], ['Q', 0, 2 * Q2 - 1, -1], ['M', 3, 2 * Q2 + 1, -1], ['S', 4, 2 * Q2, -1], ['S', 0, -.2, Q2], ['P', 4, -Q2, Q2]],
  [['L', 4, 2, 2], ['L', 6, 2, 2], ['P', 6, 2, 0], ['M', 1, 3, -3], ['S', 6, 4, -2], ['Q', 0, -1, 1], ['S', 4, -1, 2]],
  [['L', 0, 0, 0], ['L', 4, 2, 2], ['P', 0, 1, 0, 0, 1], ['M', 1, 3, -2], ['S', 0, 0, 2], ['S', 2, 2, 2], ['Q', 1, 0, h, 1]],
  [['L', 0, 0, 0], ['L', 4, 2, 2], ['Q', 0, 2, 0], ['M', 1, 2.5, -1], ['P', 6, 2.5, -1, 0, 1], ['S', 0, 0, 2], ['S', 2, 2, 2]],
  // Monkey, Rooster, Dog, Pig
  [['Q', 0, 0, 0], ['S', 2, 0, 0], ['S', 0, 1, 0], ['L', 4, .5, 3], ['L', 6, .5, 3], ['M', 3, -.5, 2], ['P', 6, 2.5, 3]],
  [['L', 6, 0, 2], ['L', 2, 2, 2], ['P', 6, 2, 2], ['Q', 0, 3, 0], ['S', 6, 4, 1], ['S', 6, 3, 0], ['M', 3, 3, 3]],
  [['L', 4, 2, 2], ['L', 2, 2, 2], ['M', 1, 1, 3], ['Q', 0, 2, 0], ['S', 6, 3, 1], ['S', 6, 2, 0], ['P', 4, 0, 4]],
  [['L', 0, 0, 0], ['L', 4, 2, 2], ['M', 3, 3, 1], ['Q', 0, 3, .5], ['P', 4, 2, 0], ['S', 0, 0, 2], ['S', 2, 2, 2]],
];
// the animals, moved so that their middle is 0, 0. size: the longer side
export const FIGURES = RAW.map(list => {
  const parts = list.map(place), all = parts.flatMap(p => corners(p.kind, p.turn, p.x, p.y, p.flip)), x = all.map(p => p[0]), y = all.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y);
  return { w: x1 - x0, h: y1 - y0, parts: parts.map(p => ({ ...p, x: p.x - (x0 + x1) / 2, y: p.y - (y0 + y1) / 2 })) };
});
export const pathOf = (p, k = 1) => corners(p.kind, p.turn, p.x, p.y, p.flip).map(([x, y], i) => `${i ? 'L' : 'M'}${Math.round(x * k * 100) / 100} ${Math.round(y * k * 100) / 100}`).join('') + 'z';
// an animal as svg, size wide or high; dark: only its outline filled in, as in the puzzle
export function tanSvg(i, size, dark) {
  const f = FIGURES[i], k = size / Math.max(f.w, f.h), n = {};
  if (dark) { const d = f.parts.map(p => pathOf(p, k)).join(''); return `<path d="${d}" fill="#4a2a1c" stroke="#4a2a1c" stroke-width=".9" stroke-linejoin="round"/>`; }
  return f.parts.map(p => { const c = COLORS[p.kind], u = (n[p.kind] = (n[p.kind] || 0) + 1) - 1; return `<path d="${pathOf(p, k)}" fill="${c[u % c.length]}" stroke="#fff6e2" stroke-width="1" stroke-linejoin="round"/>`; }).join('');
}
