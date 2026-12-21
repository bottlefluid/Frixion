// Buffs (#141, v4.85), earned through wish lists. Buying Shop items off other people's wish lists builds the Blessing of
// Giving (Orbs given); having items on yours bought for you builds Respected Status (Orbs received). The totals live in
// users.buffs = { given, got, gifts, gotGifts }, which only the server writes (021_v485.sql). script.js has the same
// tables for the Buffs window, so change both together.
export const BUFF_GIVING = [1000, 10000, 50000, 250000, 1000000];   // Orbs given for tiers I to V: 2, 4, 6, 8 and 10% off the Shop
export const BUFF_RESPECT = [5000, 50000, 250000];                  // Orbs received for tiers I to III: +10, 20 and 30% credit score
                                                                    // gains, 10, 20 and 30% less FBI heat
const num = v => Math.max(0, Number(v) || 0);
const tierOf = (list, v) => list.filter(t => num(v) >= t).length;
export const givingTier = u => tierOf(BUFF_GIVING, u && u.buffs && u.buffs.given);
export const respectTier = u => tierOf(BUFF_RESPECT, u && u.buffs && u.buffs.got);
export const shopDiscountPct = u => givingTier(u) * 2;
export const respectPct = u => respectTier(u) * 10;
// A Shop price after the Blessing of Giving, in whole Orbs.
export const discounted = (price, pct) => (pct > 0 && price > 0 ? price - Math.floor(price * pct / 100) : price);
// FBI heat someone with Respected Status picks up (it's added to a 0-100 meter, so it may have a fraction).
export const heatAfterRespect = (u, gain) => gain * (100 - respectPct(u)) / 100;
