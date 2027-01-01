// November's Seasonal Pass, Greedy Noob's House (asked 2026-12-31: a greedy noob and his house, 95 levels, only the pass and no game).
// Server-only on purpose, like the months before it: nothing in here may reach the page before November 1. frixion-season.js is the
// only one that reads it. Every level brings one more thing into his house. Its own part is Haggling (frixion-season-extra.js,
// haggle): at every 10th level he sells you something of his. The item is yours either way, and you talk about the Orbs with it.
import { addLimited } from '../../holiday-data.js';
import { NOOB_ITEMS } from './frixion-noob-items.js';
import { NOOB_CSS } from './frixion-noob-css.js';

addLimited(NOOB_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
// One bargain. mood: what is true about him today, for the page. first: his first offer in Orbs. top: between which two numbers the
// most he would give is rolled. patience: how often you can be over it. give: how much of the rest he goes up by each time
const deal = (level, item, mood, first, top, patience, give) => ({ level, item, mood, first, top: top.map(v => v * first), patience, give });
export const NOVEMBER = {
  id: '2027-11', name: 'Greedy Noob\'s House', month: 'November', theme: 'noob', from: Date.UTC(2027, 10, 1, 4), until: Date.UTC(2027, 11, 1, 5),
  levels: 95, boost: 1, blurb: 'A house that gets fuller with every level, only until November 30.', milestones: [19, 38, 57, 76, 95],
  look: { js: './season-noob.js?v=1', css: 'season-noob.css?v=1' },
  log: ['Haggling: at every 10th level you bargain with the noob over the Orbs that come with his item.'],
  free: {
    2: 'lim_q_bd_coin', 6: 'lim_q_np_boxes', 11: 'lim_q_bd_pizza', 15: 'lim_q_dc_boxes', 19: 'lim_q_bn_house', 24: 'lim_q_bd_duck', 28: 'lim_q_pf_card', 33: 'lim_q_np_lawn', 38: 'lim_q_th_home', 42: 'lim_q_bd_sign', 46: 'lim_q_mk_box',
    51: 'lim_q_bn_guard', 55: 'lim_q_bd_sack', 57: 'lim_q_pe_thief', 62: 'lim_q_np_couch', 66: 'lim_q_dc_grab', 71: 'lim_q_bd_gum', 76: 'lim_q_pe_rain', 81: 'lim_q_np_brick', 86: 'lim_q_ti_guard', 89: 'lim_q_bd_peek', 95: 'lim_q_bn_living',
  },
  plus: {
    0: 'lim_q_dc_hug', 3: 'lim_q_bd_pig', 5: 'lim_q_np_garage', 8: 'lim_q_bd_key', 12: 'lim_q_mk_noob', 14: 'lim_q_bd_bars', 17: 'lim_q_bn_garage', 19: 'lim_q_th_bricks', 22: 'lim_q_pf_stripes', 25: 'lim_q_dc_coins', 27: 'lim_q_bd_crown',
    31: 'lim_q_np_belt', 34: 'lim_q_bn_truck', 36: 'lim_q_bd_safe', 38: 'lim_q_pe_boxes', 41: 'lim_q_dc_chain', 44: 'lim_q_bd_noob', 47: 'lim_q_pf_bricks', 49: 'lim_q_bn_attic', 52: 'lim_q_ti_collector', 54: 'lim_q_dc_crown', 57: 'lim_q_mk_safe',
    59: 'lim_q_np_treasure', 63: 'lim_q_bn_bath', 65: 'lim_q_bd_toilet', 68: 'lim_q_dc_bars', 72: 'lim_q_pf_gold', 74: 'lim_q_bn_roof', 76: 'lim_q_th_gold', 79: 'lim_q_np_bars', 84: 'lim_q_dc_gems', 88: 'lim_q_bn_gold', 95: 'lim_q_pe_vault',
  },
  end: 'lim_q_ti_richer', grow: [5, 20],
  gubbyFree: { 4: S, 13: S, 22: S, 35: M, 44: M, 53: M, 64: M, 78: M, 84: L, 92: L },
  gubbyPlus: { 2: S, 10: S, 29: S, 39: M, 46: M, 56: M, 61: M, 70: M, 82: L, 92: L },
  haggle: [
    deal(10, 'lim_q_bd_gem', 'He is in a good mood and has a lot of time.', 200, [2, 4], 5, [.25, .4]),
    deal(20, 'lim_q_np_chain', 'He is counting coins and hardly listens.', 300, [2, 4], 4, [.3, .45]),
    deal(30, 'lim_q_dc_tag', 'He is in a hurry. He gets angry fast, but he goes up fast too.', 400, [2, 4], 3, [.45, .65]),
    deal(40, 'lim_q_mk_shades', 'He has two of these, so he may go very high.', 500, [3, 5], 4, [.25, .4]),
    deal(50, 'lim_q_bn_shop', 'He loves this one. Do not expect much.', 700, [1.5, 2.5], 5, [.25, .4]),
    deal(60, 'lim_q_pf_gems', 'Somebody just paid him. He feels rich.', 800, [2.5, 4.5], 4, [.3, .5]),
    deal(70, 'lim_q_dc_magnet', 'He is tired and wants to go to bed.', 1000, [2, 3.5], 3, [.4, .6]),
    deal(80, 'lim_q_mk_gilt', 'He checks every number twice.', 1200, [2, 3.5], 5, [.15, .3]),
    deal(90, 'lim_q_ti_haggler', 'The last one. It can be anything today.', 1500, [1.5, 4.5], 4, [.25, .45]),
  ],
};

export const NOOB_PACK = { items: NOOB_ITEMS, fx: './season-fx-13.js?v=1', css: NOOB_CSS, anims: ['noobhome', 'goldroom', 'toytown'] };
