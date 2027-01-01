// Claude for SapphireAI (2027-01-01, the user: "Make the INFERAFT keys mean NOTHING. [...] Ill put the key as CLAUDE_1"). The key is
// a secret in Cloudflare and spends the $100 of API credit that comes with the Owner's plan every month. Who gets it, the same day:
// "Make a tab in people called Claude Models [...] they have access to the claude models instead of only the free NVIDIA ones."
//   the root Owner    no limit
//   Co-Owners         $5 a day each (A_DAY), unless they're switched off in the tab
//   people switched on there   the same $5 a day each ("once their daily 5 dollar usage runs out, they should get access to ALL the models
//                     a normal user gets"). It doesn't count against their daily tokens, and all together never pass the month's money.
//   everybody else    never
// Before every question the most it can cost is taken (hold), and when the answer is there what it really cost stays (settle).
// So many questions at once can't pass a limit. Without money the next model of the chain answers (admin/[[path]].js).
// Amounts are whole millionths of a dollar. A price per million tokens is the same number per token then.
// The names of these models stay on the server: only the Owner gets them.
const URL_ASK = 'https://api.anthropic.com/v1/messages', VERSION = '2026-10-21';
// in, out: what is sent and answered. read, write: the same words sent again within 5 minutes, and keeping them for that
export const HAIKU = { from: 'claude', model: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', price: { in: 0.1, out: 0.5, read: 0.01, write: 0.125 }, long: { in: 0.5, out: 2.5, read: 0.05, write: 0.625 } };   // (long: more than 100,000 tokens sent)
export const SONNET = { from: 'claude', model: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', price: { in: 2, out: 10, read: 0.1, write: 2.5 }, strong: true };
export const OPUS = { from: 'claude', model: 'claude-opus-5-6', name: 'Claude Opus 5.6', price: { in: 4, out: 20, read: 0.2, write: 5 }, strong: true };
export const FABLE = { from: 'claude', model: 'claude-fable-5-2', name: 'Claude Fable 5.2', price: { in: 8, out: 40, read: 0.2, write: 10 }, strong: true };   // (only when the Owner picks it: twice Opus' price)
// strong: it always thinks first, and needs room for that
export const MONTH = 100e6;
export const A_DAY = 5e6;
// Tokens an answer needs at least: with less left, another model answers
export const leastOf = m => (m.strong ? 900 : 250);
const DAY = 86400000, LONG_FROM = 100000;
const num = v => Math.max(0, Math.round(Number(v) || 0));

export function claudeGroup(keys, workspace) {
  return { provider: 'claude', kind: 'claude', url: URL_ASK, keys, models: [HAIKU.model], customModel: false,
    extraHeaders: workspace ? { 'anthropic-workspace-id': workspace } : null };
}
export const claudeHeaders = c => ({ 'Content-Type': 'application/json', 'anthropic-version': VERSION, 'x-api-key': c.key, ...(c.extraHeaders || {}) });

// ---------------- the money ----------------
export function costOf(m, t) {
  const p = m.long && (t.in || 0) + (t.read || 0) + (t.write || 0) > LONG_FROM ? m.long : m.price;
  return Math.ceil((t.in || 0) * p.in + (t.read || 0) * p.read + (t.write || 0) * p.write + (t.out || 0) * p.out);
}
// The month goes from one renewal to the next. renewDay 31 is the last day in shorter months. today: '2027-01-31'
export function monthOf(today, renewDay) {
  const [y, m, d] = today.split('-').map(Number), at = k => { const last = new Date(Date.UTC(y, m + k, 0)).getUTCDate(); return Date.UTC(y, m - 1 + k, Math.min(renewDay, last)); };
  const now = Date.UTC(y, m - 1, d), on = now >= at(0), from = at(on ? 0 : -1), until = at(on ? 1 : 0), text = ms => new Date(ms).toISOString().slice(0, 10);
  return { from: text(from), until: text(until), days: Math.round((until - now) / DAY) };
}
// The document as it counts today: { renewDay, month, spent, day, today, share (today's part of the money for what Frixion asks itself: the
// court, interviews), shared (what that has used of it), people: what each one has cost today }
export function moneyNow(d, today) {
  const v = d || {}, renewDay = Math.min(31, Math.max(1, num(v.renewDay) || 1)), m = monthOf(today, renewDay);
  const same = v.day === today, used = same ? num(v.today) : 0, spent = Math.max(used, v.month === m.from ? num(v.spent) : 0);
  return { renewDay, renewSet: num(v.renewDay) > 0, month: m.from, until: m.until, spent, day: today, today: used, share: Math.floor(Math.max(0, MONTH - (spent - used)) / m.days), shared: same ? num(v.shared) : 0, people: Object.assign(Object.create(null), same && v.people && typeof v.people === 'object' ? v.people : {}) };
}
const saved = m => ({ ...(m.renewSet ? { renewDay: m.renewDay } : {}), month: m.month, spent: m.spent, day: m.day, today: m.today, shared: m.shared, people: { ...m.people }, at: new Date() });
// who: { name, cap (a day, Infinity for the Owner), shared (true: Frixion itself, out of the day's share) }
const roomFor = (m, who) => (who.cap === Infinity && !who.shared ? Infinity : Math.min(MONTH - m.spent, who.shared ? m.share - m.shared : Infinity, who.cap - (who.name ? num(m.people[who.name]) : 0)));
// What one person has left today, in percent. 0: too little for another answer. null: no limit
const ENOUGH = 20000;
export const claudeLeft = (m, who) => {
  if (!who || !Number.isFinite(who.cap)) return null;
  return roomFor(m, who) < ENOUGH ? 0 : Math.max(1, Math.min(100, Math.floor((who.cap - num(m.people[who.name])) / who.cap * 100)));
};

// io: { read() -> { data, updateTime } or null, write(data, doc) -> done?, today() -> '2027-01-31' }. Both reach the database once.
export async function changeMoney(io, change, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const doc = await io.read(), m = moneyNow(doc && doc.data, io.today());
    const out = change(m);
    if (!out) return null;
    if (await io.write(saved(m), doc)) return { ...out, money: m };
  }
  return null;
}
// null: no money left for it, or the database didn't answer (then nothing is spent)
export async function holdMoney(io, model, inTokens, wantOut, who) {
  const p = model.long && inTokens > LONG_FROM ? model.long : model.price, sent = Math.ceil(inTokens * p.write);
  const got = await changeMoney(io, m => {
    const out = Math.min(wantOut, Math.floor((roomFor(m, who) - sent) / p.out));
    if (out < Math.min(wantOut, leastOf(model))) return null;
    const cost = Math.ceil(sent + out * p.out);
    m.today += cost; m.spent += cost;
    if (who.shared) m.shared += cost;
    if (who.name) m.people[who.name] = num(m.people[who.name]) + cost;
    return { cost, out };
  }).catch(() => null);
  return got && { model, inTokens, who, cost: got.cost, out: got.out, cut: got.out < wantOut, day: got.money.day, month: got.money.month };
}
export async function settleMoney(io, hold, cost) {
  const give = hold.cost - Math.max(0, Math.ceil(cost)), who = hold.who;
  const got = await changeMoney(io, m => {
    if (m.month === hold.month) m.spent = Math.max(0, m.spent - give);
    if (m.day === hold.day) {
      m.today = Math.max(0, m.today - give);
      if (who.shared) m.shared = Math.max(0, m.shared - give);
      if (who.name) m.people[who.name] = Math.max(0, num(m.people[who.name]) - give);
    }
    return {};
  }).catch(() => null);
  return got && who.name ? claudeLeft(got.money, who) : null;
}

// ---------------- a question ----------------
// How much it thinks first, and the room it gets for that. Haiku doesn't think on Low, and never for a quick model
const EFFORT = { low: 'low', medium: 'medium', high: 'high', extra: 'xhigh', max: 'max' };
const ROOM = { low: 2048, medium: 4096, high: 8192, extra: 10240, max: 14336 };
export function claudeThinking(model, effort, small, quick) {
  const e = small || !EFFORT[effort] ? 'low' : effort;
  if (!model.strong && (quick || e === 'low')) return { effort: e === 'low' || e === 'medium' ? e : 'high', off: true, room: 0 };
  return { effort: EFFORT[e], room: ROOM[e] };
}
// A token is about 3 bytes of text, rather more than fewer
const bytes = new TextEncoder();
export const tokensOf = (system, msgs) => Math.ceil((bytes.encode(system).length + msgs.reduce((s, m) => s + bytes.encode(String(m.text || '')).length + 12, 0)) / 3) + 20;
const TITLE = '\nStart your very first line with [[TITLE', MORE = '\nMore about it, from Frixion\'s own rules:';
// plain: without the extras, after a question it didn't accept
export function claudeBody(c, system, msgs, maxTokens, { stream = true, plain = false, who = '' } = {}) {
  const messages = [];
  for (const m of msgs) {
    const role = m.role === 'assistant' ? 'assistant' : 'user', text = String(m.text || '').trim(), last = messages[messages.length - 1];
    if (!text || (!last && role === 'assistant')) continue;   // (the first one has to be the person's, and none may be empty)
    if (last && last.role === role) last.content += '\n\n' + text; else messages.push({ role, content: text });
  }
  if (!messages.length || messages[messages.length - 1].role !== 'user') messages.push({ role: 'user', content: 'Go on.' });
  const body = { model: c.model, max_tokens: maxTokens, messages };
  if (stream) body.stream = true;
  if (who) body.metadata = { user_id: who };   // (whose question it is, without a name: what one person does wrong is then theirs and not all of Frixion's)
  if (plain) return { ...body, system };
  // What is the same in the next question costs a fraction then: the instructions (without what only this question has), and the talk
  const cuts = [TITLE, MORE].map(x => system.indexOf(x)).filter(i => i > 0), cut = cuts.length ? Math.min(...cuts) : -1, keep = { type: 'ephemeral' };
  body.system = [{ type: 'text', text: cut > 0 ? system.slice(0, cut) : system, cache_control: keep }, ...(cut > 0 ? [{ type: 'text', text: system.slice(cut + 1) }] : [])];
  if (messages.length > 1) body.cache_control = keep;
  body.output_config = { effort: c.effort || 'low' };
  if (c.off) body.thinking = { type: 'disabled' };
  return body;
}

// What went wrong: money, key, workspace, busy, model, request or server
export function claudeError(status, text) {
  let e = {};
  try { const j = JSON.parse(text); e = (j && j.error) || {}; } catch (_) {}
  const said = String(e.message || ''), type = String(e.type || ''), code = String((e.details && e.details.error_code) || '');
  if (status === 402 || type === 'billing_error' || /spend_limit/.test(code) || /usage limits?|credit balance|usage threshold|spend(ing)? limit/i.test(said)) return 'money';
  if (/anthropic-workspace-id|not scoped to a workspace/i.test(said)) return 'workspace';
  if (status === 401 || status === 403) return 'key';
  if (status === 429 || status === 529 || status === 503 || type === 'overloaded_error' || type === 'rate_limit_error') return 'busy';
  if (status === 404) return 'model';
  return status >= 400 && status < 500 ? 'request' : 'server';
}
export const CLAUDE_HINTS = {
  money: 'No credit left, or its spend limit is reached. Until then the NVIDIA models answer.',
  workspace: 'This key belongs to the whole organization. Make one with a workspace as its scope, or add the workspace\'s ID in Cloudflare as CLAUDE_WORKSPACE.',
  key: 'The key is wrong, expired or not allowed to use this model.',
};

// ---------------- the answer ----------------
// Its stream, turned into the form Sapphire's readers know (choices[0].delta.content, then usage). It comes back when the first
// words are there, so a model that is overloaded or refuses before that can still be replaced by another one.
//   touch() on every sign of life. { stream, failed: 'busy' | ..., cost() -> what it cost up to now }
export async function claudeAnswer(response, hold, { touch = () => {}, systemPart = 0, systemCounted = 0, raw = false } = {}) {
  const reader = response.body.getReader(), dec = new TextDecoder(), at = Date.now(), enc = new TextEncoder();
  const use = { in: 0, read: 0, write: 0, out: 0 }, st = { began: false, ended: false, refused: false, failed: '' };
  let buf = '', chars = 0;
  const count = u => {
    if (!u) return;
    if (Number.isFinite(u.input_tokens)) use.in = u.input_tokens;
    if (Number.isFinite(u.cache_read_input_tokens)) use.read = u.cache_read_input_tokens;
    if (Number.isFinite(u.cache_creation_input_tokens)) use.write = u.cache_creation_input_tokens;
    if (Number.isFinite(u.output_tokens)) use.out = Math.max(use.out, u.output_tokens);
  };
  const take = j => {   // the words in one event
    if (j.type === 'message_start') { st.began = true; count(j.message && j.message.usage); }
    else if (j.type === 'content_block_start' && j.content_block && j.content_block.type === 'text') return String(j.content_block.text || '');
    else if (j.type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta') return String(j.delta.text || '');
    else if (j.type === 'message_delta') { count(j.usage); st.ended = true; if (j.delta && j.delta.stop_reason === 'refusal') st.refused = true; }
    else if (j.type === 'error') st.failed = claudeError(0, JSON.stringify(j));
    return '';
  };
  const next = async () => {   // the next words, '' when none came with this piece, null at the end
    if (st.failed || st.refused) return null;
    const { value, done } = await reader.read();
    if (done) return null;
    touch();
    buf += dec.decode(value, { stream: true });
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || '';
    let text = '';
    for (const ln of lines) {
      if (!ln.startsWith('data:')) continue;
      let j = null;
      try { j = JSON.parse(ln.slice(5)); } catch (_) { continue; }
      if (j && typeof j === 'object') text += take(j);
    }
    chars += text.length;
    return text;
  };
  // (stopped halfway: nobody says what it wrote until then, so its speed says the most it can have been)
  const cost = () => costOf(hold.model, !st.began ? { write: hold.inTokens }
    : st.ended ? use : { ...use, out: Math.min(hold.out, Math.max(use.out, Math.ceil(chars / 3), Math.ceil((Date.now() - at) / 1000 * 150))) });
  hold.costNow = cost;   // (for a question that is stopped before its first word)
  let first = '';
  while (first === '') first = await next();
  if (st.failed && !first) { reader.cancel().catch(() => {}); return { failed: st.failed, cost }; }
  const line = o => enc.encode(`data: ${JSON.stringify(o)}\n\n`), words = content => line({ choices: [{ delta: { content } }] });
  const end = c => {
    // (the instructions don't count for the player: their share of what was sent, as far as the reader takes it off itself)
    const sent = use.in + use.read + use.write;
    c.enqueue(line(st.refused ? { refused: true, choices: [] } : { choices: [], usage: { total_tokens: Math.max(1, Math.round(raw ? sent + use.out : sent * (1 - systemPart) + systemCounted + use.out)) } }));
    c.close();
  };
  const stream = new ReadableStream({
    start(c) { if (first) c.enqueue(words(first)); else end(c); },
    async pull(c) {
      let t = '';
      while (t === '') t = await next();
      if (t) c.enqueue(words(t)); else end(c);
    },
    cancel(why) { return reader.cancel(why).catch(() => {}); },
  });
  return { stream, cost };
}
