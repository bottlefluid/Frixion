// Jobs: the companies, jobs, courses, plans and businesses with their numbers. The page shows them, and the server
// (functions/_lib/frixion-jobs.js) decides with the same ones. Nothing secret is in here: tasks, answers and prices are the server's.
export const DAY = 86400000, HOUR = 3600000, MIN = 60000;

// ---- companies ---- boss: who hires there. vol: how much a price moves in a day. base: where it began
export const COMPANIES = [
  { id: 'nod', boss: 'Dottie Marlow', name: 'Night Owl Diners', does: 'Diners', base: 42, vol: 0.018, tint: '#c8553d' },
  { id: 'cor', boss: 'Sam Whitlock', name: 'Corner Market', does: 'Groceries', base: 51, vol: 0.014, tint: '#5b8c5a' },
  { id: 'bhf', boss: 'Ravi Castell', name: 'Blackhole Freight', does: 'Shipping', base: 63, vol: 0.024, tint: '#5a6b8c' },
  { id: 'ldg', boss: 'Edith Lane', name: 'Ledger and Lane', does: 'Accounting', base: 84, vol: 0.015, tint: '#8a7a55' },
  { id: 'ink', boss: 'Cornelius Webb', name: 'Inkwell Press', does: 'Newspapers', base: 35, vol: 0.022, tint: '#7b6d8d' },
  { id: 'vlt', boss: 'Mags Tolliver', name: 'Vault and Key', does: 'Security', base: 57, vol: 0.02, tint: '#b08d3c' },
  { id: 'sph', boss: 'Priya Lund', name: 'Sapphire Systems', does: 'Software', base: 188, vol: 0.03, tint: '#3f7cac' },
  { id: 'gub', boss: 'Augustus Grey', name: 'Gubby Exchange', does: 'Finance', base: 310, vol: 0.034, tint: '#2f9e8f' },
  { id: 'ovr', boss: 'Dr. Ilse Moreau', name: 'Overcontrol Labs', does: 'Research', base: 96, vol: 0.045, tint: '#a14a6b' },
  { id: 'slp', boss: 'Coach Brandt', name: 'Slapfall Sports', does: 'Sports gear', base: 74, vol: 0.028, tint: '#d08c3e' },
  { id: 'eqx', boss: 'Tomas Reyes', name: 'Equinox Energy', does: 'Power', base: 128, vol: 0.016, tint: '#6f9ac2' },
  { id: 'ckr', boss: 'Winnie Sparrow', name: 'Cracker Toys', does: 'Toys', base: 29, vol: 0.04, tint: '#c0504d' },
];
export const INDEX = { id: 'f500', name: 'Frixion 500', does: 'All companies together', base: 500, vol: 0.011, tint: '#b8332e' };
export const STEP = 5 * MIN;   // a new price every five minutes
export const TRADE_FEE = 0.005, TRADE_MIN = 10, INVEST_MAX = 5000000;   // (INVEST_MAX: Orbs put into stocks at the same time)

// ---- education ---- lessons: their names. wait: until the next lesson
export const COURSES = [
  { id: 'diploma', name: 'High School Diploma', price: 0, lessons: ['Numbers', 'Language', 'Science'] },
  { id: 'culinary', name: 'Culinary Certificate', price: 2000, lessons: ['Clean and Safe', 'Heat', 'Running a Kitchen'] },
  { id: 'security', name: 'Security License', price: 1500, lessons: ['Checking People In', 'Staying Calm'] },
  { id: 'logistics', name: 'Logistics Certificate', price: 3000, lessons: ['Moving Goods', 'Routes', 'Stock'] },
  { id: 'business', name: 'Business Course', price: 4000, needs: 'diploma', lessons: ['Profit', 'Bookkeeping', 'Money and Time', 'People'] },
  { id: 'computing', name: 'Computer Science', price: 8000, needs: 'diploma', lessons: ['Bits', 'Variables and Loops', 'Lists', 'Finding Bugs', 'The Web'] },
];
export const LESSON_WAIT = 4 * HOUR, LESSON_AGAIN = 5 * MIN, LESSON_PASS = 3, LESSON_ASKS = 4;

// ---- jobs ---- tasks: what a shift is made of. level: how hard. pay: Orbs for a shift without a mistake.
// needs: { course, shifts (worked anywhere), here (worked in this field) }
export const FIELDS = { food: 'Kitchen', shop: 'Store', freight: 'Freight', office: 'Office', press: 'Press', guard: 'Security', tech: 'Software' };
export const JOBS = [
  { id: 'helper', title: 'Kitchen Helper', co: 'nod', field: 'food', tasks: ['order'], level: 1, pay: 600, needs: {} },
  { id: 'cook', title: 'Cook', co: 'nod', field: 'food', tasks: ['order'], level: 2, pay: 1400, needs: { course: 'culinary', shifts: 6 } },
  { id: 'chef', title: 'Head Chef', co: 'nod', field: 'food', tasks: ['order'], level: 3, pay: 2800, needs: { course: 'culinary', here: 24 } },
  { id: 'cashier', title: 'Cashier', co: 'cor', field: 'shop', tasks: ['change'], level: 1, pay: 650, needs: {} },
  { id: 'lead', title: 'Shift Lead', co: 'cor', field: 'shop', tasks: ['change'], level: 2, pay: 1300, needs: { here: 8 } },
  { id: 'manager', title: 'Store Manager', co: 'cor', field: 'shop', tasks: ['change', 'ledger'], level: 3, pay: 2700, needs: { course: 'business', here: 20 } },
  { id: 'sorter', title: 'Parcel Sorter', co: 'bhf', field: 'freight', tasks: ['sort'], level: 1, pay: 600, needs: {} },
  { id: 'dispatcher', title: 'Dispatcher', co: 'bhf', field: 'freight', tasks: ['route'], level: 2, pay: 1700, needs: { course: 'diploma', shifts: 8 } },
  { id: 'planner', title: 'Route Planner', co: 'bhf', field: 'freight', tasks: ['route'], level: 3, pay: 3000, needs: { course: 'logistics', here: 20 } },
  { id: 'clerk', title: 'File Clerk', co: 'ldg', field: 'office', tasks: ['ledger'], level: 1, pay: 900, needs: { course: 'diploma' } },
  { id: 'bookkeeper', title: 'Bookkeeper', co: 'ldg', field: 'office', tasks: ['ledger'], level: 2, pay: 1900, needs: { course: 'business' } },
  { id: 'accountant', title: 'Accountant', co: 'ldg', field: 'office', tasks: ['ledger'], level: 3, pay: 3400, needs: { course: 'business', here: 24 } },
  { id: 'cfo', title: 'Chief Financial Officer', co: 'gub', field: 'office', tasks: ['ledger', 'change'], level: 3, pay: 5500, needs: { course: 'business', here: 45 } },
  { id: 'proofreader', title: 'Proofreader', co: 'ink', field: 'press', tasks: ['proof'], level: 1, pay: 1000, needs: { course: 'diploma' } },
  { id: 'editor', title: 'Editor', co: 'ink', field: 'press', tasks: ['proof'], level: 2, pay: 2100, needs: { course: 'diploma', here: 12 } },
  { id: 'chiefeditor', title: 'Chief Editor', co: 'ink', field: 'press', tasks: ['proof'], level: 3, pay: 3600, needs: { course: 'diploma', here: 30 } },
  { id: 'guard', title: 'Door Guard', co: 'vlt', field: 'guard', tasks: ['badge'], level: 1, pay: 700, needs: {} },
  { id: 'officer', title: 'Security Officer', co: 'vlt', field: 'guard', tasks: ['badge'], level: 2, pay: 1700, needs: { course: 'security', shifts: 6 } },
  { id: 'headguard', title: 'Head of Security', co: 'vlt', field: 'guard', tasks: ['badge'], level: 3, pay: 3200, needs: { course: 'security', here: 24 } },
  { id: 'tester', title: 'Tester', co: 'sph', field: 'tech', tasks: ['code'], level: 1, pay: 1200, needs: { course: 'diploma' } },
  { id: 'developer', title: 'Developer', co: 'sph', field: 'tech', tasks: ['code'], level: 2, pay: 3000, needs: { course: 'computing' } },
  { id: 'engineer', title: 'Lead Engineer', co: 'sph', field: 'tech', tasks: ['code'], level: 3, pay: 5000, needs: { course: 'computing', here: 30 } },
];
export const SHIFTS_A_DAY = 3, SHIFT_MS = 4 * MIN, PASS = 0.7, WARNINGS = 3;
export const TASKS_IN = { order: 10, change: 10, sort: 18, route: 8, ledger: 8, proof: 10, badge: 14, code: 7 };   // tasks in a shift
export const raiseOf = n => Math.min(10, Math.floor(n / 5)) * 3;   // percent more after n good shifts in the same job
export const INTERVIEWS_A_DAY = 6, REFUSED_MS = HOUR, OFFER_KEEPS = DAY, ANSWER_MOST = 400;
// what is missing for a job: [] when you can apply
export function missingFor(job, me) {
  const n = job.needs, out = [], c = n.course && COURSES.find(x => x.id === n.course), all = Object.values(me.exp || {}).reduce((a, b) => a + b, 0), here = (me.exp && me.exp[job.field]) || 0;
  if (c && !((me.courses && me.courses[c.id]) >= c.lessons.length)) out.push(c.name);
  if (n.shifts && all < n.shifts) out.push(`${n.shifts - all} more good shift${n.shifts - all === 1 ? '' : 's'} anywhere`);
  if (n.here && here < n.here) out.push(`${n.here - here} more good shift${n.here - here === 1 ? '' : 's'} in ${FIELDS[job.field]}`);
  return out;
}

// ---- long-term plans ---- gains: [chance in percent, gain in percent] or a range
export const PLANS = [
  { id: 'bond', name: 'Savings Bond', days: 30, fixed: 12 },
  { id: 'growth', name: 'Growth Fund', days: 45, range: [5, 45] },
  { id: 'venture', name: 'Venture Fund', days: 60, odds: [[25, -50], [30, 10], [25, 70], [15, 150], [5, 250]] },
];
export const PLAN_MIN = 1000, PLAN_MAX = 250000, PLAN_BREAK = 10;   // (PLAN_BREAK: percent lost when taken out early)

// ---- businesses ---- day: Orbs a day at level 1. Every level adds LEVEL_MORE of it and costs LEVEL_COST of the price
export const BUSINESSES = [
  { id: 'truck', name: 'Food Truck', price: 15000, day: 330 },
  { id: 'print', name: 'Print Shop', price: 60000, day: 1300 },
  { id: 'arcade', name: 'Arcade', price: 200000, day: 4300 },
  { id: 'studio', name: 'Film Studio', price: 500000, day: 10500 },
];
export const LEVELS = 5, LEVEL_MORE = 0.6, LEVEL_COST = 0.6;
export const dayOf = (b, level) => Math.round(b.day * (1 + LEVEL_MORE * (level - 1)));
export const upgradeCost = b => Math.round(b.price * LEVEL_COST);
export const flowOf = (b, x, now) => Math.floor(dayOf(b, x.l) * Math.min(1, Math.max(0, now - x.at) / DAY) + (x.extra || 0));   // (below 0: a loss that isn't earned back yet)
export const tillOf = (b, x, now) => Math.max(0, flowOf(b, x, now));
