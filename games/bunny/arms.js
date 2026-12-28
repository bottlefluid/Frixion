// What Bunny Shooter's ten guns can do. Prices, and how many carrots a round can bring with each, are the server's
// (functions/_lib/frixion-easter.js): this file only says how they shoot.
//   dmg: health a hit takes (a bunny has 24, a golden one 60, a chocolate one 150)   gap: seconds between two shots   mag: how many fit
//   wide: how far shots stray without aiming (radians)   eyes: what of that is left when aiming   through: how many bunnies one shot goes through
//   zoom: how wide you see when aiming (degrees)   up: how far it throws the view up (degrees)   load: seconds to reload when empty   rate: how much faster than its pictures it's reloaded
//   pay: how many times its carrots a bunny brings
export const ARMS = {
  glock17: { name: 'Glock 17', kind: 'Pistol', dmg: 26, gap: .13, mag: 17, load: 1.75, wide: .011, eyes: .2, through: 1, zoom: 48, up: .5 },
  deagle: { name: 'Desert Eagle', kind: 'Pistol', dmg: 80, gap: .3, mag: 7, load: 1.9, wide: .013, eyes: .15, through: 2, zoom: 46, up: 1.7 },
  r870: { name: 'Remington 870', kind: 'Shotgun', dmg: 26, shots: 10, gap: .82, mag: 7, load: 3.1, rate: 1.5, wide: .07, eyes: .7, through: 2, zoom: 50, up: 2.4, pay: 2 },
  mp5: { name: 'MP5', kind: 'Submachine gun', dmg: 25, gap: .075, mag: 30, load: 2.62, auto: true, wide: .02, eyes: .35, through: 1, zoom: 46, up: .26, pay: 2 },
  ak47: { name: 'AK-47', kind: 'Assault rifle', dmg: 42, gap: .1, mag: 30, load: 2.85, auto: true, wide: .02, eyes: .4, through: 2, zoom: 44, up: .5, pay: 3 },
  m4a1: { name: 'M4A1', kind: 'Assault rifle', dmg: 36, gap: .08, mag: 30, load: 2.2, auto: true, wide: .013, eyes: .25, through: 2, zoom: 42, up: .3, pay: 4 },
  m82: { name: 'Barrett M82', kind: 'Sniper rifle', dmg: 400, gap: .55, mag: 10, load: 3.6, wide: .03, eyes: 0, through: 12, zoom: 15, up: 3, scope: 'mil', fat: .16, pay: 3 },
  m249: { name: 'M249', kind: 'Machine gun', dmg: 40, gap: .085, mag: 100, load: 5.1, auto: true, wide: .024, eyes: .45, through: 2, zoom: 46, up: .26, pay: 3 },
  rpg7: { name: 'RPG-7', kind: 'Rocket launcher', dmg: 300, gap: .4, mag: 1, load: 1.9, rate: 1.63, wide: .006, eyes: 0, blast: 8, zoom: 27, up: 2.2, scope: 'pgo', pay: 2 },
  minigun: { name: 'M134 Minigun', kind: 'Machine gun', dmg: 34, gap: .045, mag: 300, load: 3.5, auto: true, wide: .03, eyes: 1, through: 2, zoom: 58, up: .12, pay: 4 },
};
export const ORDER = Object.keys(ARMS);
// the bars in the menu: [name, 0 to 1, what stands beside it]
export function bars(id) {
  const a = ARMS[id], hit = a.dmg * (a.shots || 1), rate = 60 / (a.mag === 1 ? a.gap + a.load : a.gap), root = (v, m) => Math.min(1, Math.sqrt(v / m)), n = v => (v >= 10 ? Math.round(v) : v.toFixed(1));
  return [['Damage', root(hit, 400), `${hit}`], ['Shots a minute', root(rate, 1333), `${n(rate)}`], ['Magazine', root(a.mag, 300), `${a.mag}`], ['Reload', Math.max(.08, 1 - a.load / 5.6), `${a.load.toFixed(1)} s`], ['Accuracy', 1 - Math.min(.94, a.wide / .068), `${Math.round((1 - Math.min(.94, a.wide / .068)) * 100)}%`]];
}
// How many bunnies are out, by the best gun you own (0 to 9), and which kinds
export const HERD = [13, 16, 19, 22, 25, 28, 30, 34, 38, 44];
export function draw(best, left, r = Math.random()) { const gold = .025 + best * .002, choc = .06 + best * .004, grey = .13 + best * .008, white = .24; return r < gold ? 'golden' : (r -= gold) < choc ? 'chocolate' : (r -= choc) < grey ? 'grey' : r - grey < white ? 'white' : 'brown'; }
// Bunnies in quick succession: from this many on, each one brings that many times its carrots. HOLD: seconds until it starts over
export const STREAK = [[40, 4], [18, 3], [6, 2]], HOLD = 2.6, worth = n => (STREAK.find(([k]) => n >= k) || [0, 1])[1];
