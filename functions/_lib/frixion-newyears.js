// New Years and January, server-only on purpose: nothing in here may reach the page before NEW_YEAR_AT (the user,
// 2026-12-21: "Do NOT release any new years content yet until the counters"). frixion-season.js is the only one that
// reads it, and it only hands anything out once the server's clock says so.
import { addLimited, NEW_YEAR_AT, EVENTS } from '../../holiday-data.js';
import { NEWYEAR_ITEMS } from './frixion-newyears-items.js';

addLimited(NEWYEAR_ITEMS);     // (on the server only: the holiday route needs their prices)
export { NEWYEAR_ITEMS };

const DAY = 86400000;
const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units (10^16 = 1 Gubby): about 16 minutes, half an hour and an hour of mining

// January's Seasonal Pass: a harsh, icy winter, 75 levels. free / plus: level -> item; gubby*: level -> units. Every
// other level is Orbs (frixion-season.js works those out).
export const JANUARY = {
  id: '2027-01', name: 'The Long Freeze', month: 'January', theme: 'ice', from: NEW_YEAR_AT, until: Date.UTC(2027, 1, 1, 5),
  levels: 75, boost: 1, blurb: 'Winter items, only available until the end of January.',
  free: {
    5: 'lim_j_bd_icecube', 10: 'lim_j_dc_iciclecrown', 17: 'lim_j_np_blackice', 25: 'lim_j_th_deepfreeze', 33: 'lim_j_np_permafrost',
    42: 'lim_j_bn_whiteout', 50: 'lim_j_pe_creep', 58: 'lim_j_bd_frozenheart', 66: 'lim_j_pf_frostbite', 75: 'lim_j_th_polarnight',
  },
  plus: {
    0: 'lim_j_dc_frostwings', 10: 'lim_j_pe_blizzard', 18: 'lim_j_bd_wolf', 25: 'lim_j_pf_shatter', 34: 'lim_j_np_shards',
    42: 'lim_j_bn_wastes', 50: 'lim_j_dc_dragon', 58: 'lim_j_mk_ice', 66: 'lim_j_bn_avalanche', 75: 'lim_j_pe_heart',
  },
  end: 'lim_j_ti_unfrozen', grow: [10, 5],
  gubbyFree: { 8: S, 21: S, 29: S, 38: M, 46: M, 54: M, 63: M, 71: L },
  gubbyPlus: { 5: S, 14: S, 22: S, 29: M, 38: M, 46: M, 54: M, 62: L, 71: L },
};

const EVENT = EVENTS.find(e => e.id === 'newyears');
// Party poppers: one free every day, up to 3 a day from Orbs earned in games, 2 a day from the Confetti Catch game, one
// from each resolution. Every 4th one you pop has a limited item in it, until you have all of them.
export const POPPERS = {
  id: 'y', kind: 'popper', earnFrom: EVENT.from, earnUntil: EVENT.endsAt, openUntil: EVENT.endsAt + 7 * DAY,
  pass: JANUARY.id,   // (only this pass's rewards count for its 'claims' resolution)
  daily: true, free: 1, games: { per: 2000, max: 3 }, round: { game: 'confetti', max: 2, tiers: [[12, 1]] },
  every: 4, itemChance: 0.08,
  items: ['lim_c_th_afterparty', 'lim_c_bn_morningafter', 'lim_c_np_glitter', 'lim_c_pf_partylights', 'lim_c_pe_streamers', 'lim_c_dc_goldcrown', 'lim_c_mk_glitter', 'lim_c_bd_luckystar'],
  table: [[30, { orbs: 300 }], [26, { orbs: 600 }], [14, { orbs: 1200 }], [6, { orbs: 2027 }], [18, { xp: 40 }], [6, { units: S }]],
  // New Year's resolutions: two weeks to do them. All of them done gives the Promise Keeper frame.
  quests: [
    { id: 'days', text: 'Open Frixion on 7 different days', need: 7, own: 'days', gives: 1, orbs: 1500 },
    { id: 'min', text: 'Play games for 3 hours', need: 180, c: 'min', gives: 1, orbs: 1500 },
    { id: 'orbs', text: 'Earn 30,000 Orbs from games', need: 30000, c: 'tot', gives: 1, orbs: 2000 },
    { id: 'chess', text: 'Finish 5 online chess games', need: 5, c: 'chess', gives: 1, orbs: 1500 },
    { id: 'gift', text: 'Gift people 3 items from the Shop', need: 3, c: 'gifts', gives: 1, orbs: 2000 },
    { id: 'shop', text: 'Get 5 new items from the Shop', need: 5, c: 'items', gives: 1, orbs: 1500 },
    { id: 'mine', text: 'Mine GubbyCoin for 20 minutes', need: 20, c: 'mined', gives: 1, orbs: 1500 },
    { id: 'pop', text: 'Pop 12 party poppers', need: 12, own: 'o', per: 6, gives: 1, orbs: 1500 },
    { id: 'pass', text: 'Claim 15 rewards from January\'s Seasonal Pass', need: 15, own: 'claims', gives: 1, orbs: 1500 },
  ],
  questXp: 100, allDone: 'lim_e_pf_promise',
  // The welcome gift, once per account: the badge only on January 1 itself.
  welcome: { orbs: 2027, gives: 2, item: 'lim_e_bd_firstday', itemUntil: NEW_YEAR_AT + DAY },
};
