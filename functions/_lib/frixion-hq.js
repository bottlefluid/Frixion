// September's Seasonal Pass, Frixion HQ (asked 2026-12-31: 125 levels, fighter jets attack the tower and get shot down).
// Server-only on purpose, like the months before it: nothing in here may reach the page before September 1. frixion-season.js
// is the only one that reads it. Frixion HQ is an invented city. No real place or day stands behind it, and no jet ever hits the
// tower: its shield takes the missiles, and a raid is over when the shield is down.
import { addLimited } from '../../holiday-data.js';
import { HQ_ITEMS } from './frixion-hq-items.js';
import { HQ_CSS } from './frixion-hq-css.js';

addLimited(HQ_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
// one air raid: the level it opens at, who leads it, the light (sky), the waves ([jet, how many], ...), the boss ([jet, health], ...),
// what else happens ([wave, second, radar or shield]) and what winning it gives
const raid = (level, name, sky, waves, boss, tasks, item) => ({ level, name, sky, waves, boss, tasks, item });
export const SEPTEMBER = {
  id: '2027-09', name: 'Frixion HQ', month: 'September', theme: 'hq', from: Date.UTC(2027, 8, 1, 4), until: Date.UTC(2027, 9, 1, 4),
  levels: 125, boost: 1, blurb: 'Fighter jets and the city Frixion HQ, only until September 30.', milestones: [25, 50, 75, 100, 125],
  look: { js: './season-hq.js?v=1', css: 'season-hq.css?v=1' },
  log: ['Air Raids: 13 times, fighter jets attack the tower of Frixion HQ. Shoot them down from its roof.'],
  // Its own part (frixion-season-extra.js). hp: the health of a jet in a wave. harm: what a missile takes from the shield (of 100)
  raids: {
    hp: { f35a: 100, f35b: 115, f22: 135, f117: 95, f47: 175 }, harm: 5.6,
    list: [
      raid(10, 'Grey Fox', 'day', [[['f35a', 3]], [['f35a', 4]], [['f35a', 5]]], [['f35a', 1200]], [[1, 9, 'shield']], 'lim_z_bd_lightning'),
      raid(20, 'Kestrel', 'morning', [[['f35a', 4]], [['f35b', 3]], [['f35a', 3], ['f35b', 3]]], [['f35b', 1450]], [[1, 6, 'radar']], 'lim_z_dc_hover'),
      raid(30, 'Talon', 'day', [[['f35a', 5]], [['f22', 3]], [['f35a', 4], ['f22', 2]]], [['f22', 1650]], [[0, 10, 'shield'], [2, 8, 'radar']], 'lim_z_bd_raptor'),
      raid(40, 'Black Tide', 'night', [[['f117', 3]], [['f35a', 4], ['f117', 2]], [['f117', 5]]], [['f117', 1450]], [[1, 10, 'shield']], 'lim_z_np_ghost'),
      raid(50, 'Crown', 'sunset', [[['f22', 4]], [['f35a', 5]], [['f22', 3], ['f35a', 3]]], [['f47', 2300]], [[1, 7, 'radar'], [3, 12, 'shield']], 'lim_z_bd_crown'),
      raid(60, 'Twin Kestrels', 'rain', [[['f35b', 5]], [['f35a', 5], ['f35b', 2]], [['f35b', 4], ['f35a', 2]]], [['f35b', 1200], ['f35b', 1200]], [[0, 8, 'radar'], [2, 10, 'shield']], 'lim_z_np_vtol'),
      raid(70, 'Talon and Claw', 'morning', [[['f35a', 7]], [['f22', 5]], [['f35a', 4], ['f22', 3]]], [['f22', 1400], ['f22', 1400]], [[1, 6, 'shield'], [3, 9, 'radar']], 'lim_z_dc_dogfight'),
      raid(80, 'Night Tide', 'night', [[['f117', 5]], [['f22', 4], ['f117', 3]], [['f35a', 4], ['f117', 4]]], [['f117', 1400], ['f117', 1400]], [[0, 14, 'shield'], [2, 12, 'shield']], 'lim_z_bd_seahawk'),
      raid(90, 'Crown Guard', 'day', [[['f22', 6]], [['f47', 2], ['f35a', 5]], [['f22', 5], ['f35a', 3]], [['f47', 3]]], [['f47', 3000]], [[0, 7, 'radar'], [2, 10, 'shield'], [4, 9, 'radar']], 'lim_z_bn_crown'),
      raid(100, 'Hover Line', 'rain', [[['f35a', 7]], [['f35b', 6]], [['f22', 4], ['f35b', 3]], [['f35b', 5], ['f35a', 3]]], [['f35b', 1250], ['f35b', 1250], ['f35b', 1250]], [[1, 7, 'radar'], [2, 10, 'shield'], [4, 12, 'radar']], 'lim_z_pf_tracer'),
      raid(110, 'Silver Talon', 'sunset', [[['f22', 6]], [['f47', 4]], [['f22', 5], ['f35a', 4]], [['f47', 3], ['f22', 3]]], [['f22', 3700]], [[0, 9, 'shield'], [2, 6, 'radar'], [4, 14, 'shield']], 'lim_z_pe_flares'),
      raid(120, 'Black Crown', 'night', [[['f117', 6]], [['f47', 4], ['f117', 3]], [['f22', 7]], [['f47', 3], ['f117', 4]]], [['f117', 1800], ['f47', 2600]], [[1, 8, 'shield'], [2, 7, 'radar'], [4, 15, 'shield']], 'lim_z_mk_pilot'),
      raid(125, 'The Last Wave', 'sunrise', [[['f35a', 9]], [['f35b', 5], ['f117', 4]], [['f22', 7]], [['f47', 5], ['f35a', 3]], [['f22', 4], ['f47', 3], ['f35b', 3]]], [['f35a', 1300], ['f35b', 1400], ['f22', 1600], ['f117', 1300], ['f47', 2500]], [[0, 9, 'radar'], [1, 11, 'shield'], [3, 9, 'radar'], [5, 18, 'shield']], 'lim_z_bn_lastwave'),
    ],
  },
  free: {
    5: 'lim_z_bd_tower', 13: 'lim_z_np_skyline', 19: 'lim_z_bd_radar', 25: 'lim_z_bn_skyline', 33: 'lim_z_dc_radar', 41: 'lim_z_bd_shell', 50: 'lim_z_th_sky', 57: 'lim_z_pf_steel',
    64: 'lim_z_np_radar', 70: 'lim_z_bd_shield', 75: 'lim_z_pe_searchlights', 84: 'lim_z_mk_headset', 92: 'lim_z_bd_wings', 100: 'lim_z_dc_wings', 113: 'lim_z_bn_runway', 125: 'lim_z_pe_tower',
  },
  plus: {
    0: 'lim_z_dc_contrail', 4: 'lim_z_bd_headset', 9: 'lim_z_np_contrails', 15: 'lim_z_pf_hazard', 20: 'lim_z_mk_nightvision', 25: 'lim_z_pe_flyover', 31: 'lim_z_bn_roof', 36: 'lim_z_dc_shield', 42: 'lim_z_np_runway', 46: 'lim_z_ti_gunner',
    50: 'lim_z_bn_hover', 55: 'lim_z_pf_stealth', 60: 'lim_z_bd_ace', 65: 'lim_z_dc_formation', 70: 'lim_z_bn_night', 75: 'lim_z_pe_intercept', 81: 'lim_z_np_searchlights', 86: 'lim_z_dc_tower', 90: 'lim_z_pf_sunset', 96: 'lim_z_bn_dogfight',
    100: 'lim_z_th_radar', 107: 'lim_z_np_warning', 113: 'lim_z_ti_ace', 119: 'lim_z_bd_hq', 125: 'lim_z_th_night',
  },
  end: 'lim_z_ti_defender', grow: [5, 40, 80],     // (less XP than August)
  gubbyFree: { 9: S, 16: S, 29: S, 45: M, 54: M, 67: M, 80: M, 95: M, 107: L, 119: L },
  gubbyPlus: { 2: S, 12: S, 23: S, 34: M, 44: M, 58: M, 73: M, 88: M, 104: L, 116: L },
};

export const HQ_PACK = { items: HQ_ITEMS, fx: './season-fx-11.js?v=1', css: HQ_CSS, anims: ['jetsky', 'radarroom', 'citynight'] };
