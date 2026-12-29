// The server's routes (functions/api: admin, push, discord) with their database on the local Supabase stand-in, through
// functions/_lib/firestore-on-supabase.js. Needs the local setup running (supabase/PLAN.md, "Testing on this PC": the
// Firebase emulators and supabase/local/serve.mjs); starts from fresh data (seed.mjs).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import crypto from 'node:crypto';
import { section, check, summary } from './harness.mjs';
import { OWNER, CHANNEL } from '../local/fake-discord.mjs';
import { pinHit } from '../../functions/_lib/frixion-hack.js';

const API = 'http://127.0.0.1:8788/api', SB = 'http://127.0.0.1:54321', SECRET = 'local-secret-key', AUTH = 'http://127.0.0.1:9099', DC = 'http://127.0.0.1:8789';
const seeded = spawnSync(process.execPath, [fileURLToPath(new URL('../local/seed.mjs', import.meta.url))], { encoding: 'utf8' });
if (seeded.status !== 0) { console.error('seed.mjs failed (is serve.mjs running?):', seeded.stderr || seeded.stdout); process.exit(1); }
const uids = JSON.parse(seeded.stdout.trim().split('\n').pop());

const hexEmail = name => [...Buffer.from(name, 'utf8')].map(b => b.toString(16).padStart(2, '0')).join('') + '@u.frixionbeta.pages.dev';
async function tokenOf(name) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: hexEmail(name), password: 'frixion:pass1', returnSecureToken: true }) });
  return (await r.json()).idToken;
}
async function call(fn, route, body, method = 'POST') {
  const r = await fetch(`${API}/${fn}/${route}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...(Array.isArray(j) ? { list: j } : j) };
}
async function rpc(name, args) {
  const r = await fetch(`${SB}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: 'Bearer ' + SECRET }, body: JSON.stringify(args) });
  const j = await r.json();
  if (!r.ok) throw new Error(name + ': ' + JSON.stringify(j));
  return j;
}
const doc = async path => { const g = await rpc('fx_get', { path }); return g.exists ? g.data : null; };
const put = (path, data) => rpc('fx_commit', { writes: [{ path, set: data }] });
const now = () => ({ $t: Date.now() });

// ---------------- functions/api/admin ----------------
section('Owner tools and the economy (functions/api/admin)');
const tester = await tokenOf('Tester'), sumi = await tokenOf('Sumi');
const setupMainPay = async tok => {
  const s = await call('admin', 'bank', { token: tok, action: 'summary' });
  const main = s.cards && s.cards.find(c => c.isMain);
  if (main) await call('admin', 'bank', { token: tok, action: 'set_default_method', cardId: main.id });
  return main;
};
await Promise.all([setupMainPay(tester), setupMainPay(sumi)]);
// #128: Shop buys come by delivery now (in 5:00). The buys below look for what they bought straight away, so these
// accounts have Instant Orders (buying by delivery is tested in t-wire128.mjs).
await rpc('fx_commit', { writes: ['Tester', 'Sumi', 'Air', 'Nova'].map(n => ({ path: 'users/' + n, updatePaths: [[['delivery'], { upgrades: { instant: true } }]] })) });
let x = await call('admin', 'info', null, 'GET');
check('info: ready', x.ready === true && x.auth === 'ready', x);
x = await call('admin', 'ip', null, 'GET');
check('ip: this address isn\'t banned', x.status === 200 && x.banned === false, x);
const device = 'dev_' + 'a1'.repeat(16);
x = await call('admin', 'seen', { token: tester, device });
const ip = x.id && await doc('ips/' + x.id);
check('seen: the address entry lists the account and the device (append transforms)', !!ip && ip.accounts.includes('Tester') && ip.devices.includes(device) && !!ip.lastSeen, { x, ip });
x = await call('admin', 'claims', { token: tester });
check('claims: role, name and rank from the profile', x.ok && x.claims.role === 'authenticated' && x.claims.n === 'Tester' && x.claims.r === 3, x);

x = await call('admin', 'earn', { token: sumi, n: 100 });
check('earn: 100 Orbs (a new day record, increment result read back)', x.added === 100 && x.orbs === 150, x);
x = await call('admin', 'earn', { token: sumi, n: 50 });
check('earn again: 50 more (the day record\'s version checked)', x.added === 50 && x.orbs === 200, x);
const day = await doc('orbDays/Sumi');
check('earn: the day record counts 150', !!day && day.got === 150 && typeof day.at === 'object', day);

x = await call('admin', 'code', { token: sumi, code: 'welcome' });
check('code: WELCOME pays 10', x.ok && x.orbs === 210, x);
x = await call('admin', 'code', { token: sumi, code: 'WELCOME' });
check('code: not twice by the same account', x.status === 409, x);
const code = await doc('redeemCodes/WELCOME');
check('code: its use is recorded (field mask, version checked)', code.uses === 1 && code.usedBy.includes('Sumi') && code.redeemedBy === 'Sumi', code);

x = await call('admin', 'egg', { token: sumi, egg: 'frixion' });
const eggOrbs = x.orbs;
check('egg: found and paid once', x.ok && eggOrbs > 0 && x.balance === 210 + eggOrbs, x);
x = await call('admin', 'egg', { token: sumi, egg: 'frixion' });
check('egg: the second time pays nothing', x.already === true, x);

await put('shopPrices/builtin', { p: { themes: { midnight_test: 100 } } });
x = await call('admin', 'buy', { token: sumi, cat: 'themes', id: 'midnight_test' });
check('buy: paid', x.ok && x.price === 100 && x.fee === 1 && x.totalCharged === 101 && x.orbs === 210 + eggOrbs - 101, x);
let sumiP = await doc('users/Sumi');
check('buy: owned and Orbs taken in one write without auto-equipping', sumiP.ownedThemes.includes('midnight_test') && sumiP.equippedTheme !== 'midnight_test' && sumiP.orbs === x.orbs, sumiP);
x = await call('admin', 'buy', { token: sumi, cat: 'themes', id: 'midnight_test' });
check('buy: not twice', x.status === 409, x);

const before = sumiP.orbs;
x = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 10, side: 'h' });
sumiP = await doc('users/Sumi');
check('casino coinflip: settled by the server', x.status === 200 && (x.result === 'h' || x.result === 't'), x);
check('casino: the balance is the bet taken and the win paid', sumiP.orbs === before - 10 + (Number(x.payout) || 0), { before, after: sumiP.orbs, x });

x = await call('admin', 'one-time-password', { token: tester, username: 'Air' });
const otp = x.password;
check('one-time password: made by the Owner', typeof otp === 'string' && otp.length === 10, x);
x = await call('admin', 'one-time-password', { token: sumi, username: 'Air' });
check('one-time password: nobody else may make one', x.status === 403, x);
let y = await call('admin', 'redeem', { username: 'Air', code: otp });
check('one-time password: logs in (a custom token)', typeof y.token === 'string', y);
const signed = y.token && await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: y.token, returnSecureToken: true }) })).json();
check('one-time password: the token signs in as Air', !!signed && !!signed.idToken && JSON.parse(Buffer.from(signed.idToken.split('.')[1], 'base64url')).user_id === uids.Air, signed);
y = await call('admin', 'redeem', { username: 'Air', code: otp });
check('one-time password: only once (deleted with an exists check)', y.status === 403, y);

x = await call('admin', 'loan', { token: sumi, action: 'ask', to: 'Tester', amount: 100, time: '1d', note: 'test loan' });
const loanId = x.id || (x.loan && x.loan.id);
check('loan: asked', x.status === 200 && !!loanId, x);
x = await call('admin', 'loan', { token: tester, action: 'answer', id: loanId, yes: true });
let loan = loanId && await doc('loans/' + loanId);
check('loan: answered yes (the loan and the lender in one write)', x.status === 200 && !!loan && loan.status === 'active', { x, loan });
x = await call('admin', 'loan', { token: sumi, action: 'check', with: 'Tester' });
check('loan: check finds it (a query on two fields)', x.status === 200 && JSON.stringify(x).includes(loanId), x);
x = await call('admin', 'loan', { token: sumi, action: 'pay', id: loanId, amount: 40 });
loan = await doc('loans/' + loanId);
check('loan: part paid back', x.status === 200 && loan.paid === 40, { x, loan });

section('v4.66 on the server');
let air = await doc('users/Air');
check('52: the one-time password used on Air is in Air\'s securityLog, with who made it',
  Array.isArray(air.securityLog) && air.securityLog.length === 1 && air.securityLog[0].by === 'Tester' && air.securityLog[0].at > 0, air.securityLog);
// 45: Sumi and Tester were both seen on this network (127.0.0.1), so paying the rest back moves no credit
await call('admin', 'seen', { token: sumi, device: 'dev_' + 'b2'.repeat(16) });
const credit0 = (await doc('users/Sumi')).credit || 0;
x = await call('admin', 'loan', { token: sumi, action: 'pay', id: loanId });
check('45: a loan between accounts on the same network, paid back in full on time: no credit', x.status === 200 && x.done === true && x.credit === 0 && ((await doc('users/Sumi')).credit || 0) === credit0, x);
// two accounts never seen together: the first loan paid back counts in full, the second between them half
const nova = await tokenOf('Nova');
await rpc('fx_commit', { writes: [{ path: 'users/Nova', updatePaths: [[['orbs'], 5000]] }] });
const airTok = await tokenOf('Air'), credits = [];
await Promise.all([setupMainPay(nova), setupMainPay(airTok)]);
for (let i = 0; i < 2; i++) {
  x = await call('admin', 'loan', { token: airTok, action: 'ask', to: 'Nova', amount: 1000, time: '1d' });
  const id = x.loan && x.loan.id;
  await call('admin', 'loan', { token: nova, action: 'answer', id, yes: true });
  x = await call('admin', 'loan', { token: airTok, action: 'pay', id });
  credits.push(x.credit);
}
check('45: Air and Nova (not linked): the first loan paid back gives 20 credit, the second between them 10', credits[0] === 20 && credits[1] === 10, credits);
// 51: Orbs past what a number can hold (written as 1e309, read back as Infinity) count as infinite on the server
const big = await fetch(`${SB}/rest/v1/rpc/fx_commit`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: 'Bearer ' + SECRET },
  body: '{"writes":[{"path":"users/Nova","updatePaths":[[["orbs"],1e309]]}]}' });
check('51: Nova\'s Orbs set past the largest number', big.ok && (await doc('users/Nova')).orbs === Infinity, await big.text());
x = await call('admin', 'casino', { token: nova, game: 'coinflip', bet: 100, side: 'h' });
check('51: the infinity sign can bet (it said "not enough Orbs" after the move)', x.status === 200 && (x.result === 'h' || x.result === 't'), x);
check('...and stays infinite, win or lose', (await doc('users/Nova')).orbs === Infinity, await doc('users/Nova'));
const EGG_TOTAL = 172;   // every egg the server knows (the Shop bar's colormatch and the fork's silverware; the buffs' handful, downtozero; the emoji picker's fullhouse; /jail's selfjail; Freecam's selfie; chat search's haystack, backtopresent; Saved Messages' memorylane, dejavu; Block Blast's boardwipe, indecisive; v4.95 humancannon, ownthrone; v4.94 openshut, coldfeet, dinnerbell; v4.93 oldnews, fresheyes; v4.92 ringring, micflick, plusone; v4.91 highfive, goldencoco; 124 in v4.84; v4.85 added toprow, haggler, dj, newface, heartfelt, wishgranted, holyhell, checkmatesapphire, grandmaster; v4.86 allin; v4.88 tabhopper, bigdreams, makeover; #128 tipdriver, factorydonor, scammed, jailshop, jailbuy, jailall; December hohoho, resizer; v4.89 manytitles, emptypockets)
// (the Owner's Obtain: without what the server looks at first, and without the pace; those are tested in t-eggs.mjs)
const testerWas = await doc('users/Tester');
x = await call('admin', 'egg', { token: tester, ownerGrant: true, egg: 'equilibrium' });
check(`the new eggs are known to the server (${EGG_TOTAL} in all)`, x.ok && x.total === EGG_TOTAL, x);
x = await call('admin', 'egg', { token: tester, ownerGrant: true, egg: 'matchingset' });
check('v4.71: Matching Set (a nameplate and a theme with the same name) is one of them', x.ok && x.total === EGG_TOTAL, x);
const bhEggs = await Promise.all(['hawking', 'spaghetti', 'lostinspace'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.72: Hawking Radiation, Spaghettified and Lost in Space pay their tiers (100, 250, 500)', bhEggs.every(r => r.ok && r.total === EGG_TOTAL) && bhEggs.map(r => r.orbs).join() === '100,250,500', bhEggs);
const botEggs = await Promise.all(['autopilot', 'beepboop', 'arcadepro'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.73: Autopilot, Beep Boop and Arcade Regular pay their tiers (100, 100, 250)', botEggs.every(r => r.ok && r.total === EGG_TOTAL) && botEggs.map(r => r.orbs).join() === '100,100,250', botEggs);
const oldSimon = await call('admin', 'egg', { token: tester, ownerGrant: true, egg: 'simon15' });
const newSimon = await call('admin', 'egg', { token: tester, ownerGrant: true, egg: 'simon67' });
check('v4.74: old simon15 is retired (404, forcing re-earn without SQL) and simon67 pays 1000', oldSimon.status === 404 && newSimon.ok && newSimon.orbs === 1000 && newSimon.total === EGG_TOTAL, { oldSimon, newSimon });
const v474Eggs = await Promise.all(['liquiddash', 'pocketmaze', 'gdwave'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.74: Demon Slayer, Thumb Runner and Nine Circles pay their tiers (500, 100, 100)', v474Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v474Eggs.map(r => r.orbs).join() === '500,100,100', v474Eggs);
const v475Eggs = await Promise.all(['watchparty', 'screensaver', 'golive'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.75: Front Row, Screen Saver and Going Live pay their tiers (100, 100, 100)', v475Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v475Eggs.map(r => r.orbs).join() === '100,100,100', v475Eggs);
const v476Eggs = await Promise.all(['supernovae', 'coownerbot', 'cosmicwardrobe'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.76: Starburst, Double Shift and Cosmic Drip pay their tiers (100, 100, 250)', v476Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v476Eggs.map(r => r.orbs).join() === '100,100,250', v476Eggs);
const v477Eggs = await Promise.all(['centurion', 'savedforlater', 'passiton'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.77: Century Club (#100), Saved for Later and Pass It On pay their tiers (500, 100, 100)', v477Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v477Eggs.map(r => r.orbs).join() === '500,100,100', v477Eggs);
const v478Eggs = await Promise.all(['shoprush', 'cleandms', 'prismframe'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.78: The Great Shop Rush, Clean Slate and Prism Border pay their tiers (100, 100, 250)', v478Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v478Eggs.map(r => r.orbs).join() === '100,100,250', v478Eggs);
const v479Eggs = await Promise.all(['lightspeed', 'timetravel', 'customping'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.79: Lightspeed, Time Traveler and My Own Ringtone pay their tiers (100, 100, 100)', v479Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v479Eggs.map(r => r.orbs).join() === '100,100,100', v479Eggs);
const v480Eggs = await Promise.all(['plastic', 'giftcard', 'bankrupt'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.80: Fresh Plastic, Thought That Counts and Insufficient Funds pay their tiers (100, 100, 250)', v480Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v480Eggs.map(r => r.orbs).join() === '100,100,250', v480Eggs);
const v481Eggs = await Promise.all(['sapphirehi', 'sapphirelore', 'sapphirechats'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.81: Hello Sapphire, Silicon Soul and Deep Thinker pay their tiers (100, 250, 250)', v481Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v481Eggs.map(r => r.orbs).join() === '100,250,250', v481Eggs);
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['orbs'], testerWas.orbs]] }] });

// v4.78: Great Shop Rush (4,200 deterministic items) server pricing + buy & buyAll
x = await call('admin', 'buy', { token: nova, cat: 'themes', id: 'gsr_th_0001' });
check('v4.78: buy Great Shop Rush theme gsr_th_0001 directly without shopPrices/builtin bloat', x.ok && Number.isInteger(x.price) && x.price > 0, x);
x = await call('admin', 'buyall', { token: nova, cat: 'profile_frames', ids: ['gsr_pf_0001', 'gsr_pf_0002', 'gsr_pf_0003'] });
check('v4.78: buyAll works on Great Shop Rush gradient profile frames', x.ok && Array.isArray(x.bought) && x.bought.length === 3 && x.total > 0, x);
x = await call('admin', 'buy', { token: nova, cat: 'themes', id: 'gsr_th_9999' });
check('v4.78: out-of-range GSR id is rejected (404)', x.status === 404, x);
await put('shopPrices/builtin', { p: { themes: { midnight_test: 100, gsr_th_0002: 77 } } });
x = await call('admin', 'buy', { token: nova, cat: 'themes', id: 'gsr_th_0002' });
check('v4.78: staff price override in shopPrices/builtin still overrides GSR default price', x.ok && x.price === 77, x);
// Buy Entire Shop (/api/admin/buyshop): buys every unowned item across ALL categories (built-in, GSR, and staff-made) in one commit
await put('shopBanners/custom_ban_1', { name: 'Staff Banner', desc: 'Test', price: 250, colors: ['#ff0000', '#0000ff'], angle: 90 });
x = await call('admin', 'buyshop', { token: sumi });
check('buyshop: refuses when caller cannot afford the entire Shop (402)', x.status === 402, x);
x = await call('admin', 'buyshop', { token: nova });
const novaAll = await doc('users/Nova');
check('buyshop: Nova (infinite Orbs) buys every remaining Shop item across all categories in one commit',
  x.ok && x.count >= 4045 && x.total > 0 && novaAll.ownedThemes.length >= 1000 && novaAll.ownedBanners.includes('custom_ban_1')
  && novaAll.ownedNameplates.length >= 850 && novaAll.ownedProfileFrames.length >= 800 && novaAll.ownedDecorations.length >= 350
  && novaAll.ownedProfileEffects.length >= 250 && !(novaAll.ownedBadges || []).includes('gsr_bd_0001'),
  { ok: x.ok, count: x.count, total: x.total, th: novaAll.ownedThemes.length, bn: novaAll.ownedBanners.length });
x = await call('admin', 'buy', { token: nova, cat: 'badges', id: 'gsr_bd_0001' });
check('April Fools badges (gsr_bd_*) stay off until re-enabled (404)', x.status === 404, x);
x = await call('admin', 'buyshop', { token: nova });
check('buyshop: calling again once everything is owned returns 409', x.status === 409, x);

// v4.85 (#129, #141): fonts in the Shop, buying off someone's wish list, and the buffs that builds
await put('shopPrices/builtin', { p: { themes: { midnight_test: 100, gsr_th_0002: 77 }, fonts: { lobster: 10000, nunito: 2500 } } });
await rpc('fx_commit', { writes: [{ path: 'users/Nova', update: { ownedFonts: [] } }] });
x = await call('admin', 'buy', { token: nova, cat: 'fonts', id: 'nunito' });
check('v4.85: a font is bought like any Shop item', x.ok && x.price === 2500 && (await doc('users/Nova')).ownedFonts.includes('nunito'), x);
x = await call('admin', 'buy', { token: nova, cat: 'fonts', id: 'not_a_font' });
check('v4.85: a font that isn\'t in the list can\'t be bought (404)', x.status === 404, x);
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', update: { favorites: ['fonts:lobster', 'themes:midnight_test'] } }] });
x = await call('admin', 'giftshop', { token: nova, to: 'Sumi', cat: 'fonts', id: 'lobster' });
let sumiG = await doc('users/Sumi'), novaW = await doc('users/Nova');
check('v4.85 giftshop: Nova buys Lobster off Sumi\'s wish list for her', x.ok && x.price === 10000 && (sumiG.ownedFonts || []).includes('lobster') && sumiG.shopGiftIn && sumiG.shopGiftIn.from === 'Nova' && sumiG.shopGiftIn.id === 'lobster', { x, owned: sumiG.ownedFonts, note: sumiG.shopGiftIn });
check('v4.85 giftshop: the buyer\'s buffs.given and the receiver\'s buffs.got go up by the full price', novaW.buffs && novaW.buffs.given === 10000 && novaW.buffs.gifts === 1 && sumiG.buffs && sumiG.buffs.got === 10000 && sumiG.buffs.gotGifts === 1, { nova: novaW.buffs, sumi: sumiG.buffs });
x = await call('admin', 'giftshop', { token: nova, to: 'Sumi', cat: 'fonts', id: 'lobster' });
check('v4.85 giftshop: not once they have it (409)', x.status === 409, x);
x = await call('admin', 'giftshop', { token: nova, to: 'Sumi', cat: 'fonts', id: 'nunito' });
check('v4.85 giftshop: only things on their wish list (409)', x.status === 409, x);
x = await call('admin', 'giftshop', { token: nova, to: 'Nova', cat: 'fonts', id: 'lobster' });
check('v4.85 giftshop: not off your own wish list (400)', x.status === 400, x);
x = await call('admin', 'giftshop', { token: nova, to: 'Nobody_here', cat: 'fonts', id: 'lobster' });
check('v4.85 giftshop: not for an account that isn\'t there (404)', x.status === 404, x);
x = await call('admin', 'buy', { token: nova, cat: 'fonts', id: 'lobster' });
check('v4.85, #153: the Blessing of Giving I takes 2% off Nova\'s Shop prices', x.ok && x.price === 9800, x);

// v4.85 (#126): online chess (route 'chess', functions/_lib/frixion-chess.js): challenges, every move checked by the
// server, how games end, ratings, clocks and the public queue. v4.87: every game 5 minutes, Orb bets chosen once paired,
// and the real Owner's board edits. Air and Nova play, Sumi is the outsider. (A block, so its names stay out of the rest
// of the file.)
section('v4.85 and v4.87 on the server: online chess (#126)');
{
  const chess = (tok, action, body = {}) => call('admin', 'chess', { token: tok, action, ...body });
  const mv = (tok, id, uci, ply) => chess(tok, 'move', { id, uci, ply });
  const ready = (tok, id, orbs = 0) => chess(tok, 'ready', { id, orbs });
  const begin = async (id, wTok, bTok, w = 0, b = 0) => [await ready(wTok, id, w), await ready(bTok, id, b)];   // (both ready: it starts)
  const game = async id => (id && await doc('chessGames/' + id)) || {};
  const ratings = async () => Object.fromEntries(await Promise.all(['Air', 'Nova'].map(async n => [n, ((await doc('users/' + n)) || {}).chess || {}])));
  const statuses = list => list.map(m => m.status);
  const GAME_ID = /^g[a-z0-9]{8,40}$/;
  const setOrbs = (name, n) => rpc('fx_commit', { writes: [{ path: 'users/' + name, updatePaths: [[['orbs'], n]] }] });
  const orbs = async name => ((await doc('users/' + name)) || {}).orbs;

  // challenges
  let r = await chess(airTok, 'challenge', { to: 'Nova', color: 'white', rated: true });
  const c1 = r.id;
  let g = await game(c1);
  const novaIn = ((await doc('users/Nova')) || {}).chessIn || {};
  check('v4.85 chess: Air challenges Nova (a challenge doc, and a notice on Nova\'s profile); v4.87: every challenge is 5 minutes',
    r.ok && GAME_ID.test(c1 || '') && g.kind === 'game' && g.status === 'challenge' && g.from === 'Air' && g.to === 'Nova' && g.tc === 5
    && g.color === 'white' && g.rated === true && JSON.stringify(g.players) === '["Air","Nova"]' && !('bet' in g)
    && novaIn.kind === 'challenge' && novaIn.from === 'Air' && novaIn.id === c1 && novaIn.tc === 5, { r, g, novaIn });
  const toSelf = await chess(airTok, 'challenge', { to: 'Air' });
  const toNobody = await chess(airTok, 'challenge', { to: 'Nobody_here' });
  const twice = await chess(airTok, 'challenge', { to: 'Nova', tc: 10 });
  const toGuest = await chess(airTok, 'challenge', { to: 'Guest' });
  check('v4.85 chess: no challenging yourself (400), Guest (400), an account that isn\'t there (404) or the same person twice (409)',
    toSelf.status === 400 && toGuest.status === 400 && toNobody.status === 404 && twice.status === 409, { toSelf, toGuest, toNobody, twice });
  const senderAccepts = await chess(airTok, 'accept', { id: c1 });
  r = await chess(nova, 'decline', { id: c1 });
  g = await game(c1);
  const airIn = ((await doc('users/Air')) || {}).chessIn || {};
  check('v4.85 chess: only Nova can answer it (403 for Air); Nova declines (declined, and Air is told)',
    senderAccepts.status === 403 && r.ok && g.status === 'declined' && airIn.kind === 'declined' && airIn.id === c1, { senderAccepts, r, status: g.status, airIn });
  r = await chess(airTok, 'challenge', { to: 'Nova' });
  const c2 = r.id;
  const cancel = c2 ? await chess(airTok, 'cancel', { id: c2 }) : r;
  check('v4.85 chess: Air takes back another challenge (cancelled)', cancel.ok && (await game(c2)).status === 'cancelled', { r, cancel });

  // a rated game, Air white: first the bets (none here), then Fool's mate
  r = await chess(airTok, 'challenge', { to: 'Nova', color: 'white', rated: true });
  const g1 = r.id;
  r = await chess(nova, 'accept', { id: g1 });
  g = await game(g1);
  const airIn1 = ((await doc('users/Air')) || {}).chessIn || {};
  check('v4.87 chess: Nova accepts: first both choose bets (status bets, 90 seconds), Air white and Nova black, both rated 1200, 5 minutes each',
    r.ok && g.status === 'bets' && g.white === 'Air' && g.black === 'Nova' && g.ratings?.w === 1200 && g.ratings?.b === 1200
    && g.tc === 5 && g.clock?.w === 300000 && g.clock?.b === 300000 && g.bets?.w === 0 && g.bets?.b === 0 && g.ready?.w === false && g.ready?.b === false
    && g.betsUntil > Date.now() && g.betsUntil <= Date.now() + 90000 && Array.isArray(g.moves) && g.moves.length === 0
    && airIn1.kind === 'accepted' && airIn1.id === g1, { r, g, airIn1 });
  const tooSoon = await mv(airTok, g1, 'e2e4', 0);
  const airReady = await ready(airTok, g1);
  const stillBets = (await game(g1)).status;
  const novaReady = await ready(nova, g1);
  g = await game(g1);
  check('v4.87 chess: no moves while choosing bets (409); it starts once both say ready (no pot when nobody bets)',
    tooSoon.status === 409 && /bet first/.test(tooSoon.error || '') && airReady.ok && stillBets === 'bets' && novaReady.ok
    && g.status === 'active' && g.pot === null && g.stakes?.w === 0 && g.stakes?.b === 0, { tooSoon, airReady, stillBets, novaReady, g });
  const wrongSide = await mv(nova, g1, 'e7e5', 0);
  check('v4.85 chess: Black can\'t move first (409)', wrongSide.status === 409 && /your turn/.test(wrongSide.error || ''), wrongSide);
  const illegal = await mv(airTok, g1, 'e2e5', 0);
  check('v4.85 chess: an illegal move (e2e5 from the start) is refused (400)', illegal.status === 400, illegal);
  r = await mv(airTok, g1, 'f2f3', 0);
  const resent = await mv(airTok, g1, 'f2f3', 0);
  check('v4.85 chess: a move sent twice is played once (the stale ply gets 409)',
    r.ok && resent.status === 409 && /moved on/.test(resent.error || '') && ((await game(g1)).moves || []).length === 1, { r, resent });
  const before1 = await ratings();
  const mate = [await mv(nova, g1, 'e7e5', 1), await mv(airTok, g1, 'g2g4', 2), await mv(nova, g1, 'd8h4', 3)];
  g = await game(g1);
  check('v4.85 chess: Fool\'s mate (f3 e5 g4 Qh4#): over, 0-1 by checkmate, with a rating change',
    mate.every(m => m.ok) && g.status === 'over' && g.result === '0-1' && g.reason === 'checkmate' && (g.moves || []).join() === 'f2f3,e7e5,g2g4,d8h4'
    && g.delta?.b > 0 && g.delta.w === -g.delta.b, { mate: statuses(mate), g });
  const after1 = await ratings();
  check('v4.85 chess: both ratings (chess.pts) moved by that change, 1 game each: a win for Nova, a loss for Air',
    !!g.delta && after1.Air.pts === (before1.Air.pts || 0) + g.delta.w && after1.Nova.pts === (before1.Nova.pts || 0) + g.delta.b
    && after1.Air.games === 1 && after1.Air.losses === 1 && !after1.Air.wins && after1.Nova.games === 1 && after1.Nova.wins === 1 && !after1.Nova.losses,
    { before1, after1, delta: g.delta });

  // the read rules (021): the two players can read their game, nobody else can (tokens with the role claim)
  await Promise.all([airTok, nova, sumi].map(token => call('admin', 'claims', { token })));
  const readAs = (tok, path) => fetch(`${SB}/rest/v1/rpc/fx_get`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: 'local-publishable-key', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ path }) })
    .then(async res => ({ status: res.status, body: await res.json().catch(() => ({})) }));
  const [asAir, asNova, asSumi] = await Promise.all((await Promise.all(['Air', 'Nova', 'Sumi'].map(n => tokenOf(n)))).map(tok => readAs(tok, 'chessGames/' + g1)));
  check('v4.85 chess: both players can read their game; Sumi can\'t (403)',
    asAir.status === 200 && asAir.body?.exists === true && asAir.body?.data?.white === 'Air' && asNova.status === 200 && asNova.body?.exists === true && asSumi.status === 403,
    { air: asAir.status, nova: asNova.status, sumi: asSumi });

  // resigning before both sides have moved calls the game off
  r = await chess(airTok, 'challenge', { to: 'Nova', color: 'white' });
  const g2 = r.id;
  await chess(nova, 'accept', { id: g2 });
  await begin(g2, airTok, nova);
  const first = await mv(airTok, g2, 'e2e4', 0);
  const resign = await chess(nova, 'resign', { id: g2 });
  g = await game(g2);
  const after2 = await ratings();
  check('v4.85 chess: resigning before both sides have moved calls the game off (abort, no result) with no rating change',
    first.ok && resign.ok && g.status === 'over' && g.reason === 'abort' && g.result === null && g.delta === null && JSON.stringify(after2) === JSON.stringify(after1),
    { first, resign, g, after2 });

  // a draw by agreement, in an unrated game with random colors (a v4.86 page asking for no clock still gets 5 minutes)
  r = await chess(airTok, 'challenge', { to: 'Nova', tc: 0, color: 'random', rated: false });
  const g3 = r.id;
  await chess(nova, 'accept', { id: g3 });
  const tokFor = name => (name === 'Air' ? airTok : name === 'Nova' ? nova : null);
  const g3bets = await game(g3);
  await begin(g3, tokFor(g3bets.white), tokFor(g3bets.black));
  const g3start = await game(g3);
  const opening3 = [await mv(tokFor(g3start.white), g3, 'e2e4', 0), await mv(tokFor(g3start.black), g3, 'e7e5', 1)];
  const offer = await chess(airTok, 'draw', { id: g3, answer: 'offer' });
  const ownOffer = await chess(airTok, 'draw', { id: g3, answer: 'accept' });
  const agree = await chess(nova, 'draw', { id: g3, answer: 'accept' });
  g = await game(g3);
  check('v4.85 chess: Air offers a draw and Nova accepts: 1/2-1/2 by agreement (Air can\'t accept their own offer, 409)',
    opening3.every(m => m.ok) && offer.ok && offer.data?.drawOffer === 'Air' && ownOffer.status === 409 && agree.ok
    && g.status === 'over' && g.result === '1/2-1/2' && g.reason === 'agreement', { opening3: statuses(opening3), offer, ownOffer, agree, g });
  const after3 = await ratings();
  check('v4.87 chess: every game is 5 minutes, even asked for no clock; an unrated one changes no rating',
    g3start.status === 'active' && g3start.tc === 5 && g3start.clock?.w === 300000 && g.rated === false && g.delta === null && JSON.stringify(after3) === JSON.stringify(after1),
    { g3start, rated: g.rated, delta: g.delta, after3 });

  // the clock: a rated game, Nova white and Air black
  r = await chess(airTok, 'challenge', { to: 'Nova', color: 'black' });
  const g4 = r.id;
  await chess(nova, 'accept', { id: g4 });
  await begin(g4, nova, airTok);
  const opening4 = [await mv(nova, g4, 'e2e4', 0), await mv(airTok, g4, 'e7e5', 1)];
  const early = await chess(airTok, 'flag', { id: g4 });
  check('v4.85 chess: flagging while White still has time does nothing (notYet)',
    opening4.every(m => m.ok) && early.ok && early.notYet === true && (await game(g4)).status === 'active', { opening4: statuses(opening4), early });
  const outsider = await mv(sumi, g4, 'g1f3', 2);
  check('v4.85 chess: someone who isn\'t playing can\'t move in it (404)', outsider.status === 404, outsider);
  const before4 = await ratings();
  if (g4) await rpc('fx_commit', { writes: [{ path: 'chessGames/' + g4, updatePaths: [[['turnSince'], Date.now() - 10 * 60000]] }] });
  const flag = await chess(airTok, 'flag', { id: g4 });
  g = await game(g4);
  const after4 = await ratings();
  check('v4.85 chess: once White\'s 5 minutes run out, the flag ends it: 0-1 on time, a rated win for Air',
    flag.ok && !flag.notYet && g.status === 'over' && g.result === '0-1' && g.reason === 'timeout' && g.delta?.b > 0
    && after4.Air.pts === before4.Air.pts + g.delta.b && after4.Nova.pts === before4.Nova.pts + g.delta.w && after4.Air.wins === 1 && after4.Nova.losses === 1,
    { flag, g, before4, after4 });

  // the public queue: whoever is waiting, closest rating first; the bets come after
  const q1 = await chess(airTok, 'queue');
  const q2 = await chess(nova, 'queue', { tc: 3, bet: 100 });   // (what a v4.86 page sends: both are ignored now)
  const q3 = await chess(airTok, 'queue');
  const qg = await game(q2.game);
  check('v4.85 chess queue: Air waits for a game (queued)', q1.ok && q1.queued === true && !q1.game, q1);
  check('v4.87 chess queue: Nova gets a rated 5-minute game with Air, choosing bets first',
    q2.ok && GAME_ID.test(q2.game || '') && qg.status === 'bets' && qg.via === 'queue' && qg.tc === 5 && qg.rated === true && qg.pot === null
    && [qg.white, qg.black].sort().join() === 'Air,Nova' && qg.clock?.w === 300000 && qg.clock?.b === 300000, { q2, qg });
  check('v4.85 chess queue: Air\'s next ask returns that same game', q3.ok && !!q2.game && q3.game === q2.game && ((await doc('chessGames/q_Air')) || {}).status === 'left', { q3, game: q2.game });
  const list = await chess(airTok, 'list');
  const listed = (list.games || []).map(e => e.id);
  check('v4.85 chess: list shows Air the queue game (choosing bets, time not up) and the finished games, not the declined or cancelled challenges',
    list.ok && (list.games || []).some(e => e.id === q2.game && e.status === 'bets' && e.timeUp === false)
    && [g1, g2, g3, g4].every(id => listed.includes(id)) && !listed.includes(c1) && !listed.includes(c2), { listed, now: list.now });
  await chess(airTok, 'abort', { id: q2.game });
  const s1 = await chess(sumi, 'queue');
  const s2 = await chess(sumi, 'unqueue');
  const sq = (await doc('chessGames/q_Sumi')) || {};
  const n1 = await chess(nova, 'queue');
  await chess(nova, 'unqueue');
  check('v4.85 chess queue: unqueue takes Sumi out, so Nova waits instead of getting a game with Sumi',
    s1.ok && s1.queued === true && s2.ok && sq.status === 'left' && n1.ok && n1.queued === true && !n1.game, { s1, s2, sq, n1 });

  // v4.87: Orb bets, chosen once paired. Each puts in any whole number of Orbs, at least half of what the other puts in;
  // the winner takes the pot, a draw or a called-off game gives each their own back, and infinite-Orbs accounts (Nova)
  // have nothing taken.
  const orbs0 = { Air: await orbs('Air'), Sumi: await orbs('Sumi') };
  await Promise.all([setOrbs('Air', 5000), setOrbs('Sumi', 3000)]);
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white', bet: 1000 });   // (a v4.86 page's bet: ignored)
  const b1 = r.id;
  await chess(sumi, 'accept', { id: b1 });
  const badBets = [await ready(airTok, b1, 1.5), await ready(airTok, b1, -5), await ready(airTok, b1, 999999)];
  check('v4.87 chess bets: half an Orb or less than 0 (400) and more than you have (402) are refused',
    badBets[0].status === 400 && badBets[1].status === 400 && badBets[2].status === 402 && /999,999 Orbs/.test(badBets[2].error || ''), badBets);
  const air1k = await ready(airTok, b1, 1000);
  const low = await ready(sumi, b1, 400);
  g = await game(b1);
  check('v4.87 chess bets: Air puts in 1,000 (nothing is taken yet); Sumi can\'t put in under half of that (400)',
    air1k.ok && g.status === 'bets' && g.bets?.w === 1000 && g.ready?.w === true && await orbs('Air') === 5000
    && low.status === 400 && /at least 500/.test(low.error || ''), { air1k, low, g });
  r = await ready(sumi, b1, 600);
  g = await game(b1);
  check('v4.87 chess bets: Sumi puts in 600: both are ready, so it starts and both amounts are held (Air 4,000, Sumi 2,400)',
    r.ok && g.status === 'active' && g.bets?.w === 1000 && g.bets?.b === 600 && g.pot === 'held' && g.stakes?.w === 1000 && g.stakes?.b === 600
    && await orbs('Air') === 4000 && await orbs('Sumi') === 2400, { r, g, air: await orbs('Air'), sumi: await orbs('Sumi') });
  const fool = [await mv(airTok, b1, 'f2f3', 0), await mv(sumi, b1, 'e7e5', 1), await mv(airTok, b1, 'g2g4', 2), await mv(sumi, b1, 'd8h4', 3)];
  g = await game(b1);
  check('v4.87 chess bets: Sumi checkmates and takes the whole pot, once: 1,600 (Air 4,000, Sumi 4,000)',
    fool.every(m => m.ok) && g.result === '0-1' && g.pot === 'paid' && g.payout?.b === 1600 && g.payout?.w === 0
    && await orbs('Air') === 4000 && await orbs('Sumi') === 4000, { fool: statuses(fool), g, air: await orbs('Air'), sumi: await orbs('Sumi') });

  // raising: Sumi is ready with nothing, then Air puts in 2,000, so Sumi has to put in 1,000 or leave
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white' });
  const b2 = r.id;
  await chess(sumi, 'accept', { id: b2 });
  const s0 = await ready(sumi, b2, 0);
  const a2 = await ready(airTok, b2, 2000);
  const raised = await game(b2);
  const s900 = await ready(sumi, b2, 900);
  const s1000 = await ready(sumi, b2, 1000);
  g = await game(b2);
  check('v4.87 chess bets: Air raising to 2,000 takes back Sumi\'s ready (0 is under half); 900 is refused, 1,000 starts it',
    s0.ok && a2.ok && raised.status === 'bets' && raised.ready?.b === false && raised.ready?.w === true && s900.status === 400 && s1000.ok
    && g.status === 'active' && g.stakes?.w === 2000 && g.stakes?.b === 1000 && await orbs('Air') === 2000 && await orbs('Sumi') === 3000, { s0, a2, raised, s900, s1000, g });
  const abortBet = await chess(airTok, 'abort', { id: b2 });
  g = await game(b2);
  check('v4.87 chess bets: a called-off bet game gives each their own back (2,000 and 1,000)',
    abortBet.ok && g.reason === 'abort' && g.payout?.w === 2000 && g.payout?.b === 1000 && await orbs('Air') === 4000 && await orbs('Sumi') === 4000, { abortBet, g });

  // nobody puts in more than they have, checked again when the game starts
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white' });
  const b3 = r.id;
  await chess(sumi, 'accept', { id: b3 });
  const shortMe = await ready(sumi, b3, 5000);
  const a3 = await ready(airTok, b3, 3000);
  await setOrbs('Air', 100);
  const s3 = await ready(sumi, b3, 1500);
  g = await game(b3);
  check('v4.87 chess bets: Sumi can\'t put in 5,000 with 4,000 (402); once Air no longer has their 3,000, Sumi\'s ready doesn\'t start it and Air picks again',
    shortMe.status === 402 && a3.ok && s3.ok && g.status === 'bets' && g.ready?.w === false && g.ready?.b === true
    && await orbs('Air') === 100 && await orbs('Sumi') === 4000, { shortMe, a3, s3, g });
  const leave = await chess(sumi, 'abort', { id: b3 });
  g = await game(b3);
  check('v4.87 chess bets: leaving while choosing calls the game off and no Orbs move',
    leave.ok && g.status === 'over' && g.reason === 'abort' && !g.payout && await orbs('Sumi') === 4000, { leave, g });
  await setOrbs('Air', 10000);

  // infinite Orbs: Nova puts in 1,000 but nothing is taken; Air takes the whole pot when Nova resigns
  r = await chess(airTok, 'challenge', { to: 'Nova', color: 'white' });
  const b4 = r.id;
  await chess(nova, 'accept', { id: b4 });
  await ready(nova, b4, 1000); await ready(airTok, b4, 1000);
  const g4start = await game(b4);
  await mv(airTok, b4, 'e2e4', 0); await mv(nova, b4, 'e7e5', 1);
  const novaResigns = await chess(nova, 'resign', { id: b4 });
  g = await game(b4);
  check('v4.87 chess bets: Nova (infinite Orbs) has nothing taken; Air wins the 2,000 pot when Nova resigns (10,000 -> 11,000, Nova still infinite)',
    g4start.status === 'active' && g4start.stakes?.w === 1000 && g4start.stakes?.b === 0 && novaResigns.ok && g.result === '1-0' && g.payout?.w === 2000
    && await orbs('Air') === 11000 && await orbs('Nova') === Infinity, { g4start, g, air: await orbs('Air') });

  // (review) a start that fails because Air can't pay leaves Sumi ready; Air lowering to 750 takes back Sumi's ready
  // (Sumi agreed to 1,500 against 3,000), a ready that still saw 3,000 is refused (409), and one that saw 750 starts it
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white' });
  const b7 = r.id;
  await chess(sumi, 'accept', { id: b7 });
  await ready(airTok, b7, 3000);
  await setOrbs('Air', 100);
  await ready(sumi, b7, 1500);
  await setOrbs('Air', 10000);
  const a750 = await ready(airTok, b7, 750);
  const g7 = await game(b7);
  const stale = await chess(sumi, 'ready', { id: b7, orbs: 1500, theirs: 3000 });
  const fresh = await chess(sumi, 'ready', { id: b7, orbs: 1500, theirs: 750 });
  g = await game(b7);
  check('v4.87 chess bets: lowering yours takes back their ready; a ready that saw more than theirs is now is refused (409); seeing 750 it starts',
    a750.ok && g7.status === 'bets' && g7.ready?.w === true && g7.ready?.b === false && stale.status === 409 && /lowered/.test(stale.error || '')
    && fresh.ok && g.status === 'active' && g.bets?.w === 750 && g.bets?.b === 1500 && await orbs('Air') === 9250 && await orbs('Sumi') === 2500,
    { a750, g7, stale, g });
  const left7 = await chess(airTok, 'abort', { id: b7 });
  check('v4.87 chess bets: ...and called off before anyone moved, each gets their own back',
    left7.ok && (await game(b7)).reason === 'abort' && await orbs('Air') === 10000 && await orbs('Sumi') === 4000, { left7 });

  // (review) Nova has infinite Orbs when it starts (nothing taken), loses them mid-game and then wins: Nova gets Air's
  // 5,000, never the 10,000 that was never put in
  r = await chess(airTok, 'challenge', { to: 'Nova', color: 'white' });
  const b8 = r.id;
  await chess(nova, 'accept', { id: b8 });
  await ready(nova, b8, 10000); await ready(airTok, b8, 5000);
  const g8start = await game(b8);
  await rpc('fx_commit', { writes: [{ path: 'users/Nova', updatePaths: [[['orbs'], 0]] }] });
  await mv(airTok, b8, 'e2e4', 0); await mv(nova, b8, 'e7e5', 1);
  await chess(airTok, 'resign', { id: b8 });
  g = await game(b8);
  check('v4.87 chess bets: a winner who had infinite Orbs when it started gets only the loser\'s 5,000 (none of theirs was taken)',
    g8start.status === 'active' && g8start.stakes?.b === 0 && g8start.stakes?.w === 5000 && g.result === '0-1' && g.payout?.b === 5000
    && await orbs('Nova') === 5000 && await orbs('Air') === 5000, { g8start, g, nova: await orbs('Nova'), air: await orbs('Air') });
  await fetch(`${SB}/rest/v1/rpc/fx_commit`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: 'Bearer ' + SECRET },
    body: '{"writes":[{"path":"users/Nova","updatePaths":[[["orbs"],1e309]]}]}' });
  await setOrbs('Air', 11000);

  // the 90 seconds to choose bets run out: the game is called off and nothing moves
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white' });
  const b6 = r.id;
  await chess(sumi, 'accept', { id: b6 });
  await ready(airTok, b6, 500);
  await rpc('fx_commit', { writes: [{ path: 'chessGames/' + b6, updatePaths: [[['betsUntil'], Date.now() - 1000]] }] });
  const lateReady = await ready(sumi, b6, 500);
  g = await game(b6);
  check('v4.87 chess bets: saying ready after the time to choose ran out calls the game off (409) and takes nothing',
    lateReady.status === 409 && /choose bets/.test(lateReady.error || '') && g.status === 'over' && g.reason === 'bets' && !g.payout
    && await orbs('Air') === 11000 && await orbs('Sumi') === 4000, { lateReady, g });

  // time runs out before an action: it ends on time (409 'Time ran out.'), and the pot goes to the winner
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white' });
  const b5 = r.id;
  await chess(sumi, 'accept', { id: b5 });
  await begin(b5, airTok, sumi, 200, 100);
  await mv(airTok, b5, 'e2e4', 0); await mv(sumi, b5, 'e7e5', 1);
  await rpc('fx_commit', { writes: [{ path: 'chessGames/' + b5, updatePaths: [[['turnSince'], Date.now() - 10 * 60000]] }] });
  const lateDraw = await chess(sumi, 'draw', { id: b5, answer: 'offer' });
  g = await game(b5);
  check('v4.86 chess: a draw offer after White\'s time ran out ends the game on time instead (409); the 300 Orb pot goes to Sumi',
    lateDraw.status === 409 && /Time ran out/.test(lateDraw.error || '') && g.result === '0-1' && g.reason === 'timeout' && g.payout?.b === 300
    && await orbs('Air') === 10800 && await orbs('Sumi') === 4200, { lateDraw, g, air: await orbs('Air'), sumi: await orbs('Sumi') });

  // a turned-down draw offer can't be sent again until two more moves are played
  r = await chess(airTok, 'challenge', { to: 'Sumi', color: 'white', rated: false });
  const d1 = r.id;
  await chess(sumi, 'accept', { id: d1 });
  await begin(d1, airTok, sumi);
  await mv(airTok, d1, 'e2e4', 0); await mv(sumi, d1, 'e7e5', 1);
  const offerA = await chess(airTok, 'draw', { id: d1, answer: 'offer' });
  const declined = await chess(sumi, 'draw', { id: d1, answer: 'decline' });
  const again = await chess(airTok, 'draw', { id: d1, answer: 'offer' });
  await mv(airTok, d1, 'g1f3', 2); await mv(sumi, d1, 'b8c6', 3);
  const later = await chess(airTok, 'draw', { id: d1, answer: 'offer' });
  check('v4.86 chess: after Sumi turns down Air\'s draw offer, Air waits two moves to offer again (409, then ok)',
    offerA.ok && declined.ok && again.status === 409 && /couple of moves/.test(again.error || '') && later.ok && later.data?.drawOffer === 'Air', { offerA, declined, again, later });
  await chess(airTok, 'resign', { id: d1 });

  // the queue takes nothing: Sumi with 50 Orbs is paired, and leaving after being paired hands back the game
  const qa = await chess(airTok, 'queue');
  await setOrbs('Sumi', 50);
  const qs = await chess(sumi, 'queue');
  const qbg = await game(qs.game);
  check('v4.87 chess queue: Sumi (50 Orbs) is paired with Air; no Orbs are taken until both choose their bets',
    qa.ok && qa.queued === true && qs.ok && GAME_ID.test(qs.game || '') && qbg.status === 'bets' && qbg.pot === null
    && await orbs('Air') === 10800 && await orbs('Sumi') === 50, { qa, qs, qbg });
  const qa2 = await chess(airTok, 'unqueue');
  check('v4.86 chess queue: Air leaving the queue after being paired gets the game back instead', qa2.ok && qa2.game === qs.game, qa2);
  await chess(airTok, 'abort', { id: qs.game });
  const noAllIn = await call('admin', 'egg', { token: sumi, egg: 'allin' });
  check('an egg the server can check isn\'t paid on the page\'s word (All In without a big won bet)', noAllIn.status === 409, noAllIn);
  await put('eggs/Sumi', { ...(await doc('eggs/Sumi') || { found: [] }), earned: ['allin'] });
  x = await call('admin', 'egg', { token: sumi, egg: 'allin' });   // (Sumi: Nova's eggs later in the file hit the egg route's per-minute limit)
  check('v4.86: the All In egg is known to the server', x.ok && x.total === EGG_TOTAL, x);
  await Promise.all([setOrbs('Air', orbs0.Air), setOrbs('Sumi', orbs0.Sumi)]);

  // v4.87: the real Owner (Tester) can edit the board and move either side's pieces in their own games; a Co-Owner
  // (Sumi) can't do either
  r = await chess(tester, 'challenge', { to: 'Sumi', color: 'white', rated: false });
  const e1 = r.id;
  await chess(sumi, 'accept', { id: e1 });
  await begin(e1, tester, sumi);
  const both = [await mv(tester, e1, 'e2e4', 0), await mv(tester, e1, 'e7e5', 1)];
  const coMove = await mv(sumi, e1, 'g1f3', 2);
  const coEdit = await chess(sumi, 'edit', { id: e1, ply: 2, fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNB1KBNR w' });
  check('v4.87 chess: the Owner moves both sides (e4, then e5 for Sumi); Sumi (Co-Owner) can\'t move White\'s pieces (409) or edit (400)',
    both.every(m => m.ok) && ((await game(e1)).moves || []).join() === 'e2e4,e7e5' && coMove.status === 409 && coEdit.status === 400 && /chess action/.test(coEdit.error || ''),
    { both: statuses(both), coMove, coEdit });
  const noQueen = 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w';
  const ed1 = await chess(tester, 'edit', { id: e1, ply: 2, fen: noQueen });
  g = await game(e1);
  check('v4.87 chess: the Owner takes Black\'s queen off: an \'@\' entry, the new board (castling kept, move 2), still White to move',
    ed1.ok && g.status === 'active' && (g.moves || [])[2] === '@rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    && g.fen === 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' && (g.reps || []).length === 1, { ed1, g });
  const badEdits = [
    await chess(tester, 'edit', { id: e1, ply: 3, fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPPKPPP/RNBQKBNR w' }),   // two white kings
    await chess(tester, 'edit', { id: e1, ply: 3, fen: 'rnb1kbnP/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w' }),   // a pawn on the last row
    await chess(tester, 'edit', { id: e1, ply: 3, fen: 'rnb1kbnr/ppppQppp/8/4p3/4P3/8/PPPP1PPP/RNB1KBNR w' }),   // Black in check, White to move
    await chess(tester, 'edit', { id: e1, ply: 3, fen: noQueen }),                                               // nothing changed
    await chess(tester, 'edit', { id: e1, ply: 2, fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBN1 w' }),   // an old ply
  ];
  check('v4.87 chess: edits that break the game are refused: two kings, a pawn on the last row, the waiting side in check, no change (400), an old ply (409)',
    badEdits.slice(0, 4).every(e => e.status === 400) && /one king/.test(badEdits[0].error || '') && /last row/.test(badEdits[1].error || '')
    && /in check/.test(badEdits[2].error || '') && /Nothing changed/.test(badEdits[3].error || '') && badEdits[4].status === 409, badEdits);
  const turn = await chess(tester, 'edit', { id: e1, ply: 3, fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b' });
  const sumiMoves = await mv(sumi, e1, 'b8c6', 4);
  const mated = await chess(tester, 'edit', { id: e1, ply: 5, fen: 'k7/1Q6/1K6/8/8/8/8/8 b' });
  g = await game(e1);
  check('v4.87 chess: the Owner gives Black the move (Sumi plays Nc6), then sets up a mate on Black\'s turn: over, 1-0 by checkmate',
    turn.ok && sumiMoves.ok && mated.ok && g.status === 'over' && g.result === '1-0' && g.reason === 'checkmate' && (g.moves || []).length === 6, { turn, sumiMoves, mated, g });
}

section('v4.67 on the server: Provably Fair, bets without a top limit, referrals');
const fairJs = await import(new URL('../../casino-fair.js', import.meta.url).href);
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['orbs'], 200000], [['createdAt'], { $t: Date.now() - 3600000 }]] }] });
x = await call('admin', 'casino', { token: airTok, game: 'info' });
const fair0 = x.fair;
check('56: the Casino shows your seed before you bet: its fingerprint, client seed and nonce 0', !!fair0 && /^[0-9a-f]{64}$/.test(fair0.hash) && fair0.n === 0 && typeof fair0.c === 'string', x.fair);
const bets = [];
for (const side of ['h', 't']) bets.push(await call('admin', 'casino', { token: airTok, game: 'coinflip', bet: 10, side }));
check('56: each bet says which seed and nonce it used (0, then 1)', bets[0].fair && bets[0].fair.n === 0 && bets[1].fair.n === 1 && bets[0].fair.hash === fair0.hash, bets.map(b => b.fair));
const diceBet = await call('admin', 'casino', { token: airTok, game: 'dice', bet: 10, target: 50, over: true });
let mineBet = await call('admin', 'casino', { token: airTok, game: 'mines', action: 'start', bet: 10, mines: 3 });
mineBet = await call('admin', 'casino', { token: airTok, game: 'mines', action: 'step', ticket: mineBet.ticket, path: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21] });
check('56: a finished Mines game shows its board and seeds', mineBet.over === true && Array.isArray(mineBet.mines) && mineBet.fair && mineBet.fair.n === 3, mineBet);
x = await call('admin', 'casino', { token: airTok, game: 'mines', action: 'start', bet: 10, mines: 3 });
const rot409 = await call('admin', 'casino', { token: airTok, game: 'fair', action: 'rotate' });
check('56: no changing seeds while a game is going', rot409.status === 409, rot409);
await call('admin', 'casino', { token: airTok, game: 'mines', action: 'forfeit' });
await call('admin', 'casino', { token: airTok, action: 'forfeit' });
const bad = await call('admin', 'casino', { token: airTok, game: 'fair', action: 'rotate', client: 'not ok!' });
check('56: a client seed is letters, digits, - and _', bad.status === 400, bad);
const rot = await call('admin', 'casino', { token: airTok, game: 'fair', action: 'rotate', client: 'my-seed_1' });
check('56: changing seeds shows the old server seed, which has the fingerprint shown before', !!rot.old && rot.old.hash === fair0.hash && await fairJs.sha256Hex(rot.old.seed) === fair0.hash && rot.old.n === 5, rot.old);
check('...and starts a new one: new fingerprint, your client seed, nonce 0', rot.hash !== fair0.hash && rot.c === 'my-seed_1' && rot.n === 0 && rot.e === 1, rot);
const seed0 = rot.old.seed, numbersFor = n => fairJs.fairStream(seed0, fair0.c, n);
check('56: anyone can work the coinflips out again from the seeds', fairJs.DRAW.coinflip(await numbersFor(0)) === bets[0].result && fairJs.DRAW.coinflip(await numbersFor(1)) === bets[1].result, bets.map(b => b.result));
check('...and the dice roll', fairJs.DRAW.dice(await numbersFor(2)) / 100 === diceBet.roll, { roll: diceBet.roll });
check('...and where the mines were', fairJs.DRAW.mines(await numbersFor(3), { m: 3 }).sort((a, b) => a - b).join() === mineBet.mines.slice().sort((a, b) => a - b).join(), mineBet.mines);
x = await call('admin', 'casino', { token: airTok, game: 'fair', action: 'reveal', e: 0 });
check('56: an earlier seed can be shown again', x.ok && x.seed === seed0, x);
x = await call('admin', 'casino', { token: airTok, game: 'fair', action: 'reveal', e: 1 });
check('...but never the one in use', x.status === 400, x);

x = await call('admin', 'casino', { token: airTok, game: 'coinflip', bet: 50000, side: 'h' });
check('60: a bet over the old 10,000 limit goes through', x.status === 200 && x.stake === 50000, x);
x = await call('admin', 'casino', { token: airTok, game: 'coinflip', bet: 10000000, side: 'h' });
check('60: ...but never more than you have', x.status === 400 && /enough Orbs/.test(x.error), x);

x = await call('admin', 'referral', { token: nova, action: 'make', code: 'nova1' });
check('56: Nova makes a referral code (kept in capitals)', x.ok && x.code === 'NOVA1', x);
x = await call('admin', 'referral', { token: nova, action: 'make', code: 'other' });
check('...only one each', x.status === 409, x);
x = await call('admin', 'referral', { token: sumi, action: 'make', code: 'NOVA1' });
check('...and nobody else gets the same code', x.status === 409, x);
const vee = await tokenOf('Air');
x = await call('admin', 'referral', { token: vee, action: 'join', code: 'NOVA1' });
check('56: Air (played Casino games already) can\'t join with a code', x.status === 403, x);
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['casino', 'games'], 0]] }] });
x = await call('admin', 'referral', { token: vee, action: 'join', code: 'nova1' });
check('56: a new account joins with Nova\'s code', x.ok && x.referredBy === 'Nova' && (await doc('users/Nova')).referral.friends === 1, x);
x = await call('admin', 'referral', { token: vee, action: 'join', code: 'NOVA1' });
check('...once', x.status === 409, x);
const earned0 = ((await doc('users/Nova')).referral || {}).earned || 0, wag0 = ((await doc('users/Air')).casino || {}).wagered || 0;
x = await call('admin', 'casino', { token: vee, game: 'coinflip', bet: 10000, side: 'h' });
// (the two shares never pass what the house keeps of the bets: 2.4%, since some goes to the Mega Ticket's pot; the rest waits for later bets)
const expect = Math.min(240, Math.floor(10000 * 0.03 * 0.1) + Math.floor(Math.max(0, x.payout - 10000) * 0.05)) + (wag0 < 10000 ? 10000 : 0);
check('56: Nova earns from Air\'s bet: 10% of the house edge, 5% of a win, and 10,000 at 10,000 bet', ((await doc('users/Nova')).referral.earned - earned0) === expect, { expect, earned: (await doc('users/Nova')).referral, payout: x.payout, wag0 });
await call('admin', 'referral', { token: sumi, action: 'make', code: 'SUMI1' });
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['createdAt'], { $t: Date.now() }], [['casino'], {}]] }] });
x = await call('admin', 'referral', { token: tester, action: 'join', code: 'SUMI1' });
check('56: a code can\'t be used on its owner\'s network (Tester and Sumi share one)', x.status === 403 && /same device or network/.test(x.error), x);

section('v4.68 on the server: the Premium game limit, used-up codes, Orb gifts, networks, taking accounts off');
const today = new Date().toISOString().slice(0, 10);
await put('orbDays/Nova', { day: today, got: 19990, at: now() });
x = await call('admin', 'earn', { token: nova, n: 100 });
check('67: without Premium, games still stop at 20,000 a day', x.added === 10 && x.cap === 20000 && x.left === 0, x);
await rpc('fx_commit', { writes: [{ path: 'users/Nova', updatePaths: [[['premiumUntil'], Date.now() + 86400000]] }] });
x = await call('admin', 'earn', { token: nova, n: 100 });
check('67: with Premium the limit is 100,000 (and Orb Magnet IV adds 80%, #157)', x.added === 100 && x.bonus === 80 && x.cap === 100000 && x.left === 100000 - 20180, x);
await put('redeemCodes/ONCE68', { code: 'ONCE68', type: 'orbs', value: 5, maxUses: 1, createdBy: 'Tester', createdAt: now() });
await put('redeemCodes/TWICE68', { code: 'TWICE68', type: 'orbs', value: 5, maxUses: 2, createdBy: 'Tester', createdAt: now() });
x = await call('admin', 'code', { token: sumi, code: 'ONCE68' });
check('66: a one-use code pays, then it\'s deleted', x.ok && (await doc('redeemCodes/ONCE68')) === null, x);
x = await call('admin', 'code', { token: sumi, code: 'TWICE68' });
const twice = await doc('redeemCodes/TWICE68');
check('66: a two-use code stays after its first use', x.ok && !!twice && twice.uses === 1, { x, twice });
x = await call('admin', 'code', { token: nova, code: 'TWICE68' });
check('66: ...and is deleted by its second', x.ok && (await doc('redeemCodes/TWICE68')) === null, x);
const sumi68 = (await doc('users/Sumi')).orbs, nova68 = (await doc('users/Nova')).orbs;
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Nova', amount: 67, note: 'six seven' });
const giftDoc = x.gift && await doc('loans/' + x.gift.id), novaG = await doc('users/Nova');
check('68: a gift moves the Orbs at once', x.ok && x.orbs === sumi68 - 67 && (await doc('users/Sumi')).orbs === sumi68 - 67 && novaG.orbs === nova68 + 67, { x, sumi68, nova68, after: novaG.orbs });
check('68: ...is kept with the loans, for both histories', !!giftDoc && giftDoc.status === 'gift' && giftDoc.from === 'Sumi' && giftDoc.to === 'Nova' && giftDoc.amount === 67 && giftDoc.note === 'six seven', giftDoc);
check('68: ...and tells Nova (giftIn), with both in each other\'s loanWith', novaG.giftIn && novaG.giftIn.from === 'Sumi' && novaG.giftIn.amount === 67 && novaG.loanWith.includes('Sumi') && (await doc('users/Sumi')).loanWith.includes('Nova'), novaG);
x = await call('admin', 'loan', { token: sumi, action: 'check', with: 'Nova' });
check('68: the gift comes back in the loan list', x.ok && x.loans.some(l => l.status === 'gift' && l.amount === 67), x);
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Nova', amount: sumi68 });
check('68: never more than you have', x.status === 402, x);
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Sumi', amount: 5 });
const self68 = x.status;
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Nova', amount: 1.5 });
check('68: not to yourself, and only whole Orbs', self68 === 400 && x.status === 400, { self68, x });
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'NoSuchPerson', amount: 5 });
check('68: not to an account that isn\'t there', x.status === 404, x);
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['infOrbs'], true]] }] });
const testerOrbs = (await doc('users/Tester')).orbs, air68 = (await doc('users/Air')).orbs;
x = await call('admin', 'loan', { token: tester, action: 'gift', to: 'Air', amount: 1e12 });
check('68: infinite Orbs give without running out', x.ok && (await doc('users/Tester')).orbs === testerOrbs && (await doc('users/Air')).orbs === air68 + 1e12, x);
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['infOrbs'], false]] }] });

const seenFrom = async (addr, tok = tester) => (await (await fetch(`${API}/admin/seen`, { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Test-IP': addr }, body: JSON.stringify({ token: tok }) })).json()).id;
const v6a = await seenFrom('2601:abc:def:1:aaaa:bbbb:cccc:1'), v6b = await seenFrom('2601:abc:def:1::77'), v6c = await seenFrom('2601:abc:def:2::1');
check('69: two addresses in one IPv6 network are one entry (its /64)', !!v6a && v6a === v6b && v6c !== v6a, { v6a, v6b, v6c });
check('69: an IPv4 address keeps the id it always had', (await seenFrom('203.0.113.9')) === 'ip_' + crypto.createHmac('sha256', crypto.createHash('sha256').update('frixion-ip:test-ip-key').digest()).update('203.0.113.9').digest('hex').slice(0, 24));
const oldId = 'ip_' + crypto.createHmac('sha256', crypto.createHash('sha256').update('frixion-ip:test-ip-key').digest()).update('2601:abc:def:9::5').digest('hex').slice(0, 24);
await put('bannedIps/' + oldId, { reason: 'old ban', at: Date.now() });
x = await (await fetch(`${API}/admin/ip`, { headers: { 'X-Test-IP': '2601:abc:def:9::5' } })).json();
check('69: a ban made on one IPv6 address before v4.68 still counts for it', x.banned === true && x.reason === 'old ban', x);
// (2026-12-20) Play as Guest checks the same bans: the ban tool's entries have no banned field, and those got in
const guestFromBanned = await fetch(`${API}/admin/guest`, { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Test-IP': '2601:abc:def:9::5' }, body: '{}' });
check('Play as Guest is refused on a banned network', guestFromBanned.status === 403, { status: guestFromBanned.status, body: await guestFromBanned.text() });

const devBoth = 'dev_' + 'c3'.repeat(16), devOnly = 'dev_' + 'c4'.repeat(16), devBanned = 'dev_' + 'c5'.repeat(16), netBoth = 'ip_' + 'ab'.repeat(12);
await put('devices/' + devBoth, { id: devBoth, accounts: ['Tester', 'Sumi'], name: 'Windows PC' });
await put('devices/' + devOnly, { id: devOnly, accounts: ['Sumi'], name: 'Windows PC' });
await put('devices/' + devBanned, { id: devBanned, accounts: ['Sumi'], name: 'Windows PC', banned: true });
await put('ips/' + netBoth, { accounts: ['Sumi', 'Tester'], label: '198.51.x.x' });
x = await call('admin', 'unlink', { token: sumi, kind: 'devices', ids: [devBoth], account: 'Tester' });
check('69: only the Owner can take accounts off', x.status === 403, x);
x = await call('admin', 'unlink', { token: tester, kind: 'devices', ids: [devBoth, devOnly, devBanned], account: 'Sumi' });
const [dBoth, dOnly, dBanned] = [await doc('devices/' + devBoth), await doc('devices/' + devOnly), await doc('devices/' + devBanned)];
check('69: Sumi is taken off the devices; an entry left empty goes, a banned one stays (with its ban)',
  x.ok && x.changed === 3 && dBoth.accounts.join() === 'Tester' && dOnly === null && !!dBanned && dBanned.banned === true && dBanned.accounts.length === 0, { x, dBoth, dOnly, dBanned });
x = await call('admin', 'unlink', { token: tester, kind: 'ips', ids: [netBoth], account: 'Sumi' });
check('69: ...and off a network', x.ok && (await doc('ips/' + netBoth)).accounts.join() === 'Tester', x);
x = await call('admin', 'unlink', { token: tester, kind: 'ips', ids: ['not-an-id'], account: 'Sumi' });
check('69: nothing happens with ids that aren\'t ids', x.status === 400, x);

section('v4.69 on the server: Grow a Garden trades, webhooks');
await rpc('fx_commit', { writes: [
  { path: 'users/Sumi', updatePaths: [[['tb', 'ggBackpack'], { seeds: { carrot: 3 }, sprinklers: { basic: 1 } }]] },
  { path: 'users/Nova', updatePaths: [[['tb', 'ggBackpack'], { seeds: { tomato: 2 }, sprinklers: {} }]] }] });
const trade = (tok, body) => call('admin', 'gagtrade', { token: tok, ...body });
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 5 } }, want: {} });
check('65: no offering more than your backpack holds', x.status === 409, x);
x = await trade(sumi, { action: 'offer', to: 'Sumi', give: { seeds: { carrot: 1 } } });
const selfOffer = x.status;
x = await trade(sumi, { action: 'offer', to: 'Nova', give: {}, want: {} });
const emptyOffer = x.status;
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 1.5 } } });
check('65: not to yourself, not empty, whole numbers only', selfOffer === 400 && emptyOffer === 400 && x.status === 400, { selfOffer, emptyOffer, x });
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 2 } }, want: { seeds: { tomato: 1 } }, note: 'carrots for a tomato' });
const t1 = x.trade && x.trade.id, t1doc = t1 && await doc('gardenTrades/' + t1);
check('65: Sumi offers 2 carrots for a tomato', x.ok && t1doc && t1doc.status === 'open' && t1doc.give.seeds.carrot === 2 && t1doc.want.seeds.tomato === 1 && t1doc.note === 'carrots for a tomato', { x, t1doc });
check('65: ...and Nova is told (ggTradeIn)', (await doc('users/Nova')).ggTradeIn.kind === 'offer' && (await doc('users/Nova')).ggTradeIn.from === 'Sumi');
x = await trade(sumi, { action: 'accept', id: t1 });
check('65: Sumi can\'t accept her own offer', x.status === 403, x);
x = await trade(airTok, { action: 'accept', id: t1 });
check('65: nobody else can either', x.status === 404, x);
x = await trade(nova, { action: 'accept', id: t1 });
check('65: Nova accepts', x.ok && x.trade.status === 'accepted' && (await doc('gardenTrades/' + t1)).status === 'accepted', x);
check('65: ...and Sumi is told', (await doc('users/Sumi')).ggTradeIn.kind === 'accepted');
x = await trade(nova, { action: 'accept', id: t1 });
check('65: only once', x.status === 409, x);
x = await trade(sumi, { action: 'collect', id: t1 });
check('65: Sumi collects what she\'s owed', x.ok && x.trade.fromDone === true && x.trade.want.seeds.tomato === 1, x);
x = await trade(sumi, { action: 'collect', id: t1 });
check('65: ...once', x.status === 409, x);
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { sprinklers: { basic: 1 } }, want: { seeds: { tomato: 9 } } });
const t2 = x.trade && x.trade.id;
x = await trade(nova, { action: 'accept', id: t2 });
check('65: Nova can\'t accept what her backpack can\'t pay', x.status === 409, x);
x = await trade(nova, { action: 'decline', id: t2 });
const declined = x.ok && x.trade.status === 'declined';
x = await trade(sumi, { action: 'collect', id: t2 });
check('65: a declined offer goes back to Sumi once she collects', declined && x.ok && x.trade.give.sprinklers.basic === 1, x);
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 1 } }, want: {} });
const t3 = x.trade && x.trade.id;
x = await trade(sumi, { action: 'cancel', id: t3 });
check('65: Sumi takes an offer back (collected at once)', x.ok && x.trade.status === 'cancelled' && x.trade.fromDone === true, x);
x = await trade(nova, { action: 'accept', id: t3 });
check('65: ...and then it can\'t be accepted', x.status === 409, x);
await rpc('fx_commit', { writes: [{ path: 'users/Nova', updatePaths: [[['hideGarden'], true]] }] });
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 1 } }, want: {} });
check('80 (v4.70): nobody can offer a trade to someone whose garden is private', x.status === 403, x);
await rpc('fx_commit', { writes: [{ path: 'users/Nova', updatePaths: [[['hideGarden'], false]] }] });
// 138: Nova answers an offer with a changed one: Sumi's is turned down and Nova's goes back to her, in one commit
x = await trade(sumi, { action: 'offer', to: 'Nova', give: { seeds: { carrot: 1 } }, want: { seeds: { tomato: 1 } } });
const t4 = x.trade && x.trade.id;
x = await trade(sumi, { action: 'counter', id: t4, give: {}, want: { seeds: { carrot: 1 } } });
check('138: only the one offered can change it', x.status === 403, x);
x = await trade(nova, { action: 'counter', id: t4, give: { seeds: { tomato: 1 } }, want: { seeds: { carrot: 3 } }, note: '3 carrots' });
const t5 = x.counter && x.counter.id, t4doc = await doc('gardenTrades/' + t4), t5doc = t5 && await doc('gardenTrades/' + t5);
check('138: Nova changes it: Sumi\'s is turned down and a new offer goes back to her', x.ok && t4doc.status === 'declined' && t4doc.countered === t5 && t5doc
  && t5doc.from === 'Nova' && t5doc.to === 'Sumi' && t5doc.status === 'open' && t5doc.counterOf === t4 && t5doc.want.seeds.carrot === 3 && t5doc.give.seeds.tomato === 1, { x, t4doc, t5doc });
check('138: ...and Sumi is told', (await doc('users/Sumi')).ggTradeIn.kind === 'counter');
x = await trade(nova, { action: 'counter', id: t4, give: { seeds: { tomato: 1 } }, want: {} });
check('138: ...once', x.status === 409, x);
x = await trade(sumi, { action: 'collect', id: t4 });
check('138: Sumi collects her first offer back', x.ok && x.trade.give.seeds.carrot === 1, x);
x = await trade(nova, { action: 'cancel', id: t5 });
check('138: the changed offer works like any other (Nova takes it back)', x.ok && x.trade.status === 'cancelled', x);

const hookToken = crypto.randomBytes(32).toString('hex');
await put('servers/pcs01/webhooks/wh1', { name: 'Builds', channelId: 'general', avatarUrl: '', tokenHash: crypto.createHash('sha256').update(hookToken).digest('hex'), createdBy: 'Tester', createdAt: now() });
const hook = (tokenPart, body, method = 'POST') => fetch(`${API}/webhooks/pcs01/wh1/${tokenPart}`, { method, headers: { 'Content-Type': 'application/json' }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) })
  .then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
x = await hook(hookToken, { content: 'Build 42 passed', username: 'CI', avatar_url: 'https://example.com/ci.png' });
const hm = x.id && await doc(`servers/pcs01/channels/general/messages/${x.id}`);
check('50: a webhook posts in its channel, as itself', x.ok && hm && hm.uid === 'webhook:wh1' && hm.text === 'Build 42 passed' && hm.ext.src === 'webhook' && hm.ext.name === 'CI' && hm.ext.avatar === 'https://example.com/ci.png', { x, hm });
check('50: ...and the channel knows its newest message (unread dots)', (await doc('servers/pcs01/channels/general')).lastMessage.mid === x.id);
x = await hook(hookToken, { content: 'no name given' });
check('50: without a username it goes by the webhook\'s own name', x.ok && (await doc(`servers/pcs01/channels/general/messages/${x.id}`)).ext.name === 'Builds', x);
x = await hook('b'.repeat(64), { content: 'hi' });
check('50: a wrong token posts nothing', x.status === 404, x);
x = await hook(hookToken, { content: '   ' });
const blank = x.status;
x = await hook(hookToken, null, 'GET');
check('50: nothing to post, or not a POST: refused', blank === 400 && x.status === 405, { blank, x });

// ---------------- functions/api/push ----------------
section('Push notifications (functions/api/push)');
x = await call('push', 'info', null, 'GET');
check('info: ready, with Supabase as its database', x.ready === true && x.db === 'Supabase', x);
const pushed = [];
const pushService = http.createServer((req, res) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => { pushed.push({ url: req.url, headers: req.headers, bytes: Buffer.concat(c).length }); res.writeHead(201); res.end(); }); });
await new Promise(r => pushService.listen(8791, '127.0.0.1', r));
async function deviceOf(id, uid) {   // a browser's subscription: its public key and auth secret, at the fake push service
  const kp = await crypto.webcrypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = Buffer.from(await crypto.webcrypto.subtle.exportKey('raw', kp.publicKey)).toString('base64url');
  await put('pushSubs/' + id, { uid, endpoint: 'http://127.0.0.1:8791/push/' + id, p256dh, auth: crypto.randomBytes(16).toString('base64url'), muted: [], at: Date.now() });
}
await deviceOf('sub-sumi', 'Sumi');
await deviceOf('sub-air', 'Air');
await put('dms/Sumi_Tester/messages/pm1', { uid: 'Tester', username: 'Tester', text: 'push test', createdAt: now() });
x = await call('push', 'send', { kind: 'dm', id: 'Sumi_Tester', mid: 'pm1', uid: 'Tester' });
check('DM: Sumi\'s device gets one', x.status === 200 && pushed.filter(p => p.url === '/push/sub-sumi').length === 1 && !pushed.some(p => p.url === '/push/sub-air'), { x, pushed });
check('DM: encrypted and signed (aes128gcm, VAPID)', !!pushed[0] && pushed[0].headers['content-encoding'] === 'aes128gcm' && /^vapid t=/.test(pushed[0].headers.authorization || ''), pushed[0]);
x = await call('push', 'send', { kind: 'dm', id: 'Sumi_Tester', mid: 'pm1', uid: 'Tester' });
check('DM: a second request sends nothing (the claim counts 2)', x.skipped === 'taken' && pushed.length === 1, x);
await put('servers/pcs01/channels/general/messages/pm2', { uid: 'Tester', username: 'Tester', text: 'hey @Air look', createdAt: now() });
x = await call('push', 'send', { kind: 'ch', sid: 'pcs01', cid: 'general', mid: 'pm2', uid: 'Tester' });
check('channel mention: Air\'s device gets one, Sumi\'s doesn\'t', x.status === 200 && pushed.some(p => p.url === '/push/sub-air') && pushed.filter(p => p.url === '/push/sub-sumi').length === 1, { x, pushed });
await put('users/Air/meta/blocks', { list: ['Sumi', 'Tester'] });
await put('servers/pcs01/channels/general/messages/pm3', { uid: 'Sumi', username: 'Sumi', text: '@Air again', createdAt: now() });
const n0 = pushed.length;
x = await call('push', 'send', { kind: 'ch', sid: 'pcs01', cid: 'general', mid: 'pm3', uid: 'Sumi' });
check('a block counts: nothing to Air from Sumi, whom Air blocked', x.status === 200 && pushed.length === n0, { x, pushed: pushed.slice(n0) });
await put('servers/pcs01/channels/general/messages/pm4', { uid: 'Tester', username: 'Tester', text: '@Air from the Owner', createdAt: now() });
x = await call('push', 'send', { kind: 'ch', sid: 'pcs01', cid: 'general', mid: 'pm4', uid: 'Tester' });
check('...but not against someone ranked above (the Owner still reaches Air)', x.status === 200 && pushed.length === n0 + 1 && pushed[n0].url === '/push/sub-air', { x, pushed: pushed.slice(n0) });
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['dnd'], true]] }] });
const n1 = pushed.length;
await put('dms/Sumi_Tester/messages/pm5', { uid: 'Tester', username: 'Tester', text: 'normal while dnd', createdAt: now() });
x = await call('push', 'send', { kind: 'dm', id: 'Sumi_Tester', mid: 'pm5', uid: 'Tester' });
check('DND on: normal DM does not push to Sumi', x.status === 200 && x.quiet === true && pushed.length === n1, { x, pushed: pushed.slice(n1) });
await put('dms/Sumi_Tester/messages/pm6', { uid: 'Tester', username: 'Tester', text: 'urgent pinganyway', pingAnyway: true, createdAt: now() });
x = await call('push', 'send', { kind: 'dm', id: 'Sumi_Tester', mid: 'pm6', uid: 'Tester' });
check('DND on: /ping (pingAnyway) bypasses DND and pushes to Sumi', x.status === 200 && pushed.length === n1 + 1 && pushed[n1].url === '/push/sub-sumi', { x, pushed: pushed.slice(n1) });
await put('servers/pcs01/channels/general/messages/pm7', { uid: 'Sumi', username: 'Sumi', text: '@Air pinganyway while blocked', pingAnyway: true, createdAt: now() });
const n2 = pushed.length;
x = await call('push', 'send', { kind: 'ch', sid: 'pcs01', cid: 'general', mid: 'pm7', uid: 'Sumi' });
check('pingAnyway still respects blocks (blocked Sumi still cannot push Air)', x.status === 200 && pushed.length === n2, { x, pushed: pushed.slice(n2) });
x = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 1, note: 'hi' });
check('someone on Air\'s block list can\'t gift Air Orbs with a note', x.status === 403, x);
await rpc('fx_commit', { writes: [{ path: 'users/Air/meta/blocks', delete: true }] });   // (later tests send Air things again)
// (2026-12-20) the server keeps /ping's cooldown too (3 s on this test stack, 5 minutes live), for members: a page can
// set pingAnyway on every message itself. The Owner's pings above have no cooldown.
await deviceOf('sub-tester', 'Tester');
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['dnd'], true]] }] });
const pingFromSumi = async mid => {
  await put('dms/Sumi_Tester/messages/' + mid, { uid: 'Sumi', username: 'Sumi', text: 'ping ' + mid, pingAnyway: true, createdAt: now() });
  const before = pushed.length;
  const r = await call('push', 'send', { kind: 'dm', id: 'Sumi_Tester', mid, uid: 'Sumi' });
  return { r, got: pushed.slice(before).filter(p => p.url === '/push/sub-tester').length };
};
await new Promise(r => setTimeout(r, 3200));   // (pm7 above was Sumi's /ping too)
const ping1 = await pingFromSumi('pm8'), ping2 = await pingFromSumi('pm9');
await new Promise(r => setTimeout(r, 3200));
const ping3 = await pingFromSumi('pm10');
check('a member\'s /ping gets through Do Not Disturb, a second one right after doesn\'t, and one after the cooldown does',
  ping1.got === 1 && ping2.got === 0 && ping3.got === 1, { ping1, ping2, ping3 });
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['dnd'], false]] }] });
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['dnd'], false]] }] });
pushService.close();

// ---------------- functions/api/discord ----------------
section('The Discord bridge (functions/api/discord)');
const say = body => fetch(DC + '/test/say', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
const state = () => fetch(DC + '/test/state').then(r => r.json());
x = await call('discord', 'info', null, 'GET');
check('info: answers', x.status === 200, x);
const linkCode = (await call('discord', 'info?sid=pcs01&cid=general', null, 'GET')).code;   // (made by the server, for this channel only)
await say({ author: OWNER, content: 'frixion-link-' + linkCode });
x = await call('discord', 'verify', { sid: 'pcs01', cid: 'general', channel: CHANNEL.id });
check('verify: linked by the Discord server\'s owner', x.channel === CHANNEL.id && typeof x.sig === 'string', x);
// what the page saves next (script.js: the channel's discord field and the discordLinks entry)
await rpc('fx_commit', { writes: [
  { path: 'servers/pcs01/channels/general', updatePaths: [[['discord'], { channel: x.channel, name: x.name, guild: x.guild, since: x.since, sig: x.sig, by: 'Tester', at: Date.now() }]] },
  { path: 'discordLinks/pcs01__general', set: { sid: 'pcs01', cid: 'general', channel: x.channel, at: Date.now() } }] });
await put('servers/pcs01/channels/general/messages/br1', { uid: 'Tester', username: 'Tester', text: 'hello Discord', createdAt: now() });
x = await call('discord', 'send', { sid: 'pcs01', cid: 'general', mid: 'br1', uid: 'Tester' });
let st = await state();
check('send: posted in Discord as Tester', st.posts.some(p => p.content === 'hello Discord' && /Tester/.test(p.username || '')), { x, posts: st.posts });
const br1 = await doc('servers/pcs01/channels/general/messages/br1');
check('send: the message knows its Discord copy (claimed once)', !!br1 && /^\d+$/.test(br1.dc || '') && br1.dcClaim === 1, br1);
await rpc('fx_commit', { writes: [{ path: 'servers/pcs01/channels/general/messages/br1', updatePaths: [[['text'], 'hello Discord (edited)'], [['edited'], true]] }] });
x = await call('discord', 'sync', { sid: 'pcs01', cid: 'general', mid: 'br1', dc: br1.dc });
st = await state();
check('sync: the Discord copy was edited', st.hookEdits.some(e => e.method === 'PATCH' && /edited/.test(e.content || '')), { x, edits: st.hookEdits });
const d1 = await say({ content: 'hi from Discord' });
x = await call('discord', 'pull?sid=pcs01&cid=general', null, 'GET');
const imported = await doc(`servers/pcs01/channels/general/messages/dc_${d1.id}`);
check('pull: the Discord message is in the channel', !!imported && imported.text === 'hi from Discord', { x, imported });
const d2 = await say({ content: 'while nobody watches' });
x = await call('discord', 'tick');
const ticked = await doc(`servers/pcs01/channels/general/messages/dc_${d2.id}`);
check('tick: lists the links and brings it over', x.ok === true && x.links === 1 && !!ticked && ticked.text === 'while nobody watches', { x, ticked });
const ch = await doc('servers/pcs01/channels/general');
check('the channel keeps where the bridge got to (a dotted field)', !!ch.discord && /^\d+$/.test(ch.discord.last || ''), ch.discord);

// ---------------- Helper #107: Shop > Pings ----------------
section('Helper #107: Shop Pings (Owner/Co-Owner only + buy + buyshop + cleanup trigger)');
const rpcAs = (tok, name, args) => fetch(`${SB}/rest/v1/rpc/${name}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: 'local-publishable-key', Authorization: 'Bearer ' + tok },
  body: JSON.stringify(args),
}).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }));
await call('admin', 'claims', { token: tester });
const testerSub = await tokenOf('Tester');
const tsNow = Date.now();
const cp1 = { name: 'Pure Vessel Ping', desc: 'Crisp ping', price: 250, featured: true, src: 'https://res.cloudinary.com/demo/video/upload/v1/pv.mp3', createdBy: 'Tester', createdAt: tsNow };
const cp2 = { name: 'Crystal Ping', desc: 'Second ping', price: 100, featured: false, src: 'https://res.cloudinary.com/demo/video/upload/v1/crystal.mp3', createdBy: 'Sumi', createdAt: tsNow + 1 };
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['op'], true], [['coowner'], false]] }] });
await call('admin', 'claims', { token: await tokenOf('Sumi') });
const sumiAdminTok = await tokenOf('Sumi');
x = await rpcAs(sumiAdminTok, 'fx_commit', { writes: [{ path: 'config/customPings', set: { cp_test1: cp1 }, merge: true }] });
check('107: regular Admin (op) cannot publish to config/customPings', x.status === 403, x);
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['op'], false], [['coowner'], true]] }] });
const sumiCoTok = await tokenOf('Sumi');
x = await rpcAs(sumiCoTok, 'fx_commit', { writes: [{ path: 'config/customPings', set: { cp_co: cp2 }, merge: true }] });
check('107: Co-Owner can publish to config/customPings', x.status === 200, x);
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['op'], false], [['coowner'], false]] }] });
await call('admin', 'claims', { token: await tokenOf('Sumi') });
x = await rpcAs(testerSub, 'fx_commit', { writes: [{ path: 'config/customPings', set: { cp_test1: cp1 } }] });
check('107: Owner can write config/customPings', x.status === 200, x);
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['orbs'], 5000], [['ownedPings'], []], [['equippedPing'], null]] }] });
const airTok0 = await tokenOf('Air');
x = await call('admin', 'buy', { token: airTok0, cat: 'pings', id: 'cp_test1' });
let airP = await doc('users/Air');
check('107: /api/admin/buy works for pings without auto-equipping', x.status === 200 && x.orbs === 4747 && x.fee === 3 && Array.isArray(airP.ownedPings) && airP.ownedPings.includes('cp_test1') && !airP.equippedPing, { x, airP });
await call('admin', 'claims', { token: airTok0 });
const airFreshTok = await tokenOf('Air');
x = await rpcAs(airFreshTok, 'fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['equippedPing'], 'cp_unowned']] }] });
check('107: cannot equip an unowned ping', x.status === 403, x);
x = await rpcAs(airFreshTok, 'fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['equippedPing'], 'cp_test1']] }] });
check('107: user can equip an owned ping', x.status === 200 && (await doc('users/Air')).equippedPing === 'cp_test1', x);
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['orbs'], 1000000000000]] }] });
await rpc('fx_commit', { writes: [{ path: 'config/customPings', set: { cp_test2: cp2 }, merge: true }] });
x = await call('admin', 'buyshop', { token: airFreshTok });
airP = await doc('users/Air');
check('107: buyshop includes unowned pings without overwriting equippedPing', x.status === 200 && Array.isArray(airP.ownedPings) && airP.ownedPings.includes('cp_test2') && airP.equippedPing === 'cp_test1', { x, airP });
await put('config/customPings', { cp_test2: cp2 });
airP = await doc('users/Air');
check('107: deleting a custom ping clears ownedPings and equippedPing via forget_owned_pings trigger', Array.isArray(airP.ownedPings) && !airP.ownedPings.includes('cp_test1') && airP.ownedPings.includes('cp_test2') && !airP.equippedPing, airP);
await rpc('fx_commit', { writes: [{ path: 'config/customPings', delete: true }] });

// ---------------- v4.80: Frixion Bank, Cards, Interest & Account Bricking ----------------
section('v4.80: Frixion Bank, 6-brand cards, +5%/day interest, Casino card payouts & bricking');
await rpc('fx_commit', { writes: [
  { path: 'users/Sumi', updatePaths: [[['orbs'], 25000], [['infOrbs'], false], [['bankBricked'], false], [['op'], false], [['coowner'], false], [['owner'], false], [['casino', 'games'], 0]] },
  { path: 'users/Air', updatePaths: [[['orbs'], 15000], [['infOrbs'], false], [['bankBricked'], false], [['ownedThemes'], []], [['casino', 'games'], 0]] },
  { path: 'referralCodes/bank_user_Sumi', delete: true },
  { path: 'referralCodes/bank_user_Air', delete: true },
  { path: 'referralCodes/bank_user_Tester', delete: true },
  { path: 'referralCodes/bank_user_Nova', set: { mainCardId: '4532000000000009', cardIds: ['4532000000000009'], savedMethods: [{ id: '4532000000000009', addedAt: 1 }], defaultMethodId: '4532000000000009', declines: 0, brickAt: 35, bricked: false, history: [] } },
] });
const bankCall = (tok, action, body = {}) => call('admin', 'bank', { token: tok, action, ...body });
const luhnOk = s => {
  if (!/^\d{16}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let d = Number(s[15 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};

let bSum = await bankCall(sumi, 'summary');
const sumiMain = bSum.cards && bSum.cards.find(c => c.isMain);
const noPayBefore = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 10, side: 'h' });
const novaMig = await bankCall(nova, 'summary');
check('v4.80: new wallet starts with NO default payment method (returns needCard) & legacy wallet migrates',
  bSum.ok && !!sumiMain && sumiMain.avail === 25000 && luhnOk(sumiMain.number) && /^\d{3}$/.test(sumiMain.cvv)
  && bSum.savedMethods.length === 0 && bSum.defaultMethodId === null && noPayBefore.needCard === true
  && novaMig.ok && novaMig.savedMethods.length === 0 && novaMig.defaultMethodId === null,
  { bSum, noPayBefore, novaMig });

await Promise.all([
  bankCall(sumi, 'set_default_method', { cardId: sumiMain.id }),
  bankCall(airFreshTok, 'summary').then(r => bankCall(airFreshTok, 'set_default_method', { cardId: r.cards.find(c => c.isMain).id })),
]);
const delMain = await bankCall(sumi, 'delete', { targetCardId: sumiMain.id });
const xferMain = await bankCall(sumi, 'transfer', { targetCardId: sumiMain.id, to: 'Air' });
check('v4.80: Main Frixion Bank Debit Card cannot be deleted or transferred', delMain.status === 403 && xferMain.status === 403, { delMain, xferMain });

const cVanilla = await bankCall(sumi, 'create', { type: 'gift', brand: 'vanilla_gift', amount: 2000, note: 'Bday' });
const cEquinox = await bankCall(sumi, 'create', { type: 'debit', brand: 'equinox', amount: 2000, note: 'Mono' });
const cMaster = await bankCall(sumi, 'create', { type: 'credit', brand: 'master_bait', limit: 5000, note: 'Line' });
const cGoonity = await bankCall(sumi, 'create', { type: 'gift', brand: 'bank_of_goonity', amount: 1500, note: 'Gift' });
const cOrbex = await bankCall(sumi, 'create', { type: 'debit', brand: 'orb_express', amount: 0, note: 'Empty' });
const cNoLimit = await bankCall(sumi, 'create', { type: 'credit', brand: 'frixion_bank', note: 'NoLim' });
const allSix = [cVanilla, cEquinox, cMaster, cGoonity, cOrbex, cNoLimit];
const expectedPfx = ['4097', '4888', '5419', '4217', '3782', '4532'];
check('v4.80: Gift/Debit/Credit (incl. No-Limit Credit) across all 6 brands with Luhn PAN + 3-digit CVV',
  allSix.every((r, idx) => r.ok && r.card && luhnOk(r.card.number) && r.card.number.startsWith(expectedPfx[idx]) && /^\d{3}$/.test(r.card.cvv))
  && cNoLimit.card.noLimit === true && cNoLimit.card.unlimited === true
  && (await doc('users/Sumi')).orbs === 25000 - 2000 - 2000 - 1500,
  { orbs: (await doc('users/Sumi')).orbs, noLim: cNoLimit.card });

x = await bankCall(sumi, 'topup', { targetCardId: cEquinox.card.id, amount: 500 });
const afterTop = x.ok && x.balance === 2500 && x.orbs === 19000;
x = await bankCall(sumi, 'withdraw', { targetCardId: cEquinox.card.id, amount: 500 });
const wdGift = await bankCall(sumi, 'withdraw', { targetCardId: cGoonity.card.id, amount: 100 });
const redeemGone = await bankCall(airFreshTok, 'redeem_gift', { number: cGoonity.card.number, cvv: cGoonity.card.cvv });
check('v4.80: debit topup/withdraw work; redeem_gift removed (400) & gift card cannot withdraw to Main (400)',
  afterTop && x.ok && x.balance === 2000 && x.orbs === 19500 && wdGift.status === 400 && redeemGone.status === 400,
  { afterTop, x, wdGift, redeemGone });

const airOrbsBeforeShop = (await doc('users/Air')).orbs;
const airBuyWithGift = await call('admin', 'buy', { token: airFreshTok, cat: 'themes', id: 'gsr_th_0001', card: { number: cGoonity.card.number, cvv: cGoonity.card.cvv } });
const goonityAfterShop = await doc('referralCodes/bank_card_' + cGoonity.card.id);
const badCvv = cVanilla.card.cvv === '000' ? '001' : '000';
const wrongCvvRes = await call('admin', 'casino', { token: airFreshTok, game: 'coinflip', bet: 100, side: 'h', card: { number: cVanilla.card.number, cvv: badCvv } });
check('v4.80: others can buy Shop items directly using a Gift Card PAN+CVV; wrong CVV declines with Code 82',
  airBuyWithGift.ok && airBuyWithGift.price > 0 && airBuyWithGift.fee === Math.ceil(airBuyWithGift.price * 2 / 100)
  && goonityAfterShop.balance === 1500 - (airBuyWithGift.totalCharged || airBuyWithGift.price)
  && (await doc('users/Air')).orbs === airOrbsBeforeShop && (await doc('users/Air')).ownedThemes.includes('gsr_th_0001')
  && wrongCvvRes.status === 400 && wrongCvvRes.declined === true && wrongCvvRes.code === '82',
  { airBuyWithGift, goonityAfterShop, wrongCvvRes });

// Casino wins go back onto the paying card (Gift, No-Limit Credit, and stateful Mines on Debit)
const sumiMainPreCasino = (await doc('users/Sumi')).orbs;
let vanWin = null, vanTries = 0;
for (let k = 0; k < 25; k++) {
  vanTries++;
  const r = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 100, side: 'h', card: { number: cVanilla.card.number, cvv: cVanilla.card.cvv } });
  if (r.payout > 0) { vanWin = r; break; }
}
const vanDocPost = await doc('referralCodes/bank_card_' + cVanilla.card.id);
check('v4.80: instant Casino win paid with Gift Card lands on Gift Card (Main Orbs untouched)',
  !!vanWin && vanWin.payout === 194 && vanDocPost.balance === 2000 - vanTries * 100 + 194 && (await doc('users/Sumi')).orbs === sumiMainPreCasino,
  { vanWin, vanTries, vanBal: vanDocPost.balance, sumiOrbs: (await doc('users/Sumi')).orbs });

// No-Limit credit card: big bet > 10k works, win pays down owed then credits surplus to card.balance
const nlStart = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 15000, side: 'h', cardId: cNoLimit.card.id });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/bank_card_' + cNoLimit.card.id, updatePaths: [[['owed'], 50], [['balance'], 0], [['lastInterestAt'], Date.now()]] }] });
let nlWin = null, nlTries = 0;
for (let k = 0; k < 25; k++) {
  nlTries++;
  const r = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 200, side: 'h', cardId: cNoLimit.card.id });
  if (r.payout > 0) { nlWin = r; break; }
}
const nlDocPost = await doc('referralCodes/bank_card_' + cNoLimit.card.id);
const expectedNlNet = -50 - (nlTries - 1) * 200 + (388 - 200);
check('v4.80: No-Limit Credit Card supports >10k spend & Casino win pays down owed then adds surplus balance',
  nlStart.status === 200 && !!nlWin && (nlDocPost.balance - nlDocPost.owed) === expectedNlNet
  && (nlTries === 1 ? nlDocPost.owed === 0 && nlDocPost.balance === 138 : true) && (await doc('users/Sumi')).orbs === sumiMainPreCasino,
  { nlStart, nlWin, nlTries, nlDocPost });

// Stateful Mines game paid with Equinox Debit Card -> cashout payout goes to Equinox Debit Card
let minesWin = null, minesTries = 0;
for (let k = 0; k < 5; k++) {
  minesTries++;
  const ms = await call('admin', 'casino', { token: sumi, game: 'mines', action: 'start', bet: 100, mines: 1, cardId: cEquinox.card.id });
  const step = await call('admin', 'casino', { token: sumi, game: 'mines', action: 'step', ticket: ms.ticket, path: [0] });
  if (!step.over) {
    minesWin = await call('admin', 'casino', { token: sumi, game: 'mines', action: 'cashout', ticket: ms.ticket, path: [0] });
    break;
  }
}
const eqDocPost = await doc('referralCodes/bank_card_' + cEquinox.card.id);
check('v4.80: stateful Mines cashout paid with Debit Card lands on that Debit Card (Main Orbs untouched)',
  !!minesWin && minesWin.payout > 100 && eqDocPost.balance === 2000 - minesTries * 100 + minesWin.payout && (await doc('users/Sumi')).orbs === sumiMainPreCasino,
  { minesWin, minesTries, eqDocPost, sumiOrbs: (await doc('users/Sumi')).orbs });

// Capped credit card: +5%/real-day interest, lock transfer/delete while owed > 0, then pay_credit settles it
x = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 1000, side: 'h', cardId: cMaster.card.id });
if (x.payout > 0) {
  // Won on coinflip -> make sure owed > 0 by losing once or writing owed directly
  await rpc('fx_commit', { writes: [{ path: 'referralCodes/bank_card_' + cMaster.card.id, updatePaths: [[['owed'], 1000], [['balance'], 0], [['lastInterestAt'], Date.now()]] }] });
}
const xferOwed = await bankCall(sumi, 'transfer', { targetCardId: cMaster.card.id, to: 'Air' });
const delOwed = await bankCall(sumi, 'delete', { targetCardId: cMaster.card.id });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/bank_card_' + cMaster.card.id, updatePaths: [[['lastInterestAt'], Date.now() - 2 * 86400000 - 60000]] }] });
const sumAfter2d = await bankCall(sumi, 'summary');
const creditWithInt = sumAfter2d.cards.find(c => c.id === cMaster.card.id);
const sumiBeforePay = (await doc('users/Sumi')).orbs;
const paidBill = await bankCall(sumi, 'pay_credit', { targetCardId: cMaster.card.id, amount: 'full', cardId: sumiMain.id });
check('v4.80: credit card compounds +5%/real-day interest, blocks delete/transfer until paid, then pay_credit settles it',
  xferOwed.status === 409 && delOwed.status === 409 && creditWithInt && creditWithInt.owed === Math.ceil(1000 * 1.05 * 1.05)
  && paidBill.ok && paidBill.owed === 0 && paidBill.orbs === sumiBeforePay - Math.ceil(1000 * 1.05 * 1.05),
  { xferOwed, delOwed, creditWithInt, paidBill });

x = await bankCall(sumi, 'transfer', { targetCardId: cEquinox.card.id, to: 'Air' });
const airSummary = await bankCall(airFreshTok, 'summary');
check('v4.80: non-main card transfers cleanly to another user',
  x.ok && airSummary.cards.some(c => c.id === cEquinox.card.id), { x, airCardIds: airSummary.cards.map(c => c.id) });

// Bricking (30-40+ declines), Co-Owner bricked vs Real Owner immune, 0-balance No-Limit Credit refused, 70-90% drain unbricks
await rpc('fx_commit', { writes: [
  { path: 'users/Sumi', updatePaths: [[['orbs'], 5], [['bankBricked'], false]] },
  { path: 'referralCodes/bank_card_' + cNoLimit.card.id, updatePaths: [[['balance'], 0], [['owed'], 0], [['lastInterestAt'], null]] },
] });
await bankCall(sumi, 'set_default_method', { cardId: sumiMain.id });
let brickRes = null;
for (let i = 0; i < 42; i++) {
  const r = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 5000, side: 'h' });
  if (r.bricked) { brickRes = r; break; }
}
const blkEarn = await call('admin', 'earn', { token: sumi, n: 10 });
const blkCasino = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 10, side: 'h' });
const zeroDebitAdd = await bankCall(sumi, 'add_method', { number: cOrbex.card.number, cvv: cOrbex.card.cvv });
const zeroNoLimAdd = await bankCall(sumi, 'add_method', { number: cNoLimit.card.number, cvv: cNoLimit.card.cvv });
check('v4.80: 30-40+ declines brick account; 0-balance Debit & 0-balance No-Limit Credit cannot unbrick',
  !!brickRes && brickRes.bricked === true && brickRes.declines >= 30 && brickRes.declines <= 40
  && blkEarn.status === 402 && blkCasino.bricked === true && zeroDebitAdd.bricked === true && zeroNoLimAdd.bricked === true,
  { brickRes, blkEarn, zeroDebitAdd, zeroNoLimAdd });

const recGift = await bankCall(airFreshTok, 'create', { type: 'gift', brand: 'equinox', amount: 10000, note: 'Bailout' });
const unbrickRes = await bankCall(sumi, 'add_method', { number: recGift.card.number, cvv: recGift.card.cvv });
const recAfter = await doc('referralCodes/bank_card_' + recGift.card.id);
const earnAfterUnbrick = await call('admin', 'earn', { token: sumi, n: 10 });
check('v4.80: funded card drains 70%-90% and unbricks account',
  unbrickRes.ok && unbrickRes.unbricked === true && unbrickRes.drainPct >= 70 && unbrickRes.drainPct <= 90
  && unbrickRes.drained === Math.floor(10000 * unbrickRes.drainPct / 100) && recAfter.balance === 10000 - unbrickRes.drained
  && (await doc('users/Sumi')).bankBricked === false && earnAfterUnbrick.status === 200,
  { unbrickRes, recAfter, earnAfterUnbrick });

await bankCall(sumi, 'set_default_method', { cardId: sumiMain.id });
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['coowner'], true], [['owner'], false], [['orbs'], 5]] }] });
let coBrick = null;
for (let i = 0; i < 42; i++) {
  const r = await call('admin', 'casino', { token: sumi, game: 'coinflip', bet: 5000, side: 'h' });
  if (r.bricked) { coBrick = r; break; }
}
check('v4.80: Co-Owner (non-Owner) CAN be bricked on 30-40+ declines',
  !!coBrick && coBrick.bricked === true && coBrick.declines >= 30 && coBrick.declines <= 40, coBrick);
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['coowner'], false], [['bankBricked'], false]] }] });

await bankCall(tester, 'summary');
const testerMain = (await bankCall(tester, 'summary')).cards.find(c => c.isMain);
await bankCall(tester, 'set_default_method', { cardId: testerMain.id });
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['owner'], true], [['infOrbs'], false], [['orbs'], 5], [['bankBricked'], false], [['casino', 'games'], 0]] }] });
let ownerBrickSeen = false, ownerLastDec = null;
for (let i = 0; i < 42; i++) {
  const r = await call('admin', 'casino', { token: tester, game: 'coinflip', bet: 5000, side: 'h' });
  ownerLastDec = r;
  if (r.bricked) ownerBrickSeen = true;
}
const ownerSummary = await bankCall(tester, 'summary');
const ownerEarn = await call('admin', 'earn', { token: tester, n: 10 });
check('v4.80: Real Owner (owner: true) is NEVER bricked even after 42+ declines',
  (await doc('users/Tester')).owner === true && !ownerBrickSeen && ownerLastDec && ownerLastDec.declines >= 42
  && ownerSummary.ok && ownerSummary.bricked === false && ownerEarn.status === 200,
  { ownerLastDec, ownerSummary, ownerEarn });

// ---------------- v4.81: SapphireAI (FrixionAI) ----------------
section('v4.81 SapphireAI (FrixionAI)');
const infoNow = await call('admin', 'info', null, 'GET');
check('v4.81: /api/admin/info reports AI configured without leaking keys',
  infoNow.status === 200 && infoNow.ai && infoNow.ai.configured === true && !JSON.stringify(infoNow).includes('mock-key'),
  infoNow);

// 1. Puter model lineup + standard 20k quota + ET midnight reset + 5 Sapphire models (Bolt 0.4x, Flux default 1x, Core/Null/Spark locked) + <think> strip
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['owner'], false], [['coowner'], false], [['premiumUntil'], null]] }] });
const airAi0 = await call('admin', 'ai', { token: airTok, action: 'status' });
const resetEtHour = airAi0 && airAi0.quota && new Date(airAi0.quota.resetsAt).getUTCHours();
check('v4.81: standard user (Air) gets 20k/5k/5 limits, midnight ET reset, Puter mode, & all 5 named Sapphire models',
  airAi0.ok && airAi0.configured === true && airAi0.mode === 'puter'
  && Array.isArray(airAi0.providers) && airAi0.providers.includes('puter')
  && airAi0.puter && airAi0.puter.connected === false && airAi0.puter.mockBypass === true
  && airAi0.quota && airAi0.quota.unlimited === false
  && airAi0.quota.limit === 20000 && airAi0.quota.remaining === 20000 && airAi0.quota.tier === 'standard'
  && (resetEtHour === 4 || resetEtHour === 5)
  && airAi0.limits && airAi0.limits.maxPromptChars === 5000 && airAi0.limits.maxChats === 5
  && Array.isArray(airAi0.models) && airAi0.models.length === 5
  && airAi0.models.some(m => m.id === 'sapphire-4-null' && m.name === 'Sapphire 4 Null' && m.premiumOnly && !m.legacy && m.tokenMultiplier === 5)
  && airAi0.models.some(m => m.id === 'sapphire-4-core' && m.name === 'Sapphire 4 Core' && m.premiumOnly && !m.legacy && m.tokenMultiplier === 3)
  && airAi0.models.some(m => m.id === 'sapphire-4-flux' && m.name === 'Sapphire 4 Flux' && m.default && !m.legacy && m.tokenMultiplier === 1)
  && airAi0.models.some(m => m.id === 'sapphire-4-bolt' && m.name === 'Sapphire 4 Bolt' && m.tokenMultiplier === 0.4 && !m.legacy)
  && airAi0.models.some(m => m.id === 'sapphire-3.8-spark' && m.name === 'Sapphire 3.8 Spark' && m.legacy === true && m.premiumOnly === true && m.tokenMultiplier === 1.5)
  && airAi0.models.every(m => !m.costTag)
  && Array.isArray(airAi0.efforts) && airAi0.efforts.some(e => e.id === 'max')
  && Array.isArray(airAi0.perms) && airAi0.perms.length === 3 && ['manual', 'auto', 'turbo'].every(id => airAi0.perms.some(p => p.id === id)),
  { airAi0, resetEtHour });

const airNullBlocked = await call('admin', 'ai', { token: airTok, action: 'send', model: 'sapphire-4-null', prompt: 'Try Null flagship' });
const airCoreBlocked = await call('admin', 'ai', { token: airTok, action: 'send', model: 'sapphire-4-core', prompt: 'Try Core model' });
const airSparkBlocked = await call('admin', 'ai', { token: airTok, action: 'send', model: 'sapphire-3.8-spark', prompt: 'Try legacy Spark' });
const airPromptTooLong = await call('admin', 'ai', { token: airTok, action: 'send', prompt: 'x'.repeat(5001) });
check('v4.81: standard user is blocked from Sapphire 4 Null, Core & legacy 3.8 Spark (403) and >5,000 char prompts (400 AI_PROMPT_LIMIT)',
  airNullBlocked.status === 403 && airNullBlocked.code === 'AI_MODEL_PREMIUM'
  && airCoreBlocked.status === 403 && airCoreBlocked.code === 'AI_MODEL_PREMIUM'
  && airSparkBlocked.status === 403 && airSparkBlocked.code === 'AI_MODEL_PREMIUM'
  && airPromptTooLong.status === 400 && airPromptTooLong.code === 'AI_PROMPT_LIMIT',
  { airNullBlocked, airCoreBlocked, airSparkBlocked, airPromptTooLong });

const aiFallback = await call('admin', 'ai', { token: airTok, action: 'send', prompt: 'Hello [MOCK_429_KEY1] [MOCK_THINK] [MOCK_TOKENS:500]' });
const airBolt = await call('admin', 'ai', { token: airTok, action: 'send', model: 'sapphire-4-bolt', prompt: 'Cheaper run [MOCK_TOKENS:500]' });
check('v4.81: multi-key 429 falls back cleanly, strips [[TITLE:]] & <think>, and Sapphire 4 Bolt bills 0.4x cheaper tokens',
  aiFallback.ok && aiFallback.reply.includes('mock-key-2') && !aiFallback.reply.includes('[[TITLE:') && !aiFallback.reply.includes('<think>')
  && aiFallback.chat && aiFallback.chat.title === 'Smart Auto Title' && aiFallback.tokensUsed === 500
  && airBolt.ok && airBolt.tokensUsed === 200 && airBolt.quota.used === 700 && airBolt.quota.remaining === 19300
  && airBolt.chats.length === 2,
  { aiFallback, airBolt });

// Standard 5-chat cap (including archived chats) before exhausting tokens
for (let k = 3; k <= 5; k++) {
  await call('admin', 'ai', { token: airTok, action: 'send', prompt: `Standard chat ${k} [MOCK_TOKENS:10]` });
}
await call('admin', 'ai', { token: airTok, action: 'update_chat', chatId: aiFallback.chatId, archived: true, pinned: true, unread: true });
const airChat6Blocked = await call('admin', 'ai', { token: airTok, action: 'send', prompt: '6th chat should block [MOCK_TOKENS:10]' });
check('v4.81: standard user is capped at 5 saved chats (archived chats still count)',
  airChat6Blocked.status === 409 && airChat6Blocked.code === 'AI_CHAT_LIMIT',
  airChat6Blocked);

const aiExhaust = await call('admin', 'ai', { token: airTok, action: 'send', chatId: aiFallback.chatId, prompt: 'Spend the rest [MOCK_TOKENS:20000]' });
const aiBlocked = await call('admin', 'ai', { token: airTok, action: 'send', chatId: aiFallback.chatId, prompt: 'One more' });
check('v4.81: standard user hits 429 AI_LIMIT once 20,000 daily tokens are used (midnight ET message)',
  aiExhaust.ok && aiExhaust.quota.used === 20000 && aiExhaust.quota.remaining === 0
  && aiBlocked.status === 429 && aiBlocked.code === 'AI_LIMIT' && /midnight ET/i.test(aiBlocked.error),
  { aiExhaust, aiBlocked });

// 2. Co-Owner (even without Premium & NOT on inf tokens) gets 1,000,000 tokens/day, INFINITE saved chats & Sapphire 4 Null
const seedCo27 = Array.from({ length: 27 }, (_, idx) => ({
  id: `seed_c_${idx}`,
  title: `Co Chat ${idx + 1}`,
  createdAt: Date.now() - (idx + 1) * 1000,
  updatedAt: Date.now() - (idx + 1) * 1000,
  messages: [{ role: 'user', text: 'hi', at: Date.now() }],
}));
await rpc('fx_commit', { writes: [
  { path: 'users/Sumi', updatePaths: [[['coowner'], true], [['owner'], false], [['premiumUntil'], null]] },
  { path: 'aiChats/Sumi', set: { chats: seedCo27, at: new Date().toISOString() } },
] });
const coAi = await call('admin', 'ai', { token: sumi, action: 'status' });
const coNull = await call('admin', 'ai', { token: sumi, action: 'send', model: 'sapphire-4-null', prompt: 'Co-owner 28th chat on Null [MOCK_TOKENS:1000]' });
check('v4.81: Co-Owner ALWAYS gets 1M tokens/day, infinite saved chats (28+) & Sapphire 4 Null (5x token cost, fast reply -> slow:false)',
  coAi.ok && coAi.quota.unlimited === false && coAi.quota.limit === 1000000 && coAi.quota.tier === 'coowner'
  && coAi.limits.maxChats === null && coAi.limits.maxPromptChars === 5000
  && coNull.ok && coNull.tokensUsed === 5000 && coNull.slow === false
  && coNull.quota.used === 5000 && coNull.quota.remaining === 995000 && coNull.chats.length === 28,
  { coAi, coNull });

// 3. Premium user (non-CoOwner) gets 5x daily tokens (100k), 10k char prompts, 25 saved chats, Sapphire 4 Null & Max effort
await rpc('fx_commit', { writes: [
  { path: 'users/Sumi', updatePaths: [[['coowner'], false], [['premiumUntil'], Date.now() + 86400000]] },
  { path: 'aiUsage/Sumi', set: { day: '2000-01-01', used: 0, totalAllTime: 0 } },
  { path: 'aiChats/Sumi', set: { chats: [], at: new Date().toISOString() } },
] });
const premAi0 = await call('admin', 'ai', { token: sumi, action: 'status' });
const premPromptOver = await call('admin', 'ai', { token: sumi, action: 'send', prompt: 'p'.repeat(10001) });
const premAi1 = await call('admin', 'ai', { token: sumi, action: 'send', model: 'sapphire-4-null', effort: 'max', prompt: `${'a'.repeat(9500)} [MOCK_TOKENS:6000]` });
check('v4.81: Premium gets 10k char prompts, unlocks Sapphire 4 Null (5x -> 30,000 tokens) + Max effort',
  premAi0.quota.limit === 100000 && premAi0.quota.tier === 'plus' && premAi0.limits.tier === 'premium'
  && premAi0.limits.maxPromptChars === 10000 && premAi0.limits.maxChats === 25
  && premPromptOver.status === 400 && premPromptOver.code === 'AI_PROMPT_LIMIT'
  && premAi1.ok && premAi1.chat.model === 'sapphire-4-null' && premAi1.chat.effort === 'max'
  && premAi1.tokensUsed === 30000 && premAi1.quota.used === 30000 && premAi1.quota.remaining === 70000,
  { premAi0, premPromptOver, premAi1 });

// Seed to 24 total chats for Sumi, verify 25th succeeds and 26th returns 409 AI_CHAT_LIMIT
const seed24 = Array.from({ length: 24 }, (_, idx) => ({
  id: `seed_p_${idx}`,
  title: `Prem Chat ${idx + 1}`,
  createdAt: Date.now() - (idx + 1) * 1000,
  updatedAt: Date.now() - (idx + 1) * 1000,
  messages: [{ role: 'user', text: 'hi', at: Date.now() }],
}));
await rpc('fx_commit', { writes: [{ path: 'aiChats/Sumi', set: { chats: seed24, at: new Date().toISOString() } }] });
const premChat25 = await call('admin', 'ai', { token: sumi, action: 'send', prompt: 'Chat 25 [MOCK_TOKENS:5000]' });
const premChat26Blocked = await call('admin', 'ai', { token: sumi, action: 'send', prompt: 'Chat 26 blocked' });
const premAi2 = await call('admin', 'ai', { token: sumi, action: 'send', chatId: premChat25.chatId, prompt: 'Fill cap [MOCK_TOKENS:75000]' });
const premAiBlocked = await call('admin', 'ai', { token: sumi, action: 'send', chatId: premChat25.chatId, prompt: 'Past 100k' });
check('v4.81: Premium allows 25 saved chats & blocks 26th (409), and blocks past 100,000 tokens (429)',
  premChat25.ok && premChat25.chats.length === 25
  && premChat26Blocked.status === 409 && premChat26Blocked.code === 'AI_CHAT_LIMIT'
  && premAi2.ok && premAi2.quota.used === 100000 && premAi2.quota.remaining === 0
  && premAiBlocked.status === 429 && premAiBlocked.code === 'AI_LIMIT',
  { premChat25, premChat26Blocked, premAi2, premAiBlocked });

// 4. Real Owner does NOT auto-get infinite tokens; Owner Infinite AI Tokens panel controls who gets ∞ (incl. self)
const seedOwner26 = Array.from({ length: 26 }, (_, idx) => ({
  id: `seed_o_${idx}`,
  title: `Owner Chat ${idx + 1}`,
  createdAt: Date.now() - (idx + 1) * 1000,
  updatedAt: Date.now() - (idx + 1) * 1000,
  messages: [{ role: 'user', text: 'hi', at: Date.now() }],
}));
await rpc('fx_commit', { writes: [
  { path: 'users/Tester', updatePaths: [[['premiumUntil'], null]] },
  { path: 'aiChats/Tester', set: { chats: seedOwner26, at: new Date().toISOString() } },
] });
const ownerDefault = await call('admin', 'ai', { token: tester, action: 'status' });
const airInfDenied = await call('admin', 'ai', { token: airTok, action: 'inf_set', target: 'Air', on: true });
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['coowner'], true], [['owner'], false]] }] });
const coInfDenied = await call('admin', 'ai', { token: sumi, action: 'inf_list' });
const grantSelfInf = await call('admin', 'ai', { token: tester, action: 'inf_set', target: 'Tester', on: true });
const grantAirInf = await call('admin', 'ai', { token: tester, action: 'inf_set', target: 'Air', on: true });
const ownerAi1 = await call('admin', 'ai', { token: tester, action: 'send', prompt: `${'z'.repeat(15000)} [MOCK_TOKENS:150000]` });
const ownerAi2 = await call('admin', 'ai', { token: tester, action: 'send', prompt: 'Chat #28 [MOCK_TOKENS:50000]' });
const airAfterInf = await call('admin', 'ai', { token: airTok, action: 'send', chatId: aiFallback.chatId, prompt: 'Now Air has inf [MOCK_TOKENS:100]' });
const revokeSelfInf = await call('admin', 'ai', { token: tester, action: 'inf_set', target: 'Tester', on: false });
const ownerAfterRevoke = await call('admin', 'ai', { token: tester, action: 'status' });
check('v4.81: Owner defaults to 2.5M tokens, Infinite AI Tokens is Owner-only & toggles self/others, and normal responses have slow:false',
  ownerDefault.ok && ownerDefault.quota.unlimited === false && ownerDefault.quota.limit === 2500000 && ownerDefault.quota.tier === 'owner'
  && ownerDefault.limits.maxPromptChars === null && ownerDefault.limits.maxChats === null
  && airInfDenied.status === 403 && coInfDenied.status === 403
  && grantSelfInf.ok && grantSelfInf.users.Tester === true && grantAirInf.users.Air === true
  && ownerAi1.ok && ownerAi1.quota.unlimited === true && ownerAi1.quota.used === 150000
  && ownerAi2.ok && ownerAi2.quota.used === 200000 && ownerAi2.slow === false && ownerAi2.chats.length === 28
  && airAfterInf.ok && airAfterInf.quota.unlimited === true
  && revokeSelfInf.ok && ownerAfterRevoke.quota.unlimited === false && ownerAfterRevoke.quota.limit === 2500000,
  { ownerDefault, airInfDenied, coInfDenied, grantSelfInf, ownerAi1, ownerAi2, airAfterInf, revokeSelfInf, ownerAfterRevoke });

// Reset !inf_tokens cleanly for subsequent tests
await call('admin', 'ai', { token: tester, action: 'inf_set', target: 'Air', on: false });

// 5. Chat CRUD (update_chat pin/archive/unread/title, rename_chat, cross-user isolation, delete_chat & clear_chats)
const patched = await call('admin', 'ai', { token: tester, action: 'update_chat', chatId: ownerAi1.chatId, pinned: true, unread: true, archived: true, title: 'Patched Title' });
const ren = await call('admin', 'ai', { token: tester, action: 'rename_chat', chatId: ownerAi1.chatId, title: 'Renamed Chat' });
const crossDel = await call('admin', 'ai', { token: airTok, action: 'delete_chat', chatId: ownerAi1.chatId });
const ownerStatusAfterCross = await call('admin', 'ai', { token: tester, action: 'status' });
const delOne = await call('admin', 'ai', { token: tester, action: 'delete_chat', chatId: ownerAi2.chatId });
const clrAll = await call('admin', 'ai', { token: tester, action: 'clear_chats' });
check('v4.81: update_chat (pin/unread/archived/title), rename_chat, cross-user isolation, delete_chat & clear_chats work',
  patched.ok && patched.chat && patched.chat.pinned === true && patched.chat.unread === true
  && patched.chat.archived === true && patched.chat.title === 'Patched Title'
  && ren.ok && ren.chats.some(c => c.id === ownerAi1.chatId && c.title === 'Renamed Chat')
  && crossDel.ok && ownerStatusAfterCross.chats.length === 28
  && delOne.ok && delOne.chats.length === 27
  && clrAll.ok && clrAll.chats.length === 0,
  { patched, ren, crossDel, ownerStatusAfterCross, delOne, clrAll });

// 6. Unauthenticated Puter request returns 401 PUTER_AUTH_REQUIRED cleanly without creating a chat
const adminMod = await import('../../functions/api/admin/[[path]].js');
const noPuterAuthRes = await adminMod.onRequest({
  request: new Request('http://127.0.0.1:8788/api/admin/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token: tester, action: 'send', prompt: 'hello' }),
  }),
  env: {
    SUPABASE_URL: SB, SUPABASE_SECRET_KEY: SECRET,
    FIRESTORE_URL: 'http://127.0.0.1:8080/v1/projects/liquidalt/databases/(default)/documents',
    FIRESTORE_BEARER: 'owner',
    AUTH_URL: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/liquidalt',
    TEST_TOKENS: '1',
  },
  params: { path: ['ai'] },
});
const noPuterAuthJson = await noPuterAuthRes.json().catch(() => ({}));
check('v4.81: Puter-only mode fails cleanly with 401 PUTER_AUTH_REQUIRED when user has no Puter token',
  noPuterAuthRes.status === 401 && noPuterAuthJson.code === 'PUTER_AUTH_REQUIRED' && noPuterAuthJson.puterNeedsAuth === true && noPuterAuthJson.configured === true,
  { status: noPuterAuthRes.status, noPuterAuthJson });

// 6b. Slow detection requires ~5-6x slower latency (AI_SLOW_THRESHOLD_MS), NOT a fast 429 retry
const slowTestEnv = {
  SUPABASE_URL: SB,
  SUPABASE_SECRET_KEY: SECRET,
  FIRESTORE_URL: 'http://127.0.0.1:8080/v1/projects/liquidalt/databases/(default)/documents',
  FIRESTORE_BEARER: 'owner',
  AUTH_URL: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/liquidalt',
  TEST_TOKENS: '1',
  AI_TEST_URL: 'http://127.0.0.1:8792/v1/chat/completions',
  AI_TEST_KEYS: 'mock-key-1,mock-key-2',
  AI_SLOW_THRESHOLD_MS: '500',
};
const fastRetryRes = await adminMod.onRequest({
  request: new Request('http://127.0.0.1:8788/api/admin/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token: tester, action: 'send', model: 'sapphire-4-null', prompt: 'Fast failover [MOCK_429_KEY1] [MOCK_TOKENS:20]' }),
  }),
  env: slowTestEnv,
  params: { path: ['ai'] },
});
const fastRetryJson = await fastRetryRes.json().catch(() => ({}));
const trueSlowRes = await adminMod.onRequest({
  request: new Request('http://127.0.0.1:8788/api/admin/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token: tester, action: 'send', model: 'sapphire-4-flux', prompt: 'Truly slow [MOCK_SLOW_MS:650] [MOCK_TOKENS:20]' }),
  }),
  env: slowTestEnv,
  params: { path: ['ai'] },
});
const trueSlowJson = await trueSlowRes.json().catch(() => ({}));
await call('admin', 'ai', { token: tester, action: 'clear_chats' });
check('v4.81: slow flag stays false on fast 429 retry & flips true only past AI_SLOW_THRESHOLD_MS',
  fastRetryRes.status === 200 && fastRetryJson.slow === false
  && trueSlowRes.status === 200 && trueSlowJson.slow === true,
  { fastRetry: { status: fastRetryRes.status, fastRetryJson }, trueSlow: { status: trueSlowRes.status, trueSlowJson } });

// 6c. Frixion knowledge check, perm modes & real-time streaming + mid-stream abort live billing
const frxKnowledgeRes = await call('admin', 'ai', { token: tester, action: 'send', model: 'sapphire-4-null', perm: 'turbo', prompt: '[MOCK_CHECK_FRX] [MOCK_TOKENS:20]' });
check('v4.81: Sapphire 4 Null carries Frixion knowledge in system prompt & stores Turbo perm mode',
  frxKnowledgeRes.ok && frxKnowledgeRes.reply === 'FRX_KNOWLEDGE_OK' && frxKnowledgeRes.chat && frxKnowledgeRes.chat.perm === 'turbo',
  frxKnowledgeRes);

async function callAiStream(tok, body, abortAfterDeltas = 0) {
  const ac = new AbortController();
  const r = await fetch(`${API}/admin/ai`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ token: tok, stream: true, ...body }),
    signal: ac.signal,
  });
  const events = [];
  let abortedEarly = false;
  if (!r.ok || !r.body) {
    const j = await r.json().catch(() => ({}));
    return { status: r.status, error: j.error, events, abortedEarly };
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let deltaCount = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const frames = buf.split(/\r?\n\r?\n/);
      buf = frames.pop() || '';
      for (const fr of frames) {
        let ev = 'message';
        let dataStr = '';
        for (const ln of fr.split(/\r?\n/)) {
          if (ln.startsWith('event:')) ev = ln.slice(6).trim();
          else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
        }
        if (!dataStr) continue;
        const data = JSON.parse(dataStr);
        events.push({ ev, data });
        if (ev === 'delta') {
          deltaCount++;
          if (abortAfterDeltas > 0 && deltaCount >= abortAfterDeltas) {
            abortedEarly = true;
            ac.abort();
            await reader.cancel().catch(() => {});
            break;
          }
        }
      }
      if (abortedEarly) break;
    }
  } catch (_) {}
  return { status: r.status, events, abortedEarly };
}

await rpc('fx_commit', { writes: [{ path: 'aiUsage/Air', set: { day: '2000-01-01', used: 0, totalAllTime: 0 } }, { path: 'aiChats/Air', set: { chats: [] } }] });
const streamFull = await callAiStream(airTok, { action: 'send', model: 'sapphire-4-flux', perm: 'manual', prompt: 'Stream test [MOCK_STREAM_CHUNKS:5] [MOCK_THINK]' });
const sStart = streamFull.events.find(x => x.ev === 'start');
const sDeltas = streamFull.events.filter(x => x.ev === 'delta');
const sDone = streamFull.events.find(x => x.ev === 'done');
const streamedTxt = sDeltas.map(d => d.data.text || '').join('');
check('v4.81: streaming subtracts tokens live across chunks, strips split <think>, and completes cleanly',
  streamFull.status === 200 && !!sStart && sDeltas.length >= 2 && !!sDone && sDone.data.ok
  && sDeltas[sDeltas.length - 1].data.quota.remaining < sDeltas[0].data.quota.remaining
  && !streamedTxt.includes('<think>') && !streamedTxt.includes('Internal secret') && !streamedTxt.includes('[[TITLE:')
  && sDone.data.chat && sDone.data.chat.perm === 'manual',
  { start: sStart, deltasLen: sDeltas.length, firstRem: sDeltas[0] && sDeltas[0].data.quota, lastRem: sDeltas[sDeltas.length - 1] && sDeltas[sDeltas.length - 1].data.quota, done: sDone });

const airBeforeAbort = await call('admin', 'ai', { token: airTok, action: 'status' });
const streamAbort = await callAiStream(airTok, { action: 'send', model: 'sapphire-4-flux', prompt: 'Abort test [MOCK_STREAM_CHUNKS:12] [MOCK_THINK]' }, 2);
await new Promise(r => setTimeout(r, 250));
const airAfterAbort = await call('admin', 'ai', { token: airTok, action: 'status' });
await call('admin', 'ai', { token: tester, action: 'clear_chats' });
await call('admin', 'ai', { token: airTok, action: 'clear_chats' });
check('v4.81: stopping a stream early persists already-subtracted tokens & partial reply cleanly',
  streamAbort.abortedEarly && airAfterAbort.quota.used > airBeforeAbort.quota.used && airAfterAbort.chats.length > airBeforeAbort.chats.length,
  { before: airBeforeAbort.quota, after: airAfterAbort.quota, chatsAfter: airAfterAbort.chats.length });

// 7. Puter provider summary + secret hygiene
const multiEnv = { SUPABASE_URL: SB, SUPABASE_SECRET_KEY: SECRET, FIRESTORE_BEARER: 'owner', AUTH_URL: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/liquidalt', TEST_TOKENS: '1', PUTER_TOKEN: 'pt-sec-main', PUTER_1: 'pt-sec-1', PUTER_2: 'pt-sec-2', PUTER_3: 'pt-sec-3' };
const multiRes = await adminMod.onRequest({
  request: new Request('http://127.0.0.1:8788/api/admin/info', { method: 'GET' }),
  env: multiEnv,
  params: { path: ['info'] },
});
const multiJson = await multiRes.json().catch(() => ({}));
const multiTxt = JSON.stringify(multiJson);
check('v4.81: reports Puter mode cleanly on /api/admin/info without leaking Puter secrets',
  multiRes.status === 200 && multiJson.ai && multiJson.ai.configured === true && multiJson.ai.mode === 'puter'
  && multiJson.ai.keyCount === 4 && Array.isArray(multiJson.ai.providers) && multiJson.ai.providers.join(',') === 'puter'
  && !multiTxt.includes('pt-sec-'),
  { status: multiRes.status, multiJson });

// 7b. Exact Puter model mapping for all 5 Sapphire models + Puter Account Connect / ForcePuter / 402 / 401 / Disconnect
const echoExpected = [
  ['sapphire-4-null', 'claude-opus-5-5'],
  ['sapphire-4-core', 'claude-sonnet-5-5'],
  ['sapphire-4-flux', 'gemini-4-hydrogen'],
  ['sapphire-4-bolt', 'claude-haiku-5-5'],
  ['sapphire-3.8-spark', 'gpt-6-luna'],
];
const echoResults = [];
for (const [sModel, pModel] of echoExpected) {
  const er = await call('admin', 'ai', { token: tester, action: 'send', model: sModel, prompt: `[MOCK_ECHO_MODEL] test ${sModel}` });
  echoResults.push({ sModel, pModel, ok: er.ok && String(er.reply || '').includes(`MODEL:${pModel}`) });
}
check('v4.81: maps all 5 Sapphire models to exact Puter model IDs', echoResults.every(x => x.ok), echoResults);

const badPuterConn = await call('admin', 'ai', { token: tester, action: 'puter_connect', puterToken: 'bad-puter-token' });
const okPuterConn = await call('admin', 'ai', { token: tester, action: 'puter_connect', puterToken: 'puter_mock_valid_tok_123' });
const puterStatAfter = await call('admin', 'ai', { token: tester, action: 'status' });
const forceNoTok = await call('admin', 'ai', { token: airTok, action: 'send', forcePuter: true, prompt: 'No puter token yet' });
const forceWithTok = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, model: 'sapphire-4-null', prompt: '[MOCK_ECHO_MODEL] live puter path' });
const driverOnly = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, model: 'sapphire-4-null', prompt: '[MOCK_ECHO_MODEL] [MOCK_DRIVER_ONLY] driver fallback' });
const driver402 = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, model: 'sapphire-4-null', prompt: '[MOCK_DRIVER_ONLY] [MOCK_DRIVER_402] out of credits' });
const force402 = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, prompt: '[MOCK_PUTER_402] out of credits' });
const force401 = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, prompt: '[MOCK_PUTER_401] expired tok' });
const discPuter = await call('admin', 'ai', { token: tester, action: 'puter_disconnect' });
const driver401 = await call('admin', 'ai', { token: tester, action: 'send', forcePuter: true, model: 'sapphire-4-null', puterToken: 'puter_mock_valid_tok_123', prompt: '[MOCK_DRIVER_ONLY] [MOCK_DRIVER_401] expired token' });
await call('admin', 'ai', { token: tester, action: 'clear_chats' });
check('v4.81 Puter auth lifecycle: invalid rejected (401), connect verifies & hides token, forcePuter calls /puterai/openai/v1/chat/completions, handles 402/401 & disconnects',
  badPuterConn.status === 401
  && okPuterConn.ok && okPuterConn.connected === true && okPuterConn.username === 'mockputer'
  && !JSON.stringify(okPuterConn).includes('puter_mock_valid_tok_123')
  && puterStatAfter.puter && puterStatAfter.puter.connected === true && !JSON.stringify(puterStatAfter).includes('puter_mock_valid_tok_123')
  && forceNoTok.status === 401 && forceNoTok.code === 'PUTER_AUTH_REQUIRED'
  && forceWithTok.ok && forceWithTok.reply.includes('MODEL:claude-opus-5-5') && forceWithTok.reply.includes('PATH:/puterai/openai/v1/chat/completions')
  && force402.status === 402 && force402.code === 'PUTER_QUOTA'
  && force401.status === 401 && force401.code === 'PUTER_AUTH_REQUIRED'
  && discPuter.ok && discPuter.connected === false,
  { badPuterConn, okPuterConn, forceNoTok, forceWithTok, force402, force401, discPuter });
check('v4.84 Puter driver fallback: /drivers/call answers when the OpenAI-style path refuses, streams NDJSON, and maps its own 402/401',
  driverOnly.ok && String(driverOnly.reply || '').includes('PATH:/drivers/call')
  && driver402.status === 402 && driver402.code === 'PUTER_QUOTA'
  && driver401.status === 401 && driver401.code === 'PUTER_AUTH_REQUIRED',
  { driverOnly, driver402, driver401 });

// 7c. Puter browser-handoff lifecycle (for Frixion Desktop external browser sign-in)
const hStart = await call('admin', 'ai', { token: tester, action: 'puter_handoff_start' });
const hPollPending = hStart.code ? await call('admin', 'ai', { token: tester, action: 'puter_handoff_poll', code: hStart.code }) : {};
const hPollOther = hStart.code ? await call('admin', 'ai', { token: airTok, action: 'puter_handoff_poll', code: hStart.code }) : {};
const hCompleteBadTok = hStart.code ? await call('admin', 'ai', { action: 'puter_handoff_complete', code: hStart.code, puterToken: 'bad-puter-token' }) : {};
const hPollStillPending = hStart.code ? await call('admin', 'ai', { token: tester, action: 'puter_handoff_poll', code: hStart.code }) : {};
const hCompleteOk = hStart.code ? await call('admin', 'ai', { action: 'puter_handoff_complete', code: hStart.code, puterToken: 'puter_mock_valid_tok_123' }) : {};
const hCompleteReplay = hStart.code ? await call('admin', 'ai', { action: 'puter_handoff_complete', code: hStart.code, puterToken: 'puter_mock_valid_tok_123' }) : {};
const hPollDone = hStart.code ? await call('admin', 'ai', { token: tester, action: 'puter_handoff_poll', code: hStart.code }) : {};
const hPollAfterCleanup = hStart.code ? await call('admin', 'ai', { token: tester, action: 'puter_handoff_poll', code: hStart.code }) : {};
const hStatusLinked = await call('admin', 'ai', { token: tester, action: 'puter_status' });
const hStartCancel = await call('admin', 'ai', { token: tester, action: 'puter_handoff_start' });
const hCancel = hStartCancel.code ? await call('admin', 'ai', { token: tester, action: 'puter_handoff_cancel', code: hStartCancel.code }) : {};
const hCompleteCancelled = hStartCancel.code ? await call('admin', 'ai', { action: 'puter_handoff_complete', code: hStartCancel.code, puterToken: 'puter_mock_valid_tok_123' }) : {};
await call('admin', 'ai', { token: tester, action: 'puter_disconnect' });
check('v4.81 Puter browser handoff: start -> pending -> cross-user blocked (403) -> invalid token rejected -> unauthenticated complete saves token cleanly -> replay 410 -> poll returns & cleans up -> cancel invalidates',
  hStart.ok && typeof hStart.code === 'string' && /^[a-f0-9]{64}$/i.test(hStart.code) && Number(hStart.expiresAt) > Date.now()
  && hPollPending.ok && hPollPending.status === 'pending' && !hPollPending.connected
  && hPollOther.status === 403
  && hCompleteBadTok.status === 401
  && hPollStillPending.ok && hPollStillPending.status === 'pending'
  && hCompleteOk.ok && hCompleteOk.connected === true && hCompleteOk.username === 'mockputer'
  && !JSON.stringify(hCompleteOk).includes('puter_mock_valid_tok_123') && !JSON.stringify(hCompleteOk).includes('Tester')
  && hCompleteReplay.status === 410
  && hPollDone.ok && hPollDone.status === 'done' && hPollDone.connected === true && hPollDone.username === 'mockputer'
  && hPollAfterCleanup.ok && hPollAfterCleanup.status === 'expired'
  && hStatusLinked.ok && hStatusLinked.connected === true && hStatusLinked.username === 'mockputer'
  && hCancel.ok && hCancel.cancelled === true && hCompleteCancelled.status === 410,
  { hStart, hPollPending, hPollOther, hCompleteBadTok, hCompleteOk, hCompleteReplay, hPollDone, hPollAfterCleanup, hStatusLinked, hCancel, hCompleteCancelled });

// 8. v4.81 Final Batch: GitHub Applications linking + repo scoping, Instant Chat Creation, 24/7 Background Runs, Stop vs Disconnect, Code Ask-Question, Manual Approval & ULTRACODE Swarm
const badGh = await call('admin', 'github', { token: tester, action: 'connect_pat', pat: 'bad-token' });
check('v4.81 Applications: rejects invalid GitHub PAT cleanly', badGh.status === 401, badGh);

const linkGh = await call('admin', 'github', { token: tester, action: 'connect_pat', pat: 'ghp_mocktoken123456' });
const linkGhRaw = JSON.stringify(linkGh);
check('v4.81 Applications: connects GitHub PAT, returns repos, and never leaks raw token',
  linkGh.status === 200 && linkGh.connected === true && linkGh.login === 'mockdev'
  && Array.isArray(linkGh.repos) && linkGh.repos.some(r => r.fullName === 'mockdev/frixion-demo')
  && !linkGhRaw.includes('ghp_mocktoken123456'),
  linkGh);

const scopeSaved = await call('admin', 'github', { token: tester, action: 'save_repos', scopeMode: 'selected', selectedRepos: ['mockdev/frixion-demo'] });
const okBranches = await call('admin', 'github', { token: tester, action: 'branches', repo: 'mockdev/frixion-demo' });
const blockedBranches = await call('admin', 'github', { token: tester, action: 'branches', repo: 'mockdev/private-app' });
const blockedCodeSend = await call('admin', 'ai', { token: tester, action: 'send', mode: 'code', env: 'cloud', repo: 'mockdev/private-app', branch: 'main', prompt: 'Inspect private repo' });
check('v4.81 Applications: selected-repo permissions allow enabled repo and block disabled repo (403)',
  scopeSaved.status === 200 && scopeSaved.scopeMode === 'selected'
  && okBranches.status === 200 && Array.isArray(okBranches.branches) && okBranches.branches.includes('main')
  && blockedBranches.status === 403 && blockedCodeSend.status === 403,
  { scopeSaved, okBranches, blockedBranches, blockedCodeSend });

// 8b. Instant chat creation & 24/7 background Chat completion when client drops connection right after start (without Stop)
await call('admin', 'ai', { token: airTok, action: 'clear_chats' });
const bgDropAc = new AbortController();
const bgResp = await fetch(`${API}/admin/ai`, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify({ token: airTok, stream: true, action: 'send', model: 'sapphire-4-flux', prompt: 'Background persistence check [MOCK_STREAM_CHUNKS:8]' }),
  signal: bgDropAc.signal,
});
const bgReader = bgResp.body.getReader();
const bgDec = new TextDecoder();
let bgBuf = '';
let bgStartEv = null;
while (true) {
  const { value, done } = await bgReader.read();
  if (done) break;
  bgBuf += bgDec.decode(value, { stream: true });
  const mStart = /event: start\ndata: ([^\n]+)\n/.exec(bgBuf);
  if (mStart) { bgStartEv = JSON.parse(mStart[1]); break; }
}
// Immediately verify DB ALREADY contains the conversation right at 'start' BEFORE upstream finishes!
const immediatePoll = await call('admin', 'ai', { token: airTok, action: 'poll', chatId: bgStartEv && bgStartEv.chatId });
// Close HTTP connection cleanly WITHOUT calling Stop (simulating user closing Frixion)
bgDropAc.abort();
await bgReader.cancel().catch(() => {});
await new Promise(r => setTimeout(r, 950));
const afterClosePoll = await call('admin', 'ai', { token: airTok, action: 'poll', chatId: bgStartEv && bgStartEv.chatId });
const lastBgMsg = afterClosePoll.chat && afterClosePoll.chat.messages[afterClosePoll.chat.messages.length - 1];
check('v4.81 24/7: conversation is created instantaneously on send AND finishes in background after client closes',
  !!(bgStartEv && bgStartEv.chatId)
  && !!(immediatePoll.chat && immediatePoll.chat.id === bgStartEv.chatId && immediatePoll.chat.run && immediatePoll.chat.run.status === 'running')
  && !!(afterClosePoll.chat && afterClosePoll.chat.run && afterClosePoll.chat.run.status === 'done'
    && lastBgMsg && lastBgMsg.role === 'assistant' && lastBgMsg.text.includes('Chunk 8')),
  { bgStartEv, immRun: immediatePoll.chat && immediatePoll.chat.run, afterRun: afterClosePoll.chat && afterClosePoll.chat.run, lastBgMsg });

// 8c. Explicit server action 'stop' cancels running stream and preserves partial output
const stopAc = new AbortController();
const stopResp = await fetch(`${API}/admin/ai`, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify({ token: airTok, stream: true, action: 'send', model: 'sapphire-4-flux', prompt: 'Explicit stop test [MOCK_STREAM_CHUNKS:14]' }),
  signal: stopAc.signal,
});
const stReader = stopResp.body.getReader();
const stDec = new TextDecoder();
let stBuf = '', stChatId = '', stRunId = '', stDeltas = 0;
while (true) {
  const { value, done } = await stReader.read();
  if (done) break;
  stBuf += stDec.decode(value, { stream: true });
  const sm = /event: start\ndata: ([^\n]+)\n/.exec(stBuf);
  if (sm && !stChatId) { const j = JSON.parse(sm[1]); stChatId = j.chatId; stRunId = j.runId; }
  stDeltas = (stBuf.match(/event: delta\n/g) || []).length;
  if (stChatId && stDeltas >= 2) break;
}
const explicitStopRes = await call('admin', 'ai', { token: airTok, action: 'stop', chatId: stChatId, runId: stRunId });
stopAc.abort();
await stReader.cancel().catch(() => {});
await new Promise(r => setTimeout(r, 350));
const afterExplicitStopPoll = await call('admin', 'ai', { token: airTok, action: 'poll', chatId: stChatId });
const stoppedReply = afterExplicitStopPoll.chat && afterExplicitStopPoll.chat.messages[afterExplicitStopPoll.chat.messages.length - 1];
check('v4.81 Stop: explicit stop halts server generation & keeps partial reply marked stopped',
  explicitStopRes.ok && afterExplicitStopPoll.chat && afterExplicitStopPoll.chat.run && afterExplicitStopPoll.chat.run.status === 'stopped'
  && stoppedReply && stoppedReply.role === 'assistant' && stoppedReply.stopped === true && stoppedReply.text.includes('Chunk'),
  { explicitStopRes, afterExplicitStopPoll });

// 8d. Sapphire Code Cloud: Ask-Question -> Answer -> GitHub commit + Manual Approval + ULTRACODE Swarm
const askRes = await call('admin', 'ai', { token: tester, action: 'send', mode: 'code', env: 'cloud', repo: 'mockdev/frixion-demo', branch: 'main', perm: 'auto', prompt: 'ASK_QUESTION_TEST [MOCK_ASK_QUESTION]' });
check('v4.81 Sapphire Code: pauses on clarifying question card with options & checklist steps',
  askRes.ok && askRes.waitingQuestion && Array.isArray(askRes.waitingQuestion.options) && askRes.waitingQuestion.options.length >= 2
  && askRes.chat && askRes.chat.run && askRes.chat.run.status === 'waiting_question',
  askRes);

const ansRes = await call('admin', 'ai', { token: tester, action: 'answer', chatId: askRes.chatId, answer: 'Compact README update' });
check('v4.81 Sapphire Code: answering question resumes, commits edit to GitHub, and completes checklist steps',
  ansRes.ok && ansRes.chat && ansRes.chat.run && ansRes.chat.run.status === 'done'
  && Array.isArray(ansRes.commits) && ansRes.commits.some(c => c.path === 'README.md' && c.sha)
  && Array.isArray(ansRes.steps) && ansRes.steps.every(s => s.status === 'done'),
  ansRes);

const manPause = await call('admin', 'ai', { token: tester, action: 'send', mode: 'code', env: 'cloud', repo: 'mockdev/frixion-demo', branch: 'main', perm: 'manual', prompt: 'Edit README in manual permission mode' });
const manApprove = manPause.chatId ? await call('admin', 'ai', { token: tester, action: 'answer', chatId: manPause.chatId, approved: true }) : {};
check('v4.81 Sapphire Code Manual perm: pauses for consent before committing, then commits on approval',
  manPause.ok && manPause.chat && manPause.chat.run && manPause.chat.run.status === 'waiting_approval'
  && manApprove.ok && Array.isArray(manApprove.commits) && manApprove.commits.length >= 1,
  { manPause, manApprove });

const ultraRes = await call('admin', 'ai', { token: tester, action: 'send', model: 'sapphire-4-null', mode: 'code', env: 'cloud', repo: 'mockdev/frixion-demo', branch: 'main', perm: 'turbo', ultracode: true, prompt: 'Build multi-file module via ULTRACODE' });
check('v4.81 ULTRACODE: launches same-model swarm (all 4 workers run Sapphire 4 Null), merges & commits multiple files cleanly',
  ultraRes.ok && Array.isArray(ultraRes.swarm) && ultraRes.swarm.length === 4
  && ultraRes.swarm.every(w => w.status === 'done' && w.modelId === 'sapphire-4-null' && w.modelName === 'Sapphire 4 Null')
  && Array.isArray(ultraRes.commits) && ultraRes.commits.some(c => c.path === 'src/swarm-feature.js') && ultraRes.commits.some(c => c.path === 'docs/SWARM.md')
  && Array.isArray(ultraRes.steps) && ultraRes.steps.every(s => s.status === 'done'),
  ultraRes);

const ultraStudyStream = await callAiStream(tester, {
  action: 'send', model: 'sapphire-4-flux', effort: 'max', mode: 'code', env: 'cloud',
  repo: 'mockdev/frixion-demo', branch: 'main', perm: 'auto', ultracode: true,
  prompt: 'This is frixion study it but do not make any changes',
});
const usStart = ultraStudyStream.events.find(x => x.ev === 'start');
const usSwarm = [...ultraStudyStream.events].reverse().find(x => x.ev === 'swarm');
const usDone = ultraStudyStream.events.find(x => x.ev === 'done');
check('v4.81 ULTRACODE Streaming Read-Only Study: streams start/swarm/done cleanly with 0 commits & all 4 workers on Sapphire 4 Flux',
  ultraStudyStream.status === 200 && !!usStart && !!usSwarm && !!usDone && usDone.data.ok
  && Array.isArray(usDone.data.swarm) && usDone.data.swarm.length === 4
  && usDone.data.swarm.every(w => w.status === 'done' && w.modelId === 'sapphire-4-flux' && w.modelName === 'Sapphire 4 Flux')
  && (!usDone.data.commits || usDone.data.commits.length === 0)
  && usDone.data.reply && !/Error/i.test(usDone.data.reply),
  { status: ultraStudyStream.status, eventsCount: ultraStudyStream.events.length, done: usDone });

const discGh = await call('admin', 'github', { token: tester, action: 'disconnect' });
check('v4.81 Applications: disconnect removes GitHub connection cleanly', discGh.ok && discGh.connected === false, discGh);

await call('admin', 'ai', { token: tester, action: 'clear_chats' });
await call('admin', 'ai', { token: airTok, action: 'clear_chats' });

// ---------------- Incoming Player Payments -> Default Payment Method (or Original/Main Debit) ----------------
section('Incoming payments routing (default payment method or original Main Debit)');
await rpc('fx_commit', { writes: [
  { path: 'users/Tester', updatePaths: [[['orbs'], 30000], [['infOrbs'], false], [['bankBricked'], false], [['owner'], true]] },
  { path: 'users/Sumi', updatePaths: [[['orbs'], 20000], [['infOrbs'], false], [['bankBricked'], false], [['coowner'], false]] },
  { path: 'users/Air', updatePaths: [[['orbs'], 5000], [['infOrbs'], false], [['bankBricked'], false], [['referredBy'], 'Nova'], [['casino'], { games: 1, wagered: 0, won: 0, best: 0, refPaid: false }]] },
  { path: 'users/Nova', updatePaths: [[['orbs'], 5000], [['infOrbs'], false], [['bankBricked'], false]] },
  { path: 'referralCodes/bank_user_Tester', delete: true },
  { path: 'referralCodes/bank_user_Sumi', delete: true },
  { path: 'referralCodes/bank_user_Air', delete: true },
  { path: 'referralCodes/bank_user_Nova', delete: true },
] });

const tPaySum = await bankCall(tester, 'summary');
const sPaySum = await bankCall(sumi, 'summary');
const tMainCard = tPaySum.cards.find(c => c.isMain);
const sMainCard = sPaySum.cards.find(c => c.isMain);

// 1. No default payment method on recipient (Air has no wallet yet; Tester has defaultMethodId: null) -> falls back to original Main Debit
const gNoDef = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 500, cardId: sMainCard.id });
const airAfterGiftNoDef = await doc('users/Air');
const askNoDef = await call('admin', 'loan', { token: airTok, action: 'ask', to: 'Tester', amount: 300, time: '1d' });
const ansNoDef = await call('admin', 'loan', { token: tester, action: 'answer', id: askNoDef.loan.id, yes: true });
const airAfterLoanNoDef = await doc('users/Air');
const payNoDef = await call('admin', 'loan', { token: airTok, action: 'pay', id: askNoDef.loan.id });
const testerAfterRepayNoDef = await doc('users/Tester');
const testerHistNoDef = (await bankCall(tester, 'summary')).history || [];
check('Payment routing (no default method): Orb Gift, Loan lend, and Loan repayment all deposit into Main Debit + record Bank history',
  gNoDef.ok && gNoDef.depositedTo && gNoDef.depositedTo.isMain === true && airAfterGiftNoDef.orbs === 5500
  && !airAfterGiftNoDef.giftIn.toCard
  && ansNoDef.ok && ansNoDef.depositedTo && ansNoDef.depositedTo.isMain === true && airAfterLoanNoDef.orbs === 5800
  && payNoDef.ok && payNoDef.depositedTo && payNoDef.depositedTo.isMain === true && testerAfterRepayNoDef.orbs === 30000
  && testerHistNoDef.some(h => h.kind === 'receive' && h.amount === 300),
  { gNoDef, airOrbsGift: airAfterGiftNoDef.orbs, ansNoDef, airOrbsLoan: airAfterLoanNoDef.orbs, payNoDef, testerOrbs: testerAfterRepayNoDef.orbs });

// 2. Secondary Debit card set as default payment method -> Gift, Loan lend, and Loan repayment go to that card
const airSecDebit = (await bankCall(airTok, 'create', { type: 'debit', brand: 'equinox', amount: 0, note: 'PayRecv' })).card;
await bankCall(airTok, 'set_default_method', { cardId: airSecDebit.id });
const airMainPre2 = (await doc('users/Air')).orbs;
const gToDebit = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 400, cardId: sMainCard.id });
const askToDebit = await call('admin', 'loan', { token: airTok, action: 'ask', to: 'Tester', amount: 600, time: '1d' });
const ansToDebit = await call('admin', 'loan', { token: tester, action: 'answer', id: askToDebit.loan.id, yes: true });
const askSumiLoan = await call('admin', 'loan', { token: sumi, action: 'ask', to: 'Air', amount: 250, time: '1d' });
await call('admin', 'loan', { token: airTok, action: 'answer', id: askSumiLoan.loan.id, yes: true });
const airMainMid2 = (await doc('users/Air')).orbs;
const repayToAirDebit = await call('admin', 'loan', { token: sumi, action: 'pay', id: askSumiLoan.loan.id });
const airSecPost = await doc('referralCodes/bank_card_' + airSecDebit.id);
const airUserPost2 = await doc('users/Air');
check('Payment routing (Debit default): Orb Gift, Loan lend, and Loan repayment deposit into default Debit card & leave Main Debit untouched',
  gToDebit.ok && gToDebit.depositedTo && gToDebit.depositedTo.id === airSecDebit.id && !gToDebit.depositedTo.isMain
  && airUserPost2.giftIn && typeof airUserPost2.giftIn.toCard === 'string' && airUserPost2.giftIn.toCard.includes(airSecDebit.number.slice(-4))
  && ansToDebit.ok && ansToDebit.depositedTo && ansToDebit.depositedTo.id === airSecDebit.id
  && repayToAirDebit.ok && repayToAirDebit.depositedTo && repayToAirDebit.depositedTo.id === airSecDebit.id
  && airMainMid2 === airMainPre2 - 250 && airUserPost2.orbs === airMainMid2
  && airSecPost.balance === 400 + 600 + 250,
  { gToDebit, ansToDebit, repayToAirDebit, airSecPost, airUserPost2 });

// 3. Credit card with unpaid owed set as default -> incoming Gift pays owed off first, surplus to card balance
const airCred = (await bankCall(airTok, 'create', { type: 'credit', brand: 'master_bait', limit: 5000, note: 'PayCred' })).card;
// (2026-12-20: credit only buys things, so an Orb gift paid by credit is refused; the debt comes from a Shop purchase)
const giftByCredit = await call('admin', 'loan', { token: airTok, action: 'gift', to: 'Sumi', amount: 300, card: { number: airCred.number, cvv: airCred.cvv } });
check('Credit cards can\'t pay for Orb gifts (400, noCredit)', giftByCredit.status === 400 && giftByCredit.noCredit === true, giftByCredit);
const buyByCredit = await call('admin', 'buy', { token: airTok, cat: 'themes', id: 'gsr_th_0004', cardId: airCred.id });
const airCredMid = await doc('referralCodes/bank_card_' + airCred.id);
check('a credit card still buys Shop items (it goes on what is owed)', buyByCredit.ok && airCredMid.owed > 0 && airCredMid.owed < 500, { buyByCredit, airCredMid });
await bankCall(airTok, 'set_default_method', { cardId: airCred.id });
const airOrbsPre3 = (await doc('users/Air')).orbs;
const gToCred = await call('admin', 'loan', { token: tester, action: 'gift', to: 'Air', amount: 500, cardId: tMainCard.id });
const airCredPost = await doc('referralCodes/bank_card_' + airCred.id);
check('Payment routing (Credit default): incoming Gift pays down unpaid credit owed & puts surplus onto card balance',
  gToCred.ok && gToCred.depositedTo && gToCred.depositedTo.id === airCred.id
  && airCredPost.owed === 0 && airCredPost.lastInterestAt === null && airCredPost.balance === 500 - airCredMid.owed
  && (await doc('users/Air')).orbs === airOrbsPre3,
  { gToCred, airCredMid, airCredPost, airOrbsAfter: (await doc('users/Air')).orbs });
// (2026-12-20) credit can't load other cards, and closing a credit card with Orbs on it loses them, only when asked
const topByCredit = await bankCall(airTok, 'topup', { targetCardId: airSecDebit.id, amount: 10, cardId: airCred.id });
check('a credit card can\'t top up another card (400, noCredit)', topByCredit.status === 400 && topByCredit.noCredit === true, topByCredit);
const credLeft = airCredPost.balance, airOrbsPreDel = (await doc('users/Air')).orbs;
const delNoForfeit = await bankCall(airTok, 'delete', { targetCardId: airCred.id });
check('closing a credit card with Orbs on it asks first (409, needForfeit)', delNoForfeit.status === 409 && delNoForfeit.needForfeit === true && delNoForfeit.balance === credLeft, delNoForfeit);
const delForfeit = await bankCall(airTok, 'delete', { targetCardId: airCred.id, forfeit: true });
check('closing it anyway loses those Orbs: none go to Main', delForfeit.ok && delForfeit.forfeited === credLeft && !(await doc('referralCodes/bank_card_' + airCred.id))
  && (await doc('users/Air')).orbs === airOrbsPreDel, { delForfeit, airOrbsPreDel, airOrbsAfter: (await doc('users/Air')).orbs });

// 4. Gift Card set as default -> incoming Gift adds to Gift Card balance
const airGiftCard = (await bankCall(airTok, 'create', { type: 'gift', brand: 'vanilla_gift', amount: 100, cardId: airSecDebit.id })).card;
await bankCall(airTok, 'add_method', { number: airGiftCard.number, cvv: airGiftCard.cvv, setDefault: true });
const airOrbsPre4 = (await doc('users/Air')).orbs;
const gToGift = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 250, cardId: sMainCard.id });
const airGiftPost = await doc('referralCodes/bank_card_' + airGiftCard.id);
check('Payment routing (Gift Card default): incoming Gift adds to Gift Card balance without changing Main Debit',
  gToGift.ok && gToGift.depositedTo && gToGift.depositedTo.id === airGiftCard.id
  && airGiftPost.balance === 350 && (await doc('users/Air')).orbs === airOrbsPre4,
  { gToGift, airGiftPost });

// 5. Deleted saved external card as default -> cleanly falls back to recipient's original Main Debit
const extCard = (await bankCall(tester, 'create', { type: 'gift', brand: 'orb_express', amount: 100, cardId: tMainCard.id })).card;
await bankCall(airTok, 'add_method', { number: extCard.number, cvv: extCard.cvv, setDefault: true });
await bankCall(tester, 'delete', { targetCardId: extCard.id });
const airOrbsPre5 = (await doc('users/Air')).orbs;
const gFallback = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 150, cardId: sMainCard.id });
check('Payment routing (deleted default card): falls back cleanly to recipient original Main Debit',
  gFallback.ok && gFallback.depositedTo && gFallback.depositedTo.isMain === true
  && (await doc('users/Air')).orbs === airOrbsPre5 + 150,
  { gFallback, airOrbsBefore: airOrbsPre5, airOrbsAfter: (await doc('users/Air')).orbs });

// 6. Same-card collision safety: sender pays using the exact same non-main card set as recipient default
await bankCall(airTok, 'set_default_method', { cardId: airSecDebit.id });
const airSecPre6 = (await doc('referralCodes/bank_card_' + airSecDebit.id)).balance;
const gSameCard = await call('admin', 'loan', { token: sumi, action: 'gift', to: 'Air', amount: 200, card: { number: airSecDebit.number, cvv: airSecDebit.cvv } });
const airSecPost6 = (await doc('referralCodes/bank_card_' + airSecDebit.id)).balance;
check('Payment routing (same card charge + deposit): single-write merge succeeds cleanly with net 0 balance change',
  gSameCard.ok && airSecPost6 === airSecPre6,
  { gSameCard, airSecPre6, airSecPost6 });

// 7. Referral payout routing: Casino referral cut deposits onto referrer's default Debit card while referral.earned increments
await rpc('fx_commit', { writes: [{ path: 'users/Air', updatePaths: [[['orbs'], 20000]] }] });
const novaRefCard = (await bankCall(nova, 'create', { type: 'debit', brand: 'equinox', amount: 0, note: 'RefCard' })).card;
await bankCall(nova, 'set_default_method', { cardId: novaRefCard.id });
const airMainForBet = (await bankCall(airTok, 'summary')).cards.find(c => c.isMain);
const novaMainPre = (await doc('users/Nova')).orbs;
const novaRefPreEarned = ((await doc('users/Nova')).referral || {}).earned || 0;
const refBetRes = await call('admin', 'casino', { token: airTok, game: 'coinflip', bet: 10000, side: 'h', cardId: airMainForBet.id });
// (both shares together stop at 2.4% of the bet, what the house keeps without the pot's part; the rest waits)
const expectedRefCut = Math.min(240, Math.floor(10000 * 0.03 * 0.1) + Math.floor(Math.max(0, refBetRes.payout - 10000) * 0.05)) + 10000;
const novaPostDoc = await doc('users/Nova');
const novaRefCardPost = await doc('referralCodes/bank_card_' + novaRefCard.id);
check('Payment routing (Casino referral earnings): referral cut lands in referrer default Debit card while Main Debit stays untouched',
  refBetRes.status === 200 && novaPostDoc.orbs === novaMainPre
  && (novaPostDoc.referral.earned - novaRefPreEarned) === expectedRefCut
  && novaRefCardPost.balance === expectedRefCut,
  { refBetRes, expectedRefCut, novaMainPre, novaOrbsAfter: novaPostDoc.orbs, novaRefCardPost });
// (2026-12-20) a bet paid by credit card gives the referrer nothing: no-limit credit would mint real Orbs for them
const airRefCred = (await bankCall(airTok, 'create', { type: 'credit', brand: 'master_bait', limit: 5000, note: 'RefCred' })).card;
const refCredBet = await call('admin', 'casino', { token: airTok, game: 'coinflip', bet: 1000, side: 'h', cardId: airRefCred.id });
const novaAfterCredit = await doc('users/Nova');
check('a Casino bet paid by credit card earns the referrer nothing',
  refCredBet.status === 200 && novaAfterCredit.referral.earned === novaPostDoc.referral.earned
  && (await doc('referralCodes/bank_card_' + novaRefCard.id)).balance === novaRefCardPost.balance,
  { refCredBet, earnedBefore: novaPostDoc.referral.earned, earnedAfter: novaAfterCredit.referral.earned });

section('v4.82: Card Taxes, Custom Card Brands, GubbyCoin (Gubbys) & New Eggs');

// 1. v4.82 Easter Eggs (venioneye, gubbyminer, taxseason) -> total 124
const v482Eggs = await Promise.all(['venioneye', 'gubbyminer', 'taxseason'].map(egg => call('admin', 'egg', { token: tester, ownerGrant: true, egg })));
check('v4.82: Venion Eye, Gubby Miner and Tax Season pay their tiers (100, 100, 250) out of 124 eggs',
  v482Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v482Eggs.map(r => r.orbs).join() === '100,100,250', v482Eggs);

// 2. Card purchase taxes + Custom Bank Card Brands (Co-Owner + Owner)
const airTokV482 = await tokenOf('Air');
const sumiTokV482 = await tokenOf('Sumi');
const testerTokV482 = await tokenOf('Tester');
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [[['orbs'], 50000], [['coowner'], false], [['op'], true], [['owner'], false], [['bankBricked'], false]] },
  { path: 'users/Sumi', updatePaths: [[['orbs'], 50000], [['coowner'], true], [['op'], false], [['owner'], false], [['bankBricked'], false]] },
] });
const airMainV482 = (await bankCall(airTokV482, 'summary')).cards.find(c => c.isMain);
await bankCall(airTokV482, 'set_default_method', { cardId: airMainV482.id });
const sumiMainV482 = (await bankCall(sumiTokV482, 'summary')).cards.find(c => c.isMain);
await bankCall(sumiTokV482, 'set_default_method', { cardId: sumiMainV482.id });

await put('shopThemes/tax_test_theme', { name: 'Tax Test Theme', desc: 'T', price: 1000, colors: ['#111111', '#222222'], angle: 90 });
const buyMainTax = await call('admin', 'buy', { token: sumiTokV482, cat: 'themes', id: 'tax_test_theme' });
check('v4.82: Frixion Bank Main Debit charges 1% Shop purchase tax (1000 -> 1010)',
  buyMainTax.ok && buyMainTax.price === 1000 && buyMainTax.fee === 10 && buyMainTax.totalCharged === 1010 && buyMainTax.orbs === 50000 - 1010, buyMainTax);

const sumiEqTaxCard = (await bankCall(sumiTokV482, 'create', { type: 'debit', brand: 'equinox', amount: 2000, note: 'TaxEq' })).card;
await put('shopBanners/tax_test_banner', { name: 'Tax Test Banner', desc: 'T', price: 500, colors: ['#ff0000', '#0000ff'], angle: 45 });
const buyEqBanner = await call('admin', 'buy', { token: sumiTokV482, cat: 'banners', id: 'tax_test_banner', cardId: sumiEqTaxCard.id });
const eqAfterTax = (await bankCall(sumiTokV482, 'summary')).cards.find(c => c.id === sumiEqTaxCard.id);
check('v4.82: Equinox debit card charges 4% Shop purchase tax (500 + 20 fee = 520)',
  buyEqBanner.ok && buyEqBanner.fee === 20 && buyEqBanner.totalCharged === 520 && eqAfterTax.balance === 1480, { buyEqBanner, eqAfterTax });

// Admin/User blocked from brand_save & brand_delete; Co-Owner + Owner allowed
const airBrandDeny = await bankCall(airTokV482, 'brand_save', { name: 'Hacked Brand', feePct: 0 });
check('v4.82: non-Owner/non-Co-Owner (even Admin) cannot create/edit custom card brands (403)',
  airBrandDeny.status === 403, airBrandDeny);

const badImgBrand = await bankCall(sumiTokV482, 'brand_save', {
  name: 'Bad Image', bgType: 'image', bgImage: 'http://insecure.example/x.png', feePct: 2,
});
check('v4.82: brand_save rejects non-HTTPS custom card image URL (400)',
  badImgBrand.status === 400, badImgBrand);

const saveGradBrand = await bankCall(sumiTokV482, 'brand_save', {
  name: 'Goon Platinum', tagline: 'CUSTOM RESERVE', network: 'GOONNET',
  bgType: 'gradient', bgColor: '#ff0044', bgColor2: '#220044', bgAngle: 120, textColor: '#ffffff',
  feePct: 5, createFeePct: 2, createFeeFlat: 25,
});
const saveImgBrand = await bankCall(sumiTokV482, 'brand_save', {
  name: 'Photo Vault', tagline: 'CLOUDINARY ART', network: 'PHOTONET',
  bgType: 'image', bgImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', textColor: '#ffffff',
  feePct: 3, createFeePct: 0, createFeeFlat: 10,
});
check('v4.82: Co-Owner can create custom gradient and HTTPS image card brands with creation + purchase fees',
  saveGradBrand.ok && saveGradBrand.brand.id.startsWith('cb_') && saveGradBrand.brand.feePct === 5
  && saveGradBrand.brand.createFeePct === 2 && saveGradBrand.brand.createFeeFlat === 25
  && saveImgBrand.ok && saveImgBrand.brand.bgType === 'image' && saveImgBrand.brand.bgImage.includes('cloudinary.com'),
  { saveGradBrand, saveImgBrand });

// Override built-in fee & delete custom brand
const ovEq = await bankCall(testerTokV482, 'brand_save', { id: 'equinox', feePct: 6, createFeePct: 0, createFeeFlat: 0 });
const brandsAfterOv = await bankCall(airTokV482, 'brands_list');
const eqUpdated = brandsAfterOv.brands.find(b => b.id === 'equinox');
await bankCall(testerTokV482, 'brand_save', { id: 'equinox', feePct: 4, createFeePct: 0, createFeeFlat: 0 });
check('v4.82: Owner can update built-in brand fees (e.g. equinox 4% -> 6% -> 4%)',
  ovEq.ok && eqUpdated && eqUpdated.feePct === 6, { ovEq, eqUpdated });

const airOrbsPreCustom = (await doc('users/Air')).orbs;
const customCardRes = await bankCall(airTokV482, 'create', { type: 'debit', brand: saveGradBrand.brand.id, amount: 1000, note: 'Custom' });
const airOrbsPostCustom = (await doc('users/Air')).orbs;
await put('shopThemes/custom_brand_tax', { name: 'Custom Tax Item', desc: 'T', price: 200, colors: ['#abcdef', '#123456'], angle: 90 });
const buyWithCustom = await call('admin', 'buy', { token: airTokV482, cat: 'themes', id: 'custom_brand_tax', cardId: customCardRes.card.id });
const customCardPost = (await bankCall(airTokV482, 'summary')).cards.find(c => c.id === customCardRes.card.id);
check('v4.82: custom brand charges creation fee (2% + 25 = 45) on create and 5% tax on Shop purchase (200 -> 210)',
  customCardRes.ok && customCardRes.createFee === 45 && airOrbsPostCustom === airOrbsPreCustom - 1045
  && customCardRes.card.balance === 1000
  && buyWithCustom.ok && buyWithCustom.fee === 10 && buyWithCustom.totalCharged === 210 && customCardPost.balance === 790,
  { customCardRes, airOrbsPreCustom, airOrbsPostCustom, buyWithCustom, customCardPost });

const delBuiltin = await bankCall(sumiTokV482, 'brand_delete', { id: 'frixion_bank' });
const delImgBrand = await bankCall(sumiTokV482, 'brand_delete', { id: saveImgBrand.brand.id });
const createArchived = await bankCall(airTokV482, 'create', { type: 'debit', brand: saveImgBrand.brand.id, amount: 100, note: 'Dead' });
check('v4.82: Co-Owner can delete custom brands (400 on built-in; deleted brand cannot mint new cards)',
  delBuiltin.status === 400 && delImgBrand.ok && createArchived.status === 400,
  { delBuiltin, delImgBrand, createArchived });

// 3. GubbyCoin (Gubbys): 16-decimal BigInt mining, 9M cap, cards, peer give, Owner-only Give / Give No Limit
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/gubby_global', set: { capUnits: '90000000000000000000000', minedUnits: '0', offCapMintedUnits: '0', updatedAt: Date.now() } },
  { path: 'referralCodes/gubby_user_Air', set: { balanceUnits: '0', totalMinedUnits: '0', lastMineAt: 0, history: [] } },
  { path: 'referralCodes/gubby_user_Sumi', set: { balanceUnits: '0', totalMinedUnits: '0', lastMineAt: 0, history: [] } },
] });
const gSum0 = await bankCall(airTokV482, 'gubby_summary');
check('v4.82: GubbyCoin summary reports exact value $653,353.053, 0.0000000000306113/sec rate, and 9,000,000 shared cap',
  gSum0.ok && gSum0.priceUsd === 653353.053 && gSum0.perSec === '0.0000000000306113'
  && gSum0.cap === '9,000,000' && gSum0.available === '9,000,000' && gSum0.mined === '0', gSum0);

const mineOk = await bankCall(airTokV482, 'gubby_mine', { seconds: 3 });
const mineFast = await bankCall(airTokV482, 'gubby_mine', { seconds: 1 });
check('v4.82: holding MINE grants 0.0000000000306113/sec (3s = 918339 units) and rejects <1s spam with 429',
  mineOk.ok && mineOk.grantedUnits === '918339' && mineOk.granted === '0.0000000000918339'
  && mineOk.balanceUnits === '918339' && mineOk.minedUnits === '918339' && mineFast.status === 429,
  { mineOk, mineFast });

// Test shared 9,000,000 mining cap clamping & 409 once exhausted
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/gubby_global', set: { capUnits: '90000000000000000000000', minedUnits: '89999999999999999500000', offCapMintedUnits: '0', updatedAt: Date.now() } },
] });
const mineCapEdge = await bankCall(sumiTokV482, 'gubby_mine', { seconds: 5 });
const mineCapFull = await bankCall(airTokV482, 'gubby_mine', { seconds: 1 });
check('v4.82: GubbyCoin 9,000,000 limit clamps final tick to remaining 500000 units and returns 409 afterward',
  mineCapEdge.ok && mineCapEdge.grantedUnits === '500000' && mineCapEdge.availableUnits === '0'
  && mineCapFull.status === 409,
  { mineCapEdge, mineCapFull });

// Reset global minedUnits to 5,000,000 so 4,000,000 remain; verify Owner-only vs Co-Owner/Admin
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/gubby_global', set: { capUnits: '90000000000000000000000', minedUnits: '50000000000000000000000', offCapMintedUnits: '0', updatedAt: Date.now() } },
] });
const coOwnerGiveDeny = await bankCall(sumiTokV482, 'gubby_owner_give', { to: 'Air', amount: '10', countTowardLimit: true });
const adminGiveDeny = await bankCall(airTokV482, 'gubby_owner_give', { to: 'Sumi', amount: '10', countTowardLimit: false });
const coOwnerInspDeny = await bankCall(sumiTokV482, 'gubby_owner_inspect', { to: 'Air' });
check('v4.82: Co-Owner and Admin are blocked (403) from Owner-only GubbyCoin Give & Inspect',
  coOwnerGiveDeny.status === 403 && adminGiveDeny.status === 403 && coOwnerInspDeny.status === 403,
  { coOwnerGiveDeny, adminGiveDeny, coOwnerInspDeny });

const ownerGiveCap = await bankCall(testerTokV482, 'gubby_owner_give', { to: 'Sumi', amount: '1000000', countTowardLimit: true });
const ownerGiveOver = await bankCall(testerTokV482, 'gubby_owner_give', { to: 'Sumi', amount: '3000001', countTowardLimit: true });
const ownerGiveNoLim = await bankCall(testerTokV482, 'gubby_owner_give', { to: 'Sumi', amount: '5000000', countTowardLimit: false });
check('v4.82: Owner Give (Limit) reduces 9M pool & blocks over-cap (409), while Give (No Limit) bypasses cap without consuming pool',
  ownerGiveCap.ok && ownerGiveCap.mined === '6,000,000' && ownerGiveCap.available === '3,000,000'
  && ownerGiveOver.status === 409
  && ownerGiveNoLim.ok && ownerGiveNoLim.mined === '6,000,000' && ownerGiveNoLim.available === '3,000,000'
  && ownerGiveNoLim.offCapMinted === '5,000,000',
  { ownerGiveCap, ownerGiveOver, ownerGiveNoLim });

// Card Gubby holding + card transfer keeps Gubbys + withdraw + card delete refunds Gubbys + peer give
const toCardRes = await bankCall(sumiTokV482, 'gubby_card_move', { cardId: sumiEqTaxCard.id, direction: 'to_card', amount: '125.5' });
const xferGubbyCard = await bankCall(sumiTokV482, 'transfer', { targetCardId: sumiEqTaxCard.id, to: 'Air' });
const airCardsAfterXfer = await bankCall(airTokV482, 'summary');
const airXferCard = airCardsAfterXfer.cards.find(c => c.id === sumiEqTaxCard.id);
const fromCardRes = await bankCall(airTokV482, 'gubby_card_move', { cardId: sumiEqTaxCard.id, direction: 'to_wallet', amount: '25.5' });
const airPreDel = (await bankCall(airTokV482, 'gubby_summary')).balanceUnits;
const delGubbyCard = await bankCall(airTokV482, 'delete', { targetCardId: sumiEqTaxCard.id });
const airPostDel = (await bankCall(airTokV482, 'gubby_summary')).balanceUnits;
const peerGiveRes = await bankCall(airTokV482, 'gubby_give', { to: 'Sumi', amount: '25' });
const airPostGive = await bankCall(airTokV482, 'gubby_summary');
check('v4.82: cards store Gubbys, preserve on transfer, allow withdraw, refund to wallet on delete, and support peer Give',
  toCardRes.ok && xferGubbyCard.ok && airXferCard && airXferCard.gubby === '125.5'
  && fromCardRes.ok && delGubbyCard.ok && delGubbyCard.gubbyRefunded === '100'
  && (BigInt(airPostDel) - BigInt(airPreDel)) === 1000000000000000000n
  && peerGiveRes.ok && BigInt(airPostGive.balanceUnits) === BigInt(airPostDel) - 250000000000000000n,
  { toCardRes, airXferCard, fromCardRes, delGubbyCard, peerGiveRes, airPostGive });

section('v4.83: Hacker Consoles, FBI Court & Jail, Bank Security & New Eggs');

const hackCall = (tok, action, body = {}) => call('admin', 'hack', { token: tok, action, ...body });
const hackStart = (tok, body) => hackCall(tok, 'hack_start', { v: 2, ...body });
// Plays a started hack's stages like the page: the pins in real time; what only the pictures show comes from the database.
const playHack = async (tok, user, s) => {
  const kept = async () => (await doc(`referralCodes/hack_user_${user}`)).sessions[s.sessionId];
  const began = Date.now();
  for (let last = 0; s.stage === 'pin';) {
    let at = Math.max(last + 150, Date.now() - began);
    while (!pinHit(at, s.speed, s.zone, s.width)) at += 5;
    await new Promise(r => setTimeout(r, at - (Date.now() - began)));
    s = await hackCall(tok, 'hack_step', { sessionId: s.sessionId, n: s.n, step: 'pin', at });
    last = at;
  }
  if (s.stage === 'bytes') s = await hackCall(tok, 'hack_step', { sessionId: s.sessionId, n: s.n, step: 'bytes', order: (await kept()).order });
  if (s.stage !== 'captcha') return s;
  await rpc('fx_commit', { writes: [{ path: `referralCodes/hack_user_${user}`, updatePaths: [[['lastCaptchaAt'], 0]] }] });   // (no wait between two here)
  return hackCall(tok, 'hack_submit', { sessionId: s.sessionId, n: s.n, captchaAnswer: (await kept()).captchaAnswer });
};

// Setup fresh finite balances & real 120 obtainable egg IDs (strip comments!) for v4.83 suite
const fsMod = await import('node:fs');
const pathSrc = fsMod.readFileSync(fileURLToPath(new URL('../../functions/api/admin/[[path]].js', import.meta.url)), 'utf8');
const eggsBlock = pathSrc.match(/const EGGS\s*=\s*\{([\s\S]*?)\n\};/)[1].replace(/\/\/[^\n]*/g, '');
const allRealEggIds = [...new Set([...eggsBlock.matchAll(/([a-z0-9_]+)\s*:/g)].map(m => m[1]))].filter(id => id !== 'lastegg');
const freshHackDoc = {
  tiers: [], discovered: false, settings: {}, caps: {}, hotOrbs: 0, hotAt: 0,
  lastTransferAt: 0, court: null, jail: null, wanted: { stars: 0, bounty: 0 },
  profileVis: { mode: 'open', presets: {}, users: [] }, protections: {}, hackAlerts: [], cardLockouts: {},
};
await rpc('fx_commit', { writes: [
  { path: 'users/Nova', updatePaths: [[['orbs'], 5000000], [['owner'], false], [['coowner'], false], [['op'], false], [['bankBricked'], false]] },
  { path: 'users/Air', updatePaths: [[['orbs'], 500000], [['owner'], false], [['coowner'], false], [['op'], true], [['bankBricked'], false]] },
  { path: 'users/Sumi', updatePaths: [[['orbs'], 2500000], [['owner'], false], [['coowner'], true], [['op'], false], [['bankBricked'], false]] },
  { path: 'users/Tester', updatePaths: [[['orbs'], 2500000], [['owner'], true], [['coowner'], false], [['op'], false], [['bankBricked'], false]] },
  { path: 'eggs/Air', set: { found: [] } },
  { path: 'eggs/Nova', set: { found: [] } },
  { path: 'eggs/Sumi', set: { found: allRealEggIds } },
  { path: 'eggs/Tester', set: { found: allRealEggIds } },
  { path: 'referralCodes/hack_user_Nova', set: freshHackDoc },
  { path: 'referralCodes/hack_user_Air', set: freshHackDoc },
  { path: 'referralCodes/hack_user_Sumi', set: freshHackDoc },
  { path: 'referralCodes/hack_user_Tester', set: freshHackDoc },
] });
await Promise.all([setupMainPay(nova), setupMainPay(airTokV482), setupMainPay(sumiTokV482), setupMainPay(testerTokV482)]);

// 1. Role entitlements + Egg-Gated Black Market Unlocks
const [stTester, stSumi, stAir, stNova] = await Promise.all([
  hackCall(testerTokV482, 'status'),
  hackCall(sumiTokV482, 'status'),
  hackCall(airTokV482, 'status'),
  hackCall(nova, 'status'),
]);
const novaEgg0Deny = await hackCall(nova, 'buy_console', { tier: 1 });
await put('eggs/Nova', { found: allRealEggIds.slice(0, 25) });
const novaT1Ok = await hackCall(nova, 'buy_console', { tier: 1 });
const novaT2EggDeny = await hackCall(nova, 'buy_console', { tier: 2 });
await put('eggs/Nova', { found: allRealEggIds.slice(0, 50) });
const novaT2Ok = await hackCall(nova, 'buy_console', { tier: 2 });
const novaT3EggDeny = await hackCall(nova, 'buy_console', { tier: 3 });
await put('eggs/Nova', { found: allRealEggIds });
const novaT3Ok = await hackCall(nova, 'buy_console', { tier: 3 });
check('v4.83: Owner/Co-Owner get [1,2,3], Admin gets [1,2], and Black Market enforces 25/50/all egg gates for purchases',
  JSON.stringify(stTester.tiers) === '[1,2,3]' && JSON.stringify(stSumi.tiers) === '[1,2,3]'
  && JSON.stringify(stAir.tiers) === '[1,2]' && JSON.stringify(stNova.tiers) === '[]'
  && novaEgg0Deny.status === 403 && novaT1Ok.ok
  && novaT2EggDeny.status === 403 && novaT2Ok.ok
  && novaT3EggDeny.status === 403 && novaT3Ok.ok
  && JSON.stringify(novaT3Ok.tiers) === '[1,2,3]',
  { stTester, stSumi, stAir, stNova, novaEgg0Deny, novaT1Ok, novaT2EggDeny, novaT2Ok, novaT3EggDeny, novaT3Ok });

// 2. Owner & Co-Owner cards are unhackable (403) while real PAN + CVV spends normally
const sumiCardRes = await bankCall(sumiTokV482, 'create', { type: 'debit', brand: 'frixion_bank', amount: 10000, note: 'CoOwn' });
const testerCardRes = await bankCall(testerTokV482, 'create', { type: 'debit', brand: 'frixion_bank', amount: 10000, note: 'Own' });
const scanTester = await hackCall(airTokV482, 'scan_target', { tier: 2, target: 'Tester' });
const scanSumi = await hackCall(airTokV482, 'scan_target', { tier: 2, target: 'Sumi' });
const hackStartTester = await hackStart(airTokV482, { tier: 2, target: 'Tester', cardId: testerCardRes.card.id });
const hackStartSumi = await hackStart(airTokV482, { tier: 2, target: 'Sumi', cardId: sumiCardRes.card.id });
await put('shopThemes/v483_pan_test', { name: 'PAN OK', desc: 'T', price: 200, colors: ['#112233', '#223344'], angle: 90 });
const panSpendSumi = await call('admin', 'buy', {
  token: nova, cat: 'themes', id: 'v483_pan_test',
  card: { number: sumiCardRes.card.number, cvv: sumiCardRes.card.cvv },
});
check('v4.83: Owner & Co-Owner cards cannot be hacked (403), while knowing their PAN + CVV still spends normally',
  scanTester.unhackable === true && scanSumi.unhackable === true
  && hackStartTester.status === 403 && hackStartSumi.status === 403
  && panSpendSumi.ok,
  { scanTester, scanSumi, hackStartTester, hackStartSumi, panSpendSumi });

// 3. Victim Bank > Security (#117) Protections
const pCvv = await hackCall(nova, 'prot_buy', { item: 'cvvRotator' });
const pHp1 = await hackCall(nova, 'prot_buy', { item: 'honeypot' });
const pHp2 = await hackCall(nova, 'prot_buy', { item: 'honeypot' });
const pHp3 = await hackCall(nova, 'prot_buy', { item: 'honeypot' });
const pHw = await hackCall(nova, 'prot_buy', { item: 'hw2fa' });
const pTw = await hackCall(nova, 'prot_buy', { item: 'tripwire' });
const pIns = await hackCall(nova, 'prot_buy', { item: 'insurance' });
const pVpn = await hackCall(nova, 'prot_buy', { item: 'vpnPing' });
const novaBigCard = (await bankCall(nova, 'create', { type: 'debit', brand: 'frixion_bank', amount: 1000000, note: 'Vault' })).card;
const novaLockCard = (await bankCall(nova, 'create', { type: 'debit', brand: 'frixion_bank', amount: 50000, note: 'Lock' })).card;
check('v4.83: Nova buys all 6 Bank > Security protections (max 2 honeypots enforced with 409)',
  pCvv.ok && pHp1.ok && pHp2.ok && pHp3.status === 409 && pHw.ok && pTw.ok && pIns.ok && pVpn.ok,
  { pCvv, pHp1, pHp2, pHp3, pHw, pTw, pIns, pVpn });

// 4. Honeypot Decoy Card trap (+0 Orbs, +1 Wanted Star) + HW 2FA forces Tier 3 2FA & cuts T2 tries 30% (25 -> 18)
const hpScan = await hackCall(airTokV482, 'scan_target', { tier: 2, target: 'Nova' });
const decoyId = ((await doc('referralCodes/hack_user_Nova')).protections.decoy || {}).id;   // (it looks like any other card)
const hpCard = (hpScan.cards || []).find(c => c.id === decoyId);
const realBigScan = (hpScan.cards || []).find(c => c.id === novaBigCard.id);
const hpTrapRes = hpCard ? await playHack(airTokV482, 'Air', await hackStart(airTokV482, { tier: 2, target: 'Nova', cardId: hpCard.id })) : null;
const t3VsHw = await hackStart(testerTokV482, { tier: 3, target: 'Nova', cardId: novaBigCard.id });
const t2VsHw = await hackStart(airTokV482, { tier: 2, target: 'Nova', cardId: novaBigCard.id });
const triesCap = realBigScan ? (realBigScan.maxTries ?? realBigScan.triesLeft) : 999;
check('v4.83: Honeypot triggers trap (+0 Orbs, +1 Wanted Star) and HW 2FA forces Tier 3 2FA & cuts T2 tries 30% (30 -> 21 on 1% Easy card)',
  !!hpTrapRes && hpTrapRes.honeypot === true && (hpTrapRes.stars >= 1)
  && t3VsHw.ok && t3VsHw.require2fa === true
  && !!realBigScan && triesCap === 21,
  { hpTrapRes, t3VsHw, realBigScan, t2VsHw });

// 5. Card Lockout escalation: 24h -> 7d -> permanent (new session per failed attempt)
const failCardUntilLock = async (cardId) => {
  let last = null;
  for (let i = 0; i < 12; i++) {
    const s = await hackStart(airTokV482, { tier: 1, target: 'Nova', cardId });
    if (!s.ok) return { startErr: s };
    last = await hackCall(airTokV482, 'hack_step', { sessionId: s.sessionId, n: s.n, step: 'pin', at: 0 });
    if ((last.lockedUntil && last.lockedUntil > Date.now()) || last.lockedPermanent === true) break;
  }
  return last;
};
const lock1 = await failCardUntilLock(novaLockCard.id);
const blocked1 = await hackStart(airTokV482, { tier: 1, target: 'Nova', cardId: novaLockCard.id });
const airHackDoc1 = await doc('referralCodes/hack_user_Air');
const lRec1 = airHackDoc1.cardLockouts?.[novaLockCard.id];
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['cardLockouts', novaLockCard.id, 'lockedUntil'], 0]] }] });
const lock2 = await failCardUntilLock(novaLockCard.id);
const airHackDoc2 = await doc('referralCodes/hack_user_Air');
const lRec2 = airHackDoc2.cardLockouts?.[novaLockCard.id];
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['cardLockouts', novaLockCard.id, 'lockedUntil'], 0]] }] });
const lock3 = await failCardUntilLock(novaLockCard.id);
const blockedPerm = await hackStart(airTokV482, { tier: 1, target: 'Nova', cardId: novaLockCard.id });
check('v4.83: exceeding attempt limits escalates FBI lockout (24h -> 7d -> permanent)',
  lock1 && lock1.lockedUntil > Date.now() && blocked1.status === 429
  && lRec1 && lRec1.strikes === 1 && lRec2 && lRec2.strikes === 2
  && lock2 && lock3 && lock3.lockedPermanent === true && !blockedPerm.ok && blockedPerm.status >= 400,
  { lock1, blocked1, lRec1, lRec2, lock2, lock3, blockedPerm });

// 6. Crack, Drain (>25% triggers Auto-Freeze Tripwire), Freeze Enforcement, Free Replace (Insurance), 750K Refund Cap & VPN Ping
const subOld = await hackCall(airTokV482, 'hack_submit', { sessionId: t2VsHw.sessionId, target: 'Nova', passed: true, captchaAnswer: 'FRX-ORB-40' });
check('v4.93: `passed` counts for nothing: the first stage comes back', subOld.ok && subOld.stage === 'pin' && !subOld.card && !subOld.cracked, subOld);
const subOk = await playHack(airTokV482, 'Air', t2VsHw);
const drainRes = await hackCall(airTokV482, 'hack_drain', {
  sessionId: t2VsHw.sessionId, tier: 2, target: 'Nova', cardId: novaBigCard.id,
  number: subOk.card?.number, cvv: subOk.card?.cvv, amount: 300000,
});
const frozenPayAttempt = await call('admin', 'buy', { token: nova, cat: 'themes', id: 'tax_test_theme', cardId: novaBigCard.id });
check('v4.83: >25% drain freezes card and blocks charges with Code 62',
  subOk.ok && subOk.card && drainRes.ok && drainRes.stolen === 300000 && drainRes.victimFrozen === true
  && !frozenPayAttempt.ok && frozenPayAttempt.status >= 400 && /frozen/i.test(frozenPayAttempt.error || ''),
  { subOk, drainRes, frozenPayAttempt });

const novaPostBreach = await hackCall(nova, 'status');
const breachAlert = (novaPostBreach.hackAlerts || []).find(a => a.cardId === novaBigCard.id && a.amount === 300000);
const vpnRes = breachAlert ? await hackCall(nova, 'vpn_ping', { alertId: breachAlert.id }) : null;
const refundRes = breachAlert ? await hackCall(nova, 'claim_refund', { alertId: breachAlert.id }) : null;
check('v4.83: VPN Ping traces active attacker hint and Fraud Insurance Plus+ refunds 300k (>250k base limit)',
  !!breachAlert && vpnRes?.ok && typeof vpnRes.hint === 'string' && vpnRes.hint.includes('*')
  && refundRes?.ok && refundRes.refunded === 300000,
  { breachAlert, vpnRes, refundRes });

const novaOrbsPreReplace = (await doc('users/Nova')).orbs;
const replaceRes = await hackCall(nova, 'replace_card', { cardId: novaBigCard.id });
const novaOrbsPostReplace = (await doc('users/Nova')).orbs;
const unfreezeSummary = await bankCall(nova, 'summary');
const replacedCardObj = (unfreezeSummary.cards || []).find(c => c.id === replaceRes.newCardId);
check('v4.83: Fraud Insurance Plus+ waives card replacement fee and issues unfrozen replacement PAN',
  replaceRes.ok && replaceRes.fee === 0 && novaOrbsPostReplace === novaOrbsPreReplace
  && replacedCardObj && !replacedCardObj.frozenUntil && replacedCardObj.number.slice(-4) === replaceRes.last4,
  { replaceRes, novaOrbsPreReplace, novaOrbsPostReplace, replacedCardObj });

// The refund came out of what Air still had, so there's nothing left to give back twice
const airAfterRefund = await doc('referralCodes/hack_user_Air');
check('claim_refund takes the Orbs back from the hacker', airAfterRefund.hotOrbs === 0, { hotOrbs: airAfterRefund.hotOrbs });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['hotOrbs'], 300000], [['hotAt'], Date.now()]] }] });

// 7. Tier 2 Clock Config + Laundering across Splits + Tier 1 5m Cooldown
const t2Cfg = await hackCall(airTokV482, 'console_settings', { tier: 2, tier2Hour: 14, tier2Min: 30, tier2Tz: 'America/New_York' });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Nova', updatePaths: [[['tiers'], [1, 2, 3]]] }] });
const t3Cfg = await hackCall(nova, 'console_settings', { tier: 3, untraceable: false });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['hotOrbs'], 300000]] }] });   // (the refund took them back)
const sixSplits = Array.from({ length: 6 }, () => ({ to: 'Air', amount: 50000 }));
const sixDeny = await hackCall(airTokV482, 'hack_cashout', { splits: sixSplits });
const goodLaunder = await hackCall(airTokV482, 'hack_cashout', {
  splits: [{ to: 'Air', amount: 100000 }, { to: 'Sumi', amount: 100000 }, { to: 'Tester', amount: 100000 }],
});
check('v4.83: Console settings save (tier2Hour/Min/Tz & untraceable), cashout rejects >5 splits (400), and T2 laundering works cleanly',
  t2Cfg.ok && t2Cfg.settings?.tier2Hour === 14 && t2Cfg.settings?.tier2Min === 30 && t2Cfg.settings?.tier2Tz === 'America/New_York'
  && t3Cfg.ok && t3Cfg.settings?.untraceable === false
  && sixDeny.status === 400 && (goodLaunder.ok || goodLaunder.traced === true),
  { t2Cfg, t3Cfg, sixDeny, goodLaunder });

// 8. Profile Visibility, Snitch, AI Court, Real-Day Solitary Jail, DM Quota, 1000+1 Escape & Peer Bail
const visSave = await hackCall(nova, 'profile_vis_save', { mode: 'whitelist', presets: { friends: false, dms: false, servers: false, all: false }, users: ['Sumi'] });
const visAllowSumi = await hackCall(sumiTokV482, 'profile_check', { target: 'Nova', rel: { isFriend: false, hasDm: false, sharedServer: false } });
const visBlockAir = await hackCall(airTokV482, 'profile_check', { target: 'Nova', rel: { isFriend: false, hasDm: false, sharedServer: false } });
await hackCall(nova, 'profile_vis_save', { mode: 'open', presets: {}, users: [] });

// Ensure Air has >= 1 Wanted Star before Snitch test, then Snitch -> AI Judge Court -> Jail -> Blocks Earn/BankCreate -> DM quota -> 1000+1 Escape
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['wanted'], { stars: 2, bounty: 25000 }], [['court'], null]] }] });
const snitchRes = await hackCall(nova, 'snitch', { target: 'Air' });
const courtVerdict = await hackCall(airTokV482, 'court_plea', { plea: 'guilty', statement: 'guilty of wire fraud' });
const jailBankBlock = await bankCall(airTokV482, 'create', { type: 'debit', brand: 'frixion_bank', amount: 100, note: 'Jailed' });
const jailEarnBlock = await call('admin', 'earn', { token: airTokV482, n: 10 });
const jailDmTick = await hackCall(airTokV482, 'jail_consume_msg', {});
// (25 hits a second count at most, 100 saved up: filled up before each batch here)
const rested = () => rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['jail', 'clickLeft'], 100]] }] });
let click500a = null;
for (let i = 0; i < 10; i++) await rested(), click500a = await hackCall(airTokV482, 'jail_window_click', { delta: 50 });
let clickTooFast = null;   // (150 more without a pause: only what was saved up counts)
for (let i = 0; i < 3; i++) clickTooFast = await hackCall(airTokV482, 'jail_window_click', { delta: 50 });
const earlyEscapeDeny = await hackCall(airTokV482, 'jail_escape', {});
let click500b = null;
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Air', updatePaths: [[['jail', 'clicks'], 999500]] }] });   // (#155: a million)
for (let i = 0; i < 10; i++) await rested(), click500b = await hackCall(airTokV482, 'jail_window_click', { delta: 50 });
const escapeRes = await hackCall(airTokV482, 'jail_escape', {});

// Peer bail test on Air (non-immune user)
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', updatePaths: [[['jail'], { active: true, startedAt: Date.now(), until: Date.now() + 86400000, days: 1, bailCost: 5000, bailEligible: true, msgsUsed: 0, msgsMax: 15, clicks: 0, stolenOrbs: 50000, reason: 'Test' }]] },
] });
const peerBailRes = await hackCall(testerTokV482, 'jail_pay_bail', { target: 'Air' });
const airAfterBail = await hackCall(airTokV482, 'status');
check('v4.83: Whitelist visibility, Snitch -> AI Court -> Solitary Jail (blocks Bank/Earn), DM quota, 1,000,000+1 Barred Window escape & Peer Bail',
  visSave.ok && visAllowSumi.allowed === true && visBlockAir.allowed === false
  && snitchRes.ok && snitchRes.reward > 0
  && courtVerdict.ok && courtVerdict.verdict?.guilty === true && (courtVerdict.jail?.days >= 1)
  && jailBankBlock.status === 403 && jailEarnBlock.status === 403
  && jailDmTick.ok && jailDmTick.jail?.msgsUsed === 1
  && click500a.clicks === 500 && clickTooFast.clicks >= 550 && clickTooFast.clicks < 600 && earlyEscapeDeny.status === 400
  && click500b.clicks === 1000000 && click500b.readyToBreak === true
  && escapeRes.ok && escapeRes.egg === 'jailbreak' && (escapeRes.wanted?.stars >= 1)
  && peerBailRes.ok && airAfterBail.jail?.active !== true,
  { visAllowSumi, visBlockAir, snitchRes, courtVerdict, jailBankBlock, jailEarnBlock, jailDmTick, click500a, clickTooFast, earlyEscapeDeny, click500b, escapeRes, peerBailRes, airAfterBail });

// 9. Verify all 4 new v4.83 Easter Eggs -> 124 total
await put('eggs/Nova', { found: [], earned: ['jailbreak', 'vpntrace', 'peekaboo'] });   // (these three are noted by the jail, Bank and profile routes)
const v483Eggs = await Promise.all(['blackmarket', 'jailbreak', 'peekaboo', 'vpntrace'].map(egg => call('admin', 'egg', { token: nova, egg })));
check('v4.83: all 4 new Easter Eggs pay their tiers (100, 500, 1000, 250) out of 124 total',
  v483Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v483Eggs.map(r => r.orbs).join() === '100,500,1000,250', v483Eggs);

// 10. /jail (#154): solitary by choice. For everyone, the Owner too; no way to undo it, and no place to hide from the FBI
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', updatePaths: [[['jail'], null], [['court'], null], [['wanted'], { stars: 2, bounty: 30000 }], [['jailShop'], { owned: { bailTicket: true, cleanTicket: 1 } }]] },
] });
const eggUnproven = await call('admin', 'egg', { token: airTokV482, egg: 'selfjail' });
const selfIn = await hackCall(airTokV482, 'jail_self');
const selfAgain = await hackCall(airTokV482, 'jail_self');
const selfStatus = await hackCall(airTokV482, 'status');   // (a ticket would get them out here)
const selfBail = await hackCall(testerTokV482, 'jail_pay_bail', { target: 'Air' });
const selfEarn = await call('admin', 'earn', { token: airTokV482, n: 10 });
const selfSeen = await hackCall(nova, 'profile_check', { target: 'Air' });
const selfEgg = await call('admin', 'egg', { token: airTokV482, egg: 'selfjail' });
const selfHours = (Number(selfIn.jail?.until) - Date.now()) / 3600000;
check('#154: /jail is a day in solitary: no bail, no ticket, no second try, and the egg Self-Imprisonment only for doing it',
  eggUnproven.ok !== true && selfIn.ok && selfIn.egg === 'selfjail' && selfIn.jail?.active === true && selfIn.jail.self === true && selfIn.jail.bailEligible === false
  && selfHours > 23.9 && selfHours <= 24 && selfAgain.status === 409 && selfStatus.jail?.active === true && !selfStatus.autoBail && selfStatus.jailShop?.cleanTicket === true
  && selfBail.status === 403 && selfEarn.status === 403 && selfEgg.ok && selfEgg.orbs === 250,
  { eggUnproven, selfIn, selfAgain, selfStatus, selfBail, selfEarn, selfEgg });
const selfSnitch = await hackCall(nova, 'snitch', { target: 'Air' });
const selfCourt = await hackCall(airTokV482, 'status');
const selfPlea = await hackCall(airTokV482, 'court_plea', { plea: 'guilty', statement: 'guilty of wire fraud' });
const selfPleaBail = await hackCall(testerTokV482, 'jail_pay_bail', { target: 'Air' });
check('#154: a wanted player in there by choice can still be reported, and the court\'s sentence is no way out either',
  selfSeen.canSnitch === true && !!selfSeen.jailed && selfSnitch.ok && selfCourt.court?.active === true && selfPlea.ok && selfPlea.verdict?.guilty === true && !selfPlea.autoBail && selfPlea.jail?.active === true && selfPlea.jail.self === true && selfPlea.jail.bailEligible === false && selfPlea.jail.until > selfIn.jail.until && selfPleaBail.status === 403,
  { selfSeen, selfSnitch, selfCourt, selfPlea, selfPleaBail });
const selfStaffOut = await hackCall(airTokV482, 'staff_escape');   // (Air is staff here)
check('#154: staff leave with Escape all the same (2026-12-28)', selfStaffOut.ok && selfStaffOut.escaped === true && !selfStaffOut.jail?.active, selfStaffOut);
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', updatePaths: [[['jail'], null], [['jailShop'], null], [['court'], { active: true, createdAt: Date.now(), reason: 'Test', stolenAmount: 10000, evidence: [] }]] },
] });
const selfInCourt = await hackCall(airTokV482, 'jail_self');
const selfOwnerIn = await hackCall(testerTokV482, 'jail_self');
const selfOwnerStatus = await hackCall(testerTokV482, 'status');
const selfOwnerEarn = await call('admin', 'earn', { token: testerTokV482, n: 10 });
const selfOwnerOut = await hackCall(testerTokV482, 'jail_escape');
check('#154: no way around a court case, and the Owner stays in too',
  selfInCourt.status === 403 && selfOwnerIn.ok && selfOwnerIn.jail?.active === true && selfOwnerStatus.jail?.active === true && selfOwnerEarn.status === 403 && selfOwnerOut.status === 400,
  { selfInCourt, selfOwnerIn, selfOwnerStatus, selfOwnerEarn, selfOwnerOut });
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', updatePaths: [[['jail'], null], [['court'], null], [['wanted'], null]] },
  { path: 'referralCodes/hack_user_Tester', updatePaths: [[['jail'], null]] },
] });

section('v4.84: GubbyCoin Main Card Auto-Deposit, Subscriptions, Full Card Editing, /purge, Owner Obtain & Badges');

await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', updatePaths: [[['jail'], null]] },
  { path: 'referralCodes/hack_user_Sumi', updatePaths: [[['jail'], null]] },
  { path: 'referralCodes/gubby_global', set: { capUnits: '90000000000000000000000', minedUnits: '0', offCapMintedUnits: '0', updatedAt: Date.now() } },
] });

// 1. GubbyCoin Auto-to-Main-Card: legacy balance folds into Main Card + mining/giving update Main Card directly
const airBankPre84 = await bankCall(airTokV482, 'summary');
const airMain84 = airBankPre84.cards.find(c => c.isMain);
const sumiBankPre84 = await bankCall(sumiTokV482, 'summary');
const sumiMain84 = sumiBankPre84.cards.find(c => c.isMain);
await rpc('fx_commit', { writes: [
  { path: `referralCodes/bank_card_${airMain84.id}`, updatePaths: [[['gubbyUnits'], '0']] },
  { path: `referralCodes/bank_card_${sumiMain84.id}`, updatePaths: [[['gubbyUnits'], '0']] },
  { path: 'referralCodes/gubby_user_Air', set: { balanceUnits: '5000000000000000', totalMinedUnits: '0', lastMineAt: 0, history: [] } },
  { path: 'referralCodes/gubby_user_Sumi', set: { balanceUnits: '0', totalMinedUnits: '0', lastMineAt: 0, history: [] } },
] });
const airFoldSum = await bankCall(airTokV482, 'gubby_summary');
const airCardsFold = await bankCall(airTokV482, 'summary');
const airMainFolded = airCardsFold.cards.find(c => c.id === airMain84.id);
const airMineDirect = await bankCall(airTokV482, 'gubby_mine', { seconds: 2 });
const airCardsMined = await bankCall(airTokV482, 'summary');
const airMainAfterMine = airCardsMined.cards.find(c => c.id === airMain84.id);
const airGiftToSumi = await bankCall(airTokV482, 'gubby_give', { to: 'Sumi', amount: '0.1' });
const sumiCardsAfterGift = await bankCall(sumiTokV482, 'summary');
const sumiMainAfterGift = sumiCardsAfterGift.cards.find(c => c.id === sumiMain84.id);
check('v4.84: GubbyCoin folds legacy wallet & deposits mined/gifted Gubbys directly onto Main Card',
  airFoldSum.ok && airMainFolded?.gubbyUnits === '5000000000000000'
  && airMineDirect.ok && airMineDirect.grantedUnits === '612226'
  && BigInt(airMainAfterMine?.gubbyUnits || 0) === 5000000000612226n
  && airGiftToSumi.ok && BigInt(sumiMainAfterGift?.gubbyUnits || 0) === 1000000000000000n,
  { airFoldSum, airMainFolded, airMineDirect, airMainAfterMine, airGiftToSumi, sumiMainAfterGift });

// 2. Subscriptions: wipes legacy premiumUntil, buys Go/Plus without stacking, honors /earn cap, cancels & auto-renews
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [
    [['coowner'], false],
    [['owner'], false],
    [['premiumUntil'], Date.now() + 30 * 86400000],
    [['subPlan'], null],
    [['subUntil'], null],
    [['subAutoRenew'], false],
    [['subMigrated'], null],
    [['orbs'], 5000],
  ] },
  { path: 'orbDays/Air', set: { day: '2000-01-01', got: 0 } },
] });
const subWipe = await bankCall(airTokV482, 'sub_status');
const airAfterWipe = await doc('users/Air');
const subGo = await bankCall(airTokV482, 'sub_subscribe', { plan: 'go' });
const subGoStackDeny = await bankCall(airTokV482, 'sub_subscribe', { plan: 'go' });
const goEarnOk = await call('admin', 'earn', { token: airTokV482, n: 50000 });
const goEarnOver = await call('admin', 'earn', { token: airTokV482, n: 100 });
const subPlus = await bankCall(airTokV482, 'sub_subscribe', { plan: 'plus' });
const subCancelRes = await bankCall(airTokV482, 'sub_cancel');
const airAfterPlus = await doc('users/Air');
// Test auto-renew when subUntil expired + subAutoRenew: true
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [
    [['subPlan'], 'go'],
    [['subUntil'], Date.now() - 5000],
    [['subAutoRenew'], true],
    [['subMigrated'], true],
  ] },
] });
const preRenewUnits = BigInt((await bankCall(airTokV482, 'gubby_summary')).balanceUnits);
const autoRenewRes = await bankCall(airTokV482, 'sub_status');
check('v4.84: Subscriptions wipe legacy Premium, block stacking (409), enforce Go/Plus perks & auto-renew cleanly',
  subWipe.ok && subWipe.legacyCleared === true && airAfterWipe.subMigrated === true && airAfterWipe.premiumUntil == null
  && Array.isArray(subWipe.plans) && subWipe.plans.length === 5
  && subGo.ok && subGo.subPlan === 'go' && subGo.subAutoRenew === true
  && subGoStackDeny.status === 409
  && goEarnOk.added === 50000 && goEarnOver.added === 0 && goEarnOver.cap === 50000
  && subPlus.ok && subPlus.subPlan === 'plus' && Number(airAfterPlus.premiumUntil) > Date.now()
  && subCancelRes.ok && subCancelRes.subAutoRenew === false
  && autoRenewRes.ok && autoRenewRes.autoRenewed === true && autoRenewRes.subPlan === 'go'
  && BigInt(autoRenewRes.mainCardGubbyUnits) === preRenewUnits - 3800000000n,
  { subWipe, subGo, subGoStackDeny, goEarnOk, goEarnOver, subPlus, subCancelRes, autoRenewRes });

// 2b. Subscriptions auto-renew ON/OFF toggle & free downgrade time conversion (Max -> Ultra ~60d -> Go, 0 Gubbys charged)
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [[['subPlan'], null], [['subUntil'], null], [['premiumUntil'], null], [['subAutoRenew'], false], [['subMigrated'], true]] },
] });
const renewNoSub = await bankCall(airTokV482, 'sub_auto_renew', { enabled: true });
const subMax = await bankCall(airTokV482, 'sub_subscribe', { plan: 'max' });
const arOff = await bankCall(airTokV482, 'sub_auto_renew', { enabled: false });
const arOn = await bankCall(airTokV482, 'sub_auto_renew', { enabled: true });
const preConvUnits = BigInt(subMax.balanceUnits);
const convUltra = await bankCall(airTokV482, 'sub_subscribe', { plan: 'ultra' });
const convGo = await bankCall(airTokV482, 'sub_subscribe', { plan: 'go' });
const convGoStackDeny = await bankCall(airTokV482, 'sub_subscribe', { plan: 'go' });
check('v4.84: Subscriptions toggle auto-renew OFF->ON and freely convert higher->lower plan time (Max->Ultra ~60d, Go clears premium)',
  renewNoSub.status === 400
  && subMax.ok && subMax.subPlan === 'max' && subMax.converted === false && subMax.subAutoRenew === true
  && arOff.ok && arOff.subAutoRenew === false
  && arOn.ok && arOn.subAutoRenew === true
  && convUltra.ok && convUltra.converted === true && convUltra.subPlan === 'ultra'
  && BigInt(convUltra.balanceUnits) === preConvUnits
  && convUltra.convertedMs >= 59 * 86400000 && convUltra.convertedMs <= 61 * 86400000
  && Number(convUltra.premiumUntil) > Date.now()
  && convGo.ok && convGo.converted === true && convGo.subPlan === 'go' && convGo.premiumUntil === null
  && BigInt(convGo.balanceUnits) === preConvUnits
  && convGo.convertedMs >= 235 * 86400000
  && convGoStackDeny.status === 409,
  { renewNoSub, subMax, arOff, arOn, convUltra, convGo, convGoStackDeny });

// 3. Premade card full editing (Equinox) + Image + Color + Brand Icon + Hack Difficulty + Tax Scaling + Reset
const eqEdit = await bankCall(testerTokV482, 'brand_save', {
  id: 'equinox',
  name: 'Equinox Ultra',
  tagline: 'CUSTOM BUILTIN',
  network: 'FRX ULTRA',
  bgType: 'image',
  bgImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  bgColor: '#123456',
  textColor: '#ffffff',
  iconUrl: 'https://res.cloudinary.com/demo/image/upload/icon.png',
  feePct: 12,
  createFeePct: 0,
  createFeeFlat: 0,
  hackDifficulty: 'fortress',
});
const eqListed = (eqEdit.brands || []).find(b => b.id === 'equinox');
const eqCardNew = await bankCall(airTokV482, 'create', { type: 'debit', brand: 'equinox' });
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Tester', set: { ...freshHackDoc, tiers: ['t1', 't2', 't3'], caps: {}, settings: { untraceable: false } } },
] });
const scanEqFortress = await hackCall(testerTokV482, 'scan_target', { tier: 3, target: 'Air' });
const eqScanCard = (scanEqFortress.cards || []).find(c => c.id === eqCardNew.card?.id);
// Higher tax with auto difficulty raises security level vs low tax
const goonityLowTax = await bankCall(testerTokV482, 'brand_save', { id: 'bank_of_goonity', feePct: 0, hackDifficulty: 'auto' });
const goonityHighTax = await bankCall(testerTokV482, 'brand_save', { id: 'bank_of_goonity', feePct: 22, hackDifficulty: 'auto' });
const lowDiff = goonityLowTax.brands?.find(b => b.id === 'bank_of_goonity')?.hackDiffLevel;
const highDiff = goonityHighTax.brands?.find(b => b.id === 'bank_of_goonity')?.hackDiffLevel;
const eqReset = await bankCall(testerTokV482, 'brand_save', { id: 'equinox', resetBuiltin: true });
const eqResetDef = (eqReset.brands || []).find(b => b.id === 'equinox');
check('v4.84: built-in Equinox supports full editing (name, image+color, icon, hackDifficulty=Fortress), tax->difficulty scaling, and Reset to Default',
  eqEdit.ok && eqListed?.name === 'Equinox Ultra' && eqListed?.bgType === 'image' && eqListed?.bgColor === '#123456'
  && eqListed?.iconUrl === 'https://res.cloudinary.com/demo/image/upload/icon.png' && eqListed?.hackDiffLevel === 5
  && eqCardNew.ok && eqScanCard && eqScanCard.hackDiffLevel === 5 && eqScanCard.hackDifficulty === 'Fortress'
  && highDiff > lowDiff
  && eqReset.ok && eqResetDef?.name === 'Equinox' && !eqResetDef?.iconUrl && (!eqResetDef?.bgType || eqResetDef?.bgType === 'default'),
  { eqListed, eqCardNew, eqScanCard, lowDiff, highDiff, eqResetDef });

// 4. Server-side /purge endpoint (auth, partial count, full clear)
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [[['purgePerm'], null]] },
  { path: 'users/Sumi', updatePaths: [[['purgePerm'], true]] },
  { path: 'dms/dm_Air_Sumi', set: { participants: ['Air', 'Sumi'], autoDelete: true } },
  ...Array.from({ length: 6 }, (_, i) => ({
    path: `dms/dm_Air_Sumi/messages/msg_${i}`,
    set: { text: `purge item ${i}`, uid: 'Sumi', username: 'Sumi', createdAt: Date.now() + i * 10 },
  })),
] });
const purgeDeny = await call('admin', 'purge', { token: airTokV482, collPath: 'dms/dm_Air_Sumi/messages' });
const purgePart = await call('admin', 'purge', { token: sumiTokV482, collPath: 'dms/dm_Air_Sumi/messages', count: 2 });
const purgeAll = await call('admin', 'purge', { token: sumiTokV482, collPath: 'dms/dm_Air_Sumi/messages' });
const purgeRem = await rpc('fx_query', { coll: 'dms/dm_Air_Sumi/messages', filters: [], orders: [], lim: 20, last: false });
check('v4.84: POST /api/admin/purge requires purgePerm/owner (403) and deletes counted or all messages completely',
  purgeDeny.status === 403 && purgePart.ok && purgePart.deleted === 2
  && purgeAll.ok && purgeAll.deleted === 4 && purgeAll.hasMore === false && Array.isArray(purgeRem) && purgeRem.length === 0,
  { purgeDeny, purgePart, purgeAll, purgeRemCount: purgeRem?.length });

// 5. Direct Easter Egg ownerGrant (Owner allowed even skipping riddles; non-Owner 403) + 3 new eggs (124 total)
await put('eggs/Sumi', { found: [] });
await put('eggs/Tester', { found: [] });
await put('eggs/Air', { found: [] });
const nonOwnerGrantDeny = await call('admin', 'egg', { token: nova, egg: 'riddle1', ownerGrant: true });
const coOwnerGrant = await call('admin', 'egg', { token: sumiTokV482, egg: 'riddle1', ownerGrant: true });   // (Co-Owners too since 2026-12-28)
const ownerGrantSkip = await call('admin', 'egg', { token: testerTokV482, egg: 'riddle2', ownerGrant: true });
const v484Eggs = await Promise.all(['rootaccess', 'gubbygift', 'speeddemon'].map(egg => call('admin', 'egg', { token: testerTokV482, ownerGrant: true, egg })));
check('v4.84: Owner OBTAIN direct grant works (403 for non-Owner) and 3 new eggs pay 100, 250, 250 out of 124',
  nonOwnerGrantDeny.status === 403 && coOwnerGrant.ok && coOwnerGrant.found?.includes('riddle1')
  && ownerGrantSkip.ok && ownerGrantSkip.found?.includes('riddle2')
  && v484Eggs.every(r => r.ok && r.total === EGG_TOTAL) && v484Eggs.map(r => r.orbs).join() === '100,250,250',
  { nonOwnerGrantDeny, ownerGrantSkip, v484Eggs });

// 6. #121 Shop Badges non-auto-equip
await rpc('fx_commit', { writes: [
  { path: 'users/Nova', updatePaths: [[['ownedBadges'], ['oldbadge']], [['equippedBadges'], null]] },
] });
await put('shopPrices/builtin', { p: { themes: { midnight_test: 100 }, badges: { v484_badge_test: 150 } } });
const buyBadgeRes = await call('admin', 'buy', { token: nova, cat: 'badges', id: 'v484_badge_test' });
const novaAfterBadge = await doc('users/Nova');
check('v4.84 (#121): buying a Shop Badge does not auto-equip it and preserves existing equippedBadges',
  buyBadgeRes.ok && novaAfterBadge.ownedBadges?.includes('v484_badge_test')
  && Array.isArray(novaAfterBadge.equippedBadges)
  && novaAfterBadge.equippedBadges.includes('oldbadge')
  && !novaAfterBadge.equippedBadges.includes('v484_badge_test'),
  { buyBadgeRes, ownedBadges: novaAfterBadge.ownedBadges, equippedBadges: novaAfterBadge.equippedBadges });

// 7. #123 Rat Out to FBI infinite Orbs glitch fixed: single atomic bounty payout, stars/bounty cleared
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', set: { ...freshHackDoc, wanted: { stars: 5, bounty: 75000, reasons: ['Heist'], lastCrimeAt: Date.now() }, court: null, jail: null } },
  { path: 'users/Air', updatePaths: [[['orbs'], 100000]] },   // (the wanted player pays the reward)
] });
const snitchOnce = await hackCall(nova, 'snitch', { target: 'Air' });
const snitchTwice = await hackCall(nova, 'snitch', { target: 'Air' });
const airCheckPostSnitch = await hackCall(nova, 'profile_check', { target: 'Air', rel: {} });
const airHackDocPost = await doc('referralCodes/hack_user_Air');
const airOrbsPostSnitch = (await doc('users/Air')).orbs;
check('v4.84 (#123): Rat Out pays bounty once (75,000), clears wanted stars/bounty atomically & blocks repeat snitch',
  snitchOnce.ok && snitchOnce.reward === 75000 && airOrbsPostSnitch === 25000
  && snitchTwice.status === 409
  && airCheckPostSnitch.canSnitch === false
  && Number(airHackDocPost?.wanted?.stars || 0) === 0
  && Number(airHackDocPost?.wanted?.bounty || 0) === 0,
  { snitchOnce, snitchTwice, airCheckPostSnitch, wanted: airHackDocPost?.wanted });

// 8. Owner & Co-Owner immunity, locked Untraceable, auto-clear 7-day arrest, and /sfmode removes immunity
const ownerUntraceLock = await hackCall(testerTokV482, 'console_settings', { untraceable: false });
const coUntraceLock = await hackCall(sumiTokV482, 'console_settings', { untraceable: false });
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Tester', set: { ...freshHackDoc, tiers: [1, 2, 3], settings: { ...freshHackDoc.settings, untraceable: false }, hotOrbs: 50000, hotHeat: 99, wanted: { stars: 5, bounty: 75000, reasons: ['Old'] }, jail: { until: Date.now() + 7 * 86400000, startedAt: Date.now(), days: 7, bailCost: 99999, bailEligible: false, msgsUsed: 0, msgsMax: 15, clicks: 0 } } },
  { path: 'referralCodes/hack_user_Sumi', set: { ...freshHackDoc, tiers: [1, 2, 3], court: null, jail: null } },
  { path: 'users/Sumi', updatePaths: [[['coowner'], true], [['owner'], false], [['sfMode'], false]] },
  { path: 'orbDays/Tester', set: { day: '2000-01-01', got: 0 } },
] });
const ownerFreeStatus = await hackCall(testerTokV482, 'status');
const ownerEarnFree = await call('admin', 'earn', { token: testerTokV482, n: 10 });
// With /sfmode ON: Co-Owner Sumi can disable Untraceable, be scanned, and be jailed; turning /sfmode OFF auto-frees Sumi!
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['sfMode'], true]] }] });
const sumiSfUntrace = await hackCall(sumiTokV482, 'console_settings', { tier: 3, untraceable: false });
const sumiSfScan = await hackCall(testerTokV482, 'scan_target', { tier: 3, target: 'Sumi' });
await rpc('fx_commit', { writes: [{ path: 'referralCodes/hack_user_Sumi', updatePaths: [[['court'], { active: true, reason: 'SF Test', stolenAmount: 50000, evidence: ['test'], createdAt: Date.now() }]] }] });
const sumiSfJail = await hackCall(sumiTokV482, 'court_plea', { plea: 'guilty', statement: 'guilty' });
await rpc('fx_commit', { writes: [{ path: 'users/Sumi', updatePaths: [[['sfMode'], false]] }] });
const sumiExitSfStatus = await hackCall(sumiTokV482, 'status');
check('v4.84: Owner & Co-Owner lock Untraceable ON (403), auto-clear active jail, and obey /sfmode toggle',
  ownerUntraceLock.status === 403 && coUntraceLock.status === 403
  && ownerFreeStatus.ok && ownerFreeStatus.staffImmune === true && ownerFreeStatus.untraceableLocked === true
  && ownerFreeStatus.jail?.active !== true && ownerFreeStatus.settings?.untraceable === true
  && ownerEarnFree.status === 200 && ownerEarnFree.added === 10
  && sumiSfUntrace.ok && sumiSfUntrace.settings?.untraceable === false
  && sumiSfScan.ok && sumiSfScan.unhackable !== true
  && sumiSfJail.ok && sumiSfJail.jail?.active === true
  && sumiExitSfStatus.ok && sumiExitSfStatus.staffImmune === true && sumiExitSfStatus.jail?.active !== true,
  { ownerUntraceLock, coUntraceLock, ownerFreeStatus, ownerEarnFree, sumiSfUntrace, sumiSfScan, sumiSfJail, sumiExitSfStatus });

// 9. Owner bypasses Blacklist/Whitelist AND User Block (DM creation & message insert), unless /sfmode ON
await hackCall(nova, 'profile_vis_save', { mode: 'blacklist', presets: { friends: false, dms: false, servers: false, all: true }, users: ['Tester'] });
const ownerBypassBlacklist = await hackCall(testerTokV482, 'profile_check', { target: 'Nova', rel: {} });
await rpc('fx_commit', { writes: [
  { path: 'users/Tester', updatePaths: [[['sfMode'], true]] },
  { path: 'users/Nova/meta/blocks', set: { list: ['Tester'] } },
  { path: 'dms/Nova_Tester', set: { participants: ['Nova', 'Tester'], blockedBy: ['Nova'], autoDelete: true } },
] });
const ownerSfBlocked = await hackCall(testerTokV482, 'profile_check', { target: 'Nova', rel: {} });
const sfMsgDeny = await fetch(`${SB}/rest/v1/rpc/fx_commit`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: 'Bearer ' + testerTokV482 },
  body: JSON.stringify({ writes: [{ path: 'dms/Nova_Tester/messages/sf_deny_1', set: { text: 'hi', uid: 'Tester', username: 'Tester', createdAt: now() } }] }),
});
await rpc('fx_commit', { writes: [{ path: 'users/Tester', updatePaths: [[['sfMode'], false]] }] });
const ownerMsgBypass = await fetch(`${SB}/rest/v1/rpc/fx_commit`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: 'Bearer ' + testerTokV482 },
  body: JSON.stringify({ writes: [{ path: 'dms/Nova_Tester/messages/owner_ok_1', set: { text: 'bypassed', uid: 'Tester', username: 'Tester', createdAt: now() } }] }),
});
await hackCall(nova, 'profile_vis_save', { mode: 'open', presets: {}, users: [] });
check('v4.84: Owner bypasses profile blacklist & DM user block in Postgres RLS, while /sfmode disables bypass',
  ownerBypassBlacklist.ok && ownerBypassBlacklist.allowed === true
  && ownerSfBlocked.ok && ownerSfBlocked.allowed === false
  && !sfMsgDeny.ok && ownerMsgBypass.ok,
  { ownerBypassBlacklist, ownerSfBlocked, sfStatus: sfMsgDeny.status, ownerStatus: ownerMsgBypass.status });

// 10. Cloudflare Variable Owner (OWNER_USERNAME) overrides DB, gives/takes Owner, and stays strictly above Granted Owners
await rpc('fx_commit', { writes: [
  { path: 'users/Tester', updatePaths: [[['owner'], false], [['cfOwner'], false], [['ownerGrantedBy'], null]] },
  { path: 'users/Air', updatePaths: [[['owner'], true], [['cfOwner'], false], [['ownerGrantedBy'], null], [['coowner'], false]] },
] });
const cfClaimsTester = await call('admin', 'claims', { token: testerTokV482 });
const rogueClaimsAir = await call('admin', 'claims', { token: airTokV482 });
const testerAfterCf = await doc('users/Tester');
const airAfterRogue = await doc('users/Air');
const grantSumiOwner = await call('admin', 'set-owner', { token: testerTokV482, username: 'Sumi', owner: true });
const sumiOwnerCheck = await bankCall(sumiTokV482, 'gubby_owner_inspect', { to: 'Air' });
const sumiSetOwnerDeny = await call('admin', 'set-owner', { token: sumiTokV482, username: 'Air', owner: true });
const sumiTakeRootDeny = await call('admin', 'set-owner', { token: sumiTokV482, username: 'Tester', owner: false });
const sumiGrantedDoc = await doc('users/Sumi');
check('v4.84: Cloudflare OWNER_USERNAME overrides DB owner, grants/revokes normal Owner, and blocks non-root set-owner (403)',
  cfClaimsTester.ok && cfClaimsTester.rootOwner === true && cfClaimsTester.owner === true && cfClaimsTester.ownerSynced === true
  && rogueClaimsAir.ok && rogueClaimsAir.rootOwner === false && rogueClaimsAir.owner === false && rogueClaimsAir.ownerSynced === true
  && testerAfterCf.owner === true && testerAfterCf.cfOwner === true && airAfterRogue.owner === false
  && grantSumiOwner.ok && grantSumiOwner.owner === true && sumiGrantedDoc.owner === true && sumiGrantedDoc.cfOwner === false
  && sumiOwnerCheck.ok && sumiSetOwnerDeny.status === 403 && sumiTakeRootDeny.status === 403,
  { cfClaimsTester, rogueClaimsAir, grantSumiOwner, sumiOwnerCheck, sumiSetOwnerDeny, sumiTakeRootDeny });

// 11. Higher-rank Snitch & Jail immunity hierarchy: Rank 4 (CF Owner) > Rank 3 (Granted Owner) > Rank 2 (Co-Owner)
await rpc('fx_commit', { writes: [
  { path: 'users/Air', updatePaths: [[['coowner'], true], [['owner'], false], [['op'], false], [['sfMode'], false], [['orbs'], 50000]] },
  { path: 'users/Sumi', updatePaths: [[['coowner'], false], [['sfMode'], false], [['orbs'], 50000]] },
  { path: 'referralCodes/hack_user_Air', set: { ...freshHackDoc, tiers: [1, 2, 3] } },
  { path: 'referralCodes/hack_user_Sumi', set: { ...freshHackDoc, tiers: [1, 2, 3] } },
  { path: 'referralCodes/hack_user_Tester', set: { ...freshHackDoc, tiers: [1, 2, 3] } },
] });
const novaSnitchCoDeny = await hackCall(nova, 'snitch', { target: 'Air' });
const coSnitchOwnerDeny = await hackCall(airTokV482, 'snitch', { target: 'Sumi' });
const ownerSnitchCfDeny = await hackCall(sumiTokV482, 'snitch', { target: 'Tester' });
const sumiProfileOnAir = await hackCall(sumiTokV482, 'profile_check', { target: 'Air', rel: {} });
const ownerSnitchCoOk = await hackCall(sumiTokV482, 'snitch', { target: 'Air' });
const airHigherPlea = await hackCall(airTokV482, 'court_plea', { plea: 'not_guilty', statement: 'innocent' });
const airEarnWhileJailed = await call('admin', 'earn', { token: airTokV482, n: 10 });
const cfProfileOnSumi = await hackCall(testerTokV482, 'profile_check', { target: 'Sumi', rel: {} });
const cfSnitchOwnerOk = await hackCall(testerTokV482, 'snitch', { target: 'Sumi' });
const sumiHigherPlea = await hackCall(sumiTokV482, 'court_plea', { plea: 'not_guilty', statement: 'innocent' });
const sumiEarnWhileJailed = await call('admin', 'earn', { token: sumiTokV482, n: 10 });
const revokeSumiOwner = await call('admin', 'set-owner', { token: testerTokV482, username: 'Sumi', owner: false });
const sumiAfterRevokeDoc = await doc('users/Sumi');
await rpc('fx_commit', { writes: [
  { path: 'referralCodes/hack_user_Air', set: { ...freshHackDoc, tiers: [1, 2, 3] } },
  { path: 'referralCodes/hack_user_Sumi', set: { ...freshHackDoc, tiers: [1, 2, 3] } },
  { path: 'users/Air', updatePaths: [[['coowner'], false]] },
] });
check('v4.84: Owners & Co-Owners immune to equal/lower snitch (403) while higher rank (Owner->Co-Owner, CF Owner->Owner) jails cleanly',
  novaSnitchCoDeny.status === 403 && coSnitchOwnerDeny.status === 403 && ownerSnitchCfDeny.status === 403
  && sumiProfileOnAir.canSnitch === true && sumiProfileOnAir.higherRankSnitch === true
  && ownerSnitchCoOk.ok && ownerSnitchCoOk.higherRank === true && Number(ownerSnitchCoOk.reward) === 0
  && airHigherPlea.ok && airHigherPlea.jail?.active === true && airEarnWhileJailed.status === 403
  && cfProfileOnSumi.canSnitch === true && cfSnitchOwnerOk.ok && cfSnitchOwnerOk.higherRank === true
  && sumiHigherPlea.ok && sumiHigherPlea.jail?.active === true && sumiEarnWhileJailed.status === 403
  && revokeSumiOwner.ok && revokeSumiOwner.owner === false && sumiAfterRevokeDoc.owner === false,
  { novaSnitchCoDeny, coSnitchOwnerDeny, ownerSnitchCfDeny, ownerSnitchCoOk, airHigherPlea, airEarnWhileJailed, cfSnitchOwnerOk, sumiHigherPlea, sumiEarnWhileJailed, revokeSumiOwner });

// 12. Shared public "Guest" account login (even when Guest has a password set)
const uidFromIdTok = tok => (tok ? JSON.parse(Buffer.from(tok.split('.')[1], 'base64url')).user_id : null);
const guestReq1 = await call('admin', 'guest', {});
const guestSign1 = guestReq1.token
  ? await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: guestReq1.token, returnSecureToken: true }),
    })).json()
  : null;
const guestUid1 = uidFromIdTok(guestSign1?.idToken);
if (guestUid1) {
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/liquidalt/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: guestUid1, password: 'frixion:guest_custom_pw' }),
  });
}
const guestReq2 = await call('admin', 'guest', {});
const guestSign2 = guestReq2.token
  ? await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: guestReq2.token, returnSecureToken: true }),
    })).json()
  : null;
const guestUid2 = uidFromIdTok(guestSign2?.idToken);
const guestProfileDoc = await doc('users/Guest');
const guestEarn = guestSign2?.idToken ? await call('admin', 'earn', { token: guestSign2.idToken, n: 25 }) : null;
check('v4.84: Play as Guest provisions shared "Guest" account and logs into same uid even when Guest has a password',
  guestReq1.ok && guestReq1.username === 'Guest' && !!guestUid1
  && guestReq2.ok && guestReq2.username === 'Guest' && guestUid2 === guestUid1
  && guestProfileDoc?.username === 'Guest' && guestProfileDoc?.authUid === guestUid1
  && guestEarn?.status === 200 && guestEarn?.added === 25 && guestEarn?.orbs === 75,
  { guestReq1, guestUid1, guestUid2, guestProfileDoc, guestEarn });

process.exit(summary() ? 1 : 0);
