// The Cracker tag in the page: only for someone who has every egg there is right now (the user, 2026-12-21).
const { check, wait, until } = T;
check('Sumi logs in', await T.login('Sumi'));
await wait(1500); document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
const all = EGGS.map(e => e.id), missing = ['tabhopper', 'bigdreams'], TOLD = 'frixion_cracker_told';
const reload = async () => { eggFoundSet = new Set(); eggsLoadPromise = null; eggsLoaded = false; document.querySelectorAll('.egg-toast').forEach(t => t.remove()); await loadEggs(); await wait(150); };
const said = () => [...document.querySelectorAll('.egg-toast')].map(t => t.innerText.replace(/\s+/g, ' ')).join(' | ');
try {
  localStorage.removeItem(TOLD);
  await T.put('eggs/Sumi', { found: all.filter(id => !missing.includes(id)) });
  await T.patch('users/Sumi', { cracker: EGGS.length - 2 });
  check('the profile arrives', !!await until(() => myProfile.cracker === EGGS.length - 2));
  await reload();
  check('two eggs were added since: the tag is off, everywhere', !hasCracker(myProfile) && crackerTag(myProfile) === '' && !/cracker-tag/.test(roleTag(myProfile)));
  check('...and Frixion says why', /2 new ones were added/.test(said()), said());
  await reload();
  check('...once', said() === '', said());
  renderEggSettings();
  check('...and so does the egg list in Settings', /Find the last 2 to get them back/.test($('egg-block').textContent), $('egg-block').querySelector('.egg-sub').textContent);
  const a = await orbsCall('egg', { egg: missing[0] }), b = await orbsCall('egg', { egg: missing[1] });
  check('finding both gives it back', !a.cracker && b.cracker === true && !!await until(() => hasCracker(myProfile)) && /cracker-tag/.test(roleTag(myProfile)), { a: a.cracker, b: b.cracker, c: myProfile.cracker });
  await T.patch('users/Sumi', { cracker: true });
  check('a tag from before this counts as gone', !!await until(() => myProfile.cracker === true) && crackerTag(myProfile) === '');
  await reload();
  check('...but comes back by itself for someone who has every egg', !!await until(() => hasCracker(myProfile)) && said() === '', { c: myProfile.cracker, said: said() });
} finally {
  await T.put('eggs/Sumi', { found: [] }); await T.patch('users/Sumi', { cracker: null }); localStorage.removeItem(TOLD);
}
return T.report();
