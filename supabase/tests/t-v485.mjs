// Tests for supabase/sql/021_v485.sql (2026-12-20): bought fonts are protected like other Shop items, and buffs and
// shopGiftIn (wish list gifts, #141) are written only by the server, while favorites stay yours to change.
import { makeDb, as, uidOf, section, allow, deny, summary } from './harness.mjs';

const db = await makeDb();
for (const [name, extra] of Object.entries({ Coo: { coowner: true }, Bob: {}, Cat: {} })) {
  await db.query('insert into public.accounts (id, data) values ($1, $2)', [uidOf(name), { username: name }]);
  await db.query('insert into public.users (id, data) values ($1, $2)', [name, { username: name, authUid: uidOf(name), orbs: 100, ...extra }]);
}
const J = x => JSON.stringify(x);
const setMe = (who, patch, target = who) => as(db, who, 'update public.users set data = data || $2::jsonb where id = $1', [target, J(patch)]);
const server = patch => as(db, 'server', "update public.users set data = data || $1::jsonb where id = 'Bob'", [J(patch)]);
const newUser = (name, extra) => as(db, name, 'insert into public.users (id, data) values ($1, $2)', [name, J({ username: name, authUid: uidOf(name), createdAt: { $t: Date.now() }, orbs: 50, ...extra })]);

section('1. Fonts');
await deny('Bob can\'t give himself a font', setMe('Bob', { ownedFonts: ['lobster'] }));
await deny('...or wear one he doesn\'t own', setMe('Bob', { equippedFont: 'lobster' }));
await allow('The server sells him one', server({ ownedFonts: ['lobster', 'nunito'] }));
await allow('Bob wears a font he owns', setMe('Bob', { equippedFont: 'lobster' }));
await deny('...but not one he still doesn\'t own', setMe('Bob', { equippedFont: 'zalgo' }));
await allow('...takes it off', setMe('Bob', { equippedFont: null }));
await allow('...and can drop one he owns', setMe('Bob', { ownedFonts: ['lobster'] }));
await deny('...but not add it back', setMe('Bob', { ownedFonts: ['lobster', 'nunito'] }));

section('2. Wish lists and buffs');
await allow('Bob favorites things (his wish list)', setMe('Bob', { favorites: ['themes:aurora', 'fonts:zalgo'] }));
await allow('...and takes them off again', setMe('Bob', { favorites: ['fonts:zalgo'] }));
await deny('Bob can\'t give himself buffs', setMe('Bob', { buffs: { given: 1000000, got: 250000 } }));
await deny('...or a fake gift notice', setMe('Bob', { shopGiftIn: { at: Date.now(), from: 'Cat', cat: 'fonts', id: 'zalgo' } }));
await allow('The server writes buffs when someone buys off a wish list', server({ buffs: { given: 0, got: 2500, gifts: 0, gotGifts: 1 }, shopGiftIn: { at: Date.now(), from: 'Cat', cat: 'fonts', id: 'zalgo' } }));
await allow('Bob still changes his bio with buffs on his profile', setMe('Bob', { bio: 'thanks Cat' }));
await deny('A new account can\'t start with buffs', newUser('New1', { buffs: { given: 1000000 } }));
await deny('...or with fonts', newUser('New2', { ownedFonts: ['zalgo'] }));
await deny('...or wearing one', newUser('New3', { equippedFont: 'zalgo' }));
await allow('...but can start with favorites', newUser('New4', { favorites: ['fonts:zalgo'] }));
await allow('A Co-Owner can still edit someone\'s buffs (staff editing is unchanged)', setMe('Coo', { buffs: { given: 0, got: 0 } }, 'Cat'));

process.exit(summary() ? 1 : 0);
