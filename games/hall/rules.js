// The Main Hall: what page and server both need to know. No 3D and no page in here (the server imports it too).
// The shops: side -1 is on your left when you come in, up is the floor, at the place along the hall (0 at the stairs, 3 at the
// doors). cat: which of the Shop's categories it sells. mine: its own goods ([id, price]), in the Shop under Main Hall too.
export const SHOPS = [
  { id: 'bank', name: 'Frixion Bank', keeper: 'Ledger', side: -1, up: 0, at: 3 },
  { id: 'hats', name: 'Halloway Hats', keeper: 'Halloway', side: -1, up: 0, at: 2, cat: 'avatar', groups: ['hat', 'hair', 'head'], mine: [['av_hall_beret', 4000], ['av_hall_flatcap', 4500], ['av_hall_boater', 5000], ['av_hall_bowler', 6500], ['av_hall_porter', 7500], ['av_hall_tophat', 9000]] },
  { id: 'clothes', name: 'Thread & Button', keeper: 'Selvedge', side: -1, up: 0, at: 1, cat: 'avatar', groups: ['shirt', 'tshirt', 'pants', 'neck', 'waist'], mine: [['av_hall_corduroy', 4500], ['av_hall_pinstripe', 5000], ['av_hall_plaid', 5500], ['av_hall_sweater', 5500], ['av_hall_waistcoat', 6500], ['av_hall_trenchcoat', 8000], ['av_hall_tailcoat', 9000]] },
  { id: 'bags', name: 'Packwell Bags', keeper: 'Packwell', side: -1, up: 0, at: 0, cat: 'avatar', groups: ['back', 'shoulder', 'front'], mine: [['av_hall_umbrella', 6000], ['av_hall_backpack', 7000], ['av_hall_violin', 8000], ['av_hall_cape', 12000]] },
  { id: 'optics', name: 'Clearview Optics', keeper: 'Iris', side: 1, up: 0, at: 3, cat: 'avatar', groups: ['facewear', 'face'], mine: [['av_hall_polite', 3000], ['av_hall_monday', 3000], ['av_hall_wink', 3500], ['av_hall_moustache', 3500], ['av_hall_roundglasses', 4000], ['av_hall_sunglasses', 5000], ['av_hall_monocle', 6000]] },
  { id: 'titles', name: 'The Engraver', keeper: 'Burin', side: 1, up: 0, at: 2, cat: 'titles', mine: [['lim_m_tt_regular', 3000], ['lim_m_tt_windowshopper', 4000], ['lim_m_tt_bigspender', 15000], ['lim_m_tt_patron', 25000]] },
  { id: 'badges', name: 'Medal Cabinet', keeper: 'Argent', side: 1, up: 0, at: 1, cat: 'badges', mine: [['lim_m_bd_parcel', 2500], ['lim_m_bd_clock', 4000], ['lim_m_bd_fountain', 6000], ['lim_m_bd_key', 10000]] },
  { id: 'decorations', name: 'Crown & Halo', keeper: 'Tiara', side: 1, up: 0, at: 0, cat: 'decorations', also: 'masks', mine: [['lim_m_dc_chandelier', 6000], ['lim_m_dc_ironwork', 7500], ['lim_m_dc_laurel', 9000]] },
  { id: 'banners', name: 'The Banner House', keeper: 'Pennant', side: -1, up: 1, at: 3, cat: 'banners', mine: [['lim_m_bn_marble', 3500], ['lim_m_bn_awnings', 4500], ['lim_m_bn_glassroof', 7000], ['lim_m_bn_evening', 9500]] },
  { id: 'nameplates', name: 'Nameplate Works', keeper: 'Enamel', side: -1, up: 1, at: 2, cat: 'nameplates', mine: [['lim_m_np_shopfront', 3500], ['lim_m_np_brass', 5500], ['lim_m_np_tickets', 4500]] },
  { id: 'frames', name: 'Gilded Frame', keeper: 'Mitre', side: -1, up: 1, at: 1, cat: 'profile_frames' },
  { id: 'effects', name: 'Spark & Shimmer', keeper: 'Glimmer', side: -1, up: 1, at: 0, cat: 'profile_effects' },
  { id: 'themes', name: 'Paint Room', keeper: 'Umber', side: 1, up: 1, at: 3, cat: 'themes' },
  { id: 'fonts', name: 'Type Foundry', keeper: 'Serif', side: 1, up: 1, at: 2, cat: 'fonts' },
  { id: 'music', name: 'Record Room', keeper: 'Vinyl', side: 1, up: 1, at: 1, cat: 'music' },
  { id: 'pings', name: 'Bell Workshop', keeper: 'Clapper', side: 1, up: 1, at: 0, cat: 'pings' },
];
export const CAT_OF = id => (id.startsWith('av_hall_') ? 'avatar' : { tt: 'titles', bd: 'badges', dc: 'decorations', bn: 'banners', np: 'nameplates' }[id.split('_')[2]] || '');
// id -> { price, cat } of its own goods: the Shop's server sells them at these prices too
export const GOODS = Object.fromEntries(SHOPS.flatMap(s => (s.mine || []).map(([id, price]) => [id, { price, cat: CAT_OF(id), shop: s.id }])));

// ---- money ----
export const CASH_MAX = 1000000, CASH_STEPS = [100, 500, 1000, 5000, 25000];   // what one can carry, and the ATM's quick buttons
// a loan from the Bank: how much, by credit score. Same times as loans between players
export const LOAN_MIN = 1000, LOAN_MAX = 25000, LOAN_TIMES = [['1d', 'One day', 86400000], ['3d', 'Three days', 259200000], ['7d', 'One week', 604800000], ['14d', 'Two weeks', 1209600000]];
export const loanLimit = credit => Math.max(LOAN_MIN, Math.min(LOAN_MAX, Math.round((LOAN_MIN + (LOAN_MAX - LOAN_MIN) * Math.max(0, Math.min(1, (credit + 20) / 120))) / 500) * 500));
export const OFFER_MS = 60000;
// open for everyone since 2026-12-29 (false: only the Owner gets in)
export const OPEN = true;
