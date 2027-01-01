// December's Seasonal Pass, Snow Globe (picked 2026-12-31: a Christmas village in a snow globe that builds itself, 145 levels, only
// the pass and no game). Server-only on purpose, like the months before it: nothing in here may reach the page before December 1.
// frixion-season.js is the only one that reads it. Every level adds one more piece to the village. Its own part is Your Globe
// (frixion-season-extra.js, globeFrom): everybody fills a globe of their own with what the levels bring. It stays for good, other
// people see it on the profile and can shake it.
import { addLimited } from '../../holiday-data.js';
import { GLOBE_ITEMS } from './frixion-globe-items.js';
import { GLOBE_CSS } from './frixion-globe-css.js';

addLimited(GLOBE_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
// What Your Globe gets, and at which level: t a miniature on the ground, s one that hangs in the sky, k a sky, b a stand, w a snow.
// The drawings stand under the same names in season-art-14.js. Every 12th level brings the miniature of a month of 2027
const open = list => list.trim().split(/\s+/).map(x => { const [lv, kind, key] = x.split(':'); return [Number(lv), kind, key]; });
export const DECEMBER27 = {
  id: '2027-12', name: 'Snow Globe', month: 'December', theme: 'globe', from: Date.UTC(2027, 11, 1, 5), until: Date.UTC(2028, 0, 1, 5),
  levels: 145, boost: 1, blurb: 'A village in a snow globe that gets one more piece with every level, only until December 31.', milestones: [29, 58, 87, 116, 145],
  look: { js: './season-globe.js?v=1', css: 'season-globe.css?v=1' },
  log: ['Your Globe: fill a snow globe of your own with what the levels bring. It stays on your profile, and others can shake it.'],
  free: {
    2: 'lim_u_bd_flake', 7: 'lim_u_np_wood', 13: 'lim_u_bd_ball', 17: 'lim_u_dc_drift', 23: 'lim_u_bd_mug', 29: 'lim_u_bn_village', 35: 'lim_u_pf_cane', 41: 'lim_u_np_lights', 46: 'lim_u_bd_man', 52: 'lim_u_mk_man', 58: 'lim_u_th_village',
    65: 'lim_u_bn_fire', 71: 'lim_u_bd_cane', 77: 'lim_u_dc_hat', 82: 'lim_u_np_gifts', 87: 'lim_u_pe_snow', 94: 'lim_u_bd_bell', 100: 'lim_u_bn_rink', 106: 'lim_u_ti_baker', 110: 'lim_u_bd_tree', 116: 'lim_u_pe_town', 122: 'lim_u_np_sleigh', 128: 'lim_u_dc_town', 134: 'lim_u_bd_star', 139: 'lim_u_mk_santa', 145: 'lim_u_bn_globe',
  },
  plus: {
    0: 'lim_u_dc_glass', 4: 'lim_u_bd_globe', 8: 'lim_u_np_village', 12: 'lim_u_bd_lamp', 16: 'lim_u_bn_window', 21: 'lim_u_pf_brass', 25: 'lim_u_bd_nut', 29: 'lim_u_th_frost', 34: 'lim_u_dc_lights', 39: 'lim_u_np_frost', 44: 'lim_u_bd_penguin', 49: 'lim_u_bn_square', 54: 'lim_u_mk_frost', 58: 'lim_u_pe_train',
    63: 'lim_u_pf_ice', 69: 'lim_u_bd_deer', 74: 'lim_u_dc_wreath', 79: 'lim_u_bn_train', 84: 'lim_u_ti_keeper', 87: 'lim_u_pe_frost', 92: 'lim_u_np_rink', 97: 'lim_u_dc_friend', 101: 'lim_u_bd_clock', 105: 'lim_u_bn_aurora', 109: 'lim_u_pf_fir', 113: 'lim_u_dc_candles', 116: 'lim_u_th_hearth', 120: 'lim_u_mk_nut', 124: 'lim_u_np_rails',
    127: 'lim_u_ti_builder', 130: 'lim_u_bd_train', 133: 'lim_u_bn_sleigh', 137: 'lim_u_dc_tracks', 141: 'lim_u_pf_lights', 143: 'lim_u_dc_sleigh', 145: 'lim_u_bn_shelf',
  },
  end: 'lim_u_ti_glass', grow: [5, 60, 80],     // (as many XP as July's 145 levels)
  gubbyFree: { 5: S, 15: S, 26: S, 38: M, 49: M, 62: M, 74: M, 90: M, 113: L, 131: L, 142: L },
  gubbyPlus: { 2: S, 14: S, 27: S, 42: M, 52: M, 66: M, 76: M, 90: M, 99: L, 118: L, 139: L },
  globe: {
    most: 16, same: 3, file: './season-globe-view.js?v=1',
    open: open(`0:t:spruce 0:t:snowman 0:t:cabin 0:k:night 0:b:oak 0:w:snow 3:t:bench 6:t:lamp 9:k:dusk 12:t:camp 15:t:gifts 18:b:brass 21:t:fence 24:s:lantern 27:t:sled 30:t:fox 33:w:gold 36:t:ruin 39:t:mail 42:t:canes 45:k:day 48:t:bunny
      51:t:penguin 54:s:moon 57:b:stone 60:t:vault 63:t:well 66:t:pond 69:w:stars 72:t:sand 75:t:stall 78:t:deer 81:k:aurora 84:s:hole 87:t:igloo 90:t:bear 93:b:candy 96:t:cake 99:t:bridge 102:s:balloon 105:k:storm 108:t:tower
      111:t:mill 114:t:nut 117:w:party 120:t:manor 123:t:clock 126:t:train 129:b:ice 132:t:noob 135:s:sleigh 138:t:xmas 141:k:space 144:t:globe 145:b:gold`),
  },
};

export const GLOBE_PACK = { items: GLOBE_ITEMS, fx: './season-fx-14.js?v=1', css: GLOBE_CSS, anims: ['globetown', 'hearth', 'iceflowers'] };
