// Badges, titles and banners made by staff, and forked conversations (029): an Admin's picture waits, and a fork holds everything once.
//   PGLITE=file:///.../pglite/dist/index.js node supabase/tests/t-staffshop.mjs
import fs from 'node:fs';
import { makeDb, as, uidOf, section, check, summary, SQL_DIR } from './harness.mjs';

const T = Date.now(), PIC = n => `https://res.cloudinary.com/a97nqv9w/image/upload/v1/${n}.png`, id = c => c.repeat(20);
const files = fs.readdirSync(SQL_DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
const db = await makeDb(files), last = files[files.length - 1];
const w = async (who, ...o) => { const r = await as(db, who, 'select public.fx_commit(writes => $1) r', [JSON.stringify(o)]); return r.ok ? 'ok' : r.error; };
const get = async (path, who = 'server') => { const r = await as(db, who, 'select public.fx_get(path => $1) r', [path]); return r.ok && r.rows[0].r.exists ? r.rows[0].r.data : null; };
const user = (n, more = {}) => [{ path: 'accounts/' + uidOf(n), set: { username: n } }, { path: 'users/' + n, set: { username: n, authUid: uidOf(n), orbs: 5, createdAt: T, ...more } }];
await w('server', ...user('Boss', { owner: true }), ...user('Coco', { coowner: true }), ...user('Addy', { op: true }), ...user('Ada', { op: true }), ...user('Ann'), ...user('Ben'), ...user('Cid'));
const put = (who, coll, i, d) => w(who, { path: `${coll}/${i}`, transforms: [{ field: 'createdAt', serverTime: true }], set: { name: 'X', desc: 'x', price: 100, createdBy: who, ...d } });
const set = (who, coll, i, d) => w(who, { path: `${coll}/${i}`, update: d });

for (const coll of ['shopBadges', 'shopBanners']) {
  section(coll);
  const a = `${coll}/${id('a')}`, b = `${coll}/${id('b')}`;
  const first = await put('Addy', coll, id('a'), { imageUrl: PIC('one') }); check('an Admin puts one in', first === 'ok', first);
  check('...it waits', (await get(a)).waiting === true);
  check('...it can\'t say it doesn\'t', await put('Addy', coll, id('b'), { imageUrl: PIC('two'), waiting: false }) === 'ok' && (await get(b)).waiting === true);
  check('...nor in somebody else\'s name', await put('Addy', coll, id('c'), { createdBy: 'Boss', imageUrl: PIC('x') }) === 'ok' && (await get(`${coll}/${id('c')}`)).createdBy === 'Addy');
  await set('Addy', coll, id('a'), { waiting: false });
  check('...the Admin can\'t approve it', (await get(a)).waiting === true);
  await set('Ada', coll, id('a'), { waiting: false, name: 'Y' });
  check('...another Admin can\'t either', (await get(a)).waiting === true && (await get(a)).name === 'Y');
  check('...another picture while it waits', await set('Addy', coll, id('a'), { imageUrl: PIC('three') }) === 'ok' && (await get(a)).waiting === true);
  check('...a member can\'t', await set('Ann', coll, id('a'), { waiting: false }) !== 'ok');
  check('a Co-Owner approves it', await set('Coco', coll, id('a'), { waiting: false }) === 'ok' && !('waiting' in await get(a)));
  check('...then the Admin can\'t swap the picture', await set('Addy', coll, id('a'), { imageUrl: PIC('bad') }) !== 'ok' && (await get(a)).imageUrl === PIC('three'));
  check('...but change its price', await set('Addy', coll, id('a'), { price: 5 }) === 'ok' && !('waiting' in await get(a)));
  check('...and the Owner can swap it', await set('Boss', coll, id('a'), { imageUrl: PIC('four') }) === 'ok' && !('waiting' in await get(a)));
  check('the Owner\'s own is there at once', await put('Boss', coll, id('d'), { imageUrl: PIC('five') }) === 'ok' && !('waiting' in await get(`${coll}/${id('d')}`)));
  const gif = PIC('wave').replace('.png', '.gif');
  check('a GIF waits like any picture', await put('Addy', coll, id('h'), { imageUrl: gif, moving: true }) === 'ok' && (await get(`${coll}/${id('h')}`)).waiting === true && (await get(`${coll}/${id('h')}`)).moving === true);
  check('...an Admin can\'t swap one in the Shop for a GIF', await set('Addy', coll, id('a'), { imageUrl: gif, moving: true }) !== 'ok');
  for (const [what, url] of [['from elsewhere', 'https://example.com/x.png'], ['no address', 'javascript:alert(1)'], ['another account\'s', 'https://res.cloudinary.com/other/image/upload/v1/x.png'], ['a way out', PIC('a/../../b')], ['a list', ['x']], ['with a quote', PIC('a\'b')]])
    check('a picture ' + what + ' is refused', await put('Boss', coll, id('e'), { imageUrl: url }) !== 'ok');
  check('one without a picture is there at once', await put('Addy', coll, id('f'), { colors: ['#ffffff', '#000000'] }) === 'ok' && !('waiting' in await get(`${coll}/${id('f')}`)));
  await set('Addy', coll, id('f'), { imageUrl: PIC('late') });
  check('...an Admin can\'t add one later', !(await get(`${coll}/${id('f')}`)).imageUrl);
  check('a member can\'t make one', await put('Ann', coll, id('g'), {}) !== 'ok');
}

section('titles');
check('an Admin makes one that is earned', await put('Addy', 'shopBadges', id('t'), { kind: 'title', goal: { type: 'bet', n: 1000 } }) === 'ok' && await put('Addy', 'shopBadges', id('u'), { kind: 'title', goal: { type: 'given', n: 500 } }) === 'ok');
await w('server', { path: 'users/Ann', update: { equippedTitle: id('t'), hideOrbs: true, casino: { wagered: 5555 }, buffs: { given: 700 } } });
let p = await get('users/Ann', 'Ben');
check('others see that the goal is reached, not the number', p.casino && p.casino.wagered === 1000 && !(p.buffs && p.buffs.given), JSON.stringify(p.casino));
await w('server', { path: 'users/Ann', update: { equippedTitle: id('u') } }); p = await get('users/Ann', 'Ben');
check('...the same for Orbs given', p.buffs && p.buffs.given === 500 && !p.casino);
await w('server', { path: 'users/Ann', update: { buffs: { given: 499 } } }); p = await get('users/Ann', 'Ben');
check('...nothing before that', !p.buffs);
await w('server', { path: 'users/Ann', update: { equippedTitle: id('z') } }); p = await get('users/Ann', 'Ben');
check('...nor for a title that isn\'t there', !p.buffs && !p.casino && p.username === 'Ann');
await w('server', { path: 'users/Ben', update: { ownedBadges: [id('a'), 'star'], equippedBadges: ['star', id('a')], equippedTitle: id('t') } });
check('deleting a badge', await w('Boss', { path: 'shopBadges/' + id('a'), delete: true }, { path: 'shopBadges/' + id('t'), delete: true }) === 'ok');
p = await get('users/Ben');
check('...takes it from everyone', JSON.stringify([p.ownedBadges, p.equippedBadges, p.equippedTitle]) === JSON.stringify([['star'], ['star'], undefined]), JSON.stringify([p.ownedBadges, p.equippedBadges, p.equippedTitle]));

section('forks');
const N = 25, msg = (coll, i, uid, more = {}) => ({ path: `${coll}/messages/m${String(i).padStart(2, '0')}`, set: { uid, username: uid, text: 'n' + i, createdAt: { $t: T - 100000 + Math.floor(i / 2) * 10 }, ...more } });
await w('server', { path: 'dms/Ann_Coco', set: { participants: ['Ann', 'Coco'], autoDelete: false, updatedAt: { $t: T } } }, { path: 'dms/Ann_Ben', set: { participants: ['Ann', 'Ben'] } },
  { path: 'groupDMs/' + id('q'), set: { participants: ['Ann', 'Coco', 'Ben', 'Gone'], ownerId: 'Ben', name: 'Old', iconUrl: 'https://x/y.png' } });
await w('server', ...Array.from({ length: N }, (_, i) => msg('dms/Ann_Coco', i, i % 2 ? 'Ann' : 'Coco', i === 3 ? { replyTo: { id: 'm01' }, pinned: true } : {})), msg('groupDMs/' + id('q'), 1, 'Ben'), msg('dms/Ann_Ben', 1, 'Ben', { text: 'secret' }));
const fork = async (who, a) => { const r = await as(db, who, 'select public.fx_fork(who => $1, kind => $2, src => $3, fid => $4, title => $5, from_at => $6, from_id => $7, most => $8) r', [a.who, a.kind, a.src, a.fid, a.title ?? null, a.at ? JSON.stringify(a.at) : null, a.id ?? null, a.most ?? 1000]); return r.ok ? r.rows[0].r : r.error; };
const F = id('F'), base = { who: 'Coco', kind: 'dm', src: 'Ann_Coco', fid: F, title: ' Plan ', most: 7 };
check('a page can\'t ask the database for one', typeof await fork('Coco', base) === 'string' && typeof await fork('Boss', { ...base, who: 'Boss' }) === 'string');
let r = await fork('server', base), steps = 1; const all = [r.n];
while (r.next && steps < 20) { r = await fork('server', { ...base, at: r.next.at, id: r.next.id }); all.push(r.n); steps++; }
const list = async (who, path) => { const x = await as(db, who, 'select public.fx_query(coll => $1, filters => \'[]\') r', [path]); return x.ok ? x.rows[0].r : []; };
let g = await get('groupDMs/' + F), ms = await list('Ann', `groupDMs/${F}/messages`);
check(`all ${N} messages are in it, each once (${all.join('+')})`, ms.filter(m => m.data.copied).length === N && ms.length === N + 1);
check('...with their times, answers and pins', ms.some(m => m.id === 'm03' && m.data.pinned && m.data.replyTo.id === 'm01' && m.data.createdAt.$t === T - 100000 + 10));
check('...and one line that says who forked it', ms.filter(m => m.data.system === 'fork' && m.data.uid === 'Coco' && m.data.createdAt.$t > T - 5000).length === 1);
check('it is a group with both', g.name === 'Plan' && g.ownerId === 'Coco' && [...g.participants].sort().join() === 'Ann,Coco' && g.autoDelete === false && g.lastMessage.username === 'Coco', JSON.stringify(g));
check('nobody else reads it', (await list('Ben', `groupDMs/${F}/messages`)).length === 0 && (await get('groupDMs/' + F, 'Ben')) === null);
await w('Coco', { path: 'users/Coco', update: {} });
await w('server', { path: 'groupDMs/' + F, update: { participants: ['Ann', 'Coco', 'Cid'] } });
check('somebody added later reads everything', (await list('Cid', `groupDMs/${F}/messages`)).length === N + 1);
check('they write in it like in every group', await w('Ann', { path: `groupDMs/${F}/messages/new1`, transforms: [{ field: 'createdAt', serverTime: true }], set: { uid: 'Ann', username: 'Ann', text: 'hi' } }) === 'ok');
check('...and the old conversation stays as it was', (await list('Ann', 'dms/Ann_Coco/messages')).length === N && !(await get('dms/Ann_Coco/messages/m01')).copied);
r = await fork('server', { who: 'Coco', kind: 'gdm', src: id('q'), fid: id('G') }); g = await get('groupDMs/' + id('G'));
check('a group chat: everybody who still has an account', r.n === 1 && r.next === null && [...g.participants].sort().join() === 'Ann,Ben,Coco' && g.iconUrl === 'https://x/y.png' && g.name === null);
check('not one they aren\'t in', typeof await fork('server', { who: 'Coco', kind: 'dm', src: 'Ann_Ben', fid: id('H') }) === 'string' && (await get('groupDMs/' + id('H'))) === null);
check('...nor its messages into a fork of theirs', typeof await fork('server', { who: 'Coco', kind: 'dm', src: 'Ann_Ben', fid: F, at: { $t: T + 9 }, id: 'z' }) === 'string');
check('...nor into a group they aren\'t in', typeof await fork('server', { who: 'Coco', kind: 'dm', src: 'Ann_Coco', fid: 'other', at: { $t: T + 9 }, id: 'z' }) === 'string');
const rec = await as(db, 'server', 'select public.fx_recap(who => $1, zone => $2, from_ms => $3, to_ms => $4) r', ['Ann', 'UTC', T - 1e9, T + 1e9]);
check('a yearly overview counts each message once', rec.ok && rec.rows[0].r.total === Math.floor(N / 2) + 1, JSON.stringify(rec.ok ? rec.rows[0].r.total : rec.error));

section('the file once more');
const again = await db.exec(fs.readFileSync(`${SQL_DIR}/${last}`, 'utf8')).catch(e => e.message);
const line = Array.isArray(again) ? again.filter(x => x.rows && x.rows.length).at(-1).rows.map(x => x.Result).join(' | ') : again;
check(line, /^OK\. SQL \d+ is in/.test(line) && !/Repaired/.test(line));
summary();
