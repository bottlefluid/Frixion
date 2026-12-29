// Tests for functions/_lib/frixion-jail.js (v4.85, #128: the jail /shop). The pure parts (junk-proof state, click power
// with the Strength Shot's stacks and the Laser Cutter's Overdrive timing, passes, auto bail with a fake rng, keeping a
// shot across jail stints) and the jailshop_* actions against a fake database. No database or server needed:
// node supabase/tests/t-jail.mjs
import * as J from '../../functions/_lib/frixion-jail.js';

let pass = 0, failed = 0;
const section = t => console.log('\n' + t);
const check = (label, ok, info) => {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { failed++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 400) : '')); }
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function rejects(label, p, status, re) {
  try { const r = await p; check(label, false, { noError: true, got: r && Object.keys(r) }); }
  catch (e) { check(label, e.status === status && (!re || re.test(e.message)), { status: e.status, msg: e.message }); }
}
const T = Date.UTC(2026, 11, 21, 12, 0, 0);
const S = 1000;

section('1. The catalog matches the decisions');
const COSTS = { spoon: 10000, shot: 50000, crowbar: 125000, laser: 300000, c4: 625000, bailTicket: 1000000, shopPass: 5000000,
  gamesPass: 5000000, chatPass: 7500000, smooth: 10000000, cleanTicket: 25000000 };
check('11 items, cheapest first', same(Object.keys(J.JAIL_ITEMS), Object.keys(COSTS)));
check('every price is right', Object.entries(COSTS).every(([k, v]) => J.JAIL_ITEMS[k].cost === v));
check('Metal Spoon +1, Crowbar +3, Laser Cutter +0', J.JAIL_ITEMS.spoon.power === 1 && J.JAIL_ITEMS.crowbar.power === 3 && J.JAIL_ITEMS.laser.power === 0);
check('only the spoon, crowbar and laser are equippable', same(Object.keys(J.JAIL_ITEMS).filter(k => J.JAIL_ITEMS[k].kind === 'equip'), ['spoon', 'crowbar', 'laser']));
check('Strength Shot, C4 and the Clean Ticket: max 1 held', ['shot', 'c4', 'cleanTicket'].every(k => J.JAIL_ITEMS[k].max === 1)
  && Object.keys(J.JAIL_ITEMS).filter(k => J.JAIL_ITEMS[k].max).length === 3);
check('no emoji in the item text', Object.values(J.JAIL_ITEMS).every(d => !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(d.name + d.text)));

section('2. normJailShop is junk-proof');
const EMPTY = { owned: {}, bought: {}, equipped: null, shotStacks: 0, shotUntil: 0, shotLeftMs: 0, odStart: 0, holdSince: 0, lastHitAt: 0 };
for (const junk of [null, undefined, 'junk', 42, [], [1, 2], true]) check('junk ' + JSON.stringify(junk) + ' -> empty', same(J.normJailShop(junk), EMPTY));
check('owned as a string -> nothing owned', same(J.normJailShop({ owned: 'everything' }).owned, {}));
check('owned as an array -> nothing owned', same(J.normJailShop({ owned: ['spoon', 'smooth'] }).owned, {}));
const n1 = J.normJailShop({ owned: { spoon: true, shot: 7, c4: -2, cleanTicket: true, crowbar: 1, smooth: 'yes', laser: 0, bogus: true } });
check('counts clamp to their max, unknown items and junk values drop', same(n1.owned, { spoon: true, shot: 1, crowbar: true, cleanTicket: 1 }), n1.owned);
const n2 = J.normJailShop(JSON.parse('{"owned":{"__proto__":{"smooth":true}},"bought":{"__proto__":{"spoon":9}}}'));
check('a __proto__ key gives nothing', !n2.owned.smooth && same(n2.owned, {}) && same(n2.bought, {}) && !({}).smooth);
check('equipped must be an owned equippable', J.normJailShop({ owned: { c4: 1 }, equipped: 'c4' }).equipped === null
  && J.normJailShop({ owned: {}, equipped: 'crowbar' }).equipped === null
  && J.normJailShop({ owned: { laser: true }, equipped: 'laser' }).equipped === 'laser'
  && J.normJailShop({ owned: { laser: true }, equipped: 'toString' }).equipped === null);
check('shot stacks clamp to 0-5', J.normJailShop({ shotStacks: 99, shotUntil: T }).shotStacks === 5
  && J.normJailShop({ shotStacks: -3 }).shotStacks === 0 && J.normJailShop({ shotStacks: 'x' }).shotStacks === 0);
check('paused shot time clamps to 30 s', J.normJailShop({ shotStacks: 2, shotLeftMs: 999999 }).shotLeftMs === 30000);
check('no stacks -> no shot times', same(J.normJailShop({ shotStacks: 0, shotUntil: T + 5000, shotLeftMs: 4000 }), EMPTY));
check('bad times -> 0', J.normJailShop({ odStart: 'soon', holdSince: -5, lastHitAt: NaN }).odStart === 0
  && J.normJailShop({ holdSince: -5 }).holdSince === 0);
check('bought counts are whole numbers >= 1', same(J.normJailShop({ bought: { spoon: 3.7, shot: -1, x: 5, c4: '2' } }).bought, { spoon: 3, c4: 2 }));
check('normalizing twice changes nothing', (() => { const a = J.normJailShop({ owned: { spoon: true, shot: 1 }, equipped: 'spoon', shotStacks: 2, shotUntil: T + 9000 }); return same(J.normJailShop(a), a); })());
check('normJailShop copies (the input is left alone)', (() => { const raw = { owned: { spoon: true } }; const n = J.normJailShop(raw); n.owned.crowbar = true; return !raw.owned.crowbar; })());

section('3. Click power');
const pw = (js, t = T, od = false) => J.jailClickPower(js, t, { od }).power;
check('bare hands: 1', pw({}) === 1);
check('Metal Spoon: 2', pw({ owned: { spoon: true }, equipped: 'spoon' }) === 2);
check('Crowbar: 4', pw({ owned: { crowbar: true }, equipped: 'crowbar' }) === 4);
check('Laser Cutter: 1 (it hits for you instead)', pw({ owned: { laser: true }, equipped: 'laser' }) === 1);
check('owning both but wearing the spoon: 2', pw({ owned: { spoon: true, crowbar: true }, equipped: 'spoon' }) === 2);
const stackPw = [1, 2, 3, 4, 5].map(k => pw({ shotStacks: k, shotUntil: T + 10 * S }));
check('Strength Shot stacks add up: 1.5, 3, 4.5, 6, 7.5', same(stackPw, [1.5, 3, 4.5, 6, 7.5]), stackPw);
check('Crowbar + 7.5x shot: 30', pw({ owned: { crowbar: true }, equipped: 'crowbar', shotStacks: 5, shotUntil: T + S }) === 30);
check('Spoon + 3x shot: 6', pw({ owned: { spoon: true }, equipped: 'spoon', shotStacks: 2, shotUntil: T + S }) === 6);
const expired = J.jailClickPower({ shotStacks: 4, shotUntil: T - 1 }, T, {});
check('a shot whose time is up is gone', expired.power === 1 && expired.js.shotStacks === 0 && expired.js.shotUntil === 0);
check('a shot that ends exactly now is gone', pw({ shotStacks: 1, shotUntil: T }) === 1);
check('a shot can\'t run longer than 30 s', J.jailClickPower({ shotStacks: 1, shotUntil: T + 999 * S }, T, {}).js.shotUntil === T + 30 * S);
check('jailClickPower leaves its input alone', (() => { const raw = { shotStacks: 4, shotUntil: T - 1 }; J.jailClickPower(raw, T, {}); return raw.shotStacks === 4; })());

section('4. Laser Cutter Overdrive (the server\'s own timing)');
const LASER = { owned: { laser: true }, equipped: 'laser' };
// clicks arrive in batches about once a second; od is what the page says
function run(js, steps) {
  let s = js; const out = [];
  for (const [t, od] of steps) { const r = J.jailClickPower(s, t, { od }); s = r.js; out.push(r); }
  return { js: s, out };
}
let r4 = run(LASER, [[T, true]]);
check('Overdrive on the very first batch: refused (no 5 s hold yet)', r4.out[0].od === false && r4.out[0].power === 1);
r4 = run(LASER, [[T, false], [T + 1 * S, false], [T + 2 * S, false], [T + 3 * S, false], [T + 4 * S, false], [T + 5 * S, false], [T + 6 * S, true]]);
check('after 5 s of holding: accepted, x5', r4.out[6].od === true && r4.out[6].power === 5 && r4.js.odStart === T + 6 * S);
const r4b = run(r4.js, [[T + 7 * S, true], [T + 9 * S, true], [T + 11.4 * S, true]]);
check('the next 5 s (+ batch slack) stay in Overdrive', r4b.out.every(x => x.od && x.power === 5), r4b.out.map(x => x.od));
const r4c = run(r4b.js, [[T + 12.6 * S, true], [T + 13.5 * S, true], [T + 14.4 * S, true]]);
check('then 5 s of cooldown: refused even if the page asks', r4c.out.every(x => !x.od && x.power === 1), r4c.out.map(x => x.od));
const r4d = run(r4c.js, [[T + 14.6 * S, true]]);
check('after the cooldown: a new Overdrive starts', r4d.out[0].od === true && r4d.js.odStart === T + 14.6 * S);
const r4e = run(r4d.js, [[T + 21.2 * S, true]]);
check('...which also ends after 5 s (+ slack)', r4e.out[0].od === false);
const r4f = run(LASER, [[T, true], [T + 1 * S, true], [T + 2 * S, true], [T + 3 * S, true], [T + 3.6 * S, true]]);
check('asking from the first batch only works once the hold counts (~5 s)', same(r4f.out.map(x => x.od), [false, false, false, false, true]), r4f.out.map(x => x.od));
const gap = run(LASER, [[T, false], [T + 1 * S, false], [T + 2 * S, false], [T + 3 * S, false], [T + 8 * S, true]]);
check('letting go (a 5 s gap) starts the hold over', gap.out[4].od === false && gap.js.holdSince === T + 8 * S);
const spoonOd = run({ owned: { spoon: true, laser: true }, equipped: 'spoon' }, [[T, true], [T + 3 * S, true], [T + 6 * S, true], [T + 9 * S, true]]);
check('no Overdrive without the Laser Cutter equipped', spoonOd.out.every(x => !x.od && x.power === 2) && spoonOd.js.odStart === 0);
const maxed = run({ ...LASER, shotStacks: 5, shotUntil: T + 30 * S }, [[T, false], [T + 1 * S, false], [T + 2 * S, false], [T + 3 * S, false], [T + 4 * S, false], [T + 5 * S, true]]);
check('Laser + 7.5x shot + Overdrive: 37.5 a hit', maxed.out[5].power === 37.5, maxed.out[5]);
check('od must be exactly true', run(LASER, [[T, false], [T + 1 * S, false], [T + 2 * S, false], [T + 3 * S, false], [T + 4 * S, false], [T + 5 * S, 'yes']]).out[5].od === false);
check('junk Overdrive start far in the future is ignored', J.jailClickPower({ ...LASER, odStart: T + 3600 * S }, T, { od: true }).js.odStart === 0);

section('5. Strength Shot across jail stints');
const live = { owned: { crowbar: true }, equipped: 'crowbar', shotStacks: 3, shotUntil: T + 20 * S };
const out1 = J.jailOnRelease(live, T);
check('leaving jail pauses it with its time and boost', out1.shotStacks === 3 && out1.shotLeftMs === 20 * S && out1.shotUntil === 0);
check('...twice changes nothing', same(J.jailOnRelease(out1, T + 99 * S), out1));
const outView = J.jailPublic(out1, T + 3600 * S).shot;
check('an hour later it still shows 4.5x with 20 s, paused', outView.mult === 4.5 && outView.leftMs === 20 * S && outView.paused === true, outView);
const T2 = T + 7200 * S;
const back = J.jailOnJailed(out1, T2);
check('back in jail: it runs again from 20 s', back.shotUntil === T2 + 20 * S && back.shotLeftMs === 0 && back.shotStacks === 3);
check('...at 4.5x (crowbar: 18 a hit)', pw(back, T2 + S) === 18);
check('...and runs out 20 s later', pw(back, T2 + 20 * S) === 4);
check('jailOnJailed twice changes nothing', same(J.jailOnJailed(back, T2), back));
const lazy = J.jailClickPower(out1, T2, {});
check('if jailOnJailed wasn\'t called, the first click starts it again', lazy.power === 18 && lazy.js.shotUntil === T2 + 20 * S);
const ranOut = J.jailOnRelease({ shotStacks: 2, shotUntil: T + 50 * S }, T + 40 * S);
check('jail that ran out on its own: pass its end time, the rest is kept', ranOut.shotLeftMs === 10 * S);
check('leaving with a used-up shot clears it', J.jailOnRelease({ shotStacks: 2, shotUntil: T - S }, T).shotStacks === 0);
check('leaving jail resets the Overdrive timing', (() => { const x = J.jailOnRelease({ ...LASER, odStart: T, holdSince: T, lastHitAt: T }, T); return !x.odStart && !x.holdSince && !x.lastHitAt; })());
check('a new sentence resets it too', (() => { const x = J.jailOnJailed({ ...LASER, odStart: T, holdSince: T, lastHitAt: T }, T); return !x.odStart && !x.holdSince && !x.lastHitAt; })());

section('6. Auto bail: Bail Ticket first, then the Clean Ticket');
const JAIL_OK = { until: T + 86400 * S, bailEligible: true };
const JAIL_NO = { until: T + 86400 * S, bailEligible: false };
const keep = () => 0.5, lose = () => 0.05;
check('no tickets: null', J.jailAutoBail({}, JAIL_OK, keep) === null);
const b1 = J.jailAutoBail({ owned: { bailTicket: true } }, JAIL_OK, lose);
check('Bail Ticket + bail allowed: bail, nothing lost', b1 && b1.by === 'bail' && b1.lostClean === false && b1.js.owned.bailTicket === true);
check('Bail Ticket + no bail allowed: null', J.jailAutoBail({ owned: { bailTicket: true } }, JAIL_NO, lose) === null);
const b2 = J.jailAutoBail({ owned: { bailTicket: true, cleanTicket: 1 } }, JAIL_NO, keep);
check('...with a Clean Ticket too: clean, kept (rng 0.5)', b2 && b2.by === 'clean' && !b2.lostClean && b2.js.owned.cleanTicket === 1);
const b3 = J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_NO, lose);
check('Clean Ticket, rng 0.05: used and lost', b3 && b3.by === 'clean' && b3.lostClean === true && !b3.js.owned.cleanTicket);
const b4 = J.jailAutoBail({ owned: { bailTicket: true, cleanTicket: 1 } }, JAIL_OK, lose);
check('both, bail allowed: the Bail Ticket goes first and the Clean Ticket is safe', b4.by === 'bail' && b4.js.owned.cleanTicket === 1);
const b5 = J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_OK, keep);
check('Clean Ticket alone covers a sentence with bail allowed too', b5 && b5.by === 'clean');
check('rng exactly 0.1: kept', J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_NO, () => 0.1).lostClean === false);
check('rng 0.0999: lost', J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_NO, () => 0.0999).lostClean === true);
check('rng giving junk: kept', J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_NO, () => NaN).lostClean === false);
check('bailEligible missing counts as allowed', J.jailAutoBail({ owned: { bailTicket: true } }, { until: T + S }, keep).by === 'bail');
check('no jail / no end time: null', J.jailAutoBail({ owned: { bailTicket: true } }, null) === null
  && J.jailAutoBail({ owned: { bailTicket: true } }, { until: 0, bailEligible: true }) === null);
check('the input is left alone', (() => { const raw = { owned: { cleanTicket: 1 } }; J.jailAutoBail(raw, JAIL_NO, lose); return raw.owned.cleanTicket === 1; })());
let lostN = 0; const RUNS = 20000;
for (let i = 0; i < RUNS; i++) if (J.jailAutoBail({ owned: { cleanTicket: 1 } }, JAIL_NO).lostClean) lostN++;
check(`Math.random: about 10% lost (${(lostN / RUNS * 100).toFixed(1)}%)`, lostN / RUNS > 0.085 && lostN / RUNS < 0.115);

section('7. Passes, Smooth Criminal, labels');
check('no passes', same(J.jailPasses({}), { shop: false, games: false, chat: false }));
check('all three', same(J.jailPasses({ owned: { shopPass: true, gamesPass: true, chatPass: true } }), { shop: true, games: true, chat: true }));
check('junk passes', same(J.jailPasses({ owned: { shopPass: 'y', chatPass: 1 } }), { shop: false, games: false, chat: true }));
check('Smooth Criminal opens the window', J.jailFreeEscape({ owned: { smooth: true } }) === true && J.jailFreeEscape({}) === false && J.jailFreeEscape(null) === false);
const LBL = { 'Shop Purchase': 'shop', 'Shop Bundle Purchase': 'shop', 'Buy Entire Shop': 'shop', 'Profile Banner': 'shop', 'Wish List Gift': 'shop',
  'redeem codes': 'shop', 'earn Orbs from games': '', 'play games': 'games', 'open Friends': 'games', 'chat in servers': 'chat',
  'send messages': 'chat', 'use Frixion Bank': '', 'Casino: Slots': '', 'Orb Gift to Bob': '', 'ask for loans': '', 'use SapphireAI': '',
  'Delivery: Tip Your Driver': 'shop', 'Holiday Deal': 'shop', '': '' };
const lblBad = Object.entries(LBL).filter(([l, p]) => J.jailPassForLabel(l) !== p).map(([l]) => l + ' -> ' + J.jailPassForLabel(l));
check('jailPassForLabel maps the server labels (earning never opens up)', lblBad.length === 0, lblBad);
check('jailPassAllows', J.jailPassAllows({ owned: { shopPass: true } }, 'Shop Purchase') === true
  && J.jailPassAllows({ owned: { gamesPass: true } }, 'Shop Purchase') === false
  && J.jailPassAllows({ owned: { gamesPass: true } }, 'earn Orbs from games') === false);

section('8. jailPublic');
const pub0 = J.jailPublic(null, T);
check('fresh: 11 items, nothing owned, power 1', pub0.items.length === 11 && pub0.items.every(i => !i.owned && i.canBuy && !i.equipped) && pub0.power === 1 && pub0.equipped === null);
check('fresh: the summary fields are all there', ['items', 'owned', 'equipped', 'shot', 'power', 'laser', 'smooth', 'passes', 'bailTicket', 'cleanTicket'].every(k => k in pub0)
  && same(pub0.shot, { mult: 1, leftMs: 0, stacks: 0, paused: false, maxMult: 7.5 }));
const pub1 = J.jailPublic({ owned: { crowbar: true, shot: 1, smooth: true, cleanTicket: 1, chatPass: true }, equipped: 'crowbar', shotStacks: 2, shotUntil: T + 12 * S, bought: { crowbar: 1 } }, T);
const it = id => pub1.items.find(i => i.id === id);
check('owned and equipped show', it('crowbar').owned && it('crowbar').equipped && !it('crowbar').canBuy && it('crowbar').bought === 1);
check('a held Strength Shot can\'t be bought again', it('shot').count === 1 && it('shot').canBuy === false);
check('power with the shot: 4 x 3 = 12, 12 s left', pub1.power === 12 && pub1.basePower === 4 && pub1.shot.mult === 3 && pub1.shot.leftMs === 12 * S && !pub1.shot.paused);
check('smooth, clean ticket and passes show', pub1.smooth === true && pub1.cleanTicket === true && pub1.bailTicket === false && same(pub1.passes, { shop: false, games: false, chat: true }));
check('allBought only when every item was bought once', pub1.allBought === false
  && J.jailPublic({ bought: Object.fromEntries(Object.keys(J.JAIL_ITEMS).map(k => [k, 1])) }, T).allBought === true);
check('the laser shows', J.jailPublic(LASER, T).laser === true && J.jailPublic(LASER, T).power === 1);
check('rules for the page', pub0.rules.odMult === 5 && pub0.rules.laserHitsPerSec === 10 && pub0.rules.odHoldMs === 5000 && pub0.rules.shotMs === 30000);

section('9. jailshop_* actions (fake database)');
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
function makeWorld({ orbs = 100000000, jailed = true, eggs = null, infOrbs = false, owned = null, bailEligible = true, shot = null } = {}) {
  const docs = new Map();
  let tick = 0;
  const put = (p, data) => docs.set(p, { data: clone(data), updateTime: 'v' + (++tick) });
  put('users/Pat', { username: 'Pat', authUid: 'uid-pat', orbs, ...(infOrbs ? { infOrbs: true } : {}) });
  put('referralCodes/hack_user_Pat', {
    hotOrbs: 5000,
    jail: jailed ? { until: T + 86400 * S, bailEligible, clicks: 12 } : { until: 0, clicks: 0 },
    ...(owned || shot ? { jailShop: { owned: owned || {}, ...(shot || {}) } } : {}),
  });
  if (eggs) put('eggs/Pat', { found: eggs });
  const w = { docs, conflicts: 0, charges: [], commits: 0, rng: null };
  const fail = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
  w.deps = {
    fail,
    fsGetMany: async (env, paths) => paths.map(p => (docs.has(p) ? clone(docs.get(p)) : null)),
    fsCommit: async (env, writes) => {
      if (w.conflicts > 0) { w.conflicts--; return null; }
      for (const wr of writes) {
        const p = wr.update ? wr.update.name : wr.transform.document;
        const pre = wr.currentDocument, cur = docs.get(p);
        if (pre && pre.exists === false && cur) return null;
        if (pre && pre.updateTime && (!cur || cur.updateTime !== pre.updateTime)) return null;
      }
      const writeResults = writes.map(wr => {
        if (wr.update) { put(wr.update.name, wr.update.fields); return {}; }
        const p = wr.transform.document, d = { ...docs.get(p).data };
        for (const ft of wr.transform.fieldTransforms) d[ft.fieldPath] = (Number(d[ft.fieldPath]) || 0) + ft.increment;
        put(p, d);
        return { transformResults: [d[wr.transform.fieldTransforms[0].fieldPath]] };
      });
      w.commits++;
      return { writeResults };
    },
    setDocWrite: (env, path, obj, pre) => ({ update: { name: path, fields: clone(obj) }, ...(pre ? { currentDocument: pre } : {}) }),
    docName: (env, p) => p,
    enc: v => v,
    mine: (prof, me) => { if (!prof || prof.data.authUid !== me.uid) fail(403, 'That sign-in isn\'t a Frixion account.'); return prof.data; },
    infinite: u => !!u && u.infOrbs === true,
    orbsAfter: (done, i) => (done.writeResults[i].transformResults || [null])[0],
    slowDown: () => {},
    prepareCardCharge: async (env, me, prof, u, amount, opts) => {
      w.charges.push({ amount, opts: clone(opts) });
      if (opts.card && typeof opts.card === 'object') {   // someone else's card details (hacked)
        return { selfMainDelta: 0, extraWrites: [{ update: { name: 'cards/' + opts.card.number, fields: { owner: 'Vic', balance: 0 } } }], paidWith: { id: opts.card.number, owner: 'Vic' } };
      }
      if (opts.cardId === 'pat-debit') {
        return { selfMainDelta: 0, extraWrites: [{ update: { name: 'cards/pat-debit', fields: { owner: 'Pat', balance: 1 } } }], paidWith: { id: 'pat-debit', owner: 'Pat' }, card: { id: 'pat-debit', owner: 'Pat', frozenUntil: 0 } };
      }
      if (opts.cardId === 'pat-iced' || opts.cardId === 'pat-iced-later') {   // frozen forever / until later today
        const frozenUntil = opts.cardId === 'pat-iced' ? -1 : T + 3600 * S;
        return { selfMainDelta: 0, extraWrites: [{ update: { name: 'cards/' + opts.cardId, fields: { owner: 'Pat', balance: 0 } } }], paidWith: { id: opts.cardId, owner: 'Pat' }, card: { id: opts.cardId, owner: 'Pat', frozenUntil } };
      }
      if (u.infOrbs !== true && (Number(u.orbs) || 0) < amount) fail(402, 'CARD DECLINED (CODE 51 — INSUFFICIENT FUNDS)');
      return { selfMainDelta: u.infOrbs === true ? 0 : -amount, extraWrites: [], paidWith: { id: 'main-pat', owner: 'Pat', isMain: true } };
    },
  };
  w.ctx = (b, now = T) => ({
    env: {}, b, deps: w.deps, me: { name: 'Pat', uid: 'uid-pat' }, now, ...(w.rng ? { rng: w.rng } : {}),
    resU: async (nm, raw) => raw,
    normHackData: raw => { const r = raw && typeof raw === 'object' ? raw : {}; return { ...r, hotOrbs: Number(r.hotOrbs) || 0, jail: { until: 0, clicks: 0, bailEligible: true, ...(r.jail || {}) } }; },
    isJailed: (hk, t) => Number(hk.jail && hk.jail.until) > t,
    publicHackSummary: (hk, u, t) => ({ hotOrbs: hk.hotOrbs, jail: Number(hk.jail.until) > t ? { active: true, clicks: Number(hk.jail.clicks) || 0 } : { active: false } }),
    defaultHackData: () => ({}),
    hackUserPath: n => `referralCodes/hack_user_${n}`,
    setDocWrite: w.deps.setDocWrite,
  });
  w.call = (action, b = {}, now) => J.jailShopAction(action, w.ctx(b, now));
  w.hk = () => docs.get('referralCodes/hack_user_Pat').data;
  w.shop = () => J.normJailShop(w.hk().jailShop);
  w.orbs = () => docs.get('users/Pat').data.orbs;
  return w;
}

{
  const w = makeWorld({ jailed: false });
  const st = await w.call('jailshop_status');
  check('not jailed: status works, jailed false, no egg', st.ok && st.jailed === false && !st.egg && st.jailShop.items.length === 11 && st.cleanOrbs === 100000000);
  await rejects('not jailed: can\'t buy', w.call('jailshop_buy', { item: 'spoon' }), 403, /only opens while you're in jail/);
  await rejects('not jailed: can\'t equip', w.call('jailshop_equip', { item: null }), 403);
  await rejects('not jailed: can\'t use', w.call('jailshop_use', { item: 'shot' }), 403);
  check('...and nothing was charged or written', w.charges.length === 0 && w.commits === 0);
}
{
  const w = makeWorld();
  const st = await w.call('jailshop_status');
  check('jailed: first status gives the jailshop egg', st.ok && st.jailed === true && st.egg === 'jailshop' && st.hotOrbs === 5000 && st.jail.active);
  check('...and writes nothing', w.commits === 0);
  const w2 = makeWorld({ eggs: ['jailshop'] });
  check('egg already found: not again', !(await w2.call('jailshop_status')).egg);
  await rejects('unknown action', w.call('jailshop_hack', {}), 400);
  await rejects('unknown item', w.call('jailshop_buy', { item: 'rocket' }), 400, /isn't in the jail shop/);
  await rejects('__proto__ item', w.call('jailshop_buy', { item: '__proto__' }), 400);
}
{
  const w = makeWorld();
  const r = await w.call('jailshop_buy', { item: 'spoon' });
  check('buy a Metal Spoon with Orbs: owned, equipped, charged 10,000', r.ok && r.bought === 'spoon' && w.orbs() === 100000000 - 10000
    && w.shop().owned.spoon === true && w.shop().equipped === 'spoon' && r.jailShop.equipped === 'spoon' && r.jailShop.power === 2);
  check('...first buy gives jailbuy', r.egg === 'jailbuy' && same(r.eggs, ['jailbuy']));
  check('...answer has the new clean Orbs', r.cleanOrbs === 100000000 - 10000 && r.orbs === r.cleanOrbs);
  check('...paid with skipJailCheck and a jail shop label', w.charges[0].opts.skipJailCheck === true && w.charges[0].opts.label === 'Jail Shop: Metal Spoon' && w.charges[0].amount === 10000);
  check('...the rest of the hack doc is kept', w.hk().hotOrbs === 5000 && w.hk().jail.clicks === 12 && w.shop().bought.spoon === 1);
  await rejects('can\'t buy the spoon twice', w.call('jailshop_buy', { item: 'spoon' }), 409, /already have the Metal Spoon/);
  const before = w.orbs();
  await rejects('stolen card details: refused', w.call('jailshop_buy', { item: 'crowbar', card: { number: '4111111111111111', cvv: '123' } }), 403, /clean Orbs/);
  check('...nothing charged, nothing owned, the card untouched', w.orbs() === before && !w.shop().owned.crowbar && !w.docs.has('cards/4111111111111111'));
  await rejects('own card frozen forever: refused', w.call('jailshop_buy', { item: 'crowbar', cardId: 'pat-iced' }), 423, /frozen/);
  await rejects('own card frozen for an hour: refused', w.call('jailshop_buy', { item: 'crowbar', cardId: 'pat-iced-later' }), 423, /frozen/);
  check('...nothing written', !w.shop().owned.crowbar && !w.docs.has('cards/pat-iced') && !w.docs.has('cards/pat-iced-later'));
  const r2 = await w.call('jailshop_buy', { item: 'crowbar', cardId: 'pat-debit' });
  check('own debit card works: crowbar owned and equipped, Orbs untouched', r2.ok && w.orbs() === before && w.shop().owned.crowbar && w.shop().equipped === 'crowbar' && w.docs.has('cards/pat-debit'));
  check('...jailbuy is offered again while it hasn\'t been claimed', r2.egg === 'jailbuy');
  const w3 = makeWorld({ eggs: ['jailbuy'] });
  check('jailbuy already found: no egg', !(await w3.call('jailshop_buy', { item: 'spoon' })).egg);

  const e1 = await w.call('jailshop_equip', { item: 'spoon' });
  check('equip the spoon', e1.equipped === 'spoon' && w.shop().equipped === 'spoon');
  const c0 = w.commits;
  const e2 = await w.call('jailshop_equip', { item: 'spoon' });
  check('equipping what you wear: no write', e2.equipped === 'spoon' && w.commits === c0);
  await rejects('can\'t equip a laser you don\'t own', w.call('jailshop_equip', { item: 'laser' }), 403, /don't have the Laser Cutter/);
  await rejects('can\'t equip C4', w.call('jailshop_equip', { item: 'c4' }), 400);
  const e3 = await w.call('jailshop_equip', { item: null });
  check('take it off (null)', e3.equipped === null && w.shop().equipped === null && e3.jailShop.power === 1);

  await rejects('use a shot you don\'t have', w.call('jailshop_use', { item: 'shot' }), 400, /Buy one first/);
  await rejects('use a spoon: no', w.call('jailshop_use', { item: 'spoon' }), 400);
  await w.call('jailshop_buy', { item: 'shot' });
  check('buy a Strength Shot: holding 1', w.shop().owned.shot === 1);
  await rejects('can\'t hold two', w.call('jailshop_buy', { item: 'shot' }), 409, /one Strength Shot at a time/);
  const u1 = await w.call('jailshop_use', { item: 'shot' });
  check('use it: 1.5x for 30 s, none left', u1.used === 'shot' && u1.jailShop.shot.mult === 1.5 && u1.jailShop.shot.leftMs === 30000 && !w.shop().owned.shot);
  for (let k = 0; k < 4; k++) { await w.call('jailshop_buy', { item: 'shot' }); await w.call('jailshop_use', { item: 'shot' }, T + (k + 1) * S); }
  const s5 = w.shop();
  check('five shots: 7.5x', s5.shotStacks === 5 && J.jailPublic(s5, T + 5 * S).shot.mult === 7.5 && s5.shotUntil === T + 4 * S + 30000);
  await w.call('jailshop_buy', { item: 'shot' });
  const u6 = await w.call('jailshop_use', { item: 'shot' }, T + 20 * S);
  check('a sixth: still 7.5x, the 30 s start over', w.shop().shotStacks === 5 && w.shop().shotUntil === T + 50 * S && u6.jailShop.shot.mult === 7.5);
  await w.call('jailshop_buy', { item: 'shot' });
  const late = await w.call('jailshop_use', { item: 'shot' }, T + 90 * S);
  check('after the old one ran out: back to 1.5x', late.jailShop.shot.mult === 1.5 && w.shop().shotStacks === 1);

  await w.call('jailshop_buy', { item: 'c4' });
  const boom = await w.call('jailshop_use', { item: 'c4' });
  check('C4: all the hits in, the C4 is gone', boom.used === 'c4' && boom.clicks === 1000000 && boom.readyToBreak === true && w.hk().jail.clicks === 1000000 && !w.shop().owned.c4);
  check('...the answer\'s jail shows it', boom.jail.clicks === 1000000);
  await w.call('jailshop_buy', { item: 'c4' });
  await rejects('a second C4 on a broken window: refused (kept)', w.call('jailshop_use', { item: 'c4' }), 400, /already broken/);
  check('...still holding it', w.shop().owned.c4 === 1);
}
{
  const w = makeWorld({ owned: { smooth: true, c4: 1 } });
  await rejects('Smooth Criminal: C4 refused, window\'s open', w.call('jailshop_use', { item: 'c4' }), 400, /already open/);
}
{
  const w = makeWorld();
  w.conflicts = 2;
  const r = await w.call('jailshop_buy', { item: 'laser' });
  check('two write conflicts, then it goes through', r.ok && w.shop().owned.laser && w.shop().equipped === 'laser' && w.orbs() === 100000000 - 300000 && w.commits === 1);
  w.conflicts = 99;
  await rejects('always busy: 409 after 5 tries', w.call('jailshop_buy', { item: 'spoon' }), 409, /busy/);
  check('...and nothing changed', !w.shop().owned.spoon && w.orbs() === 100000000 - 300000);
}
{
  const w = makeWorld({ orbs: 5000 });
  await rejects('not enough Orbs: the card decline comes through', w.call('jailshop_buy', { item: 'crowbar' }), 402);
  check('...nothing owned', !w.shop().owned.crowbar);
}
{
  const w = makeWorld({ infOrbs: true });
  const st = await w.call('jailshop_status');
  check('infinite Orbs: cleanOrbs null', st.cleanOrbs === null);
  const r = await w.call('jailshop_buy', { item: 'smooth' });
  check('...buying takes nothing (no Orbs write)', r.ok && w.orbs() === 100000000 && w.shop().owned.smooth && r.orbs === undefined);
}
{
  const w = makeWorld({ eggs: ['jailshop', 'jailbuy'], bailEligible: false });
  w.rng = () => 0.5;
  const ids = Object.keys(J.JAIL_ITEMS);
  let last = null;
  for (const id of ids) last = await w.call('jailshop_buy', { item: id });
  check('every item bought once: jailall', last.egg === 'jailall' && same(last.eggs, ['jailall']) && last.jailShop.allBought === true);
  check('...and the total charged is right', w.orbs() === 100000000 - Object.values(J.JAIL_ITEMS).reduce((a, d) => a + d.cost, 0));
  check('...the last equippable bought is worn', w.shop().equipped === 'laser');
  check('...passes, Smooth Criminal and tickets are all on', same(J.jailPasses(w.shop()), { shop: true, games: true, chat: true }) && J.jailFreeEscape(w.shop())
    && last.jailShop.bailTicket && last.jailShop.cleanTicket);
  check('...the Bail Ticket didn\'t free them (no bail allowed), the Clean Ticket did (kept)', last.autoBail === 'clean' && last.lostClean === false && last.jailed === false && w.hk().jail.until === 0);
  await rejects('...then the shop is closed', w.call('jailshop_buy', { item: 'shot' }), 403);
  await rejects('a second Clean Ticket: refused', makeWorld({ owned: { cleanTicket: 1 } }).call('jailshop_buy', { item: 'cleanTicket' }), 409, /already have a Clean Ticket/);
  const w2 = makeWorld({ eggs: ['jailshop'], bailEligible: false });
  w2.rng = () => 0.5;
  for (const id of ids.slice(0, -1)) await w2.call('jailshop_buy', { item: id });
  w2.docs.delete('eggs/Pat');
  const both = await w2.call('jailshop_buy', { item: ids[ids.length - 1] });
  check('both eggs due at once: egg jailall, eggs has both', both.egg === 'jailall' && same(both.eggs, ['jailbuy', 'jailall']));
}

section('10. Buying a ticket in jail works at once');
{
  const w = makeWorld({ shot: { shotStacks: 2, shotUntil: T + 12 * S } });
  const r = await w.call('jailshop_buy', { item: 'bailTicket' });
  check('Bail Ticket, bail allowed: out at once', r.ok && r.autoBail === 'bail' && r.lostClean === false && r.jailed === false && r.jail.active === false && w.hk().jail.until === 0);
  check('...charged and kept (it\'s permanent)', w.orbs() === 100000000 - 1000000 && w.shop().owned.bailTicket === true);
  check('...the running Strength Shot is paused for next time', w.shop().shotStacks === 2 && w.shop().shotLeftMs === 12 * S && w.shop().shotUntil === 0);
  check('...the rest of the hack doc is kept', w.hk().hotOrbs === 5000);
}
{
  const w = makeWorld({ bailEligible: false });
  const r = await w.call('jailshop_buy', { item: 'bailTicket' });
  check('Bail Ticket, no bail allowed: still in jail', r.ok && !r.autoBail && r.jailed === true && w.hk().jail.until > T);
  w.rng = () => 0.05;
  const r2 = await w.call('jailshop_buy', { item: 'cleanTicket' });
  check('then a Clean Ticket: out, and this time it broke', r2.autoBail === 'clean' && r2.lostClean === true && r2.jailed === false && !w.shop().owned.cleanTicket && w.shop().bought.cleanTicket === 1);
}
{
  const w = makeWorld({ owned: { bailTicket: true } });
  w.rng = () => 0.05;
  const r = await w.call('jailshop_buy', { item: 'cleanTicket' });
  check('Clean Ticket with a Bail Ticket and bail allowed: the Bail Ticket goes first, the Clean Ticket is safe', r.autoBail === 'bail' && !r.lostClean && w.shop().owned.cleanTicket === 1);
}

console.log(`\n${pass} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
