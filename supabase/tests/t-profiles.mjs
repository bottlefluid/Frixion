// Tests for who gets what of a profile (SQL 026): the part everyone gets, an Admin's, and what may be asked of someone else's profile.
// With SQL_UPTO=25 only what the page does is checked: it has to work before 026 is run too.
import fs from 'node:fs';
import { makeDb, as, uidOf, section, check, allow, deny, summary, SQL_DIR } from './harness.mjs';
const db = await makeDb(), J = JSON.stringify, NEW = !!(await db.query("select to_regprocedure('fx.public_profile(jsonb)') r")).rows[0].r;
if (NEW) await db.exec(fs.readFileSync(`${SQL_DIR}/${fs.readdirSync(SQL_DIR).find(f => f.startsWith('026'))}`, 'utf8'));   // (run a second time)

// Bob has every field there is. PRIV is in everything nobody else may get.
const PRIV = 'zz-private', soon = Date.now() + 9e8, day = { $t: 1700000000000 };
const secret = {
  friends: ['Cat', 'Dan', PRIV], incomingRequests: ['Eve', PRIV], outgoingRequests: ['Fay', PRIV], securityLog: [{ kind: PRIV, by: 'Owner', at: 1 }], loanWith: ['Dan', PRIV], loanNext: { Dan: PRIV },
  refCode: PRIV, referredBy: PRIV, referral: { friends: 2, earned: PRIV }, redirectUrl: PRIV, redirectNonce: PRIV, redirectAt: PRIV, ownerGrantedBy: PRIV, purgePerm: PRIV, subAutoRenew: PRIV, bankBricked: PRIV,
  dailyStats: { messagesSent: PRIV }, questsDate: PRIV, claimedQuestsToday: [PRIV], delivery: { chosenMs: PRIV }, holiday: { upgrades: PRIV }, forcedTheme: { id: PRIV }, shopGiftIn: { from: PRIV }, giftIn: { from: PRIV },
  ggTradeIn: { from: PRIV }, chessIn: { from: PRIV }, slapIn: { from: PRIV }, avatarSaves: [{ name: PRIV }], equippedTheme: PRIV, equippedMusic: PRIV, equippedPing: PRIV, equippedFont: PRIV, equippedBadge: PRIV, theme: PRIV,
  status: PRIV, crackerTold: PRIV, mustChangePassword: PRIV, rpc: { enabled: PRIV }, autocorrect: PRIV, customKeyboard: PRIV, keyboardQuickButtons: PRIV, quickTexts: [PRIV], a11yNoShake: PRIV, a11yEpilepsy: PRIV,
  a11yNoRepeatEggs: PRIV, a11yCoOwnerEditShop: PRIV, a11yLiquidGlass: PRIV, a11yGlassTune: { blur: PRIV }, appIcon: PRIV, quickOpen: [PRIV], overlayKeybind: PRIV, hideAppPrompt: PRIV, aFieldOfLater: PRIV,
};
const forStaff = { banned: false, banReason: PRIV, bannedUntil: null, mutedUntil: 5, muteReason: PRIV, cfOwner: false };
const shown = {
  createdAt: day, displayName: 'Bobby', pronouns: 'they', bio: 'hi', nameGradient: ['#ffffff', '#000000'], avatarUrl: 'https://p/x.png', avatarColor: '#5865f2', bannerColor: '#111111', bannerImage: 'https://p/b.png',
  owner: false, coowner: false, op: false, sfMode: false, customRank: 'r1', staffBadges: ['helper'], cracker: 9, premiumUntil: soon, subPlan: 'plus', subUntil: soon, subMigrated: true, dnd: true, credit: 40,
  equippedDecoration: 'd1', equippedMask: 'm1', equippedNameplate: 'n1', equippedProfileEffect: 'e1', equippedProfileFrame: 'f1', equippedBanner: 'fire', equippedBadges: ['b1'], equippedTitle: 'ttl_a',
  avatar: { colors: { head: '#ffffff' }, wear: ['hat'], moves: { walk: 'cape' }, emotes: ['dance'] }, orbs: 123456, infOrbs: false,
};
const Bob = {
  ...secret, ...forStaff, ...shown, hideOrbs: false, hideGarden: false,
  stats: { gameMinutes: 600, giftsGiven: 3, messagesSent: PRIV, gameAt: PRIV }, chess: { pts: 55, wins: 4, losses: PRIV, games: PRIV }, casino: { wagered: 20000000, open: PRIV, fair: { c: PRIV } }, buffs: { given: 70000, gifts: PRIV, got: PRIV },
  favorites: ['themes:water', 'themes:rock', 'masks:m2', 'titles:ttl_x', 'nameplates:np1', 'banners:sun', 'avatar:cap'],
  ownedBadges: ['b1', PRIV, 'ttl_a'], ownedThemes: ['water', PRIV], ownedBanners: ['fire', PRIV], ownedDecorations: ['d1', 'm2', PRIV], ownedNameplates: [PRIV], ownedProfileEffects: [PRIV], ownedProfileFrames: [PRIV], ownedMusic: [PRIV],
  ownedPings: [PRIV], ownedFonts: [PRIV], ownedAvatar: ['hat', 'cape', 'dance', 'cap', PRIV],
  deliveries: [{ id: PRIV, cat: 'nameplates', item: 'np1', price: 500, paid: [{ src: 'card', last4: PRIV }] }, { id: PRIV, cat: 'bundles', item: PRIV, grant: { banners: ['sun', PRIV] } }, { id: PRIV, cat: 'themes', item: PRIV }],
  tb: { ggUnlocked: 3, ggPlots: [{ seed: 'carrot' }, null], ggPets: ['cat'], ggSheckles: 50, ggInfSheckles: false, ggBackpack: { seeds: { carrot: 2 } }, ggInventory: [PRIV], cookies: PRIV, dwRev: PRIV },
};
const part = {   // exactly what everyone signed in gets of Bob
  username: 'Bob', authUid: uidOf('Bob'), ...shown, hideOrbs: false, hideGarden: false, stats: { gameMinutes: 600, giftsGiven: 3 }, chess: { pts: 55, wins: 4 }, casino: { wagered: 20000000 },
  favorites: Bob.favorites, ownedBadges: ['b1', 'ttl_a'], ownedThemes: ['water'], ownedDecorations: ['m2'], ownedAvatar: ['cap', 'cape', 'dance', 'hat'],
  deliveries: [{ cat: 'nameplates', item: 'np1' }, { cat: 'banners', item: 'sun' }],
  tb: { ggUnlocked: 3, ggPlots: [{ seed: 'carrot' }, null], ggPets: ['cat'], ggSheckles: 50, ggInfSheckles: false, ggBackpack: { seeds: { carrot: 2 } } },
};
const people = { Owner: { owner: true }, Coo: { coowner: true }, Ann: { op: true }, Sf: { op: true, sfMode: true }, BanAnn: { op: true, banned: true }, Bob, Cat: { friends: ['Bob'] }, Dan: {}, Eve: { outgoingRequests: ['Bob'] },
  Fay: { incomingRequests: ['Bob'] }, Ban: { banned: true, banReason: 'x' }, Zed: { friends: [], incomingRequests: [], outgoingRequests: [] } };
for (const [n, x] of Object.entries(people)) {
  await db.query('insert into accounts(id,data) values($1,$2)', [uidOf(n), { username: n }]);
  await db.query('insert into users(id,data) values($1,$2)', [n, { username: n, authUid: uidOf(n), orbs: 100, ...x }]);
}
const c = (w, ...ws) => as(db, w, 'select public.fx_commit($1::jsonb) r', [J(ws)]);
const get = (w, p) => as(db, w, 'select public.fx_get($1) r', [p]).then(r => (r.ok ? r.rows[0].r : { error: r.code }));
const list = (w, coll, f = []) => as(db, w, 'select public.fx_query($1,$2::jsonb) r', [coll, J(f)]).then(r => (r.ok ? r.rows[0].r : { error: r.code }));
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v), same = (a, b) => J(sorted(a)) === J(sorted(b));
const off = (a, b) => Object.keys({ ...a, ...b }).filter(k => !same((a || {})[k], (b || {})[k])).map(k => [k, (a || {})[k]]);
const names = l => (Array.isArray(l) ? l.map(x => x.id).sort().join() : J(l));
const upd = (n, fields) => ({ path: 'users/' + n, updatePaths: Object.entries(fields).map(([k, v]) => [k.split('.'), v]) });
const lists = (n, ...tf) => ({ path: 'users/' + n, updatePaths: [], transforms: tf.map(([op, f, v]) => ({ field: [f], [op]: v })) });
const add = (f, v) => ['arrayUnion', f, [v]], cut = (f, v) => ['arrayRemove', f, [v]];

if (NEW) {
  section('What everyone gets of a profile');
  const row = (await db.query("select updated_at::text u from users where id = 'Bob'")).rows[0].u, dan = await get('Dan', 'users/Bob');
  check('someone else gets exactly the public part', same(dan.data, part), off(dan.data, part));
  check('...with nothing private in it', !J(dan).includes(PRIV));
  check('...and the time of the real profile', dan.exists === true && dan.updatedAt === row, [dan.updatedAt, row]);
  for (const w of ['Cat', 'Ban', 'BanAnn', 'Nobody']) check(`${{ Cat: 'a friend', Ban: 'a banned person', BanAnn: 'a banned Admin', Nobody: 'a sign-in without a profile' }[w]} gets the same`, same((await get(w, 'users/Bob')).data, part));
  const load = await as(db, 'Dan', 'select public.fx_load($1::jsonb) r', [J([{ path: 'users/Bob' }, { path: 'users/Dan' }, { coll: 'users', filters: [] }])]);
  check('...and many reads in one answer give no more', load.ok && !J(load.rows).includes(PRIV) && J(load.rows).includes('Bobby'), load);
  check('Bob gets the whole of it', (await get('Bob', 'users/Bob')).data.securityLog.length === 1 && same((await get('Bob', 'users/Bob')).data, { username: 'Bob', authUid: uidOf('Bob'), ...Bob }));
  check('the list of everyone: only your own profile', names(await list('Dan', 'users')) === 'Dan' && names(await list('Ban', 'users')) === 'Ban' && names(await list('Nobody', 'users')) === '');
  check('...also by what is in it', names(await list('Dan', 'users', [[['friends'], 'array-contains', 'Dan']])) === '' && names(await list('Dan', 'users', [[['banned'], '==', true]])) === '');
  check('...and straight from the table', names((await as(db, 'Dan', 'select id from public.users')).rows) === 'Dan');
  check('signed out: nothing, not even whether a name is taken', (await get(null, 'users/Bob')).error === '42501' && (await get(null, 'users/Freename')).error === '42501');

  section('Hidden Orbs, a hidden garden and the like');
  const now = async (fields, w = 'Dan') => { await c('server', { ...upd('Bob', Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))), transforms: Object.keys(fields).filter(k => fields[k] === undefined).map(k => ({ field: [k], delete: true })) }); return (await get(w, 'users/Bob')).data; };
  let d = await now({ hideOrbs: true, hideGarden: true });
  check('neither Orbs nor what was bet, no garden, and the page can see that they are hidden', !['orbs', 'infOrbs', 'casino', 'buffs', 'tb'].some(k => k in d) && d.hideOrbs === true && d.hideGarden === true, d);
  d = await now({ equippedTitle: 'ttl_e_highroller' }); check('a title that counts Orbs still shows, with its goal instead of the number', same(d.casino, { wagered: 10000000 }) && !d.buffs && !('orbs' in d), d.casino);
  d = await now({ equippedTitle: 'ttl_e_generous' }); check('...the same for gifts', same(d.buffs, { given: 50000 }) && !d.casino, d.buffs);
  d = await now({ equippedTitle: 'ttl_e_philanthropist' }); check('...and one that isn\'t earned gets nothing', !d.buffs && !d.casino, d.buffs);
  d = await now({ equippedTitle: 'ttl_a', hideOrbs: undefined, hideGarden: undefined, credit: undefined }); check('a loan and no credit yet: 0, not with whom', d.credit === 0 && !('loanWith' in d), d.credit);
  for (const [what, fake] of [['a map', { b9: 1, ttl_z: 1 }], ['text', 'ttl_z'], ['a map in a list', [{ b9: 1, ttl_z: 1 }]]]) { d = await now({ equippedTitle: 'ttl_z', equippedBadges: ['b9'], ownedBadges: fake }); check(`${what} in place of the list of badges owns none`, d.ownedBadges === undefined, d.ownedBadges); }
  d = await now({ equippedBadges: undefined, ownedBadges: ['b1', 'b2', 'ttl_a'] }); check('someone who never picked badges shows all of them', same(d.ownedBadges, ['b1', 'b2', 'ttl_a']), d.ownedBadges);
  d = await now({ favorites: Array.from({ length: 500 }, (_, i) => 'themes:t' + i) }); check('a wish list of at most 400', d.favorites.length === 400 && d.favorites[399] === 'themes:t399', d.favorites.length);
  d = await now({ terminated: { mode: 'fake', by: 'Owner', nonce: 1 } }); check('a fake deletion doesn\'t show', !('terminated' in d), d.terminated);
  d = await now({ terminated: { mode: 'real', by: 'Owner', nonce: 1 } }); check('a real one does, without who did it', d.terminated === true, d.terminated);
  await c('server', { path: 'users/Bob', set: { username: 'Bob', authUid: uidOf('Bob'), ...Bob } });
  let odd = [];
  for (const k of [...Object.keys(Bob), 'infOrbs']) for (const v of [null, 5, 'x:y', true, [], {}, [1, null, { a: 1 }, 'themes:water', ['z']], { mode: [1], wear: 5, ggPlots: 'x', given: 'x', wagered: [] }]) {
    const r = await db.query('select fx.public_profile($1::jsonb) p, fx.admin_profile($1::jsonb) a', [J({ ...Bob, [k]: v })]).catch(e => ({ e: e.message }));
    if (r.e || !r.rows[0].p || !r.rows[0].a || (k in secret ? J(r.rows[0].p).includes(PRIV) : 0)) odd.push([k, v, r.e]);
  }
  check('a strange value in any field never makes a profile unreadable', !odd.length, odd);

  section('Frixion staff');
  for (const w of ['Owner', 'Coo', 'server']) check(`${{ Owner: 'the Owner', Coo: 'a Co-Owner', server: 'the server' }[w]} gets all of it`, J((await get(w, 'users/Bob')).data).includes(PRIV) && (await list(w, 'users')).length === 12);
  const admin = { ...part, ...forStaff };
  for (const w of ['Ann', 'Sf']) { const a = (await get(w, 'users/Bob')).data; check(`${w === 'Ann' ? 'an Admin' : '...also in /sfmode'} gets the ban, the mute and the Orbs too, and no more`, same(a, admin), off(a, admin)); }
  await c('server', upd('Bob', { hideOrbs: true, terminated: { mode: 'fake', by: 'Owner', nonce: 1 } }));
  const a = (await get('Ann', 'users/Bob')).data; check('...hidden Orbs too, and that the account is being deleted, not by whom', a.orbs === 123456 && same(a.terminated, { mode: 'fake' }), [a.orbs, a.terminated]);
  const all = await list('Ann', 'users'), mine = all.find(x => x.id === 'Bob');
  check('the Players list has that part of everyone', all.length === 12 && same(mine.data, a) && mine.updatedAt === (await get('Ann', 'users/Bob')).updatedAt, [all.length, off(mine.data, a)]);
  check('...can be filtered by it, and not by the rest', names(await list('Ann', 'users', [[['banned'], '==', true]])) === 'Ban,BanAnn' && names(await list('Ann', 'users', [[['friends'], 'array-contains', 'Cat']])) === '');
  check('a banned Admin only has the own profile left', names(await list('BanAnn', 'users')) === 'BanAnn');
  check('nobody gets that list any other way', names((await as(db, 'Ann', 'select id from public.users')).rows) === 'Ann' && !((await as(db, 'Dan', 'select * from fx.admin_people()')).rows || []).length);
  await c('server', { path: 'users/Bob', set: { username: 'Bob', authUid: uidOf('Bob'), ...Bob } });
}

section('Friends and blocking, as the page does them');
await allow('Dan sends Zed a friend request', c('Dan', lists('Dan', add('outgoingRequests', 'Zed')), lists('Zed', add('incomingRequests', 'Dan'))));
await allow('...takes it back', c('Dan', lists('Dan', cut('outgoingRequests', 'Zed')), lists('Zed', cut('incomingRequests', 'Dan'))));
await allow('...sends it again', c('Dan', lists('Dan', add('outgoingRequests', 'Zed')), lists('Zed', add('incomingRequests', 'Dan'))));
await allow('Zed accepts it', c('Zed', lists('Zed', add('friends', 'Dan'), cut('incomingRequests', 'Dan')), lists('Dan', add('friends', 'Zed'), cut('outgoingRequests', 'Zed'))));
check('...both have the other one now', same((await get('Zed', 'users/Zed')).data.friends, ['Dan']) && same((await get('Dan', 'users/Dan')).data.friends, ['Zed']));
await allow('Dan removes Zed', c('Dan', lists('Dan', cut('friends', 'Zed')), lists('Zed', cut('friends', 'Dan'))));
await allow('Bob says no to Eve', c('Bob', lists('Bob', cut('incomingRequests', 'Eve')), lists('Eve', cut('outgoingRequests', 'Bob'))));
await allow('Dan blocks Bob: off all of Bob\'s lists', c('Dan', lists('Dan', cut('friends', 'Bob'), cut('incomingRequests', 'Bob'), cut('outgoingRequests', 'Bob')), lists('Bob', cut('friends', 'Dan'), cut('incomingRequests', 'Dan'), cut('outgoingRequests', 'Dan'))));
check('...and nothing else changed on that profile', same((await get('server', 'users/Bob')).data, { username: 'Bob', authUid: uidOf('Bob'), ...Bob, friends: ['Cat', PRIV], incomingRequests: [PRIV] }));

if (NEW) {
  section('Nothing else can be asked of someone else\'s profile');
  const said = await c('Dan', lists('Zed', cut('friends', 'Dan')));
  check('the answer to a save tells nothing of the other profile', said.ok && said.rows[0].r[0].data === null && !!said.rows[0].r[0].updatedAt, said);
  const tries = {
    'a value it already has': upd('Bob', { banReason: PRIV }), 'another value': upd('Bob', { banReason: 'x' }), 'a number that changes nothing': { path: 'users/Bob', updatePaths: [], transforms: [{ field: ['orbs'], maximum: 5 }] },
    'someone who already is a friend': lists('Bob', add('friends', 'Cat')), 'someone else as a friend': lists('Bob', add('friends', 'Eve')), 'something that is no list': upd('Zed', { friends: 5 }), 'the same in the other form': { path: 'users/Zed', update: { friends: [] } },
    'two changes in one': { path: 'users/Zed', updatePaths: [], transforms: [{ field: ['friends'], arrayRemove: ['Dan'], maximum: 5 }] }, 'a request with something added': { ...upd('Bob', { credit: 40 }), transforms: [{ field: ['incomingRequests'], arrayUnion: ['Dan'] }] },
    'an empty merge': { path: 'users/Bob', set: {}, merge: true }, 'a whole new profile': { path: 'users/Bob', set: { username: 'Bob' } }, 'making it again': { path: 'users/Bob', create: { username: 'Bob' } }, 'deleting it': { path: 'users/Bob', delete: true },
  };
  for (const [l, w] of Object.entries(tries)) { const r = await c('Dan', w); check(`${l}: refused, always with the same answer`, !r.ok && r.code === '42501' && r.error === 'permission denied', r); }
  await deny('an Admin asks for more than an Admin\'s fields', c('Ann', upd('Bob', { equippedTitle: 'x' })));
  await deny('...or puts someone else on a friends list', c('Ann', lists('Bob', add('friends', 'Eve'))));
  const t = await as(db, 'Dan', 'update public.users set data = data || \'{"friends": 1}\' where id = \'Zed\'');
  check('the table itself can\'t be written either', !t.ok || t.count === 0, t);
  await deny('...nor by an Admin', as(db, 'Ann', "update public.users set data = data || '{\"orbs\": 1}' where id = 'Zed'"));
}
await deny('a friend without a request', c('Dan', lists('Zed', add('friends', 'Dan'))));
for (const w of ['Nobody', null, 'Ban']) await deny(`${w === null ? 'signed out' : w === 'Ban' ? 'a banned person' : 'a sign-in without a profile'}: no friend request`, c(w, lists('Zed', add('incomingRequests', String(w)))));

section('Staff, signing up and saving still work');
await allow('an Admin bans Zed', c('Ann', upd('Zed', { banned: true, banReason: 'x' })));
await allow('...lifts it', c('Ann', upd('Zed', { banned: false, banReason: '' })));
await allow('...times Zed out and gives Zed Orbs', c('Ann', { path: 'users/Zed', updatePaths: [[['mutedUntil'], 5], [['muteReason'], 'x']], transforms: [{ field: ['orbs'], increment: 5 }] }));
check('...which counted', (await get('server', 'users/Zed')).data.orbs === 105);
await deny('an Admin bans the Owner', c('Ann', upd('Owner', { banned: true })));
await allow('a Co-Owner takes off Bob\'s title', c('Coo', upd('Bob', { equippedTitle: null })));
const own = await allow('Bob saves a game', c('Bob', upd('Bob', { 'tb.cookies': 1000 })));
check('...and gets the whole profile back', own.ok && own.rows[0].r[0].data.tb.cookies === 1000 && J(own.rows[0].r[0].data).includes(PRIV));
const prof = n => ({ username: 'Newbie', authUid: uidOf(n), orbs: 50, friends: [], createdAt: { $t: Date.now() } }), join = n => c(n, { path: 'users/Newbie', set: prof(n), exists: false }, { path: 'accounts/' + uidOf(n), set: { username: 'Newbie', at: 1 } });
check('is a name free? yes', (await get('Nova', 'users/Newbie')).exists === false);
const up = await allow('someone new signs up', join('Nova'));
check('...and gets the new profile back', up.ok && (up.rows[0].r[0].data || {}).username === 'Newbie');
check('is it free now? no', (await get('Olga', 'users/Newbie')).exists === true);
await deny('...and nobody else can take it', join('Olga'));
const at = (await get('Dan', 'users/Zed')).updatedAt;
await allow('a save that also read Zed\'s profile goes through', c('Dan', { path: 'users/Zed', verify: true, updatedAt: at }, upd('Dan', { bio: 'x' })));
await allow('Zed changes something', c('Zed', upd('Zed', { bio: 'y' })));
await deny('...and not when Zed changed something meanwhile', c('Dan', { path: 'users/Zed', verify: true, updatedAt: at }, upd('Dan', { bio: 'z' })));
process.exit(summary() ? 1 : 0);
