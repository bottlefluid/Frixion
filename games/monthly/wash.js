// The monthly games: what the others' pages send is looked at here before it reaches the host's world. A page can be changed by
// whoever sits in front of it, so nothing that comes from one may stop the host's game or break what it saves: no endless numbers,
// no names every object has by itself (toString and so on), nothing huge. What is left is checked once more by each game (sim.js).
const OWN = new Set(Object.getOwnPropertyNames(Object.prototype));
const fine = (v, deep = 0) => v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 1e10 : typeof v === 'string' ? v.length <= 400 && !OWN.has(v)
  : typeof v === 'object' && deep < 6 && (Array.isArray(v) ? v.length <= 400 && v.every(x => fine(x, deep + 1)) : Object.entries(v).every(([k, x]) => !OWN.has(k) && fine(x, deep + 1))));
let told = 0;
// data: [[type, data], ...]. take(type, data) gets what is fine, and a mistake in one thing doesn't hold up the others
export function washed(data, take) {
  if (!Array.isArray(data)) return; for (const q of data.slice(0, 120)) { if (!Array.isArray(q) || typeof q[0] !== 'string' || OWN.has(q[0]) || !fine(q[1])) continue; try { take(q[0], q[1]); } catch (e) { if (told++ < 3) console.warn('left out', q[0], e); } }
}
// a whole number from 0 to most, one with decimals from 0 to most, and whether these are all places
export const count = (n, most = 9999) => Math.max(0, Math.min(most, Math.floor(+n) || 0)), part = (n, most) => Math.max(0, Math.min(most, +n || 0)), spot = (...l) => l.every(Number.isFinite);
