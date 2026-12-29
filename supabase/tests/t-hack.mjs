// Tests for a hack's stages (functions/_lib/frixion-hack.js: hack_start, hack_step, hack_submit, hack_drain) and the pictures
// they show (functions/_lib/frixion-picture.js), against an in-memory stand-in for the database and with a clock of its own.
// No database or server needed: run it with plain node.
import { readFileSync } from 'node:fs';
import { inflateSync, crc32 } from 'node:zlib';
import { hackRoute, needleAt, pinHit, normHackData } from '../../functions/_lib/frixion-hack.js';
import { afterLaunder, normHackBuffs, hackBuffsView, GHOST_DAY } from '../../functions/_lib/frixion-buffs.js';
import { textPicture, newSeed } from '../../functions/_lib/frixion-picture.js';

let pass = 0, fail = 0;
const section = t => console.log('\n' + t);
const check = (label, ok, info) => {
  if (ok) { pass++; console.log('  ok    ' + label); }
  else { fail++; console.log('  FAIL  ' + label + (info !== undefined ? '\n        ' + JSON.stringify(info).slice(0, 500) : '')); }
};
let T = Date.UTC(2026, 11, 26, 12);
Date.now = () => T;
class Fail extends Error { constructor(status, message, extra) { super(message); this.status = status; Object.assign(this, extra); } }

// ---- the stand-in: documents with an update time, commits that check it ----
const store = new Map();
let stamp = 0, reads = 0, commits = 0;
const plain = x => JSON.parse(JSON.stringify(x));
const put = (path, data) => store.set(path, { data: plain(data), updateTime: 't' + (++stamp) });
const doc = path => (store.get(path) || {}).data;
const BRANDS = { very_easy: 1, easy: 1, standard: 1, hard: 1, fortress: 1 };
const deps = {
  caller: async (env, token) => ({ name: token, uid: 'uid-' + token }),
  mine: prof => prof.data,
  fsGetMany: async (env, paths) => { reads++; await null; return paths.map(p => (store.has(p) ? plain(store.get(p)) : null)); },
  fsCommit: async (env, writes) => {
    commits++;
    for (const w of writes) {
      const now = store.get(w.path);
      if (w.pre && (w.pre.exists === false ? now : !now || now.updateTime !== w.pre.updateTime)) return null;
    }
    for (const w of writes) put(w.path, w.add ? { ...doc(w.path), orbs: doc(w.path).orbs + w.add } : w.data);
    return { ok: true };
  },
  setDocWrite: (env, path, data, pre) => ({ path, data, pre }),
  docName: (env, path) => path,
  enc: v => v,
  fail: (status, message, extra) => { throw new Fail(status, message, extra); },
  slowDown: () => {},
  loadBankBrands: async () => ({}),
  brandDefOf: b => ({ name: b, prefix: '4532', feePct: 1, hackDifficulty: BRANDS[b] ? b : 'auto' }),
  cardPath: id => `referralCodes/bank_card_${id}`,
  walletPath: name => `referralCodes/bank_user_${name}`,
  luhnPan: () => '4532' + String(Math.random()).slice(2, 14).padEnd(12, '0'),
  EGGS: {},
  eggEarned: (env, name, ...ids) => [{ path: `eggs/${name}`, data: { earned: ids } }],
  infinite: u => u.infOrbs === true,
  authorityRank: (env, name, u) => (!u || u.sfMode ? 0 : u.owner ? 3 : u.coowner ? 2 : u.op ? 1 : 0),
};
// (a victim's Orbs change comes as an increment)
const commit = deps.fsCommit;
deps.fsCommit = (env, writes) => commit(env, writes.map(w => (w.transform ? { path: w.transform.document, add: w.transform.fieldTransforms[0].increment, pre: w.currentDocument } : w)));

const call = async (who, action, body = {}) => {
  try { return await hackRoute({}, { token: who, action, ...body }, deps); }
  catch (e) { if (!(e instanceof Fail)) throw e; return { status: e.status, error: e.message }; }
};
const HK = name => `referralCodes/hack_user_${name}`;
const sessOf = (who, r) => doc(HK(who)).sessions[r.sessionId];
const tries = (who, card) => ((doc(HK(who)) || {}).cardLockouts || {})[card];
const triesUsed = (who, card) => (tries(who, card) || {}).triesUsed || 0;
const CARDS = { very_easy: '4532000000000001', easy: '4532000000000002', standard: '4532000000000003', hard: '4532000000000004', fortress: '4532000000000005' };
function world() {
  store.clear();
  for (const [name, more] of Object.entries({ Hal: {}, Vic: {}, Key: {}, Own: { owner: true }, Adm: { op: true } })) put(`users/${name}`, { authUid: 'uid-' + name, orbs: 1000000, ...more });
  put(HK('Hal'), { tiers: [1, 2, 3] });
  put(HK('Key'), { protections: { hw2fa: true } });
  for (const [brand, id] of Object.entries(CARDS)) put(deps.cardPath(id), { id, number: id, cvv: '123', owner: 'Vic', type: 'debit', brand, balance: 100000 });
  put(deps.cardPath('4532000000000009'), { id: '4532000000000009', number: '4532000000000009', cvv: '321', owner: 'Key', type: 'debit', brand: 'easy', balance: 100000 });
  put(deps.walletPath('Vic'), { cardIds: Object.values(CARDS) });
}
const start = (who, tier, brand, more = {}) => call(who, 'hack_start', { v: 2, target: 'Vic', cardId: CARDS[brand], tier, ...more });
const step = (who, r, body) => call(who, 'hack_step', { sessionId: r.sessionId, n: r.n, ...body });
const submit = (who, r, captchaAnswer, more = {}) => call(who, 'hack_submit', { sessionId: r.sessionId, n: r.n, captchaAnswer, ...more });
// the first moment the needle is in the window again (looked at every millisecond, without the 40 ms the server gives)
const goodAt = (r, from = 0) => { for (let at = from; ; at++) { const p = needleAt(at, r.speed); if (p >= r.zone && p <= r.zone + r.width) return at; } };
const badAt = (r, from = 0) => { for (let at = from; ; at++) if (!pinHit(at, r.speed, r.zone, r.width)) return at; };
// plays the pins like the page does: waits, presses, shows the next window when the answer is there
async function pins(who, r, began = T) {
  let last = 0;
  while (r.stage === 'pin') {
    const at = goodAt(r, Math.max(last + 150, T - began));
    T = began + at + 60;
    r = await step(who, r, { step: 'pin', at });
    last = at;
  }
  return r;
}
const bytes = (who, r) => step(who, r, { step: 'bytes', order: sessOf(who, r).order });
async function toCaptcha(who, r) {
  r = await pins(who, r);
  if (r.stage === 'bytes') r = await bytes(who, r);
  T += 10000;
  return r;
}

const PIN = r => ({ width: r.width, speed: r.speed });
section('1. The pictures');
{
  const open = url => {
    const b = Buffer.from(url.replace('data:image/png;base64,', ''), 'base64'), parts = {};
    for (let at = 8; at < b.length;) {
      const n = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8);
      if (crc32(b.subarray(at + 4, at + 8 + n)) !== b.readUInt32BE(at + 8 + n)) throw new Error('checksum of ' + name);
      parts[name] = b.subarray(at + 8, at + 8 + n);
      at += 12 + n;
    }
    const W = parts.IHDR.readUInt32BE(0), H = parts.IHDR.readUInt32BE(4), px = inflateSync(parts.IDAT);
    const dark = Array.from({ length: W }, (_, x) => { let n = 0; for (let y = 0; y < H; y++) { const v = px[y * (1 + (W + 1 >> 1)) + 1 + (x >> 1)]; if ((x & 1 ? v & 15 : v >> 4) < 7) n++; } return n; });
    return { sig: b.subarray(0, 8).toString('hex'), W, H, bits: parts.IHDR[8], color: parts.IHDR[9], rows: px.length / (1 + (W + 1 >> 1)), parts: Object.keys(parts).join(' '), dark: dark.reduce((a, b2) => a + b2, 0), raw: b };
  };
  const seed = newSeed(), p = textPicture('37 + 12', seed), o = open(p);
  check('A real PNG: 16 grays, 72 high, right checksums', o.sig === '89504e470d0a1a0a' && o.H === 72 && o.rows === 72 && o.bits === 4 && o.color === 0 && o.parts === 'IHDR IDAT IEND', o);
  check('The same text and seed: the same picture', textPicture('37 + 12', seed) === p);
  check('Another seed: another picture', textPicture('37 + 12', newSeed()) !== p);
  const dark = text => { let n = 0; for (let i = 1; i <= 6; i++) n += open(textPicture(text, [i, i, i, i])).dark; return n / 6; }, empty = dark(' ');
  check('Every character is drawn', [...'0123456789ABCDEF+'].every(c => dark(c) > empty + 60), [...'0123456789ABCDEF+'].map(c => Math.round(dark(c) - empty)).join(' '));
  check('The text isn\'t in the file', !o.raw.includes('37 + 12'));
  const wide = open(textPicture('A7 3F C9 1B 7E D4', seed));
  check('Six bytes fit into one picture (under 65536 bytes, at most 460 wide)', wide.W > 300 && wide.W <= 460 && wide.raw.length < 40000, { W: wide.W, bytes: wide.raw.length });
}

section('2. The needle');
{
  check('It starts at 10 and goes right, as fast as before', needleAt(0, 2.1) === 10 && Math.abs(needleAt(20, 2.1) - 12.1) < 1e-9 && Math.abs(needleAt(200, 4.4) - 54) < 1e-9);
  const all = [2.1, 2.6, 3.5, 4.4].flatMap(v => Array.from({ length: 4000 }, (_, i) => needleAt(i * 7, v)));
  check('It stays between 4 and 96 and reaches both ends', Math.min(...all) >= 4 && Math.max(...all) <= 96 && Math.min(...all) < 5 && Math.max(...all) > 95);
  check('A press up to 40 ms late still counts, 60 ms late doesn\'t', pinHit(goodAt({ speed: 3.5, zone: 40, width: 24 }), 3.5, 40, 24)
    && [35, 60].map(late => { let at = 0; while (needleAt(at, 3.5) <= 64) at++; return pinHit(at + late, 3.5, 40, 24); }).join() === 'true,false');
  const page = readFileSync(new URL('../../hacker.js', import.meta.url), 'utf8'), lib = readFileSync(new URL('../../functions/_lib/frixion-hack.js', import.meta.url), 'utf8');
  const body = (src, name) => (src.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`)) || [''])[0];
  check('hacker.js has the same two functions', ['needleAt', 'pinHit'].every(n => body(page, n) && body(page, n) === body(lib, n)));
}

section('3. Starting');
{
  world();
  const before = JSON.stringify(doc(HK('Hal')));
  const old = await call('Hal', 'hack_start', { target: 'Vic', cardId: CARDS.standard, tier: 1 });
  check('A page from before: told to reload, nothing saved', old.status === 409 && old.error === 'Reload Frixion to hack cards.' && JSON.stringify(doc(HK('Hal'))) === before, old);
  const want = { very_easy: [2, 'medium', 2.6, 34], easy: [3, 'hard', 3.5, 24], standard: [3, 'hard', 3.5, 24], hard: [4, 'extreme', 4.4, 20], fortress: [4, 'extreme', 4.4, 20] };
  for (const [brand, [n, level, speed, width]] of Object.entries(want)) {
    const r = await start('Hal', 1, brand);
    check(`Tier 1, ${brand}: ${n} pins, speed ${speed}, window ${width}`, r.ok && r.stage === 'pin' && r.n === 1 && r.pins === n && r.locked === 0 && r.twoFaLevel === level && r.speed === speed && r.width === width && r.zone >= 12 && r.zone + r.width <= 87, r);
  }
  const r = await start('Hal', 1, 'standard'), s = sessOf('Hal', r);
  check('Nothing about the later stages is in the answer', !r.picture && !r.bytes && !r.tag && !/captcha|order|sum|seed/i.test(JSON.stringify(r)) && s.stage === 'pin' && !s.captchaAnswer && !s.order, r);
  const zones = new Set(); for (let i = 0; i < 40; i++) zones.add((await start('Hal', 1, 'standard')).zone);
  check('The first window is somewhere else each time', zones.size > 15, [...zones]);
  check('At most 8 hacks open', Object.keys(doc(HK('Hal')).sessions).length === 8);
  const t3 = await start('Hal', 3, 'standard');
  check('Tier 3: only the captcha', t3.stage === 'captcha' && t3.require2fa === false && t3.requireCrack === false && t3.picture.startsWith('data:image/png;base64,') && t3.newPictures === 3, { ...t3, picture: '' });
  check('...a Hardware 2FA Key brings the pins back', (await start('Hal', 3, 'easy', { target: 'Key', cardId: '4532000000000009' })).stage === 'pin');
  check('...and so does a Fortress card', (await start('Hal', 3, 'fortress')).pins === 2);
}

section('4. The way through');
{
  world();
  const began = T;
  let r = await start('Hal', 1, 'standard');
  const c0 = commits, r0 = reads;
  let one = await step('Hal', r, { step: 'pin', at: (T += 2000, goodAt(r, 200)) });
  check('A pin: one read, one save, the next window comes with the answer', one.ok && one.stage === 'pin' && one.locked === 1 && one.n === 2 && commits - c0 === 1 && reads - r0 === 1, one);
  r = await pins('Hal', one, began);
  const s = sessOf('Hal', r);
  check('All pins: the bytes', r.stage === 'bytes' && r.n === 4 && r.bytes.length === 4 && r.newPictures === 3, { ...r, picture: '' });
  check('...every byte is there, the order isn\'t in the answer', [...r.bytes].sort().join() === [...s.order].sort().join() && !('order' in r) && !JSON.stringify({ ...r, bytes: 0 }).includes(s.order.join(' ')));
  r = await bytes('Hal', r);
  const s2 = sessOf('Hal', r), rest = JSON.stringify({ ...r, picture: '', sessionId: '' });
  check('The right order: the captcha, without its numbers', r.stage === 'captcha' && /^[A-Z]{3,4}-\w+$/.test(r.tag) && !rest.includes(s2.sum) && !rest.includes(s2.captchaAnswer) && !s2.sum.split(' + ').some(x => new RegExp(`\\b${x}\\b`).test(rest.replace(/"(n|newPictures)":\d+|"tag":"[^"]*"/g, ''))), rest);
  check('...the sum fits the answer', (([a, b]) => `${r.tag}-${+a + +b}` === s2.captchaAnswer && +a >= 10 && +a <= 89 && +b >= 3 && +b <= 19)(s2.sum.split(' + ')), s2.sum);
  const card = await submit('Hal', r, s2.captchaAnswer.toLowerCase() + ' ');
  check('The right sum: the card', card.ok && card.cracked && card.card.number === CARDS.standard && card.card.cvv === '123' && card.maxSteal === 100000, card);
  const again = await submit('Hal', r, s2.captchaAnswer);
  check('...sent twice: the card again', again.ok && again.cracked && again.card.number === CARDS.standard);
  const drained = await call('Hal', 'hack_drain', { sessionId: r.sessionId, amount: 25000, cvv: '123' });
  check('...and the Orbs', drained.ok && drained.stolen === 25000 && drained.hotOrbs === 25000 && doc(deps.cardPath(CARDS.standard)).balance === 75000, drained);
  check('No try was lost', triesUsed('Hal', CARDS.standard) === 0);
  for (const [brand, n] of Object.entries({ very_easy: 2, easy: 3, standard: 4, hard: 5, fortress: 6 })) {
    const x = await pins('Hal', await start('Hal', 2, brand)), b = x.bytes;
    check(`${brand}: ${n} bytes, no two alike in the same place`, b.length === n && new Set(b.map(y => y[0])).size === n && new Set(b.map(y => y[1])).size === n
      && ['0CD', '17', '39', '4A', '56', '8B', 'EF'].every(g => [0, 1].every(k => b.filter(y => g.includes(y[k])).length <= 1)), b);
  }
  const sorted = [];
  for (let i = 0; i < 6; i++) { const x = await pins('Hal', await start('Hal', 2, 'fortress')); sorted.push(x.bytes.join() === sessOf('Hal', x).order.join()); }
  check('The buttons don\'t stand in the right order', sorted.includes(false), sorted);
}

section('5. A stage left out');
{
  for (const [what, go] of Object.entries({
    '`passed: true` alone': r => submit('Hal', r, '', { passed: true }),
    'the captcha before the pins': r => submit('Hal', r, 'FRX-ORB-40', { passed: true }),
    'the bytes before the pins': r => step('Hal', r, { step: 'bytes', order: [] }),
    'an unknown step': r => step('Hal', r, { step: 'done' }),
  })) {
    world();
    const r = await start('Hal', 1, 'standard'), x = await go(r);
    check(`${what}: no card, one try gone, the hack is over`, x.ok === false && !x.card && !x.stage && x.why === 'Security bypass failed.' && x.triesLeft === 9 && triesUsed('Hal', CARDS.standard) === 1 && !sessOf('Hal', r), x);
  }
  world();
  let r = await pins('Hal', await start('Hal', 1, 'standard'));
  const x = await submit('Hal', r, 'FRX-ORB-40');
  check('the captcha before the bytes: the same', x.ok === false && x.triesLeft === 9 && !sessOf('Hal', r), x);
  world();
  r = await start('Hal', 1, 'standard');
  const y = await call('Hal', 'hack_submit', { sessionId: r.sessionId, passed: true, captchaAnswer: 'FRX-ORB-40' });
  check('Without the step\'s number nothing is judged: the open stage comes back', y.ok && y.stage === 'pin' && y.n === 1 && !y.card && triesUsed('Hal', CARDS.standard) === 0, y);
  const z = await call('Hal', 'hack_drain', { sessionId: r.sessionId, amount: 100 });
  check('Orbs before the card is cracked: no', z.status === 404 && doc(deps.cardPath(CARDS.standard)).balance === 100000, z);
}

section('6. Pins');
{
  const lost = async (label, make, brand = 'standard') => {
    world();
    const r = await start('Hal', 1, brand);
    const x = await make(r);
    check(label, x.ok === false && x.why === 'Security bypass failed.' && triesUsed('Hal', CARDS[brand]) === 1 && !sessOf('Hal', r) && doc(HK('Hal')).hotHeat === 12, x);
  };
  await lost('Beside the window: the try is lost, with its heat', r => { T += 5000; return step('Hal', r, { step: 'pin', at: badAt(r, 300) }); });
  await lost('Before 120 ms: lost', r => { T += 5000; return step('Hal', r, { step: 'pin', at: 80 }); });
  await lost('Later than the server\'s clock allows: lost', r => { const at = goodAt(r, 1000); T += at - 401; return step('Hal', r, { step: 'pin', at }); });
  for (const at of [null, '500', undefined, {}, [], true, 1e400, -300]) await lost(`at = ${JSON.stringify(at)}: lost`, r => { T += 5000; return step('Hal', r, { step: 'pin', at }); });

  world();
  let r = await start('Hal', 1, 'standard'), at = goodAt(r, 1000);
  T += at - 400;
  r = await step('Hal', r, { step: 'pin', at });
  check('400 ms ahead of the server\'s clock is fine', r.ok && r.locked === 1, r);
  T += 5000;
  const zone = r.zone, x = await step('Hal', r, { step: 'pin', at: at + 100 });
  check('The next pin within 120 ms of the last one: lost', x.ok === false && triesUsed('Hal', CARDS.standard) === 1, { x, zone });

  world();
  r = await start('Hal', 1, 'standard');
  T += 5000; at = goodAt(r, 200);
  const both = await Promise.all([step('Hal', r, { step: 'pin', at }), step('Hal', r, { step: 'pin', at })]);
  check('The same press twice at once: one pin, no try lost, both get the next window', both.every(y => y.ok && y.locked === 1 && y.n === 2 && y.zone === both[0].zone) && triesUsed('Hal', CARDS.standard) === 0, both);
  const late = await step('Hal', r, { step: 'pin', at: badAt(r, 3000) });
  check('...and a third time later: the same, whatever it says', late.ok && late.locked === 1 && late.n === 2 && triesUsed('Hal', CARDS.standard) === 0, late);

  world();
  r = await start('Hal', 1, 'standard');
  T += 5000; at = badAt(r, 200);
  const miss = await Promise.all([step('Hal', r, { step: 'pin', at }), step('Hal', r, { step: 'pin', at })]);
  check('A miss sent twice: one try', miss.filter(y => y.ok === false).length === 1 && miss.some(y => y.status === 404) && triesUsed('Hal', CARDS.standard) === 1, miss);
}

section('7. Bytes');
{
  const at = async () => { world(); return pins('Hal', await start('Hal', 1, 'standard')); };
  for (const [what, make] of Object.entries({
    'Two bytes swapped': o => [o[1], o[0], ...o.slice(2)], 'One missing': o => o.slice(1), 'One too many': o => [...o, o[0]], 'As one text': o => o.join(' '), 'Nothing': () => undefined,
  })) {
    const r = await at(), x = await step('Hal', r, { step: 'bytes', order: make(sessOf('Hal', r).order) });
    check(`${what}: the try is lost`, x.ok === false && x.why === 'Wrong byte order.' && x.triesLeft === 9 && !sessOf('Hal', r), x);
  }
  const r = await at(), order = sessOf('Hal', r).order;
  const both = await Promise.all([step('Hal', r, { step: 'bytes', order }), step('Hal', r, { step: 'bytes', order })]);
  check('The right order twice at once: the captcha for both, the same picture', both.every(y => y.stage === 'captcha' && y.n === both[0].n && y.picture === both[0].picture) && triesUsed('Hal', CARDS.standard) === 0);
}

section('8. New pictures');
{
  world();
  let r = await pins('Hal', await start('Hal', 1, 'standard'));
  const first = r, before = sessOf('Hal', r).order.join();
  r = await step('Hal', r, { step: 'picture' });
  check('New bytes, a new order, a new picture', r.stage === 'bytes' && r.n === first.n + 1 && r.newPictures === 2 && r.picture !== first.picture && sessOf('Hal', r).order.join() !== before, { ...r, picture: '' });
  check('...no easter egg for the first one', !doc('eggs/Hal'), doc('eggs/Hal'));
  const twice = await step('Hal', first, { step: 'picture' });
  check('...asked for twice: only one is used up', twice.picture === r.picture && twice.newPictures === 2);
  check('The old order for the new picture isn\'t judged', (await step('Hal', first, { step: 'bytes', order: before.split(',') })).n === r.n && triesUsed('Hal', CARDS.standard) === 0);
  r = await bytes('Hal', r);
  const seen = r.picture;
  r = await step('Hal', await step('Hal', r, { step: 'picture' }), { step: 'picture' });
  check('Two more for the captcha: another picture, none left', r.stage === 'captcha' && r.newPictures === 0 && r.picture !== seen, { ...r, picture: '' });
  check('...and the last one is noted as an easter egg (Fresh Eyes)', (doc('eggs/Hal') || {}).earned.join() === 'fresheyes', doc('eggs/Hal'));
  const none = await step('Hal', r, { step: 'picture' });
  check('...a fourth: no, and nothing is lost', none.status === 429 && !!sessOf('Hal', r) && triesUsed('Hal', CARDS.standard) === 0, none);
  T += 10000;
  check('...the captcha still counts', (await submit('Hal', r, sessOf('Hal', r).captchaAnswer)).cracked === true);
  const p = await start('Hal', 1, 'standard');
  check('For the pins there is none: the same window comes back', (await step('Hal', p, { step: 'picture' })).zone === p.zone && sessOf('Hal', p).newPictures === 3);
}

section('9. The captcha');
{
  world();
  let r = await toCaptcha('Hal', await start('Hal', 1, 'standard'));
  const x = await submit('Hal', r, 'FRX-ORB-1', { passed: true });
  check('A wrong sum: the try is lost', x.ok === false && x.why === 'CAPTCHA verification failed.' && x.triesLeft === 9 && !sessOf('Hal', r), x);
  r = await start('Hal', 3, 'standard');
  T += 7100;
  const soon = await submit('Hal', r, sessOf('Hal', r).captchaAnswer);
  check('Within 10 seconds of the last one: not yet, nothing is lost', soon.status === 429 && soon.error === 'Wait 3 seconds, then send it again.' && !!sessOf('Hal', r), soon);
  T += 2900;
  check('...then it counts', (await submit('Hal', r, sessOf('Hal', r).captchaAnswer)).cracked === true);
  T += 1000;
  check('...and coming twice doesn\'t have to wait', (await submit('Hal', r, sessOf('Hal', r).captchaAnswer)).cracked === true);
  T += 600000;
  check('After 10 minutes the hack is over', (await call('Hal', 'hack_drain', { sessionId: r.sessionId, amount: 1 })).status === 404 && (await submit('Hal', r, 'x')).status === 404);
}

section('10. Tries, lockouts, ranks');
{
  world();
  const open = await start('Hal', 1, 'standard'), other = await start('Hal', 1, 'hard');
  let x;
  for (let i = 0; i < 10; i++) { const r = await start('Hal', 1, 'standard'); T += 1000; x = await step('Hal', r, { step: 'pin', at: badAt(r, 300) }); }
  check('Ten misses: locked for 24 hours', x.ok === false && /24-hour lockout/.test(x.why) && x.lockedUntil === T + 86400000 && tries('Hal', CARDS.standard).strikes === 1, x);
  check('...and no other hack of that card goes on', (await step('Hal', open, { step: 'pin', at: goodAt(open, 300) })).status === 404 && (await step('Hal', other, { step: 'pin', at: goodAt(other, 300) })).ok === true);
  check('...starting one: no', (await start('Hal', 1, 'standard')).status === 429);
  put(HK('Own'), {});
  const o = await start('Own', 3, 'fortress'); T += 1000;
  const ox = await step('Own', o, { step: 'pin', at: badAt(o, 300) });
  check('The Owner plays the same stages and never loses a try', ox.ok === false && ox.triesLeft === null && ox.hotHeat === 0 && !tries('Own', CARDS.fortress), ox);
  const fast = [];
  for (const card of ['standard', 'hard']) { const r = await start('Own', 3, card); fast.push((await submit('Own', r, sessOf('Own', r).captchaAnswer)).cracked); }
  check('...and doesn\'t wait between two captchas', fast.join() === 'true,true', fast);
  put(HK('Adm'), {});
  const a = await start('Adm', 2, 'easy');
  check('An Admin has tiers 1 and 2', a.ok && a.stage === 'pin' && (await start('Adm', 3, 'easy')).status === 403);
}

section('11. A decoy card');
{
  world();
  put(HK('Vic'), { protections: { honeypots: 1, decoy: { id: '4532000000000077', brand: 'easy' } } });
  let r = await start('Hal', 1, 'easy', { cardId: '4532000000000077' });
  check('It starts like any other', r.ok && r.stage === 'pin' && !/honey|decoy/i.test(JSON.stringify(r)));
  r = await toCaptcha('Hal', r);
  const x = await submit('Hal', r, sessOf('Hal', r).captchaAnswer);
  check('Behind the last stage: no Orbs, a star', x.honeypot === true && x.stars === 1 && x.hotOrbs === 0 && doc(HK('Vic')).protections.honeypots === 0, x);
}

section('12. Hacks the server before this one started');
{
  world();
  const was = { target: 'Vic', cardId: CARDS.standard, isHoneypot: false, tier: 1, require2fa: true, twoFaLevel: 'hard', requireCrack: true, diffLevel: 3, heatOnFail: 12, crackSteps: 4, captchaAnswer: 'FRX-ORB-40', drained: false, createdAt: T - 60000, expiresAt: T + 540000 };
  put(HK('Hal'), { tiers: [1, 2, 3], sessions: { hs_old: { ...was, id: 'hs_old', cracked: false }, hs_won: { ...was, id: 'hs_won', cracked: true } } });
  const before = JSON.stringify(doc(HK('Hal')));
  const r = await Promise.all([true, false].map(passed => call('Hal', 'hack_submit', { sessionId: 'hs_old', target: 'Vic', passed, captchaAnswer: 'FRX-ORB-40' })));
  check('Their answers: reload, no card, no try lost', r.every(x => x.status === 409 && x.error === 'Reload Frixion to hack cards.') && JSON.stringify(doc(HK('Hal'))) === before, r);
  const d = await call('Hal', 'hack_drain', { sessionId: 'hs_won', amount: 500, cvv: '123' });
  check('A card that was cracked already can still be drained', d.ok && d.stolen === 500, d);
}

section('13. The buffs of the Black Market (request 157)');
check('Someone who never opened the Black Market has none of them, and no error', JSON.stringify(hackBuffsView(normHackData(null), Date.now())) === '{"ghost":{"t":0,"until":0,"today":0},"gear":{"t":0,"until":0},"cloakUntil":0}');
{
  world();
  let r = await toCaptcha('Hal', await start('Hal', 1, 'easy'));
  const plainSpeed = PIN(await start('Hal', 1, 'very_easy'));
  r = await submit('Hal', r, sessOf('Hal', r).captchaAnswer);
  let b = doc(HK('Hal')).buffs;
  check('Cracking a card starts Gear Enhancement I for 60 seconds', r.ok && b.gear.t === 1 && b.gear.until === T + 60000 && r.buffs.gear.t === 1, [r.error, b]);
  const with5 = async (brand, tier = 1) => { put(HK('Hal'), { tiers: [1, 2, 3], buffs: { gear: { t: 5, until: T + 1e6 } } }); return start('Hal', tier, brand); };
  const g5 = PIN(await with5('very_easy'));
  check('V: the target is half again as wide and a quarter slower', g5.width === Math.round(plainSpeed.width * 1.5) && Math.abs(g5.speed - plainSpeed.speed * 0.75) < 0.01, [plainSpeed, g5]);
  put(HK('Hal'), { tiers: [1, 2, 3] });
  const n0 = sessOf('Hal', await start('Hal', 1, 'standard')).crackSteps, n5 = sessOf('Hal', await with5('standard')).crackSteps;
  check('...and one byte less to sort', n5 === Math.max(2, n0 - 1), [n0, n5]);
  r = await toCaptcha('Hal', await with5('easy'));
  r = await submit('Hal', r, sessOf('Hal', r).captchaAnswer);
  check('Such a hack can be finished', r.ok && r.passed !== false && doc(HK('Hal')).buffs.gear.t === 5, r);

  // Invisibility Cloak
  world();
  put(HK('Key'), { protections: { hw2fa: true, honeypots: 1, tripwireActive: true, tripwireUntil: T + 1e8, flashbang: true, cvvRotator: true } });
  put(deps.walletPath('Key'), { cardIds: ['4532000000000009'] });
  const scan = () => call('Hal', 'scan_target', { target: 'Key', tier: 1 });
  r = await scan();
  check('Without the cloak: a security key and a decoy', r.cards.length === 2 && r.cards.some(c => c.hasHw2fa), r);
  put(HK('Hal'), { tiers: [1, 2, 3], buffs: { cloakUntil: T + 60000 } });
  r = await scan();
  check('With it: neither', r.cards.length === 1 && !r.cards[0].hasHw2fa, r);
  r = await start('Hal', 1, 'easy', { target: 'Key', cardId: '4532000000000009' });
  T += 1; r = await toCaptcha('Hal', r);
  r = await submit('Hal', r, sessOf('Hal', r).captchaAnswer);
  const sid = Object.keys(doc(HK('Hal')).sessions)[0];
  T += 90000;   // (a hack that began under the cloak ends under it)
  r = await call('Hal', 'hack_drain', { sessionId: sid, amount: 5000, cvv: '321' });
  check('The rotating CVV, the tripwire and the flashbang do nothing', r.ok && r.stolen === 5000 && !r.flashbang && !(doc(deps.cardPath('4532000000000009')).frozenUntil > 0), r);
  put(deps.cardPath('4532000000000009'), { ...doc(deps.cardPath('4532000000000009')), frozenUntil: -1 });
  put(HK('Hal'), { tiers: [1, 2, 3], buffs: { cloakUntil: T + 60000 } });
  r = await start('Hal', 1, 'easy', { target: 'Key', cardId: '4532000000000009' });
  check('A frozen card stays frozen', !r.ok && /froz/i.test(r.error), r);
  // only breaking out by hand gives it
  const jailed = more => ({ tiers: [1], jail: { until: T + 1e7, startedAt: T, days: 1, reason: 'x', bailEligible: true, crimeSeverity: 1, clicks: 1000000, ...more } });
  put(HK('Hal'), jailed()); r = await call('Hal', 'jail_escape');
  check('A million hits on the window give the cloak for 60 seconds', r.escaped && r.buffs.cloakUntil === T + 60000, r);
  put(HK('Hal'), jailed({ self: true })); r = await call('Hal', 'jail_escape');
  check('...not after putting yourself in jail', r.escaped && r.buffs.cloakUntil === 0, r);
  T += 60001;
  check('...and it ends', (await call('Hal', 'status')).buffs.cloakUntil === 0);

  // Ghost Cloner
  world();
  const hk = { hotOrbs: 0, buffs: normHackBuffs(null) };
  for (const n of [1000, 2000, 500]) afterLaunder(hk, n, T);
  check('Laundering more raises the Ghost Cloner, less only fills it up', hk.buffs.ghost.t === 2 && hk.buffs.ghost.until === T + 120000, hk.buffs.ghost);
  put(HK('Hal'), { tiers: [1, 2], hotOrbs: 40000, hotAt: T, buffs: { ghost: { t: 5, until: T + 1e6, last: 1, from: T } } });
  T += 200000;
  r = await call('Hal', 'status');
  const made = r.ghostOrbs;
  check('Ghost Orbs come in: about 8 times in 200 seconds, 1% of the stash each', made > 400 && made < 8500 && r.hotOrbs === 40000 + made && r.hotHeat > 0, [made, r.hotOrbs, r.hotHeat]);
  check('...and are counted for the day', r.buffs.ghost.today === made && doc(HK('Hal')).buffs.ghost.from === T);
  check('Asking again right away gives no more', !(await call('Hal', 'status')).ghostOrbs);
  put(HK('Hal'), { ...doc(HK('Hal')), tiers: [1, 2, 3], hotAt: T, buffs: { ghost: { t: 5, until: T + 1e6, last: 1, from: T, day: new Date(T + 1000).toISOString().slice(0, 10), n: GHOST_DAY - 100 } } });
  T += 900000;
  r = await call('Hal', 'status');
  check('...at most 10,000 a day', r.ghostOrbs === 100 && r.buffs.ghost.today === GHOST_DAY, r.ghostOrbs);
  put(HK('Hal'), { tiers: [1, 2, 3], hotOrbs: 0, buffs: { ghost: { t: 5, until: T + 1e6, last: 1, from: T - 500000 } } });
  check('Nothing without Orbs in the stash', !(await call('Hal', 'status')).ghostOrbs);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
