// The page Jobs (request 158): Work (your badge, the time clock, shifts), Find a Job (jobs, interviews, offers), Education,
// Stocks, Long-Term and Business. script.js loads it the first time it's opened and calls open(el); leave() when another page
// comes. What anything costs, pays or answers is the server's word (functions/_lib/frixion-jobs.js); the numbers both use are in
// rules.js, the drawings in art.js. script.js's and bank.js's functions are reached by name.
import * as R from './rules.js';
import * as A from './art.js';
const { COMPANIES, INDEX, COURSES, JOBS, FIELDS, PLANS, BUSINESSES, DAY } = R, STOCKS = [INDEX, ...COMPANIES];
const byId = (l, id) => l.find(x => x.id === id) || null, co = job => byId(COMPANIES, job.co), fmt = n => Math.floor(Number(n) || 0).toLocaleString('en-US'), price = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), few = (n, one, many = one + 's') => `${fmt(n)} ${n === 1 ? one : many}`;
const orb = (s = 14) => `<span class="jb-orb">${orbIconSVG(s)}</span>`, orbs = (n, s) => `<span class="jb-orbs">${orb(s)}<b>${fmt(n)}</b></span>`, pct = v => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const ico = (d, s = 16) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`, CHECK = 'M5 12.500l4.500 4.500L19 7.500', CROSS = 'M6 6l12 12M18 6L6 18', LOCK = 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3';
const TABS = [['work', 'Work'], ['find', 'Find a Job'], ['school', 'Education'], ['stocks', 'Stocks'], ['plans', 'Long-Term'], ['biz', 'Business']];
const DOES = { order: 'orders to put on the tray', change: 'customers to give change to', sort: 'parcels to send to the right dock', route: 'shortest routes to find', ledger: 'pages to check for a wrong sum', proof: 'sentences with one wrong word', badge: 'people whose badge you check', code: 'small programs to read' };
const FOOD = ['Burger', 'Fries', 'Soda', 'Pancakes', 'Coffee', 'Pie', 'Soup', 'Salad'], COINS = [1, 5, 10, 20, 50, 100];

let S = null, css = null, tick = 0;
const loadCss = () => css || (css = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'jobs/jobs.css'; l.onload = ok; l.onerror = () => { css = null; l.remove(); ok(); }; document.head.appendChild(l); }));
const now = () => Date.now() + S.off, shown = () => !!S && S.el.isConnected && !S.el.closest('.hidden'), still = () => document.documentElement.hasAttribute('data-epilepsy') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const span = ms => { const m = Math.max(0, Math.ceil(ms / 60000)); return ms < 60000 ? `${Math.max(1, Math.ceil(ms / 1000))} s` : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.ceil(m / 1440)} days`; };
const until = (t, before = '', after = '') => `<span data-until="${t}">${before}${span(t - now())}${after}</span>`, day = t => new Date(t).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }), clock = t => (typeof timeStr === 'function' ? timeStr(t) : new Date(t).toLocaleTimeString());
const btn = (a, text, v = '', kind = 'primary', more = '') => `<button type="button" class="jb-btn is-${kind}" data-a="${a}" data-v="${esc(String(v))}" ${more}>${text}</button>`;
const words = text => (S.view && S.view.said === text ? esc(text) : text.split(' ').map((w, i) => `<span class="jb-word" style="animation-delay:${i * 55}ms">${esc(w)}</span>`).join(' '));
const payNow = (job, extra = 0) => Math.round(job.pay * (100 + extra) / 100);

export async function open(el) {
  if (!S || S.uid !== myUid) { stopTimers(); S = { uid: myUid, el, tab: 'work', me: null, board: null, off: 0, form: {}, pick: 'f500', span: 'day', charts: {}, side: 'buy', view: null, slip: null, task: null, marks: [], passed: new Set() }; el.innerHTML = '<div class="mp-body"><div class="empty">Loading...</div></div>'; }
  S.el = el; el.onclick = click; el.oninput = typed; el.onpointermove = hover; el.onpointerleave = () => hover(null); startTimers();
  const at = S; await loadCss(); if (S.me) draw();
  try { await act('state'); if (S === at) draw(); } catch (e) { if (S === at && !S.me) el.innerHTML = `<div class="mp-body"><div class="empty">${esc(e.message)}<br><br>${btn('again', 'Try Again', '', 'plain')}</div></div>`; }
}
export function leave() { stopTimers(); shows(); }
// your activity status (script.js): the job, while a shift runs
function shows(job) { if (typeof setPagePlay === 'function') setPagePlay('job', job ? job.title : '', job ? co(job).name : '', 'working'); }
function startTimers() { stopTimers(); tick = setInterval(beat, 1000); document.addEventListener('keydown', key); }
function stopTimers() { clearInterval(tick); tick = 0; document.removeEventListener('keydown', key); }

// ---------------- the server ----------------
async function act(action, body = {}) { const at = S, r = await orbsCall('jobs', { action, ...body }); if (S === at) take(r); return r; }
function take(r) {
  if (r.now) S.off = r.now - Date.now(); if (r.resets) S.resets = r.resets; if (r.board) { S.board = r.board; S.charts = {}; } if (r.me) S.me = r.me;
  if (r.over) { S.slip = r.over; S.task = null; S.marks = []; } if (r.task) { S.task = r.task; S.in = null; S.slip = null; } if (S.me && !S.me.shift) S.task = null;
}
// Runs something that asks the server: one at a time, and a mistake is shown
async function run(f) { if (S.busy) return; const at = S; S.busy = true; S.el.classList.add('is-busy'); try { await f(); } catch (e) { if (!e.cancelled) toast(e.message || 'Something went wrong.', 'error'); if (e.status === 409 && S === at) { try { await act('state'); } catch (x) { /* the next one tells */ } } } finally { if (S === at) { S.busy = false; S.el.classList.remove('is-busy'); if (shown()) draw(); } } }
const buy = (label, amount, action, body) => bankWithPayment(label, amount, pay => act(action, { ...body, ...pay }));

function beat() {
  if (!shown() || !S.me) return; const t = now();
  let done = false; S.el.querySelectorAll('[data-until]').forEach(e => { const at = Number(e.dataset.until), ms = at - t; if (ms <= 0) { if (!S.passed.has(at)) { S.passed.add(at); done = true; } } else e.firstChild.nodeValue = e.firstChild.nodeValue.replace(/(\d+ (days|h|min|s))( \d+ min)?/, span(ms)); });
  S.el.querySelectorAll('[data-till]').forEach(e => { const b = byId(BUSINESSES, e.dataset.till), x = S.me.biz[b.id]; if (x) e.textContent = fmt(R.tillOf(b, x, t)); });
  const sh = S.me.shift; if (sh && S.tab === 'work') { const ms = sh.until - t, e = S.el.querySelector('.jb-time'); if (e) { e.textContent = `${Math.max(0, Math.floor(ms / 60000))}:${String(Math.max(0, Math.floor(ms / 1000) % 60)).padStart(2, '0')}`; e.classList.toggle('is-low', ms < 30000); e.parentElement.querySelector('.jb-bar i').style.transform = `scaleX(${Math.max(0, Math.min(1, ms / R.SHIFT_MS))})`; } if (ms <= 0 && !S.sending) endShift(); }
  if (S.tab === 'stocks' && S.board && t > S.board.next + 1500 && !S.busy && document.visibilityState === 'visible') { S.board.next = t + 60000; act('prices').then(() => { if (shown()) draw(); }).catch(() => {}); }
  if (S.resets && t > S.resets + 1000 && !S.passed.has(S.resets)) { S.passed.add(S.resets); done = true; }   // (a new day: new shifts, interviews and decisions)
  if (done && !S.busy && !sh) act('state').then(() => { if (shown()) draw(); }).catch(() => {});
}

// ---------------- drawing the page ----------------
function draw() {
  if (!S || !S.me) return; const a = document.activeElement, k = a && S.el.contains(a) && a.dataset.k, sel = k && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, body = S.el.querySelector('.jb-scroll'), top = body ? body.scrollTop : 0, same = S.was === S.tab + (S.view ? S.view.type : '') + !!S.me.shift + !!S.slip; S.was = S.tab + (S.view ? S.view.type : '') + !!S.me.shift + !!S.slip;
  const working = S.tab === 'work' && S.me.shift && S.task, me = S.me; shows(working && !S.slip && shown() ? byId(JOBS, S.me.shift.job) : null);
  S.el.innerHTML = `<div class="jb-scroll${same ? '' : ' is-new'}"><div class="jb-page">${working ? '' : `<div class="bank-tabs jb-tabs" role="tablist">${TABS.map(([id, name]) => `<button type="button" role="tab" aria-selected="${S.tab === id}" class="bank-tab${S.tab === id ? ' on' : ''}" data-a="tab" data-v="${id}">${name}${id === 'work' && me.shift ? '<i class="jb-dot"></i>' : ''}</button>`).join('')}</div>`}<div class="jb-body">${VIEWS[S.tab]()}</div></div></div>`;
  const l = S.el.querySelector('.jb-tabs'), on = l && l.querySelector('.on'); if (on && l.scrollWidth > l.clientWidth) l.scrollLeft = on.offsetLeft - l.offsetLeft - (l.clientWidth - on.offsetWidth) / 2;
  const n = S.el.querySelector('.jb-scroll'); if (same) n.scrollTop = top; if (S.tab === 'stocks') drawChart();
  if (k) { const e = S.el.querySelector(`[data-k="${k}"]`); if (e) { e.focus({ preventScroll: true }); if (sel) try { e.setSelectionRange(...sel); } catch (x) { /* numbers have none */ } } }
}
const VIEWS = { work: () => (S.slip ? slipView() : S.me.shift && S.task ? shiftView() : S.me.job ? workView() : benchView()), find: () => (S.view && S.view.type === 'talk' ? talkView() : findView()), school: () => (S.view && S.view.type === 'lesson' ? lessonView() : schoolView()), stocks: () => stocksView(), plans: () => plansView(), biz: () => bizView() };

// ---- Work ----
const offerBox = () => { const o = S.me.offer; if (!o) return ''; const j = byId(JOBS, o.job), c = co(j), signing = S.signing === o.job; return `<div class="jb-letter"><div class="jb-letter-top">${A.sign(c, 38)}<b>${c.name}</b></div><p>${esc(displayNameOf(myProfile))}, we would like to have you as <b>${j.title}</b>.</p><p>Pay for a shift: ${orbs(payNow(j, o.pay))}</p>${S.me.job ? `<p>With your signature you leave your job as ${byId(JOBS, S.me.job.id).title}.</p>` : ''}<div class="jb-sigs"><div class="jb-sig"><i>${c.boss}</i><span>${c.name}</span></div><div class="jb-sig">${signing ? `<i class="is-mine">${esc(displayNameOf(myProfile))}</i>` : '<i>&nbsp;</i>'}<span>Your signature</span></div></div><div class="jb-row">${btn('sign', 'Sign', '', 'primary', signing ? 'disabled' : '')}${btn('decline', 'Decline', '', 'plain', signing ? 'disabled' : '')}<span class="jb-dim">${until(o.until, 'Ends in ')}</span></div></div>`; };
const slips = () => (S.me.slips.length ? `<section class="jb-box"><h3>Pay Slips</h3><div class="jb-list">${[...S.me.slips].reverse().map(x => { const j = byId(JOBS, x.job); return j ? `<div class="jb-line">${A.sign(co(j), 28)}<div class="jb-grow"><b>${j.title}</b><span>${day(x.at)}, ${clock(x.at)}</span></div><span class="jb-dim">${x.ok} of ${x.of}</span>${x.pay ? orbs(x.pay) : `<span class="jb-bad">${x.fired ? 'Fired' : 'Warning'}</span>`}</div>` : ''; }).join('')}</div></section>` : '');
const benchView = () => `${offerBox()}<section class="jb-hero"><div class="jb-pic" data-a="pigeon">${A.bench().replace("<svg ", '<svg preserveAspectRatio="xMidYMax slice" ')}</div><div class="jb-hero-txt"><h2>Unemployed</h2>${S.me.offer ? '' : btn('tab', 'Find a Job', 'find')}</div></section>${slips()}`;
function workView() {
  const me = S.me, j = byId(JOBS, me.job.id), c = co(j), left = me.left.shifts, raise = R.raiseOf(me.job.n), next = raise < 30 ? 5 - me.job.n % 5 : 0;
  return `${offerBox()}<div class="jb-work"><div class="jb-idwrap" style="--t:${c.tint}"><div class="jb-lanyard"></div><div class="jb-id"><div class="jb-id-top">${A.sign(c, 30)}<b>${c.name}</b></div><div class="jb-id-face">${avatarHTML(92, myProfile.avatarColor, initials(myProfile.username), null, myProfile.avatarUrl)}</div><strong>${esc(displayNameOf(myProfile))}</strong><span>${j.title}</span><div class="jb-barcode"></div></div></div>
  <section class="jb-box jb-shiftbox"><div class="jb-clockrow">${A.timeclock(now())}<div class="jb-grow"><h2>${j.title}</h2><p>${few(R.TASKS_IN[j.tasks[0]], '', '').trim()} ${j.tasks.map(t => DOES[t]).join(' and ')}, in 4 minutes</p><div class="jb-punch" aria-label="${left} of ${R.SHIFTS_A_DAY} shifts left today">${Array.from({ length: R.SHIFTS_A_DAY }, (_, i) => `<i class="${i < R.SHIFTS_A_DAY - left ? 'is-used' : ''}"></i>`).join('')}<span>${left ? `${few(left, 'shift')} left today` : until(S.resets, 'New shifts in ')}</span></div>${btn('clock', 'Start Shift', '', 'primary', left ? '' : 'disabled')}</div></div>
  <dl class="jb-facts"><div><dt>Pay for a shift</dt><dd>${orbs(me.pay)}</dd></div><div><dt>Raise</dt><dd>${raise}%${next ? `<small>next in ${few(next, 'good shift')}</small>` : '<small>highest</small>'}</dd></div><div><dt>Warnings</dt><dd class="jb-warns">${[0, 1, 2].map(i => `<i class="${i < me.job.warn ? 'is-on' : ''}"></i>`).join('')}<small>${me.job.warn} of ${R.WARNINGS}</small></dd></div><div><dt>Earned in all</dt><dd>${orbs(me.earned)}</dd></div></dl><div class="jb-row jb-end">${btn('quit', 'Quit Job', '', 'plain')}</div></section></div>${slips()}`;
}
function slipView() {
  const s = S.slip, j = byId(JOBS, s.job), c = co(j), left = S.me.left.shifts, again = S.me.job && left > 0;
  return `<div class="jb-printer"><div class="jb-slot"></div><div class="jb-paper"><div class="jb-paper-in"><div class="jb-letter-top">${A.sign(c, 34)}<b>${c.name}</b></div><div class="jb-prow"><span>${j.title}</span><span>${day(now())}</span></div><hr><div class="jb-prow"><span>Right</span><b>${s.ok} of ${s.of}</b></div>${s.good ? `<div class="jb-prow"><span>Pay</span><b>${fmt(s.pay)}</b></div>${s.bank ? `<div class="jb-prow"><span>Late loan, to the Bank</span><b>-${fmt(s.bank)}</b></div>` : ''}<hr><div class="jb-prow is-sum"><span>You get</span>${orbs(s.pay - (s.bank || 0), 18)}</div>` : `<hr><div class="jb-stamp">${s.fired ? 'Fired' : 'Warning'}</div><p>${s.fired ? 'That was the third warning.' : `Less than ${Math.round(R.PASS * 100)}% were right. No pay for this shift.`}</p>`}</div></div></div><div class="jb-row jb-mid">${again ? btn('clock', 'Start Another Shift') : ''}${btn('slipok', s.fired ? 'OK' : 'Back', '', again ? 'plain' : 'primary')}</div>`;
}

// ---- a shift ----
function shiftView() {
  const sh = S.me.shift, j = byId(JOBS, sh.job), ms = sh.until - now(), T = TASK[S.task.kind];
  return `<div class="jb-shift"><div class="jb-shifttop">${A.sign(co(j), 34)}<b>${j.title}</b><div class="jb-marks" aria-label="Task ${sh.n + 1} of ${sh.total}">${Array.from({ length: sh.total }, (_, i) => `<i class="${i < sh.n ? (S.marks[i] === undefined ? 'is-done' : S.marks[i] ? 'is-right' : 'is-wrong') : i === sh.n ? 'is-now' : ''}"></i>`).join('')}</div><div class="jb-timer"><span class="jb-bar"><i style="transform:scaleX(${Math.max(0, ms / R.SHIFT_MS)})"></i></span><span class="jb-time">${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, '0')}</span></div>${btn('stop', 'End Shift', '', 'plain')}</div><div class="jb-task is-${S.task.kind}${S.sending ? ' is-sending' : ''}" data-n="${sh.n}">${T.html(S.task.q, S.in || (S.in = T.start ? T.start(S.task.q) : {}))}<div class="jb-verdict"></div></div></div>`;
}
const redraw = () => { const e = S.el.querySelector('.jb-task'); if (e && S.task) { e.innerHTML = TASK[S.task.kind].html(S.task.q, S.in) + '<div class="jb-verdict"></div>'; e.classList.add('is-kept'); } };
const keyTip = n => `<kbd>${n}</kbd>`;
const TASK = {
  order: {
    start: () => ({ n: FOOD.map(() => 0) }),
    html: (q, s) => `<div class="jb-ticket"><b>Table ${q.table}</b>${q.lines.map(([i, n]) => `<div><span>${n}</span>${FOOD[i]}</div>`).join('')}${q.notes.map(t => `<em>${esc(t)}</em>`).join('')}</div><div class="jb-counter"><div class="jb-tray">${s.n.some(Boolean) ? s.n.map((n, i) => (n ? `<button type="button" class="jb-plate" data-a="less" data-v="${i}" aria-label="Take ${FOOD[i]} off the tray">${A.food(i)}<b>${n}</b></button>` : '')).join('') : ''}</div><div class="jb-foods">${FOOD.map((f, i) => `<button type="button" data-a="more" data-v="${i}">${A.food(i)}<span>${f}</span>${keyTip(i + 1)}</button>`).join('')}</div><div class="jb-row jb-mid">${btn('serve', 'Serve')}${btn('clear', 'Clear', '', 'plain')}</div></div>`,
    more: (s, v) => { if (s.n[v] < 9) s.n[v]++; }, less: (s, v) => { if (s.n[v]) s.n[v]--; }, clear: s => { s.n = FOOD.map(() => 0); }, answer: s => s.n, keys: (k, s) => (/^[1-8]$/.test(k) ? TASK.order.more(s, k - 1) : k === 'Enter' ? 'send' : null),
  },
  change: {
    start: () => ({ c: [] }),
    html: (q, s) => `<div class="jb-receipt"><b>Corner Market</b>${q.lines.map(([g, p]) => `<div><span>${g}</span><span>${p}</span></div>`).join('')}${q.off ? `<div class="is-off"><span>Discount</span><span>${q.off}%</span></div>` : ''}${q.sum !== null ? `<div class="is-sum"><span>Total</span><span>${q.sum}</span></div>` : ''}<div class="is-paid"><span>Paid</span><span>${q.paid}</span></div></div><div class="jb-counter"><div class="jb-paid">${bills(q.paid).map(n => A.money(n)).join('')}</div><div class="jb-tray is-money">${s.c.map((n, i) => `<button type="button" class="jb-cash" data-a="less" data-v="${i}" aria-label="Take back ${n}">${A.money(n)}</button>`).join('')}<span class="jb-given">${s.c.reduce((a, b) => a + b, 0)}</span></div><div class="jb-till">${COINS.map((n, i) => `<button type="button" data-a="more" data-v="${i}" aria-label="${n}">${A.money(n)}${keyTip(i + 1)}</button>`).join('')}</div><div class="jb-row jb-mid">${btn('serve', 'Give Change')}${btn('clear', 'Clear', '', 'plain')}</div></div>`,
    more: (s, v) => { if (s.c.length < 24) { s.c.push(COINS[v]); s.c.sort((a, b) => b - a); } }, less: (s, v) => { s.c.splice(v, 1); }, clear: s => { s.c = []; }, answer: s => s.c.reduce((a, b) => a + b, 0), keys: (k, s) => (/^[1-6]$/.test(k) ? TASK.change.more(s, k - 1) : k === 'Backspace' ? (s.c.pop(), 1) : k === 'Enter' ? 'send' : null),
  },
  sort: {
    html: q => `<div class="jb-belt"><div class="jb-belt-run">${A.parcel(q)}</div><div class="jb-rollers"></div></div><div class="jb-docks">${q.docks.map(([a, b], i) => `<button type="button" data-a="pick" data-v="${i}"><i></i><b>${a} to ${b}</b>${keyTip(i + 1)}</button>`).join('')}<button type="button" class="is-fragile" data-a="pick" data-v="4"><i></i><b>${A.fragile()}Fragile</b>${keyTip(5)}</button></div>`,
    keys: k => (/^[1-5]$/.test(k) ? { v: k - 1 } : null),
  },
  route: {
    start: () => ({ p: [] }),
    html: (q, s) => `<div class="jb-map">${mapArt(q, s.p)}</div><div class="jb-row jb-mid">${btn('serve', 'Drive', '', 'primary', s.p.length === q.towns.length ? '' : 'disabled')}${btn('clear', 'Clear', '', 'plain')}</div>`,
    town: (s, v) => { const [r, i] = v.split('.').map(Number); if (r <= s.p.length) s.p = [...s.p.slice(0, r), i]; }, clear: s => { s.p = []; }, answer: s => s.p, keys: k => (k === 'Enter' ? 'send' : null),
  },
  ledger: {
    html: q => `<div class="jb-ledger"><table><tbody>${q.rows.map(([w, n, e, sum], i) => `<tr><td><button type="button" data-a="pick" data-v="${i}"><span>${w}</span><span class="jb-calc">${n} × ${e}</span><span class="jb-calc is-r">${fmt(sum)}</span></button></td></tr>`).join('')}</tbody></table></div><p class="jb-ask">Tap the line with the wrong sum.</p>${q.clean ? `<div class="jb-row jb-mid">${btn('pick', 'All Correct', q.rows.length, 'plain')}</div>` : ''}`,
    keys: (k, s, q) => (/^[1-9]$/.test(k) && k <= q.rows.length ? { v: k - 1 } : null),
  },
  proof: { html: q => `<div class="jb-news"><p>${q.words.map((w, i) => `<button type="button" data-a="pick" data-v="${i}">${esc(w)}</button>`).join(' ')}.</p></div><p class="jb-ask">Tap the wrong word.</p>` },
  badge: {
    html: q => `<div class="jb-gate"><div class="jb-pass"><div class="jb-pass-top">Visitor Badge</div><div class="jb-pass-in">${A.face(q.face)}<div><b>${esc(q.card.name)}</b><span>No. ${q.card.no}</span>${q.door ? `<span>${q.card.part}</span>` : ''}${q.card.until !== null ? `<span>Valid until day ${q.card.until}</span>` : ''}</div></div></div><div class="jb-board"><div class="jb-clip"></div><div class="jb-board-in">${q.door ? `<div class="jb-door"><span>Door</span><b>${q.door}</b></div>` : ''}${q.today !== null ? `<div class="jb-door"><span>Today</span><b>Day ${q.today}</b></div>` : ''}<table><tbody>${q.list.map(p => `<tr><td>${esc(p.name)}</td><td>${p.no}</td></tr>`).join('')}</tbody></table></div></div></div><div class="jb-row jb-mid jb-two">${btn('pick', 'Let In' + keyTip(1), 1)}${btn('pick', 'Turn Away' + keyTip(2), 0, 'danger')}</div>`,
    keys: k => (k === '1' ? { v: 1 } : k === '2' ? { v: 0 } : null),
  },
  code: { html: q => `<div class="jb-term"><div class="jb-term-top"><i></i><i></i><i></i></div><pre>${q.lines.map((l, i) => `<span><u>${i + 1}</u>${ink(l)}</span>`).join('')}</pre></div><p class="jb-ask">What does it print?</p><div class="jb-picks">${q.picks.map((p, i) => btn('pick', p + keyTip(i + 1), i, 'plain')).join('')}</div>`, keys: k => (/^[1-4]$/.test(k) ? { v: k - 1 } : null) },
};
const bills = n => { const out = []; for (const b of [1000, 500, 200, 100, 50, 20, 10, 5, 1]) while (n >= b && out.length < 12) { out.push(b); n -= b; } return out; };
const ink = l => esc(l).replace(/\b(let|const|for|if|else|while|function|return|of)\b/g, '<em>$1</em>').replace(/(^|[^\w#&;])(\d+)\b/g, '$1<strong>$2</strong>');
// The map: rows of towns, roads with their length, and the way you picked. Laid out for the width there is
function mapArt(q, p) {
  const phone = S.el.clientWidth < 620, W = phone ? 350 : 760, H = 330, cols = [1, ...q.towns.map(t => t.length), 1], x = c => (phone ? 24 : 46) + c * (W - (phone ? 48 : 92)) / (cols.length - 1), y = (c, i) => (cols[c] === 1 ? H / 2 : 46 + i * 112), way = [0, ...p, ...(p.length === q.towns.length ? [0] : [])], r = phone ? 12 : 16; let roads = '', plates = '', towns = '';
  q.roads.forEach((step, c) => step.forEach((to, i) => to.forEach((d, j) => { const on = way[c] === i && way[c + 1] === j && c + 1 < way.length, x1 = x(c), y1 = y(c, i), x2 = x(c + 1), y2 = y(c + 1, j), k = cols[c] === 1 ? .55 : cols[c + 1] === 1 ? .34 : .25; roads += `<path class="${on ? 'is-on' : ''}" d="M${x1} ${y1}L${x2} ${y2}"/>`; plates += `<g class="${on ? 'is-on' : ''}" transform="translate(${(x1 + (x2 - x1) * k).toFixed(1)} ${(y1 + (y2 - y1) * k).toFixed(1)})"><rect x="-12" y="-9" width="24" height="18" rx="4"/><text y="4.500">${d}</text></g>`; })));
  q.towns.forEach((t, c) => t.forEach((name, i) => { const on = p[c] === i, can = c <= p.length; towns += `<g class="jb-town${on ? ' is-on' : ''}${can ? '' : ' is-far'}" ${can ? `role="button" tabindex="0" data-a="town" data-v="${c}.${i}"` : ''} transform="translate(${x(c + 1).toFixed(1)} ${y(c + 1, i)})"><circle r="${r + 13}" fill="transparent"/><circle r="${r}"/><path d="M-6 5v-7l6-5 6 5v7z"/><text ${phone && cols[c + 1] === 3 && cols[c + 2] === 3 ? 'x="8" style="text-anchor:end"' : ''} y="${r + 14}">${name}</text></g>`; }));
  const end = (c, d, name) => `<g class="jb-end-town" transform="translate(${x(c)} ${H / 2})"><rect x="${-r - 2}" y="${-r - 2}" width="${2 * r + 4}" height="${2 * r + 4}" rx="5"/><path d="${d}"/><text y="${r + 17}">${name}</text></g>`;
  return `<svg viewBox="0 0 ${W} ${H}"><g class="jb-roads">${roads}</g><g class="jb-plates">${plates}</g>${towns}${end(0, 'M-9-3h11v8H-9zM2-1h4l3 3v3H2z', 'Depot')}${end(cols.length - 1, 'M-7 7V-2L0-8l7 6v9H2V2h-4v5z', 'Home')}</svg>`;
}
async function send(v) {
  if (S.sending || !S.task || !S.me.shift) return; const at = S, sh = S.me.shift, n = sh.n; S.sending = true; const e = S.el.querySelector('.jb-task'); if (e) e.classList.add('is-sending');
  try {
    let r = null; for (let i = 0; !r; i++) try { r = await orbsCall('jobs', { action: 'answer', shift: sh.id, i: n, v }); } catch (x) { if (x.status !== 429 || i > 4) throw x; await new Promise(ok => setTimeout(ok, 350)); }
    if (S !== at) return; if (r.right !== undefined) S.marks[n] = r.right; if (e && e.isConnected && r.right !== undefined) { e.classList.add(r.right ? 'was-right' : 'was-wrong'); e.querySelector('.jb-verdict').innerHTML = ico(r.right ? CHECK : CROSS, 72); await new Promise(ok => setTimeout(ok, 430)); }
    take(r); if (r.done) finish(r.done);
  } catch (x) { toast(x.message, 'error'); if (x.status === 409) await act('state').catch(() => {}); } finally { if (S === at) { S.sending = false; if (shown()) draw(); } }
}
function finish(done) { S.slip = done; S.task = null; S.marks = []; if (done.fired) eggFind('youarefired'); }
async function endShift() { if (S.sending || S.busy) return; await run(async () => { const sh = S.me.shift; if (!sh) return; const r = await act('stop', { shift: sh.id }); if (r.done) finish(r.done); }); }

// ---- Find a Job ----
function findView() {
  const me = S.me, t = now(), known = { exp: me.exp, courses: Object.fromEntries(Object.entries(me.courses).map(([k, x]) => [k, x.n])) };
  return `${offerBox()}<div class="jb-head"><span class="jb-dim">${few(me.left.talks, 'interview')} left today</span></div><div class="jb-fields">${Object.entries(FIELDS).map(([f, name]) => { const l = JOBS.filter(j => j.field === f), c = co(l[0]); return `<section class="jb-box jb-field"><div class="jb-fieldtop">${A.sign(c, 40)}<div><h3>${name}</h3><span>${few(me.exp[f] || 0, 'good shift')}</span></div></div>${l.map(j => {
    const miss = R.missingFor(j, known), mine = me.job && me.job.id === j.id, no = me.no[j.id] > t, talk = me.talk && me.talk.job === j.id && t - me.talk.at < DAY, offer = me.offer && me.offer.job === j.id;
    return `<div class="jb-job${mine ? ' is-mine' : ''}${miss.length && !mine ? ' is-locked' : ''}"><i class="jb-rung"></i><div class="jb-grow"><b>${j.title}</b><span>${co(j).name}</span>${miss.length && !mine ? `<ul>${miss.map(m => `<li>${m}</li>`).join('')}</ul>` : ''}</div>${orbs(j.pay)}<div class="jb-do">${mine ? '<em>Your job</em>' : offer ? '<em>Offer</em>' : talk ? btn('talk', 'Continue', j.id, 'plain') : miss.length ? ico(LOCK, 18) : no ? `<em>${until(me.no[j.id], 'Again in ')}</em>` : btn('apply', 'Apply', j.id, 'primary', me.left.talks ? '' : 'disabled')}</div></div>`; }).join('')}</section>`; }).join('')}</div>`;
}
function talkView() {
  const v = S.view, j = byId(JOBS, v.job), c = co(j), q = v.q && v.q[v.i], text = v.speech || q, wait = !text;
  const html = `<div class="jb-talk"><div class="jb-deskwrap">${A.desk(c, !!text && v.said !== text)}<div class="jb-bubble${wait ? ' is-wait' : ''}">${wait ? '<i></i><i></i><i></i>' : words(text)}</div><div class="jb-plaque"><b>${c.boss}</b><span>${c.name}</span></div></div>${wait ? '' : v.speech ? `<div class="jb-row jb-mid">${btn('talkend', v.hired ? 'See the Offer' : 'Back')}</div>` : `<div class="jb-answer"><textarea data-k="answer" maxlength="${R.ANSWER_MOST}" rows="3" placeholder="Your answer">${esc(v.a[v.i] || '')}</textarea><div class="jb-row"><span class="jb-dim">Question ${v.i + 1} of 3</span><span class="jb-grow"></span>${v.i ? btn('talkback', 'Back', '', 'plain') : ''}${btn('talknext', v.i < 2 ? 'Next' : 'Finish Interview')}</div></div>`}</div>`;
  if (text) v.said = text; return html;
}

// ---- Education ----
const degree = k => `<div class="jb-degree"><div class="jb-degree-in"><b>${k.name}</b><i>${esc(displayNameOf(myProfile))}</i><span>${k.lessons.join(', ')}</span></div>${A.seal()}</div>`;
function schoolView() {
  const me = S.me, t = now(), done = COURSES.filter(k => me.courses[k.id] && me.courses[k.id].n >= k.lessons.length);
  return `${done.length ? `<div class="jb-degrees">${done.map(degree).join('')}</div>` : ''}<div class="jb-courses">${COURSES.filter(k => !done.includes(k)).map(k => {
    const x = me.courses[k.id], need = k.needs && !done.some(d => d.id === k.needs) ? byId(COURSES, k.needs) : null, n = x ? x.n : 0, opens = JOBS.filter(j => j.needs.course === k.id).map(j => j.title);
    return `<section class="jb-box jb-course"><h3>${k.name}</h3><ol>${k.lessons.map((l, i) => `<li class="${i < n ? 'is-done' : x && i === n ? 'is-now' : ''}"><i>${i < n ? ico(CHECK, 13) : i + 1}</i>${l}</li>`).join('')}</ol><p class="jb-dim">For ${opens.slice(0, 3).join(', ')}${opens.length > 3 ? ` and ${opens.length - 3} more` : ''}</p><div class="jb-row">${x ? (t < x.at ? `<em class="jb-wait">${until(x.at, 'Next lesson in ')}</em>` : btn('lesson', `Start Lesson ${n + 1}`, k.id)) : need ? `<em class="jb-wait">Needs the ${need.name}</em>` : btn('enroll', k.price ? `Enroll ${orb(14)} ${fmt(k.price)}` : 'Enroll for Free', k.id)}</div></section>`; }).join('')}</div>`;
}
function lessonView() {
  const v = S.view, l = v.l, k = byId(COURSES, l.course), m = v.mark;
  if (m) return `<div class="jb-sheet"><h2>${l.name}</h2>${m.finished ? degree(k) : `<div class="jb-grade ${m.pass ? 'is-pass' : ''}"><b>${m.got}/4</b><svg viewBox="0 0 120 80" aria-hidden="true"><path d="M60 8c-34-4-54 14-52 34s28 30 56 28 50-16 46-36S80 6 52 12" pathLength="1"/></svg></div>`}${m.pass ? (m.marks.every(Boolean) ? '' : `<p>Wrong: ${m.marks.map((ok, i) => (ok ? '' : esc(l.asks[i].q))).filter(Boolean).join(' ')}</p>`) : `<p>You need ${R.LESSON_PASS} of 4. You can try again in 5 minutes.</p>`}<div class="jb-row jb-mid">${btn('lessonend', 'Done')}</div></div>`;
  return `<div class="jb-sheet"><div class="jb-row"><h2 class="jb-grow">${l.name}</h2><span class="jb-dim">${k.name}, lesson ${l.n + 1} of ${k.lessons.length}</span></div>${v.test ? `<ol class="jb-test">${l.asks.map((q, i) => `<li><b>${esc(q.q)}</b><div>${q.a.map((a, n) => `<button type="button" class="${v.a[i] === n ? 'is-on' : ''}" aria-pressed="${v.a[i] === n}" data-a="mark" data-v="${i}.${n}"><i>${'ABCD'[n]}</i>${esc(a)}</button>`).join('')}</div></li>`).join('')}</ol><div class="jb-row jb-mid">${btn('hand', 'Hand In', '', 'primary', v.a.filter(x => x !== undefined).length === 4 ? '' : 'disabled')}${btn('read', 'Read Again', '', 'plain')}</div>` : `${l.text.map(p => `<p class="jb-read">${esc(p)}</p>`).join('')}<div class="jb-row jb-mid">${btn('test', 'Take the Test')}${btn('lessonend', 'Back', '', 'plain')}</div>`}</div>`;
}

// ---- Stocks ----
const spark = (l, up) => { const lo = Math.min(...l), hi = Math.max(...l), y = v => (22 - 20 * (v - lo) / (hi - lo || 1)).toFixed(1); return `<svg class="jb-spark ${up ? 'is-up' : 'is-down'}" viewBox="0 0 72 24" preserveAspectRatio="none" aria-hidden="true"><path d="${l.map((v, i) => `${i ? 'L' : 'M'}${(i * 72 / (l.length - 1)).toFixed(1)} ${y(v)}`).join('')}"/></svg>`; };
const moved = (a, b) => { const p = (a / b - 1) * 100; return `<span class="jb-move ${p >= 0 ? 'is-up' : 'is-down'}">${pct(p)}</span>`; }, worth = id => { const h = S.me.own[id], s = byId(S.board.stocks, id); return h && s ? h.n * s.price : 0; };
function stocksView() {
  const b = S.board; if (!b) return '<div class="empty">Loading...</div>'; const own = Object.keys(S.me.own), est = shares(), put = own.reduce((n, id) => n + S.me.own[id].cost, 0), val = own.reduce((n, id) => n + worth(id), 0), c = byId(STOCKS, S.pick), s = byId(b.stocks, S.pick), h = S.me.own[S.pick], n = whole(S.form.trade), sell = S.side === 'sell';
  return `<div class="jb-stats"><div><span>Your stocks</span><b>${orbs(val, 18)}</b></div><div><span>Gain</span><b class="${Math.round(val - put) > 0 ? 'jb-good' : Math.round(val - put) < 0 ? 'jb-bad' : ''}">${Math.round(val - put) > 0 ? '+' : Math.round(val - put) < 0 ? '-' : ''}${fmt(Math.abs(Math.round(val - put)))}</b></div><div><span>Put in, of ${fmt(R.INVEST_MAX)}</span><b>${fmt(put)}</b></div></div>
  <div class="jb-market"><section class="jb-box jb-stocks" role="listbox" aria-label="Stocks">${b.stocks.map(x => { const k = byId(STOCKS, x.id), w = worth(x.id); return `<button type="button" role="option" aria-selected="${x.id === S.pick}" class="${x.id === S.pick ? 'is-on' : ''}" data-a="stock" data-v="${x.id}">${A.sign(k, 34)}<span class="jb-grow"><b>${k.name}</b><small>${w ? `You have ${fmt(w)}` : k.does}</small></span>${spark(x.line, x.price >= x.was)}<span class="jb-price"><b>${price(x.price)}</b>${moved(x.price, x.was)}</span></button>`; }).join('')}</section>
  <div class="jb-side"><section class="jb-box jb-chartbox"><div class="jb-row">${A.sign(c, 44)}<div class="jb-grow"><h3>${c.name}</h3><span class="jb-dim">${c.does}</span></div><div class="jb-big"><b>${price(s.price)}</b>${moved(s.price, s.was)}</div></div><div class="jb-seg" role="group" aria-label="Time">${[['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([id, t]) => `<button type="button" class="${S.span === id ? 'is-on' : ''}" aria-pressed="${S.span === id}" data-a="span" data-v="${id}">${t}</button>`).join('')}</div><div class="jb-chart"></div></section>
  <section class="jb-box"><div class="jb-seg is-wide" role="group"><button type="button" class="${sell ? '' : 'is-on'}" aria-pressed="${!sell}" data-a="side" data-v="buy">Buy</button><button type="button" class="${sell ? 'is-on' : ''}" aria-pressed="${sell}" data-a="side" data-v="sell">Sell</button></div>${sell && !h ? `<p class="jb-dim">You have no ${c.name}.</p>` : `${h ? `<p class="jb-have"><span>You have ${price(h.n)} shares</span><span>${orbs(worth(S.pick))} ${moved(worth(S.pick), h.cost)}</span></p>` : ''}<div class="jb-amount">${orb(18)}<input data-k="trade" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="Orbs" aria-label="Orbs" value="${esc(S.form.trade || '')}"><span class="jb-dim jb-est">${est}</span></div><div class="jb-chips">${(sell ? [['25%', .25], ['50%', .5], ['All', 1]] : [['1,000', 1000], ['10,000', 10000], ['100,000', 100000]]).map(([t, v]) => `<button type="button" data-a="chip" data-v="${v}">${t}</button>`).join('')}</div><div class="jb-row">${btn('trade', sell ? 'Sell' : 'Buy', '', 'primary', n ? '' : 'disabled')}<span class="jb-dim">Fee: 0.5%</span></div>`}</section>
  <section class="jb-box"><h3>News</h3>${b.news.length ? `<div class="jb-newslist">${b.news.slice(0, 8).map(x => `<div><i class="${x.up ? 'is-up' : 'is-down'}"></i><span>${esc(x.text)}</span><time>${clock(x.at)}</time></div>`).join('')}</div>` : '<p class="jb-dim">No news in the last 24 hours.</p>'}</section></div></div>`;
}
// how many shares the Orbs in the box are
function shares() { const n = whole(S.form.trade), s = byId(S.board.stocks, S.pick), h = S.me.own[S.pick]; return !n ? '' : S.side === 'sell' ? (h ? `${price(Math.min(h.n, n / s.price))} shares` : '') : `${price(n * (1 - R.TRADE_FEE) / s.price)} shares`; }
const whole = v => { const n = Number(String(v || '').replace(/\D/g, '')); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
async function drawChart() {
  const box = S.el.querySelector('.jb-chart'); if (!box) return; const at = S, k = S.pick + S.span, paint = l => { box.innerHTML = chartArt(l, box.clientWidth || 600); box._line = l; };
  if (S.charts[k]) return paint(S.charts[k]); if (box._k === k) return; box._k = k;
  try { const r = await orbsCall('jobs', { action: 'chart', id: S.pick, span: S.span }); if (S !== at) return; S.charts[k] = r.line; const e = S.el.querySelector('.jb-chart'); if (e && S.pick + S.span === k) { e.innerHTML = chartArt(r.line, e.clientWidth || 600); e._line = r.line; } } catch (e) { if (box.isConnected) box.innerHTML = `<p class="jb-dim">${esc(e.message)}</p>`; }
}
function chartArt(l, W) {
  const H = 230, L = 8, Rt = 58, Tp = 12, Bt = 24, h = S.me.own[S.pick], own = h ? h.cost / h.n : 0, v = l.map(x => x[1]); let lo = Math.min(...v), hi = Math.max(...v); if (own && own > lo * .6 && own < hi * 1.6) { lo = Math.min(lo, own); hi = Math.max(hi, own); } const pad = (hi - lo || hi * .02) * .08; lo -= pad; hi += pad;
  const raw = (hi - lo) / 4, p10 = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * p10).find(s => s >= raw), y = p => Tp + (H - Tp - Bt) * (hi - p) / (hi - lo), t0 = l[0][0], t1 = l[l.length - 1][0], x = t => L + (W - L - Rt) * (t - t0) / (t1 - t0 || 1), up = v[v.length - 1] >= v[0]; let grid = '', times = '';
  for (let p = Math.ceil(lo / step) * step; p < hi; p += step) grid += `<path d="M${L} ${y(p).toFixed(1)}H${W - Rt}"/><text x="${W - Rt + 8}" y="${(y(p) + 4).toFixed(1)}">${step < 1 ? p.toFixed(2) : fmt(p)}</text>`;
  const n = W < 460 ? 3 : 5; for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + .5) / n; times += `<text x="${x(t).toFixed(1)}" y="${H - 6}" text-anchor="middle">${stamp(t, true)}</text>`; }
  const d = l.map((q, i) => `${i ? 'L' : 'M'}${x(q[0]).toFixed(1)} ${y(q[1]).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="${up ? 'is-up' : 'is-down'}" role="img" aria-label="${byId(STOCKS, S.pick).name}: ${price(v[0])} to ${price(v[v.length - 1])}"><g class="jb-grid">${grid}${times}</g><path class="jb-area" d="${d}L${x(t1).toFixed(1)} ${H - Bt}L${L} ${H - Bt}Z"/>${own ? `<path class="jb-own" d="M${L} ${y(own).toFixed(1)}H${W - Rt}"/><text class="jb-owntext" x="${L + 4}" y="${(y(own) - 5).toFixed(1)}">Your price ${price(own)}</text>` : ''}<path class="jb-lin" d="${d}"/><g class="jb-cross" hidden><path/><circle r="4.500"/></g></svg><div class="jb-tip" hidden></div>`;
}
const stamp = (t, short) => { const d = new Date(t); return S.span === 'day' ? clock(t) : S.span === 'week' ? d.toLocaleDateString(undefined, { weekday: 'short' }) + (short ? '' : ` ${clock(t)}`) : S.span === 'month' ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : d.toLocaleDateString(undefined, short ? { month: 'short' } : { month: 'short', day: 'numeric', year: 'numeric' }); };
function hover(e) {
  if (!S || S.tab !== 'stocks') return; const box = S.el.querySelector('.jb-chart'), svg = box && box.querySelector('svg'), l = box && box._line; if (!svg || !l) return; const g = svg.querySelector('.jb-cross'), tip = box.querySelector('.jb-tip'), b = svg.getBoundingClientRect(), W = svg.viewBox.baseVal.width;
  if (!e || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) { g.setAttribute('hidden', ''); tip.hidden = true; return; }
  const k = (e.clientX - b.left) / b.width * W, t = l[0][0] + (l[l.length - 1][0] - l[0][0]) * Math.max(0, Math.min(1, (k - 8) / (W - 66))); let q = l[0]; for (const p of l) if (Math.abs(p[0] - t) < Math.abs(q[0] - t)) q = p;
  const m = svg.querySelector('.jb-lin').getAttribute('d').slice(1).split('L')[l.indexOf(q)].split(' ').map(Number); g.removeAttribute('hidden'); g.querySelector('path').setAttribute('d', `M${m[0]} 12V206`); g.querySelector('circle').setAttribute('cx', m[0]); g.querySelector('circle').setAttribute('cy', m[1]); tip.hidden = false; tip.innerHTML = `<b>${price(q[1])}</b><span>${stamp(q[0])}</span>`; tip.style.left = `${Math.max(48, Math.min(W - 48, m[0]))}px`;
}

// ---- Long-Term ----
const plansView = () => `<div class="jb-plans">${PLANS.map(p => {
  const x = S.me.plans[p.id], t = now(), far = x ? Math.min(1, (t - x.at) / (x.until - x.at)) : -1, k = 'plan-' + p.id, n = whole(S.form[k]);
  return `<section class="jb-box jb-planbox">${A.planArt(p.id, far)}<div class="jb-planin"><h3>${p.name}</h3><p class="jb-dim">${p.days} days</p>${p.odds ? `<table class="jb-odds"><thead><tr><th>Chance</th><th>Gain</th></tr></thead><tbody>${p.odds.map(([c, g]) => `<tr><td>${c}%</td><td class="${g < 0 ? 'jb-bad' : 'jb-good'}">${g > 0 ? '+' : ''}${g}%</td></tr>`).join('')}</tbody></table>` : `<p class="jb-gain">${p.fixed ? `+${p.fixed}% guaranteed` : `+${p.range[0]}% to +${p.range[1]}%`}</p>`}<span class="jb-grow"></span>
  ${x ? `<div class="jb-prow"><span>Put in</span>${orbs(x.n)}</div><span class="jb-bar"><i style="transform:scaleX(${far})"></i></span><div class="jb-row">${far >= 1 ? btn('planout', 'Collect', p.id) : `<span class="jb-dim jb-grow">${until(x.until, '', ' left')}</span>${btn('planearly', 'Take Out Early', p.id, 'plain')}`}</div>` : `<div class="jb-amount">${orb(18)}<input data-k="${k}" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="${fmt(R.PLAN_MIN)} to ${fmt(R.PLAN_MAX)}" aria-label="Orbs" value="${esc(S.form[k] || '')}"></div>${btn('plan', 'Invest', p.id, 'primary', n >= R.PLAN_MIN && n <= R.PLAN_MAX ? '' : 'disabled')}`}</div></section>`; }).join('')}</div>`;

// ---- Business ----
const bizView = () => `<div class="jb-bizs">${BUSINESSES.map(b => {
  const x = S.me.biz[b.id], l = x ? x.l : 0, till = x ? R.tillOf(b, x, now()) : 0, said = S.said && S.said.biz === b.id ? S.said : null;
  return `<section class="jb-box jb-biz">${A.shop(b.id, l)}<div class="jb-planin"><div class="jb-row"><h3 class="jb-grow">${b.name}</h3>${x ? `<span class="jb-pips" aria-label="Level ${l} of ${R.LEVELS}">${Array.from({ length: R.LEVELS }, (_, i) => `<i class="${i < l ? 'is-on' : ''}"></i>`).join('')}</span>` : ''}</div>
  ${x ? `<div class="jb-tillrow"><div class="jb-register"><span data-till="${b.id}">${fmt(till)}</span></div><div class="jb-grow"><b>${fmt(R.dayOf(b, l))}</b><span>Orbs a day. The till holds one day.</span></div>${btn('collect', 'Collect', b.id, 'primary', till ? '' : 'disabled')}</div>${said ? `<div class="jb-event is-said"><p>${esc(said.text)}</p>${said.orbs ? `<b class="${said.orbs > 0 ? 'jb-good' : 'jb-bad'}">${said.orbs > 0 ? '+' : '-'}${fmt(Math.abs(said.orbs))}</b>` : ''}</div>` : x.event ? `<div class="jb-event"><p>${esc(x.event.text)}</p><div class="jb-row">${btn('decide', esc(x.event.a), b.id + '.0', 'plain')}${btn('decide', esc(x.event.b), b.id + '.1', 'plain')}</div></div>` : `<p class="jb-dim">${until(S.resets, 'Next decision in ')}</p>`}${l < R.LEVELS ? `<div class="jb-row">${btn('upgrade', `Upgrade ${orb(14)} ${fmt(R.upgradeCost(b))}`, b.id, 'plain')}<span class="jb-dim">${fmt(R.dayOf(b, l + 1))} a day</span></div>` : ''}`
    : `<p class="jb-dim">${fmt(b.day)} Orbs a day</p><div class="jb-row">${btn('found', `Buy ${orb(14)} ${fmt(b.price)}`, b.id)}</div>`}</div></section>`; }).join('')}</div>`;

// ---------------- what the buttons do ----------------
function typed(e) {
  const k = e.target.dataset.k; if (!k) return; if (k === 'answer') { S.view.a[S.view.i] = e.target.value; return; } const n = whole(e.target.value), most = k.startsWith('plan-') ? R.PLAN_MAX : R.INVEST_MAX; S.form[k] = n ? fmt(Math.min(n, most)) : ''; e.target.value = S.form[k];
  // (nothing is drawn anew: a phone's keyboard would flicker)
  const box = e.target.closest('.jb-box'), go = box.querySelector('[data-a=trade], [data-a=plan]'), est = box.querySelector('.jb-est'), v = whole(S.form[k]); if (est) est.textContent = shares(); if (go) go.disabled = k === 'trade' ? !v : v < R.PLAN_MIN || v > R.PLAN_MAX;
}
function key(e) {
  if (!shown() || S.tab !== 'work' || !S.task || !S.me.shift || S.sending || S.slip || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || document.querySelector('.modal-overlay:not(.hidden)')) return;
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.a) { if (e.target.dataset.a === 'town') { e.preventDefault(); return tapped('town', e.target.dataset.v); } return; } const T = TASK[S.task.kind], r = T.keys ? T.keys(e.key, S.in, S.task.q) : null; if (r === null) return; e.preventDefault(); if (r === 'send') { if (S.task.kind !== 'route' || S.in.p.length === S.task.q.towns.length) send(T.answer(S.in)); } else if (r && r.v !== undefined) send(r.v); else redraw();
}
function tapped(a, v) { if (S.sending) return; TASK[S.task.kind][a](S.in, a === 'town' ? v : Number(v)); redraw(); }
function click(e) {
  const b = e.target.closest('[data-a]'); if (!b || !S || b.disabled) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'pigeon') { if (e.target.closest('.jm-pigeon')) { const g = e.target.closest('.jm-pigeon'); S.coo = (S.coo || 0) + 1; if (S.coo >= 5 && !g.classList.contains('is-gone')) { g.classList.add('is-gone'); eggFind('pigeon'); } } return; }
  if (S.task && S.me.shift && S.tab === 'work' && !S.slip && ['more', 'less', 'clear', 'town'].includes(a)) return tapped(a, v);
  if (a === 'pick') { if (!S.sending) { b.classList.add('is-picked'); send(Number(v)); } return; } if (a === 'serve') return send(TASK[S.task.kind].answer(S.in));
  if (DO[a]) DO[a](v, b);
}
const later = ms => new Promise(ok => setTimeout(ok, still() ? 0 : ms));
const DO = {
  again: () => open(S.el),
  tab(v) { S.tab = v; if (S.view && S.view.type === 'lesson') S.view = null; S.said = null; draw(); if (v === 'stocks' && S.board && now() > S.board.next) act('prices').then(draw).catch(() => {}); },
  clock: () => run(async () => { S.slip = null; S.marks = []; await act('clock'); S.tab = 'work'; }), slipok() { S.slip = null; draw(); },
  stop() { const sh = S.me.shift; confirmAction({ title: 'End Shift', body: sh.ok / sh.total >= R.PASS ? `You get the pay for ${sh.ok} of ${sh.total}.` : 'Less than 70% are right so far. You get no pay and a warning.', confirmLabel: 'End Shift', onConfirm: endShift }); },
  quit() { confirmAction({ title: 'Quit Job', body: `You are ${byId(JOBS, S.me.job.id).title} at ${co(byId(JOBS, S.me.job.id)).name}. Your raise is lost when you quit.`, confirmLabel: 'Quit', onConfirm: () => run(() => act('quit')) }); },
  sign: () => run(async () => { S.signing = S.me.offer.job; draw(); await later(1300); try { await act('take'); S.tab = 'work'; } finally { S.signing = null; } }), decline: () => run(() => act('drop')),
  apply: v => run(async () => { S.view = { type: 'talk', job: v, q: null, i: 0, a: [] }; draw(); try { await act('apply', { job: v }); S.view.q = S.me.talk.q; } catch (e) { S.view = null; throw e; } }),
  talk(v) { S.view = { type: 'talk', job: v, q: S.me.talk.q, i: 0, a: [] }; draw(); }, talkback() { S.view.i--; draw(); },
  talknext() { const w = S.view, t = (w.a[w.i] || '').trim(); if (/^money[.!]*$/i.test(t)) eggFind('honestanswer'); if (!t) { const e = S.el.querySelector('textarea'); if (e) e.focus(); return; } if (w.i < 2) { w.i++; draw(); const e = S.el.querySelector('textarea'); if (e && !isMobile()) e.focus(); return; }
    run(async () => { const q = w.q; w.q = null; draw(); try { const r = await act('talk', { answers: w.a }); w.speech = r.speech; w.hired = r.hired; } catch (e) { if (e.status === 409) S.view = null; else w.q = q; throw e; } }); },
  talkend() { S.view = null; draw(); },
  enroll: v => run(async () => { const k = byId(COURSES, v); if (k.price) await buy(k.name, k.price, 'enroll', { course: v }); else await act('enroll', { course: v }); }),
  lesson: v => run(async () => { const r = await act('lesson', { course: v }); S.view = { type: 'lesson', l: r.lesson, a: [], test: false }; }), test() { S.view.test = true; draw(); S.el.querySelector('.jb-scroll').scrollTop = 0; }, read() { S.view.test = false; draw(); }, lessonend() { S.view = null; draw(); },
  mark(v) { const [i, n] = v.split('.').map(Number); S.view.a[i] = n; draw(); }, hand: () => run(async () => { const w = S.view, r = await act('test', { course: w.l.course, lesson: w.l.n, answers: w.a }); w.mark = r.mark; }),
  stock(v) { S.pick = v; S.form.trade = ''; draw(); if (S.el.clientWidth < 900) S.el.querySelector('.jb-side').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }); }, span(v) { S.span = v; draw(); }, side(v) { S.side = v; S.form.trade = ''; draw(); },
  chip(v) { S.form.trade = fmt(S.side === 'sell' ? Math.max(1, Math.ceil(worth(S.pick) * v)) : Number(v)); draw(); },
  trade: () => run(async () => {
    const n = whole(S.form.trade), id = S.pick, s = byId(S.board.stocks, id), name = byId(STOCKS, id).name, h = S.me.own[id]; let r; try { r = S.side === 'buy' ? await buy(name, n, 'trade', { id, side: 'buy', n, seen: s.price }) : await act('trade', { id, side: 'sell', ...(n >= Math.floor(worth(id)) ? { all: true } : { shares: Math.min(h.n, n / s.price) }), seen: s.price }); } catch (e) { if (e.status === 409) await act('prices').catch(() => {}); throw e; }
    const t = r.traded; S.form.trade = ''; toast(t.side === 'buy' ? `Bought ${price(t.n)} shares of ${name}.` : `Sold for ${fmt(t.orbs)} Orbs${t.gain ? `, ${fmt(Math.abs(t.gain))} ${t.gain > 0 ? 'more' : 'less'} than you paid` : ''}.`, 'success'); if (COMPANIES.every(c => S.me.own[c.id])) eggFind('wholemarket');
  }),
  plan: v => run(async () => { const n = whole(S.form['plan-' + v]); await buy(byId(PLANS, v).name, n, 'plan', { id: v, n }); S.form['plan-' + v] = ''; }),
  planout: v => run(async () => { const p = (await act('planout', { id: v })).paid; toast(`${byId(PLANS, v).name}: ${pct(p.pct)}. You got ${fmt(p.back)} Orbs.`, 'success'); }),
  planearly(v) { const x = S.me.plans[v]; confirmAction({ title: 'Take Out Early', body: `You put in ${fmt(x.n)} Orbs and get ${fmt(Math.floor(x.n * (100 - R.PLAN_BREAK) / 100))} back.`, confirmLabel: 'Take Out', onConfirm: () => run(() => act('planout', { id: v, early: true })) }); },
  found: v => run(() => buy(byId(BUSINESSES, v).name, byId(BUSINESSES, v).price, 'found', { biz: v })), upgrade: v => run(() => { const b = byId(BUSINESSES, v); return buy(`Upgrade: ${b.name}`, R.upgradeCost(b), 'upgrade', { biz: v }); }),
  collect: v => run(async () => { const c = (await act('collect', { biz: v })).collected; toast(`${fmt(c.got - c.bank)} Orbs from your ${byId(BUSINESSES, v).name}.${c.bank ? ` ${fmt(c.bank)} went to the Bank for your late loan.` : ''}`, 'success'); }),
  decide: v => run(async () => { const [biz, n] = v.split('.'); S.said = (await act('decide', { biz, pick: Number(n) })).decided; }),
};
