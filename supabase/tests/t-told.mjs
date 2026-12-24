// What a stranger's page is told about a document it may not read (SQL 026): the same whether it's there or not. A DM's id is the two names.
import { makeDb, as, uidOf, section, check, allow, summary } from './harness.mjs';
const db = await makeDb(), J = JSON.stringify;
for (const [n, x] of Object.entries({ Ann: {}, Bob: {}, Cat: {}, Zed: {}, Ann_Bob: {}, Ann_Cat: {}, Admin: { op: true }, Ban: { banned: true } })) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, ...x }]);
}
for (const [t, cols, ids, d] of [['dms', 'id', ['Ann_Bob'], { participants: ['Ann', 'Bob'], autoDelete: true }], ['dms', 'id', ['Bob_Zed'], { participants: ['Bob', 'Zed'], autoDelete: true }],
  ['dm_messages', 'conv_id,id', ['Ann_Bob', 'm1'], { username: 'Ann', text: 'hi' }], ['dm_typing', 'conv_id,id', ['Ann_Bob', 'Ann'], {}], ['user_notes', 'user_id,id', ['Ann', 'Bob'], { text: 'x' }], ['loans', 'id', ['Ann'], { loans: [] }], ['referral_codes', 'id', ['hack_user_Ann'], { x: 1 }],
  ['servers', 'id', ['s1'], { name: 'S', owner: 'Ann', members: ['Ann', 'Bob'], roles: [{ id: 'r1', name: 'Mod', permissions: [] }], memberRoles: { Bob: ['r1'] } }], ['server_private', 'server_id,id', ['s1', 'bans'], { bannedUsers: ['Cat'] }],
  ['group_dms', 'id', ['g1'], { participants: ['Ann', 'Bob'], owner: 'Ann', name: 'G' }]])
  await db.query(`insert into ${t}(${cols},data) values(${ids.map((_, i) => '$' + (i + 1))},$${ids.length + 1})`, [...ids, d]);
const commit = (who, ...w) => as(db, who, 'select public.fx_commit($1::jsonb) r', [J(w)]);
const said = r => (r.ok ? J(r.rows[0].r) : r.code + ' ' + r.error).replace(/\d{4}-\d\d-\d\d[ T][\d:.]+\+\d\d/g, 'then');

const PAIRS = [['a DM', 'dms/Ann_Bob', 'dms/Ann_Cat'], ['a typing sign', 'dms/Ann_Bob/typing/Ann', 'dms/Ann_Cat/typing/Ann'], ['a private note', 'users/Ann/privateNotes/Bob', 'users/Ann/privateNotes/Cat'], ['a loan', 'loans/Ann', 'loans/Cat'], ['one of the server\'s own', 'referralCodes/hack_user_Ann', 'referralCodes/hack_user_Cat'], ['a server\'s ban list', 'servers/s1/private/bans', 'servers/s1/private/none']];
const ASK = {
  'reads it': (who, path) => as(db, who, 'select public.fx_get($1) r', [path]),
  'checks it': (who, path) => commit(who, { path, verify: true }),
  'checks that it isn\'t there': (who, path) => commit(who, { path, verify: true, exists: false }),
  'checks that it is': (who, path) => commit(who, { path, verify: true, exists: true }),
  'changes it': (who, path) => commit(who, { path, update: { x: 1 } }),
  'changes nothing in it': (who, path) => commit(who, { path, update: {} }),
  'changes or makes it': (who, path) => commit(who, { path, update: { x: 1 }, upsert: true }),
  'makes it': (who, path) => commit(who, { path, create: { x: 1 } }),
  'writes it': (who, path) => commit(who, { path, set: { x: 1 } }),
  'writes it when it isn\'t there': (who, path) => commit(who, { path, set: { x: 1 }, exists: false }),
  'adds to it': (who, path) => commit(who, { path, set: { x: 1 }, merge: true }),
  'deletes it': (who, path) => commit(who, { path, delete: true }),
};
for (const who of ['Zed', 'Ban', null, 'Ann', 'Ann_Bob']) {   // (Ann: a note about you is as private as one about others. Ann_Bob: a name like a DM's id)
  section(who === 'Zed' ? 'A stranger' : who === 'Ann' ? 'Whom a note is about' : who === 'Ann_Bob' ? 'Somebody whose name is that of the DM' : who ? 'Somebody banned' : 'Signed out');
  for (const [what, there, not] of who === 'Ann' ? PAIRS.filter(p => /note|the server/.test(p[0])) : PAIRS) {
    const told = [];
    for (const [how, ask] of Object.entries(ASK)) {
      const [a, b] = [said(await ask(who, there)).split(there).join('it'), said(await ask(who, not)).split(not).join('it')];
      if (a !== b || a.includes('then')) told.push(`${how}: "${a.slice(0, 90)}" / "${b.slice(0, 90)}"`);
    }
    check(`${what}: ${Object.keys(ASK).length} ways to ask, the same answer either way`, !told.length, told.join('\n      '));
  }
}
const lists = async (who, coll) => said(await as(db, who, 'select public.fx_query($1) r', [coll]));
check('its messages and typing signs as a list', await lists('Zed', 'dms/Ann_Bob/messages') === await lists('Zed', 'dms/Ann_Cat/messages') && await lists('Zed', 'dms/Ann_Bob/typing') === await lists('Zed', 'dms/Ann_Cat/typing'));

section('Guesses about a server and a group they aren\'t in');
for (const [what, path, yes, no] of [['is somebody a member', 'servers/s1', { members: ['Ann', 'Bob'] }, { members: ['Ann', 'Bob', 'Cat'] }], ['has somebody a role', 'servers/s1', { 'memberRoles.Bob': ['r1'] }, { 'memberRoles.Bob': ['r2'] }], ['is somebody in a group', 'groupDMs/g1', { participants: ['Ann', 'Bob'] }, { participants: ['Ann', 'Cat'] }]]) {
  const [a, b] = [said(await commit('Zed', { path, update: yes })), said(await commit('Zed', { path, update: no }))];
  check(`${what}: the same answer to a right and a wrong guess`, a === b && a.startsWith('42501'), [a, b]);
}
await allow('a member may save the same again', commit('Bob', { path: 'groupDMs/g1', update: { name: 'G' } }));

section('What the page asks');
const got = async (who, path) => { const r = await ASK['reads it'](who, path); return r.ok ? r.rows[0].r.exists : r.code; };
check('is there a DM with somebody new: no', await got('Zed', 'dms/Cat_Zed') === false);
check('...with the - between the names as well', await got('Zed', 'dms/Cat-Zed') === false);
check('your own DM: yes', await got('Zed', 'dms/Bob_Zed') === true);
check('with a name nobody has: refused', await got('Zed', 'dms/Nobody_Zed') === '42501');
check('an Admin sees both', await got('Admin', 'dms/Ann_Bob') === true && await got('Admin', 'dms/Ann_Cat') === false);
await allow('starting a DM', commit('Zed', { path: 'dms/Cat_Zed', set: { participants: ['Zed', 'Cat'], autoDelete: true } }));
await allow('a check in a transaction on your DM, on your own profile and on someone else\'s', commit('Zed', { path: 'dms/Bob_Zed', verify: true, exists: true }, { path: 'users/Zed', verify: true, exists: true }, { path: 'users/Ann', verify: true, exists: true }));
await allow('taking your typing sign and your note away when they\'re gone already', commit('Zed', { path: 'dms/Bob_Zed/typing/Zed', delete: true }, { path: 'users/Ann/privateNotes/Zed', delete: true }));
check('joining a server that is gone still says so', (await commit('Zed', { path: 'servers/gone', update: { x: 1 } })).code === 'P0002');
summary();
