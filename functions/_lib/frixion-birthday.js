// Frixion's 1st birthday, August 22 to 31, 2027 (asked 2026-12-30: "also an event on August 22"). Server-only: the page gets
// it with a second pack on August 22 (LATE in frixion-season.js), so that nothing of it shows on August 1 with the pass.
// Two parts, both picked by the user:
//   the present    for everyone who opens Frixion on August 22 (Eastern time): a badge, a title and Orbs, never again later.
//                  The server marks it as yours that day. Whoever doesn't open it until the event ends gets it by itself
//   the first year a walk through Frixion's first 13 months with the real Update Log. Three questions at every stop. The
//                  server mixes the answers for each player and tells the right one only once it was picked; after a wrong
//                  one it takes an hour until you can answer that question again. Rewards for 4, 8 and all 13 stops
import { addLimited, addEvent } from '../../holiday-data.js';
import { BIRTHDAY_ITEMS } from './frixion-anniversary-items.js';

const DAY = 86400000;
addLimited(BIRTHDAY_ITEMS);
export { BIRTHDAY_ITEMS };
export const BIRTHDAY = {
  id: 'birthday', name: 'Frixion\'s 1st Birthday', shop: '', from: Date.UTC(2027, 7, 22, 4), endsAt: Date.UTC(2027, 8, 1, 4), seed: 'birthday', tag: 'y',
  deals: [], upgrades: false, kind: 'birthday', names: ['present', 'presents'], box: 'The First Year', hello: 'It\'s Frixion\'s 1st birthday.', greeting: 'Happy Birthday',
  page: './event-7.js?v=1', view: './event-7-view.js?v=1', css: 'event-7.css?v=1', regular: [],
};
addEvent(BIRTHDAY);

export const PRESENT = { from: BIRTHDAY.from, until: BIRTHDAY.from + DAY, items: ['lim_y_bd_oneyear', 'lim_y_ti_birthday'], orbs: 8222 };     // (the birthday itself: 8/22)
export const QUIZ_ORBS = 500, QUIZ_WAIT = 3600000;
export const WALK_REWARDS = [[4, 'lim_y_np_firstyear'], [8, 'lim_y_dc_months'], [13, 'lim_y_bn_street']];
// month, the stop's name, and its three questions: the first answer is the right one
export const STOPS = [
  ['2026-08', 'Day One', [
    ['What did you need to sign up from v1.1 on?', 'A username and a password', 'An email address', 'A phone number', 'An invite'],
    ['What came with v1.5 on August 23?', 'Orbs and Quests', 'Voice calls', 'The Casino', 'Plugins'],
    ['After how many days did v1.8 delete old messages?', '7 days', '1 day', '30 days', '365 days'],
  ]],
  ['2026-09', 'Servers and Sapphire', [
    ['Which bot came to Frixion on September 13?', 'Sapphire', 'Ruby', 'Wordle', 'Venion'],
    ['How many answers can a poll have?', 'Up to 10', 'Up to 3', 'Up to 5', 'Up to 25'],
    ['What did Quests turn into on September 30?', 'Games', 'Servers', 'Badges', 'Polls'],
  ]],
  ['2026-10', 'Overcontrol RNG', [
    ['What was Frixion\'s first app?', 'Wordle', 'Chess', 'Spotify', 'Sapphire'],
    ['Which rarity came to Grow a Garden, rarer than every other one?', 'Null', 'Mythic', 'Secret', 'Divine'],
    ['What do you roll for in Overcontrol RNG?', 'Auras', 'Pets', 'Gloves', 'Cards'],
  ]],
  ['2026-11', 'The Casino', [
    ['How many games did the Casino open with?', '17', '5', '10', '30'],
    ['How many easter eggs were hidden when the hunt began?', '50', '10', '100', '184'],
    ['How many items did the Great Shop Rush bring?', 'More than 4,000', 'About 40', 'About 400', 'Exactly 1,000'],
  ]],
  ['2026-12', 'Chess and Slapfall', [
    ['How strong can Sapphire play chess?', 'Up to 2500 Elo', 'Up to 1200 Elo', 'Up to 1800 Elo', 'Up to 4000 Elo'],
    ['What does everyone wear in Slapfall?', 'A glove', 'A cape', 'Skates', 'A jetpack'],
    ['What opened on December 29?', 'The Main Hall', 'The Casino', 'Frixion Bank', 'The Font Shop'],
  ]],
  ['2027-01', 'The Long Freeze', [
    ['What was January\'s Seasonal Pass called?', 'The Long Freeze', 'Snowed In', 'White Night', 'Deep Winter'],
    ['How many levels did it have?', '75', '50', '100', '145'],
    ['Which event ran until January 14?', 'New Years Event', 'Winter Event', 'Ball Drop', 'Ice Festival'],
  ]],
  ['2027-02', 'Lunar New Year', [
    ['What could you send in a chat for others to open?', 'Red Envelopes', 'Fortune cookies', 'Gift boxes', 'Paper lanterns'],
    ['Which 3D game came with the Lunar New Year Event?', 'Dragon Dance', 'Lantern Race', 'Lion Run', 'Kite Fight'],
    ['Which animal\'s year began on February 6?', 'The Goat', 'The Horse', 'The Dragon', 'The Monkey'],
  ]],
  ['2027-03', 'Overgrown', [
    ['What was March\'s Seasonal Pass called?', 'Overgrown', 'Deep Forest', 'Old Stone', 'The Clearing'],
    ['How many steps did the Hidden Path have?', '10', '3', '7', '25'],
    ['Which event began on March 28?', 'Easter Event', 'Spring Event', 'Garden Event', 'Kite Event'],
  ]],
  ['2027-04', 'Easter Meadow', [
    ['What counted double in the Golden Hour?', 'Seasonal Pass XP', 'Orbs from games', 'Casino wins', 'GubbyCoin'],
    ['How many hidden eggs were there to find each day?', '5', '1', '3', '24'],
    ['What did you buy with carrots in Bunny Shooter?', 'New guns', 'More time', 'Painted eggs', 'A basket'],
  ]],
  ['2027-05', 'The Heist', [
    ['Where did May\'s Seasonal Pass take place?', 'In a bank', 'In a museum', 'On a train', 'In a casino'],
    ['How often did you choose 1 of 3 items?', 'At every 10th level', 'At every level', 'At every 25th level', 'Once'],
    ['How many levels did The Heist have?', '105', '75', '115', '150'],
  ]],
  ['2027-06', 'Sandcastle', [
    ['What did every level of June\'s pass give you?', 'One dig in the sand', 'A seashell', 'A ticket', 'A bucket of water'],
    ['What grew on the beach with your level?', 'A sandcastle', 'A palm tree', 'A pirate ship', 'A lighthouse'],
    ['What filled the moat in the end?', 'Sea water', 'Orbs', 'Crabs', 'Sand'],
  ]],
  ['2027-07', 'Event Horizon', [
    ['What waited at the end of July\'s Seasonal Pass?', 'A black hole', 'The Moon', 'Mars', 'A space station'],
    ['Which planet came after Saturn on that flight?', 'Neptune', 'Mars', 'Jupiter', 'Venus'],
    ['Which items grew with your level?', 'A banner and an avatar decoration', 'A badge and a title', 'A theme and a font', 'A nameplate and a frame'],
  ]],
  ['2027-08', '1st Birthday', [
    ['When did Frixion launch?', 'August 22, 2026', 'August 1, 2026', 'September 1, 2026', 'January 1, 2026'],
    ['What does every level pay in August?', 'Tickets', 'Cake', 'Candles', 'Balloons'],
    ['How many levels does the anniversary pass have?', '135', '100', '125', '365'],
  ]],
];
const QS = STOPS.flatMap(s => s[2]);
export const QUESTIONS = QS.length;
export const isPresentDay = now => now >= PRESENT.from && now < PRESENT.until;
export const birthdayOn = now => now >= BIRTHDAY.from && now < BIRTHDAY.endsAt;
// The answers of question i in this player's own order: { text, answers, right }
export function questionFor(i, R) {
  const [text, ...a] = QS[i], order = [0, 1, 2, 3];
  for (let k = 3; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  return { text, answers: order.map(k => a[k]), right: order.indexOf(0) };
}
// What a player's document keeps (bd): on: the present is theirs, op: opened. r: questions answered right. w: { question:
// [the wrong answer, when] }
export const birthdayDoc = v => { const b = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; return { ...(b.on ? { on: 1 } : {}), ...(b.op ? { op: 1 } : {}), r: Array.isArray(b.r) ? [...new Set(b.r.filter(n => Number.isInteger(n) && n >= 0 && n < QUESTIONS))] : [], w: b.w && typeof b.w === 'object' ? b.w : {} }; };
export const stopDone = (bd, k) => [0, 1, 2].every(j => bd.r.includes(k * 3 + j));
export const stopsDone = bd => STOPS.filter((_, k) => stopDone(bd, k)).length;
export const waitFor = (bd, i, now) => { const w = bd.w[i]; return Array.isArray(w) && now < Number(w[1]) + QUIZ_WAIT ? Number(w[1]) + QUIZ_WAIT : 0; };
