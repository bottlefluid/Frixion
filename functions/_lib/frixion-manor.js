// October's Seasonal Pass, Hollow Manor (asked 2026-12-31: a haunted house under a big moon, 105 levels, only the pass and no game).
// Server-only on purpose, like the months before it: nothing in here may reach the page before October 1. frixion-season.js is the
// only one that reads it. Every level lights one of the house's 105 windows. Its own part are the Night Items: every item of this
// pass carries a second look (night), and the page shows that one from 7 PM to 6 AM on the clock of whoever looks at it.
import { addLimited } from '../../holiday-data.js';
import { MANOR_ITEMS } from './frixion-manor-items.js';
import { MANOR_CSS } from './frixion-manor-css.js';

addLimited(MANOR_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
export const OCTOBER = {
  id: '2027-10', name: 'Hollow Manor', month: 'October', theme: 'manor', from: Date.UTC(2027, 9, 1, 4), until: Date.UTC(2027, 10, 1, 4),
  levels: 105, boost: 1, blurb: 'A haunted house with 105 windows, only until October 31.', milestones: [21, 42, 63, 84, 105],
  look: { js: './season-manor.js?v=1', css: 'season-manor.css?v=1' },
  log: ['Night Items: every item of this pass has a second look that shows after dark.'],
  free: {
    3: 'lim_k_bd_candle', 8: 'lim_k_np_fence', 13: 'lim_k_bd_pumpkin', 17: 'lim_k_dc_web', 21: 'lim_k_bn_house', 26: 'lim_k_bd_rose', 30: 'lim_k_pf_rail', 35: 'lim_k_bd_tea', 39: 'lim_k_np_books', 42: 'lim_k_th_garden',
    47: 'lim_k_bd_knocker', 51: 'lim_k_mk_glasses', 55: 'lim_k_bn_gate', 59: 'lim_k_bd_moth', 63: 'lim_k_pe_wind', 67: 'lim_k_dc_hat', 71: 'lim_k_np_rain', 76: 'lim_k_bd_spider', 80: 'lim_k_bn_library', 84: 'lim_k_pe_candles',
    88: 'lim_k_dc_patch', 93: 'lim_k_ti_guest', 98: 'lim_k_bd_window', 105: 'lim_k_bn_ball',
  },
  plus: {
    0: 'lim_k_dc_candles', 4: 'lim_k_bd_cat', 7: 'lim_k_np_hall', 10: 'lim_k_mk_ball', 14: 'lim_k_bd_key', 17: 'lim_k_bn_dinner', 21: 'lim_k_th_hall', 24: 'lim_k_bd_raven', 27: 'lim_k_pf_brass', 31: 'lim_k_dc_vane',
    34: 'lim_k_np_piano', 37: 'lim_k_bn_graves', 40: 'lim_k_ti_gardener', 42: 'lim_k_pe_door', 45: 'lim_k_dc_vines', 48: 'lim_k_np_patch', 52: 'lim_k_mk_veil', 54: 'lim_k_bn_glass', 57: 'lim_k_pf_paper', 60: 'lim_k_dc_frame',
    63: 'lim_k_mk_pumpkin', 65: 'lim_k_bd_clock', 68: 'lim_k_np_family', 70: 'lim_k_bn_corridor', 73: 'lim_k_dc_sheets', 75: 'lim_k_pf_iron', 78: 'lim_k_ti_butler', 81: 'lim_k_dc_raven', 84: 'lim_k_th_tower', 86: 'lim_k_bd_portrait',
    89: 'lim_k_bn_field', 91: 'lim_k_mk_moustache', 94: 'lim_k_dc_curtain', 96: 'lim_k_np_roof', 99: 'lim_k_bn_attic', 101: 'lim_k_pf_moon', 103: 'lim_k_dc_cat', 105: 'lim_k_pe_windows',
  },
  end: 'lim_k_ti_keeper', grow: [5, 30],     // (as much XP as May, which has as many levels)
  gubbyFree: { 5: S, 15: S, 24: S, 37: M, 49: M, 61: M, 74: M, 86: M, 96: L, 102: L },
  gubbyPlus: { 2: S, 12: S, 29: S, 44: M, 50: M, 59: M, 72: M, 83: M, 93: L, 100: L },
};

export const MANOR_PACK = { items: MANOR_ITEMS, fx: './season-fx-12.js?v=1', css: MANOR_CSS, anims: ['manorhall', 'manorhallnight', 'manorgarden', 'manorgardennight', 'manortower', 'manortowernight'] };
