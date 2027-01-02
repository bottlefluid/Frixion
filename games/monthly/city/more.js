// Lost City: what fills Mara's camp and what the people of Solmira left standing at the market and the square. The models are in ../outdoor.js.
import { D } from '../decor.js';
import { CAMP as C, OLD, place } from '../outdoor.js';
const W = { solid: false, cut: .04, of: 'wood' }, S = { ...W, of: 'stone' }, WO = '#8a6138';
export { OLD, place };
export const CAMP = { ...C,
  hammock(b) { for (const s of [-1, 1]) { b.tube([[s * 5.6, 0, 0], [s * 4.7, 6.6, 0]], .24, WO, { ...W, n: 8 }); b.solid(s * 5.3, 0, 0, .6, 6, .6); b.ball(s * 5.6, -.2, 0, 1.1, .6, 1.1, '#8f8b80', { ...S, n: 8 }); } D.hammock(b, {}); },
  line(b) { D.sheets(b, { w: 11 }); for (const s of [-1, 1]) b.solid(s * 5.5, 0, 0, .5, 7, .5); },
  trunks(b) { D.trunks(b, {}); b.solid(0, 0, 0, 4.8, 3, 3); },
};
// where they go: [model, x, z, turned, half width, half depth]
export const TENTS = [['cook', 15, 331, .4, 4.6, 3.2], ['clean', -26, 344, .3, 4, 2.4], ['dig', 32, 318, .15, 6, 5], ['sieve', 22, 312, -.3, 3, 2], ['photo', 23, 324, 2.6, 1.8, 1.8], ['canoe', -18, 376, .15, 8, 2.8], ['parrot', -21, 341, .3, 1.2, 1.2], ['study', -30, 322, .6, 6.6, 5], ['logs', 30, 350, -1, 4.4, 2], ['post', -12, 318, .2, 1.4, 1.4], ['water', 30, 342, -1.2, 1.8, 2], ['hammock', -34, 352, 1.1, 6, 1.6], ['line', 44, 344, .3, 6, 1], ['trunks', 29, 332, -.9, 2.8, 1.8]];
export const MARKET = [['loom', 24, 206, -1.2, 5, 2], ['pots', -22, 200, 1.3, 5.4, 2.6], ['dyes', 24, 176, -1.5, 5, 2.6], ['cart', -20, 176, .5, 6.4, 3], ['well', 30, 140, 0, 4, 4], ['masks', -24, 150, 1.5, 4.4, 1.6], ['gifts', 26, 84, -1.4, 4.4, 2.6], ['cart', 24, 240, -2.2, 6.4, 3], ['pots', -26, 120, 1.4, 5.4, 2.6], ['loom', -24, 232, 1.3, 5, 2], ['gifts', -26, 62, 1.5, 4.4, 2.6], ['dyes', 60, 84, 3.1, 5, 2.6], ['masks', 60, 120, 3, 4.4, 1.6]];
