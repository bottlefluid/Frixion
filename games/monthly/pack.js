// What you carry, the way Roblox keeps it: ten places in the bar at the bottom, and a window right over it for all the rest.
// The key ` opens it. While it is open everything can be dragged to another place, and the order stays on this device.
//   sort(list)   list: what the game says you have, { id, k, … }. k: what it is for (a better axe takes the old axe's place)
//                returns { bar: ten things or null, rest: […] }
//   swap(a, b)   the things on two places change places. 0 to 9 is the bar, from 10 on the window
//   free()       the first empty place in the bar, or -1
export const PLACES = 10;
export function createPack(game, who) {
  const at = `frixion_pack_${game}_${who}`, name = s => s.k || s.id; let bar = [], rest = [], have = new Map();
  try { const s = JSON.parse(localStorage.getItem(at)); bar = Array.from({ length: PLACES }, (_, i) => (typeof s.bar[i] === 'string' ? s.bar[i] : null)); rest = s.rest.filter(x => typeof x === 'string'); } catch (e) { bar = Array(PLACES).fill(null); rest = []; }
  const keep = () => { try { localStorage.setItem(at, JSON.stringify({ bar, rest })); } catch (e) {} };
  return {
    sort(list) {
      have = new Map(list.map(s => [name(s), s])); let fresh = false; rest = rest.filter(k => have.has(k) && !bar.includes(k));
      for (const k of have.keys()) { if (bar.includes(k) || rest.includes(k)) continue; fresh = true; let i = bar.indexOf(null); if (i < 0) i = bar.findIndex(x => !have.has(x)); if (i < 0) rest.push(k); else bar[i] = k; }   // (something used up keeps its place for the next one, as long as there is room)
      if (fresh) keep(); return { bar: bar.map(k => have.get(k) || null), rest: rest.map(k => have.get(k)) };
    },
    swap(a, b) {
      if (a === b) return; const see = i => (i < PLACES ? (have.has(bar[i]) ? bar[i] : null) : rest[i - PLACES] || null), x = see(a), y = see(b); if (!x) return;
      const put = (i, k) => { if (i < PLACES) bar[i] = k; else if (k) rest[Math.min(i - PLACES, rest.length)] = k; else rest[i - PLACES] = null; }; put(b, x); put(a, y); rest = rest.filter(Boolean); keep();
    },
    free: () => bar.findIndex(k => !have.has(k)),
  };
}
