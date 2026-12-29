// The stock market of Jobs: a price for every company every five minutes, and the Frixion 500, which is all of them together.
// Prices come from a secret number that is made once and stays on the server (referralCodes/market). The way of one day is
// worked out from HMAC(secret, day + company), so it's the same on every server without being saved, and nobody can work out
// the next price from the ones before. Only where each day began is kept: one write a day.
//   referralCodes/market        { seed, day, open: { id: ln(price) at 0:00 UTC of `day` }, before: the same a day earlier }
//   referralCodes/market_past   { day, past: { id: [price at the start of each day, up to `day`] } }
import { COMPANIES, INDEX, STEP, DAY } from '../../jobs/rules.js';

export const marketPath = 'referralCodes/market', pastPath = 'referralCodes/market_past';
const STEPS = DAY / STEP, DRIFT = 0.0015, ALL = 0.008, PAST = 366, WARM = 120;   // DRIFT: what everything grows a day. ALL: how far the whole market moves. WARM: days of history on the first day
const NEWS_CHANCE = 0.16, IDS = [...COMPANIES.map(c => c.id), INDEX.id];
const enc = new TextEncoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const two = v => Math.round(v * 100) / 100, dayNo = t => Math.floor(t / DAY);

const NEWS = {
  up: ['{c} sold more than anyone expected.', '{c} opens in ten new cities.', '{c} signs its biggest contract so far.', '{c} raises its forecast for the year.', '{c} wins an award for its newest product.', 'A large investor buys into {c}.', '{c} and a rival end their long dispute.'],
  down: ['{c} calls back a faulty product.', '{c} sold less than expected.', '{c} loses its largest customer.', 'The head of {c} steps down.', '{c} lowers its forecast for the year.', 'A strike stops work at {c}.', '{c} has to pay a fine.'],
};

function stream(b) {   // (sfc32, seeded with 16 bytes of an HMAC)
  const v = new DataView(b.buffer, b.byteOffset); let a = v.getUint32(0), c = v.getUint32(4), d = v.getUint32(8), e = v.getUint32(12);
  const next = () => { const t = (a + c | 0) + e | 0; e = e + 1 | 0; a = c ^ c >>> 9; c = d + (d << 3) | 0; d = d << 21 | d >>> 11; d = d + t | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 12; i++) next();
  return next;
}
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307179586 * r());

// One day: for each id how far ln(price) has moved since 0:00 after every step, and the news
const kept = new Map();   // (a server keeps the days it has worked out while it runs)
async function wayOf(seed, day) {
  const name = seed + day; if (kept.has(name)) return kept.get(name);
  const key = await crypto.subtle.importKey('raw', enc.encode(seed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const [whole, ...own] = await Promise.all(['all', ...COMPANIES.map(c => c.id)].map(async id => stream(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${day}:${id}`))))));
  const root = Math.sqrt(STEPS), drift = DRIFT / STEPS, move = {}, news = [], all = Array.from({ length: STEPS }, () => ALL / root * normal(whole));
  COMPANIES.forEach((c, i) => {
    const r = own[i], path = move[c.id] = new Float64Array(STEPS + 1), v = c.vol, fix = (v * v + ALL * ALL) / 2 / STEPS, hit = r() < NEWS_CHANCE ? 1 + Math.floor(r() * (STEPS - 1)) : 0, up = r() < 0.5, size = 0.03 + r() * 0.09, line = Math.floor(r() * 7);
    if (hit) news.push({ id: c.id, step: hit, up, text: NEWS[up ? 'up' : 'down'][line].replace('{c}', c.name) });
    for (let k = 1; k <= STEPS; k++) path[k] = path[k - 1] + drift - fix + all[k - 1] + v / root * normal(r) + (k === hit ? (up ? size : -size) - size * size / 2 : 0);
  });
  const x = move[INDEX.id] = new Float64Array(STEPS + 1);
  for (let k = 1; k <= STEPS; k++) { let s = 0; for (const c of COMPANIES) s += Math.expm1(move[c.id][k] - move[c.id][k - 1]); x[k] = x[k - 1] + Math.log1p(s / COMPANIES.length); }
  const w = { move, news }; if (kept.size > 12) kept.delete(kept.keys().next().value); kept.set(name, w); return w;
}

const good = d => !!d && typeof d.seed === 'string' && d.seed.length === 64 && Number.isInteger(d.day) && !!d.open && IDS.every(id => Number.isFinite(d.open[id]));
// The market as it is at `now`. env, deps: the admin function's. docs: [market] when it was read already
export async function marketAt(env, now, { fsGetMany, fsCommit, setDocWrite }, doc) {
  const today = dayNo(now);
  for (let i = 0; i < 5; i++) {
    if (doc === undefined || i) [doc] = await fsGetMany(env, [marketPath]);
    const d = doc && good(doc.data) ? doc.data : null; if (d && d.day >= today) return { seed: d.seed, day: d.day, open: d.open, before: d.before || d.open };
    // a new day (or the very first one): on from where the last one ended
    const [past] = await fsGetMany(env, [pastPath]), seed = d ? d.seed : hex(crypto.getRandomValues(new Uint8Array(32))), was = d && past && past.data.past && past.data.day === d.day ? past.data.past : {};
    let day = d ? d.day : today - WARM, open = d ? { ...d.open } : Object.fromEntries([...COMPANIES, INDEX].map(c => [c.id, Math.log(c.base)])), before = open; const line = Object.fromEntries(IDS.map(id => [id, Array.isArray(was[id]) ? [...was[id]] : [two(Math.exp(open[id]))]]));
    while (day < today) { const { move } = await wayOf(seed, day); before = open; open = Object.fromEntries(IDS.map(id => [id, open[id] + move[id][STEPS]])); day++; for (const id of IDS) line[id].push(two(Math.exp(open[id]))); }
    const s = { seed, day, open, before };
    const done = await fsCommit(env, [setDocWrite(env, marketPath, s, doc ? { updateTime: doc.updateTime } : { exists: false }), setDocWrite(env, pastPath, { day, past: Object.fromEntries(IDS.map(id => [id, line[id].slice(-PAST)])) }, past ? { updateTime: past.updateTime } : { exists: false })]);
    if (done) return s;
  }
  throw Object.assign(new Error('The market is busy. Try again.'), { status: 409 });
}

const stepOf = t => Math.floor((t % DAY) / STEP);
export async function priceOf(m, id, now) { const { move } = await wayOf(m.seed, m.day); return two(Math.exp(m.open[id] + move[id][stepOf(now)])); }
// Everything the list shows: the price, what it was 24 hours ago, a small line of these 24 hours, and the news
export async function boardOf(m, now) {
  const [a, b] = await Promise.all([wayOf(m.seed, m.day - 1), wayOf(m.seed, m.day)]), k = stepOf(now), at = (id, n) => (n < 0 ? Math.exp(m.before[id] + a.move[id][STEPS + n]) : Math.exp(m.open[id] + b.move[id][n]));   // (n: steps since 0:00, below 0 yesterday)
  const stocks = IDS.map(id => ({ id, price: two(at(id, k)), was: two(at(id, k - STEPS)), line: Array.from({ length: 25 }, (_, i) => two(at(id, k - Math.round((24 - i) * 12)))) }));
  const news = [...a.news.filter(n => n.step > k).map(n => ({ ...n, at: (m.day - 1) * DAY + n.step * STEP })), ...b.news.filter(n => n.step <= k).map(n => ({ ...n, at: m.day * DAY + n.step * STEP }))].sort((x, y) => y.at - x.at).map(({ id, up, text, at: t }) => ({ id, up, text, at: t }));
  return { stocks, news, next: (Math.floor(now / STEP) + 1) * STEP };
}
// A line for the big chart: [[time, price], ...]
export async function chartOf(env, m, id, span, now, { fsGetMany }) {
  const k = stepOf(now), last = [now, await priceOf(m, id, now)], out = [];
  if (span === 'day') { const [a, b] = await Promise.all([wayOf(m.seed, m.day - 1), wayOf(m.seed, m.day)]); for (let n = k - STEPS; n <= k; n += 2) out.push([m.day * DAY + n * STEP, two(n < 0 ? Math.exp(m.before[id] + a.move[id][STEPS + n]) : Math.exp(m.open[id] + b.move[id][n]))]); return [...out, last]; }
  const [past] = await fsGetMany(env, [pastPath]), line = past && past.data.past && Array.isArray(past.data.past[id]) ? past.data.past[id] : [], first = past ? past.data.day - line.length + 1 : 0;
  if (span === 'week') {
    for (let d = Math.max(first, m.day - 7); d <= m.day; d++) { const { move } = await wayOf(m.seed, d), o = Math.log(line[d - first]); if (!Number.isFinite(o)) continue; for (let n = 0; n < STEPS; n += 24) { const t = d * DAY + n * STEP; if (t > now) break; if (t >= now - 7 * DAY) out.push([t, two(Math.exp((d === m.day ? m.open[id] : o) + move[id][n]))]); } }
    return [...out, last];
  }
  line.slice(span === 'month' ? -31 : -366).forEach((v, i, l) => out.push([(past.data.day - l.length + 1 + i) * DAY, v])); return [...out, last];
}
