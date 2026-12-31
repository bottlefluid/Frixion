// OG Frixion: what lies in an old version's database when somebody opens it. Their own account and servers come from the version before,
// the server Frixion with its channels is the one everybody shares (game.js passes its messages on).
export const num = v => { const [a, b] = v.split('.').map(Number); return a * 100 + b; };
export const COLORS = ['#5865f2', '#3ba55d', '#eb459e', '#ed4245', '#f0b232', '#9b59b6', '#1abc9c', '#e67e22'];
export const CHANNELS = ['general', 'off-topic', 'introductions'];
const T0 = 1787400000000, at = m => ({ $t: T0 + m * 60000 });   // August 22, 2026: the day Frixion began
// somebody else as an old version knows them
export const person = (name, color, pic) => ({ username: name, avatarColor: color || COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length], avatarUrl: pic || null, status: 'online', theme: 'dark', premium: false, op: false, banned: false, bannedUntil: null, orbs: 0, friends: [], incomingRequests: [], outgoingRequests: [], bio: '', pronouns: '', authUid: 'u_' + name, createdAt: at(0) });
export function start({ v, name, color, pic, docs = {}, store = {}, people = [], live = {}, claims }) {
  const uid = 'u_' + name, d = { ...docs }, me = 'users/' + name; d[me] = { ...person(name, color, pic), orbs: undefined, friends: undefined, incomingRequests: undefined, outgoingRequests: undefined, createdAt: at(1), ...(d[me] || {}) }; for (const k of Object.keys(d[me])) if (d[me][k] === undefined) delete d[me][k];
  if (num(v) < 105) d[me].theme = ['default', 'midnight', 'crimson', 'emerald', 'amethyst', 'sunset'].includes(d[me].theme) ? d[me].theme : 'default'; else if (d[me].theme === 'default' || !d[me].theme) d[me].theme = 'dark';
  Object.assign(d[me], { status: d[me].status === 'offline' ? 'online' : d[me].status || 'online', authUid: uid, banned: false, op: num(v) < 450 ? !!d[me].op : false, hideAppPrompt: true }); d['accounts/' + uid] = { username: name };
  for (const [n, c, , p] of people) { d['users/' + n] = { ...person(n, c, p) }; d['accounts/u_' + n] = { username: n }; }
  const all = [name, ...people.filter(p => !p[4]).map(p => p[0])]; d['servers/og'] = { name: 'Frixion', ownerId: '-', members: all, memberCount: all.length, inviteCode: 'frixion', createdAt: at(0), ...(d['servers/og'] ? { apps: d['servers/og'].apps || [] } : {}) };
  CHANNELS.forEach((c, i) => { d['servers/og/channels/' + c] = { name: c, categoryId: null, autoDelete: false, position: i, createdAt: at(2 + i) }; });
  const on = { online: true, lastChanged: Date.now(), connections: { a: { idle: false, mobile: false, at: Date.now(), seen: Date.now() } } }, pres = {}; for (const [n] of people) { pres[n] = on; pres['u_' + n] = on; }
  return { name, uid, docs: d, live: { presence: pres, ...live }, store: { ...store, frixion_user: name, frixion_app_prompt_off: '1' }, claims: { role: 'authenticated', username: name, n: name, ...(claims || {}) } };
}
