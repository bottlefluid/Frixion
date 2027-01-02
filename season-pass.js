// The Seasonal Pass and the events, the part that's always loaded (asked 2026-12-21): the season's clock, what the
// server says about your pass, quests, gifts and party poppers (POST /api/admin/season, functions/_lib/frixion-season.js),
// the Shop's event tab's name (it changes by itself with the date), and the little messages when a quest is done.
// The pages themselves (the pass, opening gifts, the catching game, the events' scenes) are in season-view.js and
// season.css, which only load the first time one of them is opened.
// Loaded deferred after script.js, before shop-plus.js and shop-holiday.js, which use window.FxSeason.
(() => {
  'use strict';
  const VIEW = './season-view.js?v=17', CSS = 'season.css?v=6';
  const RECAP = './recap.js?v=4', RECAP_CSS = 'recap.css?v=3';
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const T = { el: null };                                // the Owner's test: its bar at the top
  const S = { uid: '', st: null, at: 0, skew: 0, busy: null, err: '', phase: null, due: 0, view: null, css: null, tries: 0 };
  const subs = new Set(), ticks = new Set();
  const uid = () => (typeof myUid !== 'undefined' && myUid ? String(myUid) : '');
  const isOverlay = () => typeof OVERLAY_WINDOW !== 'undefined' && !!OVERLAY_WINDOW;
  const say = (m, type) => { if (typeof toast === 'function') toast(m, type); };
  const now = () => Date.now() + S.skew;                 // the server's clock, as of its last answer
  const events = () => window.FxHolidayData || null;     // holiday-data.js, once loaded
  const eventNow = () => { const h = events(); return h ? h.eventAt(now()) : null; };
  const pad = n => String(n).padStart(2, '0');

  // 4:07 under an hour, 5:12:33 under a day, then 3d 6h
  function left(ms) {
    const s = Math.max(0, Math.ceil((Number(ms) || 0) / SEC)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    if (d) return `${d}d ${h}h`;
    return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
  }
  // Countdowns: [data-fx-until="ms"] shows the time left; [data-fx-count="ms"] fills its [data-u=d|h|m|s] numbers
  function paintClocks(root) {
    const t = now(), at = root || document;
    at.querySelectorAll('[data-fx-until]').forEach(el => { const s = left(Number(el.dataset.fxUntil) - t); if (el.textContent !== s) el.textContent = s; });
    at.querySelectorAll('[data-fx-count]').forEach(el => {
      const s = Math.max(0, Math.ceil((Number(el.dataset.fxCount) - t) / SEC));
      const v = { d: Math.floor(s / 86400), h: pad(Math.floor((s % 86400) / 3600)), m: pad(Math.floor((s % 3600) / 60)), s: pad(s % 60) };
      el.querySelectorAll('[data-u]').forEach(u => { const x = String(v[u.dataset.u]); if (u.textContent !== x) u.textContent = x; });
    });
  }

  // ---------- The event tab's name ----------
  // 'christmas', 'christmas-day', 'balldrop', 'newyears', another event's id or 'none'
  function phaseNow() {
    const h = events(), e = eventNow();
    return !h ? null : !e ? 'none' : e.id + (h.isChristmasDay(now()) ? '-day' : '');
  }
  const tabName = () => { const e = eventNow(); return e ? e.name : events() ? 'Events' : 'Christmas Event'; };
  function syncNames() {
    const name = tabName();
    document.querySelectorAll('[data-fx-event-name]').forEach(el => { if (el.textContent !== name) el.textContent = name; });
  }
  function checkPhase() {
    const p = phaseNow();
    if (p == null || p === S.phase) return;
    const was = S.phase;
    S.phase = p;
    syncNames();
    if (was == null) return;
    // it changed while Frixion was open: say so, and ask the server again (not everybody in the same second)
    if (p === 'christmas-day') say('Merry Christmas! Gifts are open in the Christmas Event.');
    if (p === 'newyears') say('Happy New Year! The New Years Event just started.');
    if ((eventNow() || {}).hello) say(eventNow().hello);
    S.due = Date.now() + 400 + Math.random() * 4000;
    changed('phase');
    if (window.FxHoliday && typeof FxHoliday.refresh === 'function') setTimeout(() => { try { FxHoliday.refresh(); } catch (e) {} }, 500 + Math.random() * 3000);
  }

  // ---------- Talking to the server ----------
  function clock(serverNow) { const n = Number(serverNow); if (n > 0) { S.skew = n - Date.now(); checkPhase(); } }
  async function call(action, body) {
    syncUser();
    const id = uid();
    const j = await orbsCall('season', { action, ...(body || {}) });
    if (uid() !== id) throw new Error('You signed out.');
    take(j);
    if ((action === 'round_start' || action === 'raid_start') && !testing() && typeof eventPlaying === 'function') eventPlaying();   // (your activity status; the Owner's tests don't show)
    return j;
  }
  function take(j) {
    const before = S.st;
    S.st = j; S.at = Date.now(); S.err = '';
    if (j.note) say(j.note);     // (what the server has to tell you, once)
    clock(j.now);
    testBar();
    if (Array.isArray(j.months) && typeof loadSeasonMonths === 'function') loadSeasonMonths(j.months, testing());   // (what this month and the ones before it added)
    tell(j, before);
    badge(); keepYear();
    changed('status');
  }
  // Asks again (what a game just paid is sent first, so its XP counts). One at a time.
  function load() {
    syncUser();
    if (!uid() || isOverlay()) return Promise.resolve(null);
    if (!S.busy) {
      S.due = 0;
      S.busy = (async () => {
        try {
          if (typeof flushEarn === 'function') { try { await flushEarn(); } catch (e) {} }
          return await call('status');
        } catch (e) { S.err = (e && e.message) || 'Could not reach Frixion.'; S.busy = null; changed('error'); return null; }   // (not loading any more: else the page would say so for good)
        finally { S.busy = null; }
      })();
    }
    return S.busy;
  }
  const fresh = ms => !!S.st && Date.now() - S.at < ms;
  // A game just paid Orbs, which are XP too: look again soon, at most every 45 seconds
  function earned(xp) { if (Number(xp) > 0 && S.st) S.due = S.due || Math.max(Date.now() + 3000, S.at + 45 * SEC); }

  // ---------- Messages ----------
  const boxName = (kind, n) => (kindEvent(kind) ? kindEvent(kind).names[n === 1 ? 0 : 1] : kind === 'popper' ? (n === 1 ? 'party popper' : 'party poppers') : (n === 1 ? 'gift' : 'gifts'));
  const xpText = n => `${Math.floor(n).toLocaleString()} XP`;
  function tell(j, before) {
    const all = Array.isArray(j.news) ? j.news : [], news = all.filter(n => !n.note);
    all.forEach(n => { if (n.note) say(n.note); });
    if (news.length && news.length <= 2) {
      news.forEach(n => {
        const got = [n.gives ? `+${n.gives} ${boxName(n.kind, n.gives)}` : '', n.orbs ? `+${fmtOrbs(n.orbs)} Orbs` : '', n.xp ? `+${xpText(n.xp)}` : ''].filter(Boolean).join(', ');
        if (n.item) { const it = limitedItems.get(n.item); say(`${n.text}. You got ${it ? it.name : 'a reward'}.`); } else say(`Done: ${n.text}${got ? `. ${got}` : ''}`);
      });
    } else if (news.length) {
      const sum = k => news.reduce((a, n) => a + (Number(n[k]) || 0), 0), g = sum('gives'), kind = (news.find(n => n.gives) || {}).kind;
      say(`${news.length} quests done. ${[g ? `+${g} ${boxName(kind, g)}` : '', sum('orbs') ? `+${fmtOrbs(sum('orbs'))} Orbs` : '', sum('xp') ? `+${xpText(sum('xp'))}` : ''].filter(Boolean).join(', ')}`);
    }
    if (before && before.season && j.season && before.season.id === j.season.id && j.xp.level > before.xp.level) {
      say(`Seasonal Pass level ${j.xp.level}.${j.ready ? ` You have ${j.ready} ${j.ready === 1 ? 'reward' : 'rewards'} to claim.` : ''}`);
    } else if (before && before.season && j.season && before.season.id === j.season.id && j.xp.endless > (before.xp.endless || 0)) {   // (past the last level)
      say(`${fmtOrbs((j.xp.endless - (before.xp.endless || 0)) * j.season.endless.orbs)} more Orbs are ready to claim in the Seasonal Pass.`);
    }
  }
  const ready = () => (S.st ? (S.st.ready || 0) + (S.st.own || 0) + (S.st.prev ? S.st.prev.ready : 0) : 0);
  function badge() {
    const b = document.getElementById('pass-ready-badge'), n = ready();
    if (b) { b.classList.toggle('hidden', !n); b.textContent = n > 99 ? '99+' : n; }
  }

  // ---------- The pages (season-view.js, loaded when needed) ----------
  const sheet = href => new Promise((ok, no) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.onload = ok; l.onerror = () => { l.remove(); no(new Error('no styles')); };
    document.head.appendChild(l);
  });
  function view() {
    if (!S.view) {
      S.css = S.css || sheet(CSS).catch(e => { S.css = null; throw e; });
      // (another address only after the script itself failed: some browsers remember that, and two copies would claim twice)
      const js = import(VIEW + (S.tries ? '&try=' + S.tries : '')).catch(e => { S.tries++; throw e; });
      S.view = Promise.all([js, S.css]).then(([m]) => m).catch(e => { S.view = null; throw e; });
    }
    return S.view;
  }
  // An event with files of its own (the server hands it over with its month's items): page is loaded as soon as the event
  // is on, for what it has all over Frixion, and view with the Shop's tab (that one also while you still have something
  // from it to open). Both get FxSeason; season-view.js asks for the view with eventView().
  const kindEvent = kind => { const h = events(); return (kind && h && h.EVENTS.find(e => e.kind === kind)) || null; };
  const E = new Map();     // file -> { mod, busy, tries, at }
  function eventFile(file, css) {
    if (!file) return null;
    if (!E.has(file)) E.set(file, { mod: null, busy: false, tries: 0, at: 0 });
    const x = E.get(file);
    if (x.mod || x.busy || Date.now() < x.at) return x.mod;
    x.busy = true;
    const look = E.get(css) || sheet(css);
    E.set(css, look);
    Promise.all([import(file + (x.tries ? '&try=' + x.tries : '')), look]).then(([m]) => { x.mod = m; if (m.start) m.start(window.FxSeason); changed('view'); }, e => { console.warn('Event:', e); x.tries++; x.at = Date.now() + 20 * SEC; if (E.get(css) === look) E.delete(css); }).then(() => { x.busy = false; });
    return null;
  }
  const eventPage = () => { const e = eventNow(); if (e && e.page && uid() && !isOverlay()) eventFile(e.page, e.css); };
  const viewEvent = () => [eventNow(), kindEvent(S.st && S.st.box && S.st.box.kind)].find(e => e && e.view) || null;
  const eventView = () => { const e = viewEvent(); return e ? eventFile(e.view, e.css) : null; };

  function openPass(el) {
    if (!el.firstChild) el.innerHTML = '<div class="hol-loading"><span class="hol-spin" aria-hidden="true"></span>Loading the Seasonal Pass...</div>';
    view().then(m => m.openPass(el)).catch(e => { console.warn('Seasonal Pass:', e); el.innerHTML = '<div class="shop-empty-state"><b>The Seasonal Pass didn\'t load</b><span>Check your connection, then open it again.</span></div>'; });
    if (!fresh(15 * SEC)) load();
  }
  // Yearly Overviews (recap.js, loaded when it's opened): the plugin's /overview <year>. A year opens on its December 31
  // (the real Owner sees the running one before that). The server decides, this only answers right away.
  const R = { mod: null, css: null, tries: 0, first: 2026, asked: '' };
  function openRecap(year) {
    const t = now(), y0 = new Date(t - 5 * HOUR).getUTCFullYear(), y = Number(year) || (t >= Date.UTC(y0, 11, 31, 5) || y0 === R.first ? y0 : y0 - 1);   // (midnight Eastern)
    if (y < R.first) return say(`Frixion started in ${R.first}.`, 'error');
    if (t < Date.UTC(y, 11, 31, 5) && !(y === y0 && typeof isRootOwnerNow === 'function' && isRootOwnerNow())) return say(`Your ${y} overview opens on December 31${y === y0 ? '' : `, ${y}`}.`);
    if (!R.mod) {
      R.css = R.css || sheet(RECAP_CSS).catch(e => { R.css = null; throw e; });
      const js = import(RECAP + (R.tries ? '&try=' + R.tries : '')).catch(e => { R.tries++; throw e; });
      R.mod = Promise.all([js, R.css]).then(([m]) => m).catch(e => { R.mod = null; throw e; });
    }
    R.mod.then(m => m.open(y)).catch(e => { console.warn('Yearly Overviews:', e); say('It didn\'t load. Check your connection, then try again.', 'error'); });
  }
  // When a year is over, the server counts it once for this person, so what they do after that stays out of it.
  function keepYear() {
    const y = (S.st && S.st.recap) || 0, key = `frx_year_${y}_${uid()}`;
    if (!y || !uid() || isOverlay() || window.frxPhone || testing() || R.asked === key) return;
    try { if (localStorage.getItem(key)) return; } catch (e) {}
    R.asked = key;
    setTimeout(() => {
      if (key !== `frx_year_${y}_${uid()}`) return;
      orbsCall('recap', { year: y, keep: true }).then(() => { try { localStorage.setItem(key, '1'); } catch (e) {} }, e => {
        if (e && e.status === 404) { try { localStorage.setItem(key, '1'); } catch (x) {} } else setTimeout(() => { if (R.asked === key) R.asked = ''; }, 10 * MIN);   // (404: they joined after it)
      });
    }, 1000 + Math.random() * 9000);
  }

  // ---------- The Owner's test ----------
  // The Owner Panel's Events tab shows them any date (frixion-season.js has how). While a test runs every answer says so,
  // now() is its date, and this bar says which one.
  const testing = () => !!(S.st && S.st.test);
  const testDate = ms => new Date(ms).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  function testBar() {
    if (!testing()) { if (T.el) { T.el.remove(); T.el = null; } return; }
    if (!T.el) {
      T.el = document.createElement('div');
      T.el.className = 'fx-test'; T.el.setAttribute('role', 'status');
      T.el.innerHTML = '<button type="button" class="fx-test-when"></button><button type="button" class="btn-secondary slim">End Test</button>';
      T.el.firstChild.onclick = () => { if (typeof openEventsTab === 'function') openEventsTab(); };
      T.el.lastChild.onclick = e => endTest(e.currentTarget);
      document.body.appendChild(T.el);
    }
    const s = testDate(now());
    if (T.el.firstChild.textContent !== s) T.el.firstChild.textContent = s;
  }
  // (loaded again afterwards, so that nothing from a date that hasn't come stays on the page)
  async function endTest(btn) {
    if (btn) btn.disabled = true;
    try { await orbsCall('season', { action: 'test_stop' }); location.reload(); }
    catch (e) { if (btn) btn.disabled = false; say((e && e.message) || 'Could not end the test.', 'error'); }
  }

  function changed(why) { subs.forEach(f => { try { f(why); } catch (e) { console.warn('Season page:', e); } }); }

  // Signed in, out, or as someone else: what the server said before was about another account
  function syncUser() {
    const id = uid();
    if (id === S.uid) return;
    if (testing()) S.skew = 0;
    S.uid = id; S.st = null; S.at = 0; S.err = '';
    testBar();
    S.due = id ? Date.now() + 7000 : 0;   // (after everything else has loaded)
    badge(); changed('user');
  }

  // The Golden Hour of April's pass: said once when it begins, also to someone who opens Frixion during it
  function golden() {
    const g = S.st && S.st.golden, t = now();
    if (!g) return;
    if (t >= g.from && t < g.until && S.gold !== g.from) { S.gold = g.from; say('It\'s the Golden Hour. All Seasonal Pass XP counts double until it ends.'); }
    if ((g.on ? t >= g.until : t >= g.from) && !S.due && !S.busy && Date.now() - S.at > 5 * SEC) S.due = Date.now() + Math.random() * 6000;
  }

  // ---------- Every second ----------
  function tick() {
    syncUser();
    const id = uid();
    checkPhase();
    if (document.hidden) return;
    eventPage();
    paintClocks();
    testBar();
    ticks.forEach(f => { try { f(); } catch (e) {} });
    if (!id || isOverlay()) return;
    golden();
    if (S.due && Date.now() >= S.due) { S.due = 0; load(); }
    // a new day (new quests) or a new month's pass (at midnight Eastern) while it's open
    else if (S.st && !S.busy && [S.st.daily, S.st.season].some(x => x && now() >= x.endsAt) && Date.now() - S.at > MIN) S.due = Date.now() + Math.random() * 15000;
  }
  setInterval(tick, SEC);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setTimeout(syncNames, 0);

  window.FxSeason = {
    now, left, clock, call, load, fresh, earned, ready, view, openPass, openRecap, eventNow, testing, testDate, endTest, take, phase: phaseNow, tabName, paintClocks, boxName, viewEvent, eventView,
    state: () => S.st, error: () => S.err, loading: () => !!S.busy,
    itemsCame: () => changed('items'),
    onChange: f => { subs.add(f); return () => subs.delete(f); },
    onTick: f => { ticks.add(f); return () => ticks.delete(f); },
  };
})();
