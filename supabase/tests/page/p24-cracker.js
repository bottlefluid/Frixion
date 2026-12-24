// The Cracker tag in the page: only for someone who has every egg there is right now (the user, 2026-12-21).
const { check, wait, until } = T;
check('Sumi logs in', await T.login('Sumi'));
await wait(1500); document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const all = EGGS.map(e => e.id), missing = ['tabhopper', 'manytitles'], real = EGGS.length;
// (eggs that only this page has, for "new ones were added since")
const more = n => { EGGS.length = real; for (let i = 0; i < n; i++) EGGS.push({ id: 'extra' + i, t: 'e', name: 'Extra', how: '', hint: '' }); };
const reload = async () => { eggFoundSet = new Set(); eggsLoadPromise = null; eggsLoaded = false; document.querySelectorAll('.egg-toast').forEach(t => t.remove()); await loadEggs(); await wait(150); };
const said = () => [...document.querySelectorAll('.egg-toast')].map(t => t.innerText.replace(/\s+/g, ' ')).join(' | ');
try {
  await T.put('eggs/Sumi', { found: all });
  await T.patch('users/Sumi', { cracker: 140, crackerTold: null });
  check('the profile arrives', !!await until(() => myProfile.cracker === 140));
  more(2); await reload();
  check('a tag from long ago: the tag is off, and nothing is said', !hasCracker(myProfile) && said() === '', said());
  await T.patch('users/Sumi', { cracker: real }); await until(() => myProfile.cracker === real); await reload();
  check('two eggs were added since: the tag is off, everywhere', !hasCracker(myProfile) && crackerTag(myProfile) === '' && !/cracker-tag/.test(roleTag(myProfile)));
  check('...and Frixion says why', /2 new ones were added/.test(said()), said());
  await reload();
  check('...once', said() === '', said());
  check('...on every device', !!await until(async () => (await db.collection('users').doc('Sumi').get()).data().crackerTold === real));
  more(5); await reload();
  check('...and not again when even more are added', said() === '', said());
  more(0);
  await T.put('eggs/Sumi', { found: all.filter(id => !missing.includes(id)) }); await T.patch('users/Sumi', { cracker: EGGS.length - 2 });
  await until(() => myProfile.cracker === EGGS.length - 2); await reload();
  renderEggSettings();
  check('...and so does the egg list in Settings', /Find the last 2 to get them back/.test($('egg-block').textContent), $('egg-block').querySelector('.egg-sub').textContent);
  const a = await orbsCall('egg', { egg: missing[0] }), b = await orbsCall('egg', { egg: missing[1] });
  check('finding both gives it back', !a.cracker && b.cracker === true && !!await until(() => hasCracker(myProfile)) && /cracker-tag/.test(roleTag(myProfile)), { a: a.cracker, b: b.cracker, c: myProfile.cracker });
  await T.patch('users/Sumi', { cracker: true });
  check('a tag from before this counts as gone', !!await until(() => myProfile.cracker === true) && crackerTag(myProfile) === '');
  await reload();
  check('...but comes back by itself for someone who has every egg', !!await until(() => hasCracker(myProfile)) && said() === '', { c: myProfile.cracker, said: said() });
} finally {
  more(0); await T.put('eggs/Sumi', { found: [] }); await T.patch('users/Sumi', { cracker: null, crackerTold: null });
}
return T.report();
