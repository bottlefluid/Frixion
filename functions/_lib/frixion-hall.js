// The Main Hall's money and shops. The page shows it, this decides it, with the shops and prices of games/hall/rules.js.
//   POST /api/admin/hall { token, action, ... }      every answer has { now, me: { cash, loan, limit, credit, offer } }
//     state { sid }              you came in. sid: a name for this visit. Cash left from another visit goes back first
//     leave { sid }              you left (or Frixion starts again after that visit): the cash goes back to where it came from
//     withdraw { n, cardId }     Orbs from a card into your hand (no credit cards)
//     deposit { n, cardId }      and back onto a card
//     loan { n, time }           from the Bank: LOAN_MIN up to what your credit allows, one at a time, paid out as cash
//     payloan { n, from }        from: 'cash' or a card's id. All of it on time raises credit, too late lowers it, like loans between players
//     buy { cat, id, from, seen }   anything a shop of the Hall sells; you have it at once. seen: the price the page showed
//     offer { kind, to, n, cardId } kind 'cash' (from your hand) or 'app' (Frixion Cash, from a card). Lasts a minute
//     cancel                     takes your offer back
//     accept / decline { from, id, n }   the other person's answer. n: what their page showed, so nobody is shown another amount
// Kept in referralCodes/hall_user_<name>, which only the server can read or write: the cash as lots with the card each came
// from, the loan, and the offer. A save is only written if nobody changed it since it was read.
// A loan that is late takes half of what you get from games until it's paid (lateHalf, called where games pay).
import { SHOPS, GOODS, CASH_MAX, LOAN_MIN, LOAN_TIMES, loanLimit, OFFER_MS, OPEN } from '../../games/hall/rules.js';

export const hallPath = name => 'referralCodes/hall_user_' + name;
const MONTH = 30 * 86400000, WEEK = 7 * 86400000, PAID_COUNT = 4, APP_MOST = 1e15, NO_CASH_CARD = 'Credit cards can\'t pay out Orbs. Pick a debit card or your Main card.';
const list = v => (Array.isArray(v) ? v : []), whole = v => (Number.isSafeInteger(v) && v > 0 ? v : 0), str = (v, most = 64) => (typeof v === 'string' ? v.slice(0, most) : '');
const fmt = n => Number(n).toLocaleString('en-US'), CATS = new Set(SHOPS.flatMap(s => [s.cat, s.also]).filter(Boolean));
const idOf = () => 'o' + [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');

// A save belongs to one sign-in: whoever takes a deleted account's name starts from nothing.
function saveOf(doc, uid) {
  const d = doc && doc.data && doc.data.auth === uid ? doc.data : {}, l = d.loan, o = d.offer;
  return {
    auth: uid, sid: str(d.sid), lots: list(d.lots).filter(x => x && whole(x.n)).map(x => ({ card: str(x.card, 16), n: whole(x.n) })),
    loan: l && whole(l.owe) ? { n: whole(l.n), owe: whole(l.owe), at: whole(l.at), due: whole(l.due), time: str(l.time, 4), late: l.late === true } : null,
    paid: list(d.paid).filter(whole).slice(-30), offer: o && whole(o.n) && o.id ? { id: str(o.id), kind: o.kind === 'app' ? 'app' : 'cash', to: str(o.to), n: whole(o.n), card: str(o.card, 16), at: whole(o.at) } : null,
  };
}
const cashOf = s => s.lots.reduce((n, l) => n + l.n, 0);
const putCash = (s, card, n) => { const l = s.lots.find(x => x.card === card) || (s.lots.length > 14 && s.lots.find(x => !x.card)); if (l) l.n += n; else s.lots.push({ card: s.lots.length > 14 ? '' : card, n }); };
// n out of the hand: what came from `card` first
function takeCash(s, n, card = '') { for (const l of [...s.lots].sort((a, b) => (b.card === card) - (a.card === card))) { const k = Math.min(l.n, n); l.n -= k; n -= k; } s.lots = s.lots.filter(l => l.n > 0); }

// how much the Bank lends: nothing to an account made less than a week ago (nobody makes accounts for the loans)
const mostFor = (u, credit, now) => now - (Number(u.createdAt) || 0) < WEEK ? 0 : loanLimit(credit);

// ---- the loan (also from loanCheck, earn and Slapfall's payout) ----
// Past its due date and not counted yet: costs credit once, twice what paying it back would have given
const markLate = (s, now, loanWeight) => { if (!s.loan || s.loan.late || now <= s.loan.due) return 0; s.loan.late = true; return -2 * loanWeight(s.loan.n); };
const paidUp = (s, now) => { s.loan = null; s.paid = [...s.paid.filter(t => now - t < MONTH), now]; };
// (the Bank is always there, so only the first PAID_COUNT loans of a month raise credit: borrowing and paying back over and over gives nothing)
const creditFor = (s, now, w, late, u, respectPct) => !late && s.paid.filter(t => now - t < MONTH).length >= PAID_COUNT ? 0 : Math.round((late ? Math.ceil(w / 2) : w) / (1 + s.paid.filter(t => now - t < MONTH).length) * (100 + respectPct(u)) / 100);
// doc: hallPath's document. Of n Orbs from a game: how many go to the Bank, the credit that moves, and the write for it
export function lateHalf(env, doc, me, u, n, now, { setDocWrite, loanWeight, respectPct }) {
  if (!doc || !doc.data || !doc.data.loan || doc.data.auth !== me.uid) return { take: 0, credit: 0, writes: [] };
  const s = saveOf(doc, me.uid); let credit = markLate(s, now, loanWeight); if (!s.loan || !s.loan.late) return { take: 0, credit: 0, writes: [] };
  const take = Math.min(s.loan.owe, Math.ceil(n / 2)); s.loan.owe -= take; if (!s.loan.owe) { credit += creditFor(s, now, loanWeight(s.loan.n), true, u, respectPct); paidUp(s, now); }
  return { take, credit, writes: [setDocWrite(env, hallPath(me.name), s, { updateTime: doc.updateTime })] };
}
// loanCheck: is it late by now, and when is it due
export async function hallLoanCheck(env, me, deps) {
  const { fsGetMany, fsCommit, setDocWrite, profileTransform, enc, loanWeight } = deps, [doc] = await fsGetMany(env, [hallPath(me.name)]); if (!doc) return null;
  const s = saveOf(doc, me.uid), now = Date.now(), credit = markLate(s, now, loanWeight); if (credit) await fsCommit(env, [setDocWrite(env, hallPath(me.name), s, { updateTime: doc.updateTime }), profileTransform(env, me.name, [{ fieldPath: 'credit', increment: enc(credit) }])]);
  return s.loan && !s.loan.late ? s.loan.due : null;
}
export async function hallAccountGone(env, name, { fsCommit, docName }) { await fsCommit(env, [{ delete: docName(env, hallPath(name)) }]); }

export async function hallRoute(env, body, deps) {
  const { caller, mine, fsGetMany, fsCommit, setDocWrite, fail, slowDown, resolveEffectiveUser, assertNotBricked, jailCheck, walletPath, hackUserPath, isOwner, bannedNow, USERNAME, enc, profileTransform, incomeLess,
    prepareCardCharge, prepareCardPayout, prepareRecipientDeposit, assertNotBlocked, ownWrite, itemPrice, withDiscounts, priceSeen, deliveryPending, ownedField, loanWeight, respectPct } = deps;
  const b = body && typeof body === 'object' ? body : {}, action = String(b.action || 'state'), me = await caller(env, b.token), path = hallPath(me.name); slowDown('hall:' + me.name, 70);
  const n = whole(b.n), sid = str(b.sid), other = typeof b.from === 'string' && USERNAME.test(b.from) ? b.from : typeof b.to === 'string' && USERNAME.test(b.to) ? b.to : '';
  const need = v => { if (!v) fail(400, 'Enter an amount.'); return v; };

  // c: { s, u, prof, wallet, now, delta (their own Orbs), tf (more for their profile), own (an item they get), writes, extra }
  const home = async c => { for (const l of c.s.lots) { const p = await prepareCardPayout(env, me, c.prof, c.u, l.n, l.card); c.delta += p.selfMainDelta; c.writes.push(...p.extraWrites); } c.s.lots = []; c.s.offer = null; };
  const spend = async (c, amount, from, opts) => {
    if (from === 'cash') { if (cashOf(c.s) < amount) fail(402, `You have ${fmt(cashOf(c.s))} Orbs in cash.`); takeCash(c.s, amount); return { paidWith: { cash: true } }; }
    const chg = await prepareCardCharge(env, me, c.prof, c.u, amount, { cardId: str(from, 32) || null, ...opts }); c.delta += chg.selfMainDelta; c.writes.push(...chg.extraWrites); return { paidWith: chg.paidWith, fee: chg.fee || 0, total: chg.totalCharged };
  };
  const ACTS = {
    async state(c) { if (!sid) fail(400, 'Which visit?'); if (c.s.sid !== sid) { await home(c); c.s.sid = sid; } },
    async leave(c) { if (!sid || c.s.sid !== sid) return { same: true }; await home(c); c.s.sid = ''; },
    async withdraw(c) {
      need(n); if (cashOf(c.s) + n > CASH_MAX) fail(409, `You can carry ${fmt(CASH_MAX)} Orbs.`);
      const chg = await prepareCardCharge(env, me, c.prof, c.u, n, { cardId: str(b.cardId, 32) || null, label: 'ATM Withdrawal', allowCredit: false, creditMsg: NO_CASH_CARD }); c.delta += chg.selfMainDelta; c.writes.push(...chg.extraWrites); putCash(c.s, chg.card.id, n);
    },
    async deposit(c) {
      need(n); if (cashOf(c.s) < n) fail(402, `You have ${fmt(cashOf(c.s))} Orbs in cash.`); const id = str(b.cardId, 32), w = (c.wallet && c.wallet.data) || {};
      if (!list(w.cardIds).includes(id) && !list(w.savedMethods).some(m => m && m.id === id)) fail(404, 'Pick one of your cards.');
      const p = await prepareCardPayout(env, me, c.prof, c.u, n, id); c.delta += p.selfMainDelta; c.writes.push(...p.extraWrites); takeCash(c.s, n, id);
    },
    async loan(c) {
      need(n); const t = LOAN_TIMES.find(x => x[0] === b.time), most = mostFor(c.u, Number(c.u.credit) || 0, c.now); if (!most) fail(403, 'The Bank lends to accounts that are at least 7 days old.'); if (!t) fail(400, 'Pick when you\'ll pay it back.'); if (c.s.loan) fail(409, 'Pay back the loan you have first.');
      if (n < LOAN_MIN || n > most) fail(400, `The Bank lends you ${fmt(LOAN_MIN)} to ${fmt(most)} Orbs.`); if (cashOf(c.s) + n > CASH_MAX) fail(409, `You can carry ${fmt(CASH_MAX)} Orbs.`);
      c.s.loan = { n, owe: n, at: c.now, due: c.now + t[2], time: t[0], late: false }; putCash(c.s, '', n); c.tf.push({ fieldPath: 'loanNext', minimum: enc(c.s.loan.due) });
    },
    async payloan(c) {
      need(n); const l = c.s.loan; if (!l) fail(409, 'You have no loan.'); const pay = Math.min(n, l.owe), r = await spend(c, pay, b.from, { label: 'Loan Payment', allowCredit: false, creditMsg: 'Credit cards can\'t pay back loans. Pick a debit card or your Main card.' });
      l.owe -= pay; if (!l.owe) { const w = creditFor(c.s, c.now, loanWeight(l.n), l.late, c.u, respectPct); c.credit += w; paidUp(c.s, c.now); } return { ...r, paid: pay };
    },
    async buy(c) {
      const id = str(b.id, 100), mine2 = Object.hasOwn(GOODS, id) ? GOODS[id] : null, cat = mine2 ? mine2.cat : str(b.cat, 40); if (!CATS.has(cat) || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) fail(404, 'No shop here sells that.');
      const base = mine2 ? mine2.price : await itemPrice(env, cat, id); if (base == null) fail(404, 'That item isn\'t for sale right now.');
      if (list(c.u[ownedField(cat)]).includes(id)) fail(409, 'You already own this.'); if (deliveryPending(c.u, cat, id)) fail(409, 'That\'s already on its way.');
      const price = priceSeen(withDiscounts(c.u, base), Number(b.seen)), r = await spend(c, price, b.from, { label: 'Main Hall', applyFee: true }); c.own = { cat, id }; return { ...r, price };
    },
    async offer(c) {
      need(n); const kind = b.kind === 'app' ? 'app' : 'cash'; if (!other || other === me.name) fail(400, 'Pick someone.'); const [them, blocks] = c.docs; if (!them || them.data.terminated === true) fail(404, 'No account has that username.');
      assertNotBlocked(blocks, me, c.u, them.data, 'You can\'t send them Orbs.'); if (n > APP_MOST) fail(400, 'That\'s too much.');
      if (kind === 'cash' && cashOf(c.s) < n) fail(402, `You have ${fmt(cashOf(c.s))} Orbs in cash.`); let card = '';
      if (kind === 'app') card = (await prepareCardCharge(env, me, c.prof, c.u, n, { cardId: str(b.cardId, 32) || null, label: 'Frixion Cash', allowCredit: false, creditMsg: NO_CASH_CARD })).card.id;   // (only looked at: is there enough on it)
      c.s.offer = { id: idOf(), kind, to: other, n, card, at: c.now }; return { offer: { id: c.s.offer.id, kind, to: other, n, until: c.now + OFFER_MS } };
    },
    async cancel(c) { if (!c.s.offer) return { same: true }; c.s.offer = null; },
    async decline(c) { const [, , doc, prof] = c.docs, t = prof && doc ? saveOf(doc, prof.data.authUid) : null; if (t && t.offer && t.offer.id === str(b.id) && t.offer.to === me.name) { t.offer = null; c.writes.push(setDocWrite(env, hallPath(other), t, { updateTime: doc.updateTime })); } return { quiet: true }; },
    async accept(c) {
      const over = () => fail(409, 'That offer is over.'), [, , doc, prof, hack] = c.docs; if (!other || other === me.name || !doc || !prof || bannedNow(prof.data) || prof.data.terminated === true) over();
      const giver = { name: other, uid: prof.data.authUid }, t = saveOf(doc, giver.uid), o = t.offer; if (!o || o.id !== str(b.id) || o.to !== me.name || c.now - o.at > OFFER_MS) over(); if (o.n !== n) fail(409, 'That offer has changed.');
      const tu = await resolveEffectiveUser(env, other, prof.data); t.offer = null; if (!OPEN && env.HALL_OPEN !== '1' && !isOwner(tu)) over();
      if (o.kind === 'cash') {
        try { jailCheck(hack, tu, env, other, 'give Orbs'); } catch (e) { over(); } if (cashOf(t) < n) fail(409, 'They don\'t have that much cash anymore.'); if (cashOf(c.s) + n > CASH_MAX) fail(409, `You can carry ${fmt(CASH_MAX)} Orbs.`);
        takeCash(t, n); putCash(c.s, '', n); c.writes.push(setDocWrite(env, hallPath(other), t, { updateTime: doc.updateTime })); return { got: n };
      }
      // (what is wrong with the other one's card is not for this person's eyes)
      let chg; try { chg = await prepareCardCharge(env, giver, prof, tu, n, { cardId: o.card, label: `Frixion Cash to ${me.name}`, allowCredit: false }); } catch (e) { fail(409, 'The payment didn\'t go through.'); }
      const extra = [...chg.extraWrites], dep = await prepareRecipientDeposit(env, me.name, c.prof, n, { senderName: other, senderProf: prof, existingWrites: extra, label: `Frixion Cash from ${other}` }), theirs = (chg.selfMainDelta || 0) + (dep.senderMainDelta || 0);
      c.delta += dep.recipientMainDelta; c.writes.push(setDocWrite(env, hallPath(other), t, { updateTime: doc.updateTime }), ...(theirs ? [profileTransform(env, other, [{ fieldPath: 'orbs', increment: enc(theirs) }], prof.updateTime)] : []), ...extra, ...dep.extraWrites); return { got: n, on: dep.dest };
    },
  };
  if (!Object.hasOwn(ACTS, action)) fail(400, 'Unknown action.');
  const more = action === 'offer' ? [`users/${other}`, `users/${other}/meta/blocks`] : action === 'accept' || action === 'decline' ? [`users/${me.name}`, `users/${me.name}`, hallPath(other), `users/${other}`, hackUserPath(other)] : [];
  if (more.length && !other) fail(400, 'Pick someone.');
  for (let i = 0; i < 6; i++) {
    if (i) await new Promise(done => setTimeout(done, Math.random() * 60 * i));
    const [prof, doc, wallet, hack, ...docs] = await fsGetMany(env, [`users/${me.name}`, path, walletPath(me.name), hackUserPath(me.name), ...more]); if (prof) prof.purse = [wallet, hack]; const u = await resolveEffectiveUser(env, me.name, mine(prof, me)), now = Date.now();
    // (cash always finds its way back, whoever may come in)
    if (action !== 'leave') { if (!OPEN && env.HALL_OPEN !== '1' && !isOwner(u)) fail(403, 'You can\'t go in here.'); assertNotBricked(u, wallet && wallet.data); if (action !== 'state') jailCheck(hack, u, env, me.name, 'use the Main Hall'); }
    const c = { s: saveOf(doc, me.uid), u, prof, wallet, now, docs, delta: 0, tf: [], credit: 0, own: null, writes: [] }; c.credit += markLate(c.s, now, loanWeight); const had = c.credit;
    const { same, quiet, ...extra } = (await ACTS[action](c)) || {}, credit = (Number(u.credit) || 0) + c.credit, answer = () => ({ ok: true, now, me: { cash: cashOf(c.s), loan: c.s.loan, credit, limit: mostFor(u, credit, now), offer: c.s.offer ? c.s.offer.id : null }, ...extra });
    if (same && !had) return answer();
    const tf = [...(c.credit ? [{ fieldPath: 'credit', increment: enc(c.credit) }] : []), ...c.tf, ...(c.own ? [] : incomeLess(u, c.delta, enc))], writes = [...(quiet && !had ? [] : [setDocWrite(env, path, c.s, doc ? { updateTime: doc.updateTime } : { exists: false })])];
    if (c.own) writes.push(ownWrite(env, me.name, prof, u, c.own.cat, c.own.id, c.delta, tf)); else if (c.delta || tf.length) writes.push(profileTransform(env, me.name, [...(c.delta ? [{ fieldPath: 'orbs', increment: enc(c.delta) }] : []), ...tf], prof.updateTime));
    writes.push(...c.writes); if (!writes.length || await fsCommit(env, writes)) return answer();
  }
  return fail(409, 'Frixion is busy. Try again.');
}
