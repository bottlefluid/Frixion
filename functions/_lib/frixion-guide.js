// What Sapphire and HELLDIVE know about Frixion: the guide, what is on today, and more about what a question is about (frixionMore). The
// numbers come from the rules the games themselves run on, so they are right by themselves after a change there.
import { GAMES } from './frixion-monthly.js';
import { seasonAt } from './frixion-season.js';
import { eventAt } from '../../holiday-data.js';
import { AURAS, WEATHERS, POTIONS, GEARS, isSpecial } from '../../games/ocrng/data.js';
import { GLOVES } from '../../games/slapfall/rules.js';
import { FLOORS, EVENTS, ITEMS as UE_ITEMS } from '../../games/unusual/rules.js';
import { COMPANIES, COURSES, JOBS, PLANS, BUSINESSES } from '../../jobs/rules.js';
import { SHOPS } from '../../games/hall/rules.js';
import { RECIPES, BUILDS, ROLES, BOSS, BEASTS, GOALS } from '../../games/monthly/freeze/rules.js';

// What Frixion has and where it is, for Sapphire and HELLDIVE ("Helldive doesn't know too much about frixion. you should feed it info", the
// Owner, 2027-01-01). Only what players can see today: nothing about later passes, games or events, staff tools or how something is
// protected. What changes by date comes from frixionToday(). A new feature gets its line here together with the update.
const guide = eggs => [
  'FRIXION GUIDE. On Frixion the words job, stocks, school, bank, card, shop, pass, game, server and so on mean Frixion\'s own, never the real world.',
  '- Frixion is a free chat website with games. It runs in the browser, as a computer app (FrxDesktop), as an Android app, and on iPhone through Add to Home Screen.',
  '- Where things are: the bar at the far left has Games and the servers. Home has Friends, Seasonal Pass, Shop, Bank and Jobs, with the DMs and group chats below. Settings (the gear next to your own name) has My Account, Inventory, Activity Status, Privacy, Keyboard, Quick Open, Music Settings, Subscriptions, Payment Methods, Games, Casino, Themes, App Icon, Accessibility, Notifications, Voice, Scheduled Messages, Applications, Frixion App, Update Log, Batches, Plugins, Terminal, Archive and SapphireAI.',
  '- Chat: servers with channels, voice channels, categories, roles, threads and AutoMod; DMs and group chats; friends; voice calls in DMs, groups and voice channels; replies, reactions, forwarding, pins, bookmarks, polls, GIFs, stickers, voice messages, files, screen share, scheduled messages, search in a chat, and a chat can be muted. Do Not Disturb turns notifications off. /ping and a message still notifies somebody on Do Not Disturb, once every 5 minutes. Type / in a chat for all commands. In a server /kick, /ban, /unban, /mute, /unmute and /purge work for those who may use them. Wordle is a bot you can play in a chat, and Sapphire is the moderation bot.',
  '- Orbs are Frixion\'s money. Games pay up to 20,000 Orbs a day, with a subscription more. They also come from Jobs, the Seasonal Pass, codes (Settings > Frixion App) and ' + eggs + ' hidden easter eggs. Friends can gift or lend Orbs from a profile. Never tell where an easter egg is, only give a small hint.',
  '- Shop: themes, nameplates, banners, avatar decorations and masks, profile effects and frames, badges, titles, fonts, music, pings, avatar items and bundles. Browse in the Shop lists the kinds. The bar below it switches between Original Shop, Shop Rush and Main Hall. Favorites keeps what you put a heart on, Delivery shows what is on its way, and the event tab changes with the season. Buying never puts something on by itself: press Equip, or open Customize at the top of the Shop.',
  '- Customize: the Avatar half is the F6 avatar for the 3D games (colors, avatar items, animations, emotes). The Profile half has everything you own for your profile.',
  '- Subscriptions (Settings > Subscriptions, paid every month with GubbyCoin from the Main Card): Frixion Go (50,000 Orbs a day from games, messages up to 2,000 characters), Plus (100,000 and 4,000), Pro (200,000 and 6,000), Ultra (500,000 and 8,000), Max (1,000,000 and 10,000). From Plus on also a gradient name, bigger uploads, more luck and Auto Roll in Overcontrol RNG and more Sapphire models. From Pro on also Seasonal Pass+ and double slaps in Slapfall. A plan stops by itself at its end when its switch for renewing is off in Settings > Subscriptions. Anybody can gift a month with the gift button in a DM or on a profile. There is no "Frixion Premium" any more.',
  '- Bank (Home > Bank): My Cards, Create Card, Payment Methods, GubbyCoin and Security. The Main Card holds your Orbs. Debit, credit and gift cards can be made and designed. Credit cards cost interest and only buy things. GubbyCoin is a coin whose price moves, and it is bought with Orbs in the Bank\'s GubbyCoin tab. Too many declined charges lock an account until it pays.',
  '- Jobs (Home > Jobs) has the tabs Work, Find a Job, Education, Stocks, Long-Term and Business. To get a job: Find a Job, pick one you can have, and answer 3 questions in an interview with an AI. Kitchen Helper, Cashier, Parcel Sorter and Door Guard need nothing. The other jobs, 22 in all at 12 companies, need courses or experience. A shift in Work takes 4 minutes, 3 a day. Getting under 70% right pays nothing and gives a warning, and 3 warnings get you fired. Education has 6 courses, and the High School Diploma is free. Stocks has Frixion\'s 12 companies and the index Frixion 500: prices move every 5 minutes and each trade costs 0.5%. Long-Term has plans of 30, 45 and 60 days. Business has 4 businesses you can own.',
  '- Casino (Settings > Casino): Crash, Mines, Towers, Crossing, Hi-Lo, Blackjack, Roulette, Dice, Limbo, Coinflip, Rock Paper Scissors, Upgrader, Plinko, Slots, Keno, Cases and the Mega Ticket (drawn 24 hours after you buy it). Only Orbs, never real money, 200 games a day, Provably Fair.',
  '- Small games (Games): Grow a Garden (or GAG: plant seeds, sell the harvest for Sheckles), Cookie Clicker, Liquid Dash (like Geometry Dash), Snake, Blox Merge (like 2048), X-tra Math, Typing Sprint, Aim Trainer, Daily Word (like Wordle), Block Blast, Sudoku, Connect Four, Stack Tower, Memory Match, Orb Sweeper (like Minesweeper), Orb Crush, Brick Breaker, Color Simon, Mouse Maze and Chess (against Sapphire or other players).',
  '- Overcontrol RNG or OCRNG (3D): roll for rare auras, walk around a big map, catch biomes, craft, meet the Jester. Slapfall (3D): slap players off islands in the sky. Slaps unlock gloves (8 in all: OVERKILL and SPECTATOR cost GubbyCoin, UNDERKILL needs the badge Frozen Flame), BOT MODE has bots until January 14, 2027, and a white bowl flies to the high Castle island. Unusual Events (3D): an elevator that stops at floor after floor, 25 event floors and 2 shop floors, and surviving pays bottlecaps for the items in its Shop. Main Hall (3D): a shopping hall with 15 shops, ATMs with cash Orbs, a bank with small loans and a phone.',
  '- In the 3D games: W A S D or the arrow keys walk, Space jumps, / opens the chat, P is the freecam, . opens the emote ring, and Menu has the settings and the way back to Frixion.',
  '- Plugins (Settings > Plugins): Venion keeps deleted messages on this device, Terminal, Night Light, Yearly Overviews (/overview 2026) and Clanker + (Sapphire in chats: /clanker summarize, /clanker write, and HELLDIVE, the command window).',
  '- SapphireAI (Settings > SapphireAI): Chat, and Code for working on projects in a folder on the computer or on GitHub (connect it in Settings > Applications). Effort sets how long it thinks. The permission mode says what it may change without asking. ULTRACODE splits big tasks between several agents that work at the same time. Free tokens come back at midnight Eastern time. People have to be 13 or older to use it.',
].join('\n');
// What is on right now: the month's pass, the Shop's event and the limited games that are open. Nothing that comes later
function frixionToday(now = Date.now()) {
  const last = t => new Date(t - 60000).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric' });
  const s = seasonAt(now), e = eventAt(now), games = GAMES.filter(g => now >= g.open && now < g.close);
  return [
    `Today is ${new Date(now).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} (Eastern time).`,
    s ? `The Seasonal Pass right now is "${s.name}": ${s.levels} levels, until ${last(s.until)}. XP comes from playing games and from its daily and weekly quests.` : '',
    e ? `The Shop's event right now is the ${e.name}, until ${last(e.endsAt)}.` : '',
    ...games.map(g => `The limited 3D game right now is ${g.name}, until ${last(g.close)}: ${g.text}`),
  ].filter(Boolean).join(' ');
}
export const frixionFacts = eggs => `${guide(eggs)}\n${frixionToday()}\nIf the guide doesn't say something about Frixion, say that you don't know it. Never make up buttons, pages, prices or features.`;

// ---------- more about one thing ----------
// [what a question has to say, the facts]. Nothing hidden: no easter eggs, no secret auras, biomes or potions.
const num = n => Number(n).toLocaleString('en-US'), names = (o, of) => Object.entries(o || {}).map(([k, n]) => `${n} ${of[k] || k}`).join(', ');
const AURA_NAME = Object.fromEntries(AURAS.map(a => [a.id, a.name])), COURSE = Object.fromEntries(COURSES.map(c => [c.id, c.name])), CO = Object.fromEntries(COMPANIES.map(c => [c.id, c.name]));
const TOPICS = [
  [/\b(?:auras?|ocrng|overcontrol|rng|roll(?:ing|s)?|biomes?|potions?|gears?|stella|jester|mari|luck)\b/i, () => 'OVERCONTROL RNG. Auras by rarity (with the time or biome they need): '
    + AURAS.filter(a => !isSpecial(a) && !(a.only && a.only.weather && (WEATHERS[a.only.weather] || {}).hidden)).map(a => `${a.name} 1 in ${num(a.rarity)}${a.only && (a.only.time || a.only.weather) ? ` (${[a.only.time, a.only.weather && (WEATHERS[a.only.weather] || {}).name].filter(Boolean).join(', ')})` : ''}`).join('; ')
    + '. Biomes: ' + Object.values(WEATHERS).filter(w => w.desc && !w.hidden && !w.event).map(w => `${w.name}: ${w.desc}`).join(' ')
    + ' Gear (crafted from auras): ' + GEARS.filter(g => g && !g.hidden).map(g => `${g.name}: ${g.desc || g.text || ''}${g.recipe && g.recipe.auras ? ` needs ${names(g.recipe.auras, AURA_NAME)}` : ''}`).join(' ')
    + ' Potions: ' + POTIONS.filter(x => !x.hidden).slice(0, 24).map(x => `${x.name} (${x.desc || x.text || ''})`).join('; ')],
  [/\b(?:slapfall|slap\w*|gloves?|overkill|underkill|spectator|frostbite|phantom|flex|twin)\b/i, () => 'SLAPFALL. Gloves: ' + GLOVES.map(g => `${g.name} (${g.kind === 'slaps' ? (g.cost ? `${num(g.cost)} slaps` : 'free') : g.kind === 'paid' ? 'GubbyCoin' : 'badge'}, power ${g.power === Infinity ? 'endless' : g.power}, speed ${g.speed === Infinity ? 'endless' : g.speed}): ${g.ability}. ${g.text}`).join(' ') + ' A hit is 1 slap, 2 with x2 Slaps. 1 slap can be turned into 1 Orb.'],
  [/\b(?:unusual|elevator|floors?|bottlecaps?|medkit)\b/i, () => `UNUSUAL EVENTS. Event floors: ${EVENTS.map(id => FLOORS[id].name).join(', ')}. Items: ${UE_ITEMS.map(i => `${i.name} (${num(i.price)} bottlecaps${i.kind === 'ride' ? ', shop floors only, gone when you die' : ''}): ${i.text}`).join(' ')}`],
  [/\b(?:jobs?|work|shifts?|courses?|diploma|school|education|career|hir(?:e|ed|ing)|interviews?|salary|cook|chef|cashier|dispatcher|clerk|bookkeeper|accountant|proofreader|editor|guard|tester|developer|engineer|stocks?|invest\w*|shares?|frixion 500|business(?:es)?|long-?term|bonds?|funds?)\b/i, () => 'JOBS. Pay for a good shift in Orbs, and what the job needs: '
    + JOBS.map(j => `${j.title} at ${CO[j.co]} ${num(j.pay)}${j.needs.course || j.needs.here || j.needs.shifts ? ` (${[j.needs.course && COURSE[j.needs.course], j.needs.shifts && `${j.needs.shifts} good shifts anywhere`, j.needs.here && `${j.needs.here} good shifts in the same field`].filter(Boolean).join(', ')})` : ''}`).join('; ')
    + '. Courses: ' + COURSES.map(c => `${c.name} (${c.price ? num(c.price) + ' Orbs' : 'free'}, ${c.lessons.length} lessons${c.needs ? `, after the ${COURSE[c.needs]}` : ''})`).join('; ') + '. There are 4 hours between two lessons.'
    + ' Plans: ' + PLANS.map(x => `${x.name}, ${x.days} days, ${x.fixed ? `${x.fixed}% for sure` : x.range ? `${x.range[0]}% to ${x.range[1]}%` : 'from half of it lost to 250%'}`).join('; ')
    + '. Businesses: ' + BUSINESSES.map(x => `${x.name} ${num(x.price)} Orbs, brings ${num(x.day)} a day at level 1`).join('; ') + '. Nobody can know which stock goes up.'],
  [/\b(?:garden|gag|seeds?|plants?|sheckles?|sprinklers?|pets?)\b/i, () => 'GROW A GARDEN. Seeds (price, time, what one sells for in Sheckles): Carrot 10, 8 s, 18; Strawberry 30, 14 s, 55; Blueberry 75, 22 s, 140; Tomato 200, 34 s, 380; Corn 500, 48 s, 980; Watermelon 1,500, 75 s, 3,000; Pumpkin 5,000, 110 s, 11,000; Apple 12,000, 150 s, 28,000; Pineapple 35,000, 200 s, 86,000; Grape 90,000, 270 s, 240,000; Mango 250,000, 360 s, 720,000; Dragon Fruit 700,000, 480 s, 2,200,000. Sprinklers make a plant grow faster and heavier: Basic 1,500, Advanced 8,000, Godly 40,000, Master 150,000. Pets raise what everything sells for: Snail 3%, Bunny 6%, Cat 10%, Dog 15%, Fox 25%. Staff can add more or change prices.'],
  [/\b(?:main hall|hall|mall|atms?|cash)\b/i, () => 'MAIN HALL. Shops: ' + SHOPS.map(x => `${x.name} (${x.up ? 'upper' : 'ground'} floor)`).join(', ') + '. Cash Orbs come from the ATMs. Its phone has Frixion Cash, Frixion Music and Frixion itself.'],
  [/\b(?:freeze|99n?|99 nights|nights|camp(?:fire)?|sleds?|wolves|rime|workbench|embers?|sacks?|axe)\b/i, () => { const g = GAMES.find(x => x.id === 'freeze'); if (!(Date.now() >= g.open && Date.now() < g.close)) return ''; const W = { wood: 'Wood', scrap: 'Scrap', cloth: 'Cloth', pelt: 'Pelts', coal: 'Coal', oil: 'Oil', shard: 'Frost Shards', bearpelt: 'Bear Pelts', battery: 'Batteries' };
    return 'THE LONG FREEZE. Keep the campfire burning, feed yourself, and survive 99 nights. F puts what you point at into the sack, the mouse drags things, and fuel burns when it touches the fire. Workbench: ' + RECIPES.map(r => `${r.name} (level ${r.bench}: ${names(r.cost, W)})`).join('; ') + '. Hammer: ' + BUILDS.map(x => `${x.name} (${names(x.cost, W)})`).join('; ')
      + '. Bosses: ' + Object.entries(BOSS).map(([n, id]) => `night ${n} ${BEASTS[id].name}`).join(', ') + '. Embers (1 a night, 5 more every 10th) buy roles: ' + ROLES.filter(r => r.cost).map(r => `${r.name} ${r.cost}`).join(', ') + '. Orbs for all nights together: ' + GOALS.map(x => `${x.at} nights ${num(x.orbs)}`).join(', ') + '.'; }],
];
// Whether a question in the Sapphire chat is about Frixion at all (there, "best job for me" can be about the real world)
export const aboutFrixion = text => /\b(?:frixion|ocrng|overcontrol|auras?|slapfall|overkill|underkill|unusual events|bottlecaps?|gag|grow a garden|sheckles?|main hall|long freeze|99 nights|orbs?)\b/i.test(String(text || ''));
// What a question needs besides the guide, cut to what is worth reading
export function frixionMore(text, most = 6500) {
  const out = []; let left = most;
  for (const [says, facts] of TOPICS) if (left > 400 && says.test(String(text || ''))) { const t = facts().slice(0, left); if (t) { out.push(t); left -= t.length; } }
  return out.length ? `More about it, from Frixion's own rules:\n${out.join('\n')}` : '';
}
