// February's Seasonal Pass, Lunar New Year (asked 2026-12-21: 100 levels, each a bit shorter). Server-only on purpose, like
// January's: nothing in here may reach the page before February 1. frixion-season.js is the only one that reads it.
import { addLimited } from '../../holiday-data.js';
import { LUNAR_ITEMS } from './frixion-lunar-items.js';

addLimited(LUNAR_ITEMS);     // (on the server only)

const S = 300000000, M = 600000000, L = 1200000000;     // GubbyCoin units, as in frixion-newyears.js
export const FEBRUARY = {
  id: '2027-02', name: 'Lunar New Year', month: 'February', theme: 'lunar', from: Date.UTC(2027, 1, 1, 5), until: Date.UTC(2027, 2, 1, 5),
  levels: 100, boost: 1, blurb: 'Lunar New Year items, only available until the end of February.',
  look: { js: './season-lunar.js?v=2', css: 'season-lunar.css?v=3' },
  // Its own part: a goal for everyone. All players' levels are added up, and each goal lights a lantern (frixion-season-extra.js).
  goals: { of: 'all', steps: [{ at: 50, orbs: 1500 }, { at: 120, orbs: 2500 }, { at: 250, item: 'lim_l_bd_wishlantern' }, { at: 450, orbs: 5000 }, { at: 700, units: L }, { at: 1000, orbs: 15000 }] },
  log: ['Lanterns for Everyone: the levels of all players are added up. Every goal reached together gives everyone a reward.'],
  free: {
    5: 'lim_l_bd_envelope', 10: 'lim_l_dc_paperfan', 17: 'lim_l_np_plumblossom', 25: 'lim_l_bn_lanternriver', 33: 'lim_l_bd_tangerines',
    42: 'lim_l_np_lanterns', 50: 'lim_l_th_nightmarket', 58: 'lim_l_pf_lacquer', 66: 'lim_l_bd_knot', 75: 'lim_l_pe_firecrackers',
    83: 'lim_l_bn_moongate', 91: 'lim_l_np_goldclouds', 100: 'lim_l_pe_skylanterns',
  },
  plus: {
    0: 'lim_l_dc_golddragon', 10: 'lim_l_dc_goldhorns', 18: 'lim_l_np_koi', 25: 'lim_l_dc_lion', 34: 'lim_l_pf_jade', 42: 'lim_l_bd_goat',
    50: 'lim_l_pe_blossom', 58: 'lim_l_bn_oldtown', 66: 'lim_l_mk_opera', 75: 'lim_l_th_goldenpalace', 84: 'lim_l_pf_dragonscale',
    92: 'lim_l_bn_clouddragon', 100: 'lim_l_pe_dragondance',
  },
  end: 'lim_l_ti_dragonheart', grow: [5, 20],
  gubbyFree: { 8: S, 21: S, 29: S, 38: M, 46: M, 54: M, 62: M, 71: M, 79: L, 88: L },
  gubbyPlus: { 5: S, 14: S, 22: S, 30: M, 38: M, 46: M, 54: M, 62: M, 71: M, 80: L, 88: L },
};

// What the page gets with this month's items: their drawn effects (fx) and the Night Market theme's moving background (css)
const LANTERNS = `body.shop-anim-lanterns::after, .sic-theme-preview.sic-theme-lanterns::before { content: ''; position: fixed; z-index: -1; pointer-events: none; --ln: max(230px, calc(38vmin / var(--ui-zoom, 1))); top: 0; right: -8px; bottom: calc(var(--ln) * -4); width: var(--ln); background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 340 1360'%3E%3Cdefs%3E%3CradialGradient id='b' cy='.6'%3E%3Cstop stop-color='%23fff'/%3E%3Cstop offset='.3' stop-color='%23ffd48a'/%3E%3Cstop offset='.62' stop-color='%23ff6a4a'/%3E%3Cstop offset='1' stop-color='%23ff2a34'/%3E%3C/radialGradient%3E%3CradialGradient id='g'%3E%3Cstop offset='.25' stop-color='%23ff7a3a' stop-opacity='.7'/%3E%3Cstop offset='1' stop-color='%23ff4a2a' stop-opacity='0'/%3E%3C/radialGradient%3E%3Cg id='l'%3E%3Ccircle r='46' fill='url(%23g)'/%3E%3Cpath d='M0 14V38' stroke='%23ffe08a' stroke-width='1.4'/%3E%3Cellipse rx='17' ry='14' fill='url(%23b)'/%3E%3Cpath d='M0-14V14M-4-13Q-13 0-4 13M4-13Q13 0 4 13M-7-12Q-21 0-7 12M7-12Q21 0 7 12' fill='none' stroke='%238c0f1c' opacity='.6'/%3E%3Cpath d='M-7.5-16h15v3.5h-15zm1 28.5h13V16h-13zm4 8.5h5L4 32H-4z' fill='%23ffe39a'/%3E%3Cpath d='M-7.5-16h15v1.3h-15z' fill='%23fff6d6'/%3E%3C/g%3E%3C/defs%3E%3Cuse href='%23l' transform='translate(268 76) rotate(4) scale(1.4)'/%3E%3Cuse href='%23l' transform='translate(180 42) rotate(-6) scale(.65)' opacity='.9'/%3E%3Cuse href='%23l' transform='translate(204 146) rotate(-5) scale(.95)'/%3E%3Cuse href='%23l' transform='translate(310 330) rotate(3) scale(.6)' opacity='.8'/%3E%3Cuse href='%23l' transform='translate(118 430) rotate(6) scale(.75)' opacity='.9'/%3E%3Cuse href='%23l' transform='translate(248 560) rotate(-4) scale(1.25)'/%3E%3Cuse href='%23l' transform='translate(312 670) rotate(5) scale(.8)'/%3E%3Cuse href='%23l' transform='translate(176 850) rotate(4)'/%3E%3Cuse href='%23l' transform='translate(250 1090) rotate(-4) scale(1.35)'/%3E%3Cuse href='%23l' transform='translate(138 1190) rotate(-5) scale(.6)' opacity='.85'/%3E%3Cuse href='%23l' transform='translate(304 1240) rotate(6) scale(.7)' opacity='.9'/%3E%3C/svg%3E") 0 0 / var(--ln) calc(var(--ln) * 4); animation: shopLanternRise 85s linear infinite, shopLanternSway 7s ease-in-out infinite alternate; } @keyframes shopLanternRise { from { transform: none; } to { transform: translateY(calc(var(--ln) * -4)); } } @keyframes shopLanternSway { from { translate: -7px 0; } to { translate: 7px 0; } } .sic-theme-preview.sic-theme-lanterns::before { --ln: 200px; position: absolute; z-index: 0; right: -20px; bottom: 0; animation: none; } .sic-theme-lanterns .sic-theme-overlay { position: relative; z-index: 1; } html[data-epilepsy] body.shop-anim-lanterns::after, html[data-epilepsy] .sic-theme-lanterns::before { animation: none !important; } @media (prefers-reduced-motion: reduce) { body.shop-anim-lanterns::after, .sic-theme-lanterns::before { animation: none !important; } }`;
export const LUNAR_PACK = { items: LUNAR_ITEMS, fx: './season-fx-3.js?v=1', css: LANTERNS, anims: ['lanterns'] };
