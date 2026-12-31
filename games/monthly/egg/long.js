// The Long Roll: one track after the other, each one harder, made from the day's number. The same for everybody on one day.
// Pure: no drawing. Every piece is one the robot can pass (_cloud/lab/bench/egg-long.mjs)
import { WORLDS } from './tracks.js';
const rng = s => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// [from which stage on, the piece]. Ahead of every piece the way runs straight
const P = [
  [ // meadow
    [0, 'm:walker,7 f26'], [0, 'm:hay,6 f18 m:hay,-6 f22'], [0, 'j9 f22'], [0, 'k:mud f30 k:dirt f10'], [0, 'm:rock,3.5 m:rock,-3.5 f20 m:rock,0 f20'], [1, 'm:walker,6 f18 m:walker,6,,0.5 f24'], [1, 'j11 f14 j11 f20'], [1, 'm:cross,2.6,5,2.6 f26'], [2, 'm:trunk,24,4,7 j24 f20'], [2, 'm:arms,2,5,6 f28'], [3, 'm:boulder,90,5,2.8 f90'],
  ],
  [ // canal
    [0, 'm:mill,7 f28'], [0, 'm:gate,6 f26'], [0, 'm:walker,6 f26'], [1, 'm:gust,11,36,4 f42'], [1, 'm:mill,5.6 f26 m:mill,-5.6 f26'], [2, 'm:draw,20,10 j20 f20'], [2, 'm:gate,5 f18 m:gate,5 f24'], [3, 'm:gust,14,40,4 f20 j9 f26'],
  ],
  [ // burrow
    [0, 'k:tube f50 k:earth f12'], [0, 'm:walker,7 f26'], [0, 'm:rock,3.4 f14 m:rock,-3.4 f20'], [1, 'm:pad,34,26 f8 j14 f26'], [1, 'm:crush,3.4,0,4.6 f26'], [2, 'm:trunk,24,4,6.4 j24 f20'], [2, 'm:boulder,90,5,2.8 f90'], [3, 'm:crush,3.4,-3,4 f18 m:crush,3.4,3,4,9,0.5 f26'],
  ],
  [ // table
    [0, 'm:post,3.4 f18 m:post,-3.4 f22'], [0, 'm:walker,6 f26'], [0, 'k:cloth f40 k:board f12'], [1, 'k:ruler w9 f40 k:board w12 f14'], [1, 'm:pad,34,26 f8 j14 f26'], [1, 'm:cross,3,5,2 f28'], [2, 'k:butter f36 k:board f26'], [2, 'm:hot,14,5 f36'], [3, 'm:crush,3.6,0,4.4 f28'], [3, 'm:hot,14,4.6 f20 m:hot,14,4.6,0.5 f34'],
  ],
  [ // clouds
    [0, 'k:rainbow w11 f60,-12 k:cloud w14 f16'], [0, 'm:walker,7 f26'], [0, 'j10 f24'], [1, 'm:gust,12,36,4.6 f44'], [1, 'm:fade,4,9,6 j41 f26'], [1, 'm:bell,3.4 f28'], [2, 'm:disc,12,8,3 j24 f24'], [2, 'm:pad,34,26 f8 j14 f26'], [3, 'm:drops,5,6 j33.6 f26'], [3, 'm:arms,2,5,5 f30'],
  ],
];
const BEND = [[60, 36], [70, 34], [80, 34], [90, 32], [50, 40]];
export const STAGE = ['Down the Lane', 'By the Water', 'Underground', 'Up the Table Leg', 'Into the Blue'];
// stage n (0, 1, 2, ...) of a day
export function stage(day, n) {
  const r = rng(day * 97 + n * 13 + 5), start = Math.floor(rng(day * 31 + 7)() * 2), w = (n + start) % 5, lap = Math.floor(n / 5), pool = P[w].filter(q => q[0] <= n + 1), many = Math.min(9, 5 + Math.floor(n / 2)), out = ['f46']; let h = 0, last = -1;
  for (let i = 0; i < many; i++) {
    let k = Math.floor(r() * pool.length); if (k === last) k = (k + 1) % pool.length; last = k; out.push('f' + (22 + Math.floor(r() * 3) * 6), pool[k][1]);
    // the way never points back, so it never crosses itself
    const [a, q] = BEND[Math.floor(r() * BEND.length)], s = h > 40 ? -1 : h < -40 ? 1 : r() < 0.5 ? 1 : -1, t = Math.min(a, 84 - s * h), dy = w === 2 || r() < 0.45 ? 0 : r() < 0.6 ? -5 : 4; if (t > 20) { out.push(`${s > 0 ? 'l' : 'r'}${t},${q - Math.min(6, lap * 2)}${dy ? ',' + dy : ''}`); h += s * t; }
  }
  out.push('f56'); return { w, name: STAGE[w], dye: '#f2c23a', seed: day * 7 + n * 3 + 1, way: out.join(' '), long: 1, W: WORLDS[w] };
}
