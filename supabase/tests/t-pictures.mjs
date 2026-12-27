// Picture moderation (functions/_lib/frixion-pictures.js and supabase/sql/027): what is refused, what goes through, and every way around
// it that came to mind. The real server file and the real SQL in memory, with a made-up Cloudinary and made-up AIs (local/pictures.mjs).
// Run: node t-pictures.mjs (see harness.mjs). SQL_UPTO=26: how it is before the new SQL has run.
process.env.PICTURES = 'real';
const { makeDb, as, uidOf, section, check, summary } = await import('./harness.mjs');
const { world, png, jpg, gif, mp4 } = await import('../local/pictures.mjs');
const LOCKED = !(Number(process.env.SQL_UPTO) < 27);

const SB = 'http://supabase.test', W = 'http://world.test', db = await makeDb();
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
let line = Promise.resolve(), w = world(), discord = null;
async function rpc(name, args) {
  const keys = Object.keys(args), vals = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  const p = line.then(() => as(db, 'server', `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, vals));
  line = p.catch(() => {});
  return p;
}
const alive = setInterval(() => {}, 1000);
globalThis.fetch = async (input, init = {}) => {
  const url = String(input.url || input);
  if (url.startsWith(SB)) { const r = await rpc(url.split('/').pop(), JSON.parse(init.body || '{}')); return r.ok ? J(r.rows[0].r) : J({ code: r.code, message: r.error }, 400); }
  if (url.startsWith(W)) return w.answer(new Request(url, init));
  if (url.startsWith('http://self.test/')) return server.onRequest({ request: new Request(url, init), env: ENV(), params: { path: url.split('/api/admin/')[1].split('/') } });
  if (discord) return discord(url, init);
  throw new Error('no such address here: ' + url);
};
let KEYS = { NVIDIA_1: 'nv-a', INFERAFT_1: 'inf-a' }, copies = 0, server;
const ENV = () => ({ SUPABASE_URL: SB, SUPABASE_SECRET_KEY: 'x', FIRESTORE_BEARER: 'owner', TEST_TOKENS: '1', OWNER_USERNAME: 'Root', PICTURE_TEST_URL: W, ...KEYS });
const lib = await import('../../functions/_lib/frixion-pictures.js');
async function fresh(keys = { NVIDIA_1: 'nv-a', INFERAFT_1: 'inf-a' }) { w = world(); KEYS = keys; lib._forTests.forget(); server = await import('../../functions/api/admin/[[path]].js?' + ++copies); }
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = name => { const t = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none' })}.${b64({ aud: 'liquidalt', iss: 'https://securetoken.google.com/liquidalt', sub: uidOf(name), n: name, iat: t, auth_time: t, exp: t + 3600 })}.`; };
async function post(name, body, path = 'picture') {
  const r = await server.onRequest({ request: new Request('http://self.test/api/admin/' + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ token: name && token(name), ...body }) }), env: ENV(), params: { path: path.split('/') } });
  return { status: r.status, ...(await r.json()) };
}
const look = (url, name = 'Ann') => post(name, { action: 'check', url });
async function person(name, extra = {}) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 100000, status: 'online', ...extra }]);
}
const forgive = async () => { server = await import('../../functions/api/admin/[[path]].js?' + ++copies); return (LOCKED ? db.exec("update public.picture_checks set who = '' where who <> ''") : null); };   // (or everybody here has sent too many, or too many bad ones)
for (const n of ['Ann', 'Ben', 'Mod', 'Admin', 'Cleo', 'Root']) await person(n, { Mod: { op: true, rank: 'mod' }, Admin: { op: true }, Cleo: { coowner: true, op: true }, Root: { owner: true, op: true } }[n]);
await fresh();
const same = (r, url) => r.status === 200 && r.ok === true && r.url === url;
const no = (r, why) => r.status === 400 && r.refused === why;

section('What a picture shows');
let u = w.put('image', png()), r = await look(u);
check('a harmless picture goes through', same(r, u), r);
check('both AIs have looked at it, the safety model and the one with the rules', w.asked.length === 2 && w.asked.some(a => /safety/.test(a.model)) && w.asked.some(a => /super-vl/.test(a.model)), w.asked);
for (const [mark, why] of [['nude', 'sexual'], ['minor', 'minor'], ['gore', 'gore'], ['hate', 'hate'], ['drugs', 'drugs'], ['scam', 'scam'], ['trick', 'trick']]) { check(`refused: ${mark}`, no(r = await look(w.put('image', png(`[[${mark}]]`))), why), r); await forgive(); }
await forgive();
check('a game\'s gun is fine (the safety model alone says no)', (r = await look(w.put('image', png('[[gun]]')))).ok, r);
r = await look(w.put('image', png('[[nude]]')));
check('the answer says why, in plain words', /^That isn't allowed on Frixion \(nudity or sexual content\)\.$/.test(r.error), r);
for (const n of ['Mod', 'Admin', 'Cleo', 'Root']) check(`refused for ${n} as well`, no(r = await look(w.put('image', png('[[nude]]')), n), 'sexual'), r);
await forgive();
check('nobody signed in: nothing', (r = await post('', { action: 'check', url: u })).status === 401, r);

section('Hidden in a file');
check('one bad frame in the middle of a GIF', no(r = await look(w.put('image', gif('[[3:nude]]', 8))), 'sexual'), r);
check('a harmless GIF goes through', (r = await look(w.put('image', gif('x', 60)))).ok, r);
check('... looked at in 10 places', w.asked.filter(a => /super-vl/.test(a.model)).slice(-3).reduce((n, a) => n + a.n, 0) === 10, w.asked.slice(-4));
check('only seen on white', no(r = await look(w.put('image', png('[[white:hate]]', { alpha: true }))), 'hate'), r);
check('late in a video', no(r = await look(w.put('video', mp4('[[60:gore]]'))), 'gore'), r);
check('a harmless video goes through', (r = await look(w.put('video', mp4()))).ok, r);
await forgive();
check('a voice message goes through, and no AI is asked', await (async () => { const n = w.asked.length; r = await look(w.put('video', mp4('', true))); return r.ok && w.asked.length === n; })(), r);
check('a zip goes through', (r = await look(w.put('raw', Buffer.from('PK\x03\x04....'), 'uploads/a/1/x.zip'))).ok, r);
check('a picture sent as a "file" doesn\'t', (r = await look(w.put('raw', png(), 'uploads/a/1/y.zip'))).unusable, r);
check('... nor a video', (r = await look(w.put('raw', mp4(), 'uploads/a/1/x.txt'))).unusable, r);
check('... nor an SVG', (r = await look(w.put('raw', Buffer.from('<!DOCTYPE svg [<!ENTITY a "b">]><svg xmlns="x"/>'), 'uploads/a/1/x.svg'))).unusable, r);
check('a moving PNG is refused', (r = await look(w.put('image', png('', { more: [['acTL', '\0\0\0\x02\0\0\0\0']] })))).unusable, r);
check('... and one that looks different in every program', (r = await look(w.put('image', png('', { more: [['gAMA', Buffer.from([0, 0, 1, 0])]] })))).unusable, r);
check('a long strip is looked at in pieces', await (async () => { w.asked.length = 0; r = await look(w.put('image', png('', { w: 400, h: 3200 }))); return r.ok && w.asked.filter(a => /super-vl/.test(a.model)).reduce((n, a) => n + a.n, 0) === 6; })(), w.asked);
check('a much too long one is refused', (r = await look(w.put('image', png('', { w: 100, h: 3200 })))).unusable, r);

section('Addresses');
await forgive();
const other = 'https://evil.example/x.png'; w.sites.set(other, png());
check('a link to another site isn\'t a picture here', (r = await look(other)).unusable, r);
for (const [what, bad] of [['a changed one', u.replace('/upload/', '/upload/w_100/')], ['one without its number', u.replace(/v\d+\//, '')], ['one with ..', u.replace(/v(\d+)\//, 'v$1/../')], ['somebody else\'s Cloudinary', u.replace('a97nqv9w', 'demo')], ['a script', 'javascript:alert(1)'],
  ['an unknown ending', u.replace('.png', '.xyz')], ['no text', { a: 1 }], ['one that isn\'t there', u.replace('.png', '9.png')], ['an SVG inside the address', 'data:image/svg+xml;base64,PHN2Zy8+']]) check('refused: ' + what, (r = await look(bad)).status === 400 && !r.ok, r);
await forgive();
const klipy = 'https://static.klipy.com/ii/abc/fun.gif', bad = 'https://static.klipy.com/ii/abc/bad.gif';
check('a GIF from the GIF search keeps its address', same(r = await look(klipy), klipy), r);
check('... a bad one is refused', no(r = await look(bad), 'sexual'), r);
const data = 'data:image/png;base64,' + png().toString('base64'), dataBad = 'data:image/png;base64,' + png('[[hate]]', { alpha: true }).toString('base64');
check('a sticker or emoji', same(r = await look(data), data), r);
check('... a bad one, see-through', no(r = await look(dataBad), 'hate'), r);
await forgive();

section('When an AI doesn\'t answer');
await fresh(); w.down.add('nvidia/nemotron-3.5-super-vl-120b-a12b');
check('the bigger one is busy: the next one looks', (r = await look(w.put('image', png()))).ok && w.asked.some(a => /llama/.test(a.model)), w.asked);
await fresh(); w.seers.forEach(x => w.down.add(x));
check('all of NVIDIA\'s are: Inferaft looks', no(r = await look(w.put('image', png('[[gore]]'))), 'gore') && w.asked.some(a => a.from === 'inferaft'), w.asked);
await fresh(); w.down.add('nvidia/nemotron-3.5-content-safety');
check('the safety model is: the other one is enough', (r = await look(w.put('image', png()))).ok, r);
await fresh(); w.down.add('nvidia'); w.down.add('inferaft');
r = await look(u = w.put('image', png()));
check('nobody answers: not sent, with plain words', r.status === 503 && r.unchecked && r.error === 'Pictures can\'t be checked right now. Try again in a minute.' && r.locked === LOCKED, r);
w.down.clear(); lib._forTests.forget();
check('... and a minute later it goes through', (r = await look(u)).ok, r);
await fresh({});
check('no key at all: not sent', (r = await look(w.put('image', png()))).status === 503, r);
await fresh(); w.say = () => 'Sure! This is a lovely picture.';
check('an answer that says nothing never counts as OK', (r = await look(w.put('image', png()))).status === 503, r);
w.say = ({ model }) => (/safety/.test(model) ? null : '{"see":"","sexual":0}');
check('... nor half an answer (the safety model alone decides then)', (r = await look(w.put('image', png('[[gun]]')))).status === 503, r);
let again = 0; w.say = ({ model, text }) => { if (/safety/.test(model)) return 'User Safety: unsafe\nSafety Categories: Sexual'; again += /Another check found "nudity/.test(text) ? 1 : 0; return null; };
check('the two disagree: a second look decides', (r = await look(w.put('image', png()))).ok && again === 1, { r, again });
await fresh(); w.cloudStatus = 420; r = await look(u.replace('.png', 'x.png'));
check('Cloudinary is busy: nothing is refused for that', r.status === 503 && r.unchecked, r);

if (!LOCKED) {
  section('Before SQL 27');
  await fresh();
  check('nothing is locked yet, a clear no is a no already', no(r = await look(w.put('image', png('[[nude]]'))), 'sexual'), r);
  r = await post('Root', { action: 'report' });
  check('the Owner sees that the AIs answer and that the lock is missing', r.ok && r.locked === false && r.checkers.length >= 3 && r.checkers.every(c => c.ok), r);
  clearInterval(alive); process.exit(summary() ? 1 : 0);
}

section('It stays decided');
await fresh();
u = w.put('image', png('[[nude]]', { w: 300 })); await look(u); w.asked.length = 0;
check('asked again: no, without an AI', no(r = await look(u, 'Ben'), 'sexual') && !w.asked.length, { r, a: w.asked });
const file = png('[[nude]]'), u1 = w.put('image', file), u2 = w.put('image', file); await look(u1); w.asked.length = 0;
check('the same file uploaded again: no, without an AI', no(r = await look(u2, 'Ben'), 'sexual') && !w.asked.length, { r, a: w.asked });
await forgive();
check('one that was refused can\'t be made OK, not even by the server\'s own call', await (async () => { const id = await lib.pictureId(u); await rpc('fx_picture_save', { id, ok: true, kind: 'picture', why: '', who: '', content: '', copy: '' }); return (await db.query('select ok from public.picture_checks where id = $1', [id])).rows[0].ok === false; })());
for (let i = 0; i < 6; i++) await look(w.put('image', png('[[nude]]')), 'Ben');
check('6 refused pictures in an hour: no more for that hour', (r = await look(w.put('image', png()), 'Ben')).status === 429 && /in an hour/.test(r.error), r);
check('... for the Owner too', await (async () => { for (let i = 0; i < 6; i++) await look(w.put('image', png('[[nude]]')), 'Root'); return (r = await look(w.put('image', png()), 'Root')).status === 429; })(), r);
await forgive();

section('The database takes nothing else');
const T = { $t: 0 };
const commit = (who, writes) => (who === 'server' ? rpc('fx_commit', { writes }) : as(db, who, 'select public.fx_commit($1) r', [JSON.stringify(writes)]));
const good = w.put('image', png()), unseen = w.put('image', png()), wrong = w.put('image', png('[[nude]]')), zip = w.put('raw', Buffer.from('PK\x03\x04..'), 'uploads/a/2/x.zip'), song = w.put('video', mp4('', true));
for (const x of [good, wrong, zip, song]) await look(x);
await db.query("insert into public.dms (id, data) values ('Ann_Ben', $1)", [{ participants: ['Ann', 'Ben'] }]);
let mid = 0;
const say = (who, set) => commit(who, [{ path: `dms/Ann_Ben/messages/p${++mid}`, transforms: [{ field: 'createdAt', serverTime: true }], set: { uid: who === 'server' ? 'Ann' : who, text: '', ...set } }]);
const att = (url, more = {}) => ({ attachments: [{ url, type: 'image', name: 'a.png', size: 5, ...more }] });
const goes = async (what, p) => { const x = await p; check(what, x.ok, x); }, stops = async (what, p, words = /picture/) => { const x = await p; check(what, !x.ok && words.test(x.error), x); };
await goes('a picture that was looked at', say('Ann', att(good)));
await stops('one that wasn\'t', say('Ann', att(unseen)), /hasn't been checked yet\. Reload Frixion/);
await stops('one that was refused', say('Ann', att(wrong)), /isn't allowed on Frixion/);
await stops('the server itself can\'t either', say('server', att(unseen)));
await goes('a zip', say('Ann', att(zip, { type: 'file', name: 'x.zip' })));
await stops('a zip that says it\'s a picture', say('Ann', att(zip)));
await stops('... or a video', say('Ann', att(zip, { type: 'file', name: 'x.mp4' })));
await stops('... or a voice message', say('Ann', att(zip, { type: 'file', name: 'x', voice: true })));
await goes('a song', say('Ann', att(song, { type: 'file', name: 'x.mp3' })));
await stops('a song that says it\'s a picture', say('Ann', att(song)));
await stops('a second picture behind a good one', say('Ann', { attachments: [att(good).attachments[0], att(unseen).attachments[0]] }));
await stops('the old single attachment', say('Ann', { attachment: att(unseen).attachments[0] }));
await stops('a GIF address', say('Ann', { gifUrl: 'https://evil.example/x.gif' }));
await goes('a GIF from the search', say('Ann', { gifUrl: klipy }));
await stops('a sticker nobody made', say('Ann', { sticker: { name: 'x', dataUrl: dataBad } }));
await stops('a picture that says it was deleted', say('Ann', { text: 'x', venionDeletedAttachments: [{ url: '', type: 'image', localDataUrl: dataBad }] }));
await stops('... in the message\'s own', say('Ann', { venionDeleted: true, attachments: [{ url: good, type: 'image', name: 'a', localDataUrl: dataBad }] }));
await stops('an address with a space in front', say('Ann', att(' ' + unseen)));
await goes('text with a link in it', say('Ann', { text: 'https://evil.example/x.png' }));
await goes('one of Frixion\'s own files', say('Ann', att('Icons/chess.png')));
const profile = (who, d) => commit(who, [{ path: `users/${who === 'server' ? 'Ann' : who}`, update: d }]);
await goes('a profile picture that was looked at', profile('Ann', { avatarUrl: good }));
await stops('one that wasn\'t', profile('Ann', { avatarUrl: unseen }));
for (const n of ['Mod', 'Admin', 'Cleo', 'Root']) await stops(`... nor for ${n}`, profile(n, { avatarUrl: unseen }));
await stops('a zip as a profile picture', profile('Ann', { avatarUrl: zip }));
await goes('the rest of the profile still changes', profile('Ann', { displayName: 'Annie' }));
await stops('a banner, by the server', profile('server', { bannerImage: unseen }));
for (const [tbl, d] of [['stickers', { dataUrl: dataBad }], ['customEmojis', { dataUrl: dataBad }], ['shopDecorations', { imageUrl: dataBad }], ['shopBanners', { imageUrl: other }], ['shopThemes', { x: { deep: ['\u00a0https://evil.example/x.png'] } }]]) await stops(`${tbl}, by the Owner`, commit('Root', [{ path: `${tbl}/zz`, set: { name: 'zz', price: 5, createdBy: 'Root', ...d } }]), /picture|permission/i);
await stops('... and by the server', rpc('fx_commit', { writes: [{ path: 'config/customMusic', set: { items: [{ name: 'https://fine.example', src: other }] } }] }));
await goes('... but not a name that is a link', rpc('fx_commit', { writes: [{ path: 'config/customMusic', set: { items: [{ name: 'https://fine.example', src: song }] } }] }));
await stops('a card\'s picture', rpc('fx_commit', { writes: [{ path: 'referralCodes/bank_custom_brands', set: { brands: { a: { bgImage: other } } } }] }));
check('people can\'t read or write the list', !(await as(db, 'Root', 'select * from public.picture_checks')).ok && !(await as(db, 'Root', "insert into public.picture_checks (id, ok) values (repeat('a', 64), true)")).ok && !(await as(db, 'server', "insert into public.picture_checks (id, ok) values (repeat('a', 64), true)")).ok);
check('... nor call what fills it', !(await as(db, 'Root', "select public.fx_picture_save(repeat('a', 64), true, 'picture', '', '', '', '')")).ok && !(await as(db, 'Root', "select public.fx_picture_look('[]')")).ok && !(await as(db, null, 'select public.fx_pictures_left(5)')).ok);

section('The other routes');
r = await post('Ann', { url: wrong }, 'banner');
check('a refused banner costs nothing', r.status === 400 && (await db.query("select data->>'orbs' o from public.users where id = 'Ann'")).rows[0].o === '100000', r);
r = await post('Ann', { url: good }, 'banner');
check('a good one goes on to the payment', r.needCard, r);
await goes('... and onto the profile', profile('server', { bannerImage: good }));
await db.query("insert into public.servers (id, data) values ('s1', $1)", [{ name: 'S', ownerId: 'Ann', members: ['Ann'] }]); await db.query("insert into public.channels (server_id, id, data) values ('s1', 'c1', $1)", [{ name: 'general' }]);
const secret = 'ab'.repeat(32); await db.query("insert into public.server_webhooks (server_id, id, data) values ('s1', 'h1', $1)", [{ name: 'Hook', channelId: 'c1', tokenHash: await lib.pictureId(secret), createdBy: 'Ann' }]);
const hook = async body => { const x = await post('', body, `hook/s1/h1/${secret}`); return x.id ? (await db.query('select data from public.channel_messages where id = $1', [x.id])).rows[0].data : x; };
w.sites.set('https://pics.example/me.png', png()); w.sites.set('https://pics.example/bad.png', png('[[nude]]'));
r = await hook({ content: 'hi', avatar_url: 'https://pics.example/me.png' });
check('a webhook\'s picture becomes Frixion\'s own copy', r.text === 'hi' && /^https:\/\/res\.cloudinary\.com\/a97nqv9w\/image\/upload\/v\d+\//.test(r.ext.avatar), r);
r = await hook({ content: 'hi', avatar_url: 'https://pics.example/bad.png' });
check('... a bad one is left out, the words come through', r.text === 'hi' && r.ext.avatar === '', r);
r = await hook({ content: 'hi', avatar_url: 'https://pics.example/me.png' }); w.sites.set('https://pics.example/me.png', png('[[nude]]'));
check('... and what the other site shows there later doesn\'t matter', /a97nqv9w/.test(r.ext.avatar) && /a97nqv9w/.test((await hook({ content: 'x', avatar_url: 'https://pics.example/me.png' })).ext.avatar), r);

section('Pictures from before, and the Owner Panel');
await db.exec('alter table public.users disable trigger zz_pictures; alter table public.stickers disable trigger zz_pictures; alter table public.servers disable trigger zz_pictures');
const old1 = w.put('image', png('[[gore]]')), old2 = w.put('image', png()), gone = u.replace('.png', 'gone.png');
await db.query("update public.users set data = data || $1 where id = 'Ben'", [{ avatarUrl: old1 }]); await db.query("update public.users set data = data || $1 where id = 'Mod'", [{ avatarUrl: old2, bannerImage: gone }]);
await db.query("insert into public.stickers (id, data) values ('old', $1)", [{ name: 'old', dataUrl: 'data:image/png;base64,' + png('[[nude]]').toString('base64') }]); await db.query("update public.servers set data = data || $1 where id = 's1'", [{ iconUrl: 'https://pics.example/icon.png' }]);
w.sites.set('https://pics.example/icon.png', png());
await db.exec('alter table public.users enable trigger zz_pictures; alter table public.stickers enable trigger zz_pictures; alter table public.servers enable trigger zz_pictures');
await goes('an old picture stays while the profile changes', profile('Mod', { displayName: 'M' }));
check('only the Owner', (await post('Cleo', { action: 'sweep' })).status === 403 && (await post('Ann', { action: 'report' })).status === 403);
r = await post('Root', { action: 'report' });
check('the Owner Panel sees 5 left, and what was refused', r.ok && r.left === 5 && r.locked && r.checkers.every(c => c.ok) && r.refused > 0 && Array.isArray(r.last) && !JSON.stringify(r.last).includes('http'), r);
w.down.add('nvidia'); w.down.add('inferaft'); r = await post('Root', { action: 'sweep' });
check('nobody answers: nothing is taken off', r.waiting && (await db.query("select data->>'avatarUrl' a from public.users where id = 'Ben'")).rows[0].a === old1, r);
w.down.clear(); lib._forTests.forget();
for (let i = 0; i < 4; i++) { r = await post('Root', { action: 'sweep' }); if (process.env.SHOW) console.log(r); }
const now = async (t, id) => ((await db.query(`select data from public.${t} where id = $1`, [id])).rows[0] || {}).data;
check('all of them are looked at', r.ok && r.left === 0, r);
check('the bad one is gone, the good one stays, one nobody can open is gone', !(await now('users', 'Ben')).avatarUrl && (await now('users', 'Mod')).avatarUrl === old2 && !(await now('users', 'Mod')).bannerImage, [await now('users', 'Ben'), await now('users', 'Mod')]);
check('a bad sticker is gone whole, a server\'s picture from another site is Frixion\'s copy now', !(await now('stickers', 'old')) && /a97nqv9w/.test((await now('servers', 's1')).iconUrl), await now('servers', 's1'));
const ids = [await lib.pictureId(good), await lib.pictureId(wrong), await lib.pictureId('x')]; r = await post('Ann', { action: 'known', ids });
check('what may be shown next to a game: only what was looked at', r.ok && r.known[ids[0]] === true && r.known[ids[1]] === false && r.known[ids[2]] === false, r);

section('The Discord bridge\'s note');
r = await post('', { action: 'ticket', ticket: 'a'.repeat(32) });
check('a made-up note is nothing', r.status === 404, r);
const T32 = 'b'.repeat(32); await db.query("insert into public.referral_codes (id, data) values ($1, $2)", ['pask_' + T32, { list: [good, w.put('image', png('[[nude]]')), w.put('image', png())], at: Date.now() }]);
r = await post('', { action: 'ticket', ticket: T32 });
check('a real one is looked at', JSON.stringify(r.got) === '["ok","no","ok"]', r);
await stops('a person can\'t write one', commit('Root', [{ path: 'referralCodes/pask_' + 'c'.repeat(32), set: { list: [good], at: Date.now() } }]), /permission/i);

clearInterval(alive);
process.exit(summary() ? 1 : 0);
