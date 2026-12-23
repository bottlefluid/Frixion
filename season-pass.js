// The Seasonal Pass and the events, the part that's always loaded (asked 2026-12-21): the season's clock, what the
// server says about your pass, quests, gifts and party poppers (POST /api/admin/season, functions/_lib/frixion-season.js),
// the Shop's event tab's name (it changes by itself with the date), and the little messages when a quest is done.
// The pages themselves (the pass, opening gifts, the catching game, the events' scenes) are in season-view.js and
// season.css, which only load the first time one of them is opened.
// Loaded deferred after script.js, before shop-plus.js and shop-holiday.js, which use window.FxSeason.
(() => {
  'use strict';
  const VIEW = './season-view.js?v=4', CSS = 'season.css?v=3';
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const S = { uid: '', st: null, at: 0, skew: 0, busy: null, err: '', phase: null, due: 0, view: null };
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
  // 'christmas', 'christmas-day', 'balldrop', 'newyears' or 'none'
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
    return j;
  }
  function take(j) {
    const before = S.st;
    S.st = j; S.at = Date.now(); S.err = '';
    clock(j.now);
    if (Array.isArray(j.months) && typeof loadSeasonMonths === 'function') loadSeasonMonths(j.months);   // (what this month and the ones before it added)
    tell(j, before);
    badge();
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
        } catch (e) { S.err = (e && e.message) || 'Could not reach Frixion.'; changed('error'); return null; }
        finally { S.busy = null; }
      })();
    }
    return S.busy;
  }
  const fresh = ms => !!S.st && Date.now() - S.at < ms;
  // A game just paid Orbs, which are XP too: look again soon, at most every 45 seconds
  function earned(xp) { if (Number(xp) > 0 && S.st) S.due = S.due || Math.max(Date.now() + 3000, S.at + 45 * SEC); }

  // ---------- Messages ----------
  const boxName = (kind, n) => (kind === 'popper' ? (n === 1 ? 'party popper' : 'party poppers') : (n === 1 ? 'gift' : 'gifts'));
  const xpText = n => `${Math.floor(n).toLocaleString()} XP`;
  function tell(j, before) {
    const news = Array.isArray(j.news) ? j.news : [];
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
      say(`You earned ${fmtOrbs((j.xp.endless - (before.xp.endless || 0)) * j.season.endless.orbs)} more Orbs in the Seasonal Pass.`);
    }
  }
  const ready = () => (S.st ? (S.st.ready || 0) + (S.st.prev ? S.st.prev.ready : 0) : 0);
  function badge() {
    const b = document.getElementById('pass-ready-badge'), n = ready();
    if (b) { b.classList.toggle('hidden', !n); b.textContent = n > 99 ? '99+' : n; }
  }

  // ---------- The pages (season-view.js, loaded when needed) ----------
  function view() {
    if (!S.view) {
      const css = new Promise(ok => {
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = CSS; l.onload = l.onerror = ok;
        document.head.appendChild(l);
      });
      S.view = Promise.all([import(VIEW), css]).then(([m]) => m).catch(e => { S.view = null; throw e; });
    }
    return S.view;
  }
  function openPass(el) {
    if (!el.firstChild) el.innerHTML = '<div class="hol-loading"><span class="hol-spin" aria-hidden="true"></span>Loading the Seasonal Pass...</div>';
    view().then(m => m.openPass(el)).catch(e => { console.warn('Seasonal Pass:', e); el.innerHTML = '<div class="shop-empty-state"><b>The Seasonal Pass didn\'t load</b><span>Check your connection, then open it again.</span></div>'; });
    if (!fresh(15 * SEC)) load();
  }
  function changed(why) { subs.forEach(f => { try { f(why); } catch (e) { console.warn('Season page:', e); } }); }

  // Signed in, out, or as someone else: what the server said before was about another account
  function syncUser() {
    const id = uid();
    if (id === S.uid) return;
    S.uid = id; S.st = null; S.at = 0; S.err = '';
    S.due = id ? Date.now() + 7000 : 0;   // (after everything else has loaded: this also counts "Open Frixion")
    badge(); changed('user');
  }

  // ---------- Every second ----------
  function tick() {
    syncUser();
    const id = uid();
    checkPhase();
    if (document.hidden) return;
    paintClocks();
    ticks.forEach(f => { try { f(); } catch (e) {} });
    if (!id || isOverlay()) return;
    if (S.due && Date.now() >= S.due) { S.due = 0; load(); }
    // a new day (new quests, "Open Frixion" again) while it's open
    else if (S.st && !S.busy && S.st.daily && now() >= S.st.daily.endsAt && Date.now() - S.at > MIN) S.due = Date.now() + Math.random() * 15000;
  }
  setInterval(tick, SEC);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setTimeout(syncNames, 0);

  window.FxSeason = {
    now, left, clock, call, load, fresh, earned, ready, view, openPass, eventNow, phase: phaseNow, tabName, paintClocks, boxName,
    state: () => S.st, error: () => S.err, loading: () => !!S.busy,
    itemsCame: () => changed('items'),
    onChange: f => { subs.add(f); return () => subs.delete(f); },
    onTick: f => { ticks.add(f); return () => ticks.delete(f); },
  };
})();
