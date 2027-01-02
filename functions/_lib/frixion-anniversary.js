// August's Seasonal Pass, Frixion's 1st Anniversary (asked 2026-12-30: 135 levels, Prize Counter). Server-only on purpose,
// like the months before it: nothing in here may reach the page before August 1. frixion-season.js is the only one that
// reads it. The birthday event that begins on August 22 is in frixion-birthday.js.
import { addLimited } from '../../holiday-data.js';
import { ANNIVERSARY_ITEMS } from './frixion-anniversary-items.js';
import { ANNIVERSARY_CSS } from './frixion-anniversary-css.js';

addLimited(ANNIVERSARY_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
export const AUGUST = {
  id: '2027-08', name: 'Frixion\'s 1st Anniversary', month: 'August', theme: 'anniversary', from: Date.UTC(2027, 7, 1, 4), until: Date.UTC(2027, 8, 1, 4),
  levels: 135, boost: 1, blurb: 'Birthday items, only until August 31.', milestones: [27, 54, 81, 108, 135],
  look: { js: './season-anniversary.js?v=1', css: 'season-anniversary.css?v=2' },
  log: ['Prize Counter: every level pays tickets. Spend them on the prizes you want, in any order.'],
  // Its own part (frixion-season-extra.js): each level pays `per` tickets, a milestone `more` on top, and all of them together
  // are exactly what all prizes cost. spare: the Orbs for a ticket that is left when the pass is over
  counter: {
    per: 10, more: 30, spare: 50,
    prizes: [
      ['lim_y_bd_ticket', 40], ['lim_y_bd_cupcake', 45], ['lim_y_np_sprinkles', 50], ['lim_y_pf_ticket', 55], ['lim_y_dc_bunting', 60], ['lim_y_bd_one', 65], ['lim_y_ti_winner', 70], ['lim_y_np_tickets', 80],
      ['lim_y_mk_glasses', 85], ['lim_y_pf_lamps', 95], ['lim_y_dc_tickets', 100], ['lim_y_mk_dog', 110], ['lim_y_bn_counter', 125], ['lim_y_dc_lamps', 150], ['lim_y_pe_tickets', 170], ['lim_y_th_candle', 200],
    ].map(([item, cost]) => ({ item, cost })),
  },
  free: {
    6: 'lim_y_bd_candle', 14: 'lim_y_np_bunting', 20: 'lim_y_bd_slice', 27: 'lim_y_bn_bakery', 35: 'lim_y_dc_cherry', 43: 'lim_y_bd_hat', 54: 'lim_y_th_party', 62: 'lim_y_pf_icing',
    70: 'lim_y_np_lamps', 76: 'lim_y_bd_hello', 81: 'lim_y_pe_balloons', 90: 'lim_y_mk_cupcake', 99: 'lim_y_bd_cake', 108: 'lim_y_dc_candles', 121: 'lim_y_bn_dayone', 135: 'lim_y_pe_cake',
  },
  plus: {
    0: 'lim_y_dc_balloons', 5: 'lim_y_bd_balloon', 11: 'lim_y_np_icing', 17: 'lim_y_pf_stripes', 22: 'lim_y_mk_gift', 27: 'lim_y_pe_cannons', 33: 'lim_y_bn_table', 38: 'lim_y_dc_icing', 44: 'lim_y_np_candles', 49: 'lim_y_ti_baker',
    54: 'lim_y_bn_flight', 60: 'lim_y_pf_candy', 65: 'lim_y_bd_gift', 71: 'lim_y_dc_bakers', 76: 'lim_y_bn_candles', 81: 'lim_y_pe_candles', 87: 'lim_y_np_gifts', 92: 'lim_y_dc_figures', 98: 'lim_y_pf_rainbow', 103: 'lim_y_bn_rain',
    108: 'lim_y_th_berry', 115: 'lim_y_np_figures', 122: 'lim_y_dc_one', 128: 'lim_y_bn_cake', 135: 'lim_y_pe_year',
  },
  end: 'lim_y_ti_anniversary', grow: [5, 40, 80],     // (11,950 XP: a little less than July)
  gubbyFree: { 9: S, 17: S, 31: S, 47: M, 58: M, 73: M, 85: M, 101: M, 114: L, 129: L },
  gubbyPlus: { 3: S, 14: S, 24: S, 36: M, 47: M, 63: M, 79: M, 95: M, 112: L, 131: L },
};

export const ANNIVERSARY_PACK = { items: ANNIVERSARY_ITEMS, fx: './season-fx-10.js?v=1', css: ANNIVERSARY_CSS, anims: ['partypaper', 'candleglow', 'balloonsup'] };
