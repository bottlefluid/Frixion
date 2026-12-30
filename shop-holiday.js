// The Shop's event tab (request #128, v4.86; Christmas Event, Frixion Ball Drop and New Years Event since 2026-12-21).
// It shows the event that's on (holiday-data.js's EVENTS: the tab changes by itself with the date): the big picture with
// the countdowns, Christmas Day's gifts or the party poppers (both drawn by season-view.js), the daily and weekly deals,
// the event's limited Shop and the deal upgrades. The server's 'holiday' route (functions/_lib/frixion-holiday.js)
// decides every deal, price and purchase: this page only draws the route's status and asks it to buy. holiday-data.js
// (the file the server uses too) is loaded for the full prices of the limited items and when the next deals come.
// Loaded deferred after shop-plus.js, whose FxShopPlus.renderHoliday(pane) calls window.FxHoliday.render(pane). Things
// bought here can come by delivery like the rest of the Shop: shop-plus.js counts those down and hands them over.
// Its CSS is with the Shop's in style.css (the .hol-* rules).
(() => {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const ROUTE = 'holiday';
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const STALE_MS = 20 * SEC;          // opening the tab asks the server again only when what it has is older than this
  const ECHO_MS = 5 * SEC;            // refresh() right after an answer (shop-plus.js's afterBuy does that) just redraws
  const ARRIVE_GRACE = 2 * MIN;       // once a delivery's time is up, how long it says "Arriving..." while it's handed over
  const UPG_ORDER = ['more', 'better', 'quicker'];
  const UPG_FALLBACK = {
    more: { name: 'More Deals', cost: 250000, text: '6 daily and 6 weekly deals instead of 3.' },
    better: { name: 'Better Deals', cost: 500000, text: 'Bigger discounts and more free items.' },
    quicker: { name: 'Quicker Deals', cost: 750000, text: 'Use daily deals every 30 minutes and weekly deals every 12 hours.' },
  };
  const KIND_FALLBACK = { themes: 'Theme', decorations: 'Decoration', masks: 'Mask', nameplates: 'Nameplate', profile_effects: 'Profile Effect', profile_frames: 'Profile Frame', badges: 'Badge', banners: 'Banner', music: 'Music', pings: 'Ping', fonts: 'Font' };
  const CAT_ORDER = ['themes', 'nameplates', 'profile_frames', 'profile_effects', 'banners', 'decorations', 'masks', 'badges', 'fonts', 'pings', 'music'];
  const NAME_IN_PREVIEW = ['themes', 'music', 'pings'];   // the Shop draws these names inside the preview

  const st = {
    pane: null,           // the Shop pane this tab draws into
    data: null,           // the holiday route's last status
    dataUid: null,        // whose status it is
    fetchedAt: 0,
    skew: 0,              // the server's clock minus this one
    loading: null,
    error: '',
    busy: '',             // 'deal:<id>', 'winter:<id>' or 'upgrade:<id>' while a purchase is out
    quietUntil: 0,        // an equip is going on: refresh() only redraws
    hd: null,             // holiday-data.js, once loaded
    hdLoad: null,
    timer: 0,
    ticks: 0,
    ownSig: '',
    pending: new Map(),   // 'cat:id' -> readyAt, for things bought here still on their way (when shop-plus.js isn't there)
    resetCache: {},
    autoLog: [],
    view: null,           // season-view.js (the big picture, gifts and poppers), once loaded
    kindPick: '',         // the kind of item picked above the event's Shop ('' = all)
  };

  // ---- script.js's globals (its functions are on window; its const and let ones are reached by name) ----
  const fn = name => (typeof W[name] === 'function' ? W[name] : null);
  const me = () => { try { return myProfile || null; } catch (_) { return null; } };
  const myId = () => { try { return myUid || null; } catch (_) { return null; } };
  const catDefs = () => { try { return SHOP_CATEGORY_DEFS || {}; } catch (_) { return {}; } };
  const kindLabels = () => { try { return SHOP_KIND_LABELS || KIND_FALLBACK; } catch (_) { return KIND_FALLBACK; } };
  const badgeFn = () => { try { return typeof badgeSvg === 'function' ? badgeSvg : null; } catch (_) { return null; } };
  const plus = () => (W.FxShopPlus && typeof W.FxShopPlus === 'object' ? W.FxShopPlus : null);

  // ---- small helpers ----
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const h = s => (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ESC[c]);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const pad2 = n => String(n).padStart(2, '0');
  const fmt = n => { const f = fn('fmtOrbs'); return f ? f(num(n)) : Math.floor(num(n)).toLocaleString(); };
  const orb = size => {
    const f = fn('orbIconSVG');
    return f ? f(size) : `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path fill="currentColor" fill-rule="evenodd" d="M2.82 17.3A10.6 10.6 0 0 1 19.88 4.91A11.81 11.81 0 0 0 2.82 17.3zM21.18 6.7A10.6 10.6 0 0 1 4.12 19.09A11.81 11.81 0 0 0 21.18 6.7zM6.1 12a5.9 5.9 0 1 0 11.8 0a5.9 5.9 0 1 0-11.8 0zM8.49 12.49A3.54 3.54 0 0 1 12.49 8.49A6.2 6.2 0 0 0 8.49 12.49z"/></svg>`;
  };
  const say = (msg, type) => { const f = fn('toast'); if (f) f(msg, type); };
  const cleanColor = c => String(c == null ? '' : c).replace(/[^#a-z0-9(),.% ]/gi, '').slice(0, 64);
  const nowS = () => Date.now() + st.skew;
  const keyOf = (cat, id) => `${cat}:${id}`;
  const idOf = it => String((it && (it.id != null ? it.id : it.item)) || '');       // a Shop item: { cat, id }
  const entryItem = x => String((x && (x.item != null ? x.item : x.id)) || '');     // a delivery: { id (its own), cat, item }
  // "A", "A and B", "A, B and C", "A, B and 3 more"
  function listText(names) {
    const n = names.length;
    if (n <= 1) return names[0] || '';
    if (n <= 3) return `${names.slice(0, -1).join(', ')} and ${names[n - 1]}`;
    return `${names.slice(0, 2).join(', ')} and ${n - 2} more`;
  }
  const pctText = v => { const p = Math.round(num(v) * 10) / 10; return (Number.isInteger(p) ? String(p) : p.toFixed(1)) + '%'; };

  // 23:41 under an hour, 5:12:33 under a day, then 41d 6h.
  function fmtLeft(ms) {
    const s = Math.max(0, Math.ceil(num(ms) / SEC));
    const d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    if (d >= 1) return `${d}d ${hh}h`;
    if (hh >= 1) return `${hh}:${pad2(mm)}:${pad2(ss)}`;
    return `${mm}:${pad2(ss)}`;
  }
  // How often a deal can be used, in words: "once an hour", "once every 30 minutes", "once a day".
  function everyPhrase(ms) {
    ms = num(ms);
    if (ms <= 0) return 'any time';
    if (ms % DAY === 0) return ms === DAY ? 'once a day' : `once every ${ms / DAY} days`;
    if (ms % HOUR === 0) return ms === HOUR ? 'once an hour' : `once every ${ms / HOUR} hours`;
    const m = Math.max(1, Math.round(ms / MIN));
    return m === 1 ? 'once a minute' : `once every ${m} minutes`;
  }
  // What the deal costs now (the server's price, after every discount), or null when it can't be used.
  function dealPrice(d) {
    if (!d || d.price == null || d.price === '') return null;
    const p = Number(d.price);
    return Number.isFinite(p) ? Math.max(0, Math.round(p)) : null;
  }
  // What it would cost without the deal: the server's full price, else the items' prices added up.
  function dealBefore(d) {
    if (!d) return 0;
    const direct = num(d.full);
    if (direct > 0) return Math.round(direct);
    return (Array.isArray(d.items) ? d.items : []).reduce((s, it) => s + (it && it.owned !== true ? Math.max(0, num(it.price)) : 0), 0);
  }
  // Orbs a cashback deal pays back (the server's figure).
  const dealBack = d => Math.max(0, Math.floor(num(d && d.cashback)));
  // Which of a deal's items it makes free or cheaper, to tag them: Map 'cat:id' -> 'Free' | '40% off'. The same choice
  // as holiday-data.js's dealQuote(): a combo's second item; for buy N get M, the cheapest M of the ones you don't have.
  function itemDealTags(d) {
    const out = new Map(), items = (d && Array.isArray(d.items) ? d.items : []).filter(i => i && i.cat);
    const pct = Math.round(num(d && d.pct));
    if (!items.length) return out;
    if (d.type === 'free') items.forEach(i => out.set(keyOf(i.cat, idOf(i)), 'Free'));
    else if (d.type === 'combo' && items[1]) out.set(keyOf(items[1].cat, idOf(items[1])), pct >= 100 ? 'Free' : `${pct}% off`);
    else if (d.type === 'bogo') {
      const want = items.filter(i => i.owned !== true);
      const sorted = want.slice().sort((x, y) => num(y.price) - num(x.price) || (keyOf(x.cat, idOf(x)) < keyOf(y.cat, idOf(y)) ? -1 : 1));
      const free = Math.max(0, Math.min(num(d.get), sorted.length - num(d.buy)));
      sorted.forEach((i, k) => { if (k >= sorted.length - free) out.set(keyOf(i.cat, idOf(i)), 'Free'); });
    }
    return out;
  }

  // ---- ownership ----
  function ownedLocal(cat, id) {
    const def = catDefs()[cat], p = me();
    return !!(def && p && Array.isArray(p[def.ownedField]) && p[def.ownedField].includes(id));
  }
  // (the server's owned means "you have it or it's on its way"; coming says which)
  const isOwned = it => !!it && (ownedLocal(it.cat, idOf(it)) || (it.owned === true && it.coming !== true && !st.pending.has(keyOf(it.cat, idOf(it)))));
  function isEquipped(cat, id) {
    const p = me(), def = catDefs()[cat];
    if (!p || !def) return false;
    if (cat === 'badges') { const f = fn('equippedBadgesOf'); try { return !!(f && f(p).includes(id)); } catch (_) { return false; } }
    if (cat === 'avatar') return typeof itemWorn === 'function' && itemWorn(cat, id);
    return p[def.equipField] === id;
  }
  // On its way to you: { at } (when it arrives; 0 when that isn't known), or null.
  function pendingOf(it) {
    if (!it) return null;
    const cat = it.cat, id = idOf(it);
    if (ownedLocal(cat, id)) return null;
    const sp = plus();
    if (sp && typeof sp.pendingFor === 'function') {
      try {
        const p = sp.pendingFor(cat, id);
        if (p) return { at: num(p.readyAt) };
        if (nowS() < st.pending.get(keyOf(cat, id))) st.pending.delete(keyOf(cat, id));   // (not due yet and not on its way: the order was cancelled)
      } catch (_) {}
    }
    const at = st.pending.get(keyOf(cat, id));
    if (at != null && nowS() < at + ARRIVE_GRACE) return { at };
    return it.coming === true ? { at: 0 } : null;
  }
  function markOwned(cat, id) {
    const def = catDefs()[cat], p = me();
    if (!def || !p || !id) return;
    const list = Array.isArray(p[def.ownedField]) ? p[def.ownedField] : [];
    if (!list.includes(id)) p[def.ownedField] = [...list, id];
  }
  function prunePending(now) {
    st.pending.forEach((at, k) => {
      const i = k.indexOf(':');
      if (now >= at + ARRIVE_GRACE || ownedLocal(k.slice(0, i), k.slice(i + 1))) st.pending.delete(k);
    });
  }
  // The Shop's own item (full details) for a cat and id, from maps built once per drawing.
  function catalogLookup() {
    const maps = {};
    return (cat, id) => {
      const def = catDefs()[cat];
      if (!def) return null;
      if (!maps[cat]) { try { maps[cat] = new Map((def.catalog || []).map(i => [i.id, i])); } catch (_) { maps[cat] = new Map(); } }
      return maps[cat].get(id) || (typeof winterItemOf === 'function' ? winterItemOf(cat, id) : null);   // (a limited one, with its drawing ready)
    };
  }
  // A winter item's full details: the status carries them all, and holiday-data.js has them too.
  function winterItem(id) {
    const fromStatus = st.data && Array.isArray(st.data.winter) ? st.data.winter.find(x => x && x.id === id) : null;
    if (fromStatus) return fromStatus;
    return st.hd && typeof st.hd.limitedItemById === 'function' ? st.hd.limitedItemById(id) : null;
  }

  // ---- event, upgrades, cooldowns, the next set of deals ----
  const eventOf = () => (st.data ? (st.data.event || null) : null);
  function eventEnded() {
    const ev = eventOf();
    return !!ev && (ev.on === false || (num(ev.endsAt) > 0 && nowS() >= num(ev.endsAt)));
  }
  // [{ id, name, cost, desc, owned }] from the status's upgrades ({ more: { id, name, cost, text, owned }, ... }).
  function upgradesList() {
    const meta = (st.hd && st.hd.HOLIDAY_UPGRADES) || UPG_FALLBACK;
    const src = st.data && st.data.upgrades;
    const info = k => {
      const m = meta[k] || UPG_FALLBACK[k] || {};
      return { name: m.name || k, cost: num(m.cost), text: m.text || (UPG_FALLBACK[k] && UPG_FALLBACK[k].text) || '' };
    };
    if (Array.isArray(src)) {
      return src.filter(u => u && (u.id || u.item)).map(u => {
        const id = String(u.id || u.item), i = info(id);
        return { id, name: u.name || i.name, cost: num(u.cost != null ? u.cost : u.price != null ? u.price : i.cost), owned: !!u.owned, desc: u.text || u.desc || i.text };
      });
    }
    const map = src && typeof src === 'object' ? src : {};
    return UPG_ORDER.concat(Object.keys(meta).filter(k => !UPG_ORDER.includes(k))).map(k => {
      const v = map[k], i = info(k), obj = v && typeof v === 'object' ? v : null;
      return {
        id: k,
        name: (obj && obj.name) || i.name,
        cost: num(obj && (obj.cost != null ? obj.cost : obj.price)) || i.cost,
        owned: obj ? obj.owned === true : v === true,
        desc: (obj && (obj.text || obj.desc)) || i.text,
      };
    });
  }
  function cooldownMs(kind) {
    const cds = st.data && st.data.cooldowns;
    if (cds && num(cds[kind]) > 0) return num(cds[kind]);
    const up = {};
    upgradesList().forEach(u => { up[u.id] = u.owned; });
    if (st.hd && typeof st.hd.dealCooldownMs === 'function') {
      try { const v = num(st.hd.dealCooldownMs(kind, up)); if (v > 0) return v; } catch (_) {}
    }
    return kind === 'weekly' ? (up.quicker ? 12 * HOUR : DAY) : (up.quicker ? 30 * MIN : HOUR);
  }
  // When the set of deals changes next, from periodKey() alone: the first moment it names a different period.
  function periodSearch(kind, now) {
    const pk = st.hd && typeof st.hd.periodKey === 'function' ? st.hd.periodKey : null;
    if (!pk) return 0;
    try {
      const cur = String(pk(kind, now)), step = kind === 'weekly' ? HOUR : 10 * MIN, span = kind === 'weekly' ? 8 * DAY : 2 * DAY;
      let lo = now, hi = 0;
      for (let t = now + step; t <= now + span; t += step) { if (String(pk(kind, t)) !== cur) { hi = t; break; } lo = t; }
      if (!hi) return 0;
      while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (String(pk(kind, mid)) === cur) lo = mid; else hi = mid; }
      return hi;
    } catch (_) { return 0; }
  }
  // The status says when its set ends (periods.daily.endsAt); after that, holiday-data.js works out the next one.
  function resetAt(kind) {
    const now = nowS(), d = st.data || {}, p = d.periods && d.periods[kind];
    const direct = num(p && p.endsAt);
    if (direct > now) return direct;
    const c = st.resetCache[kind];
    if (c && (c.at > now || c.retryAt > now)) return c.at > now ? c.at : 0;
    let at = 0;
    if (st.hd && typeof st.hd.periodEnd === 'function') { try { at = num(st.hd.periodEnd(kind, now)); } catch (_) { at = 0; } }
    if (!(at > now)) at = periodSearch(kind, now);
    st.resetCache[kind] = { at, retryAt: now + MIN };
    return at > now ? at : 0;
  }

  // ---- drawing ----
  function swatchBg(it) {
    if (!it) return '';
    if (Array.isArray(it.bg) && it.bg.length >= 3) return `linear-gradient(135deg, ${cleanColor(it.bg[0])} 0%, ${cleanColor(it.bg[1])} 55%, ${cleanColor(it.bg[2])} 100%)`;
    if (Array.isArray(it.colors) && it.colors.length >= 2) return `linear-gradient(135deg, ${it.colors.slice(0, 8).map(cleanColor).join(', ')})`;
    const c = it.color || (Array.isArray(it.colors) && it.colors[0]) || (Array.isArray(it.bg) && it.bg[1]);
    return c ? cleanColor(c) : '';
  }
  // The Shop's own preview for the item, or a plain swatch when the Shop can't draw it.
  function previewHTML(cat, it, nameInside) {
    const f = fn('shopItemPreviewHTML');
    if (f && me()) { try { const out = f(cat, it); if (out) return out; } catch (_) {} }
    const bg = swatchBg(it);
    return `<div class="hol-prev-fallback"${bg ? ` style="background:${h(bg)}"` : ''}>${nameInside ? `<span>${h(it.name)}</span>` : ''}</div>`;
  }
  // A small picture of an item in a deal's list: the Bundles tab's own, shrunk (a theme is just its colors).
  function miniHTML(cat, it) {
    const art = fn('bundleTileArt');
    if (art && it && cat !== 'themes' && me()) { try { return `<span class="hol-mini is-art"><span class="bnd-art">${art(cat, it)}</span></span>`; } catch (_) {} }
    const bf = badgeFn();
    if (cat === 'badges' && it && it.svg && bf) { try { return `<span class="hol-mini is-badge">${bf(it.svg, cleanColor(it.color || '#f0b232'), 18)}</span>`; } catch (_) {} }
    const bg = swatchBg(it);
    return `<span class="hol-mini${cat === 'profile_frames' ? ' is-ring' : ''}"${bg ? ` style="--hol-sw:${h(bg)}"` : ''}></span>`;
  }

  // The big picture with the countdowns (season-view.js draws it; until that has loaded, a plain one with the name)
  const season = () => (W.FxSeason && typeof W.FxSeason === 'object' ? W.FxSeason : null);
  const phase = () => { const s = season(); return s ? s.phase() || 'none' : 'none'; };
  function heroHTML() {
    let disc = '';
    if (st.data) {
      const ds = st.data.discounts || {}, parts = [];
      if (num(ds.giving) > 0) parts.push(`${pctText(ds.giving)} from the Blessing of Giving`);
      if (num(ds.factory) > 0) parts.push(`${pctText(ds.factory)} from the Factory`);
      if (!eventEnded() && parts.length) disc = `<div class="hol-disc">Prices already include your discounts: ${h(parts.join(' and '))}.</div>`;
    }
    if (st.view) return st.view.heroHTML(phase(), disc) + navHTML();
    const s = season();
    return `<div class="hol-hero"><div class="hol-hero-main"><h2 class="hol-title">${h(s ? s.tabName() : 'Christmas Event')}</h2><div class="hol-sub">Please wait...</div></div></div>`;
  }
  // Christmas Day's gifts, New Years' party poppers, the Ball Drop's one popper a day
  const boxSecHTML = () => (st.view && myId() ? `<div class="ev-boxes">${st.view.boxHTML(phase())}</div>` : '');
  // Which parts this event has, in the order they're shown
  function sectionsNow() {
    const ev = eventOf(), on = !!ev && !eventEnded(), deals = on && Array.isArray(ev.deals) ? ev.deals : on ? ['daily', 'weekly'] : [];
    return ['box', ...['daily', 'weekly'].filter(k => deals.includes(k)), ...(on && ev.shop !== '' ? ['winter'] : []), ...(on && ev.upgrades !== false ? ['upgrades'] : [])];
  }
  function navHTML() {
    if (!st.data) return '';
    const ev = eventOf(), p = phase(), secs = sectionsNow();
    const now = season() && season().eventNow(), names = { box: now && now.box ? now.box : p === 'newyears' ? 'Party poppers' : p.startsWith('christmas') ? 'Gifts' : 'Today\'s popper', daily: 'Daily Deals', weekly: 'Weekly Deals', winter: (ev && ev.shop) || 'Limited Shop', upgrades: 'Deal Upgrades' };
    return secs.length < 3 ? '' : `<div class="hol-nav">${secs.map(k => `<button type="button" data-hol-act="jump" data-id="${k}">${h(names[k])}</button>`).join('')}</div>`;
  }

  // (the Shop's own heart, script.js, which also handles the click)
  const heart = (cat, id, name) => { const f = fn('favHeartHTML'); return f ? f([`${cat}:${id}`], name) : ''; };
  function dealCardHTML(d, look) {
    const now = nowS(), id = String(d.id);
    const items = (Array.isArray(d.items) ? d.items : []).filter(it => it && it.cat);
    const price = dealPrice(d), before = dealBefore(d), back = dealBack(d);
    const readyAt = num(d.readyAt), ready = readyAt <= now;
    const have = items.length > 0 && items.every(it => isOwned(it) || pendingOf(it));
    const usable = d.ok !== false && !have && price != null;
    const savePct = usable && before > price ? Math.round((1 - price / before) * 100) : 0;
    const tags = itemDealTags(d);
    const rows = items.map(it => {
      const iid = idOf(it), src = Object.assign({}, look(it.cat, iid) || winterItem(iid) || {}, it);
      const own = isOwned(it), pend = own ? null : pendingOf(it), dealTag = tags.get(keyOf(it.cat, iid));
      const cost = num(it.price) > 0 ? `<span class="hol-item-price">${h(fmt(it.price))}</span>` : '';   // (also of what you own, #164)
      const side = own ? cost + '<span class="hol-item-tag is-owned">Owned</span>'
        : pend ? cost + '<span class="hol-item-tag">On its way</span>'
        : dealTag ? `<span class="hol-item-tag is-deal">${h(dealTag)}</span>`
        : cost;
      return `<div class="hol-item${own ? ' is-owned' : ''}">${miniHTML(it.cat, src)}<span class="hol-item-txt"><span class="hol-item-name">${h(src.name || iid)}</span><span class="hol-item-kind">${h(kindLabels()[it.cat] || '')}</span></span>${side}${heart(it.cat, iid, src.name || iid)}</div>`;
    }).join('');
    const priceRow = !usable ? '' : `<div class="hol-price">${savePct > 0 ? `<s class="hol-was">${h(fmt(before))}</s>` : ''}`
      + `<span class="hol-now">${price === 0 ? 'Free' : `${orb(14)}<span>${h(fmt(price))}</span>`}</span>`
      + `${savePct > 0 && price > 0 ? `<span class="hol-save">${savePct}% off</span>` : ''}${back > 0 ? `<span class="hol-back">${h(fmt(back))} back</span>` : ''}</div>`;
    const note = !usable && !have && d.note ? `<div class="hol-deal-note">${h(d.note)}</div>` : '';
    let btn;
    if (st.busy === 'deal:' + id) btn = '<button type="button" class="sic-btn" disabled>Buying...</button>';
    else if (have) btn = `<button type="button" class="sic-btn is-equipped" disabled>${items.every(isOwned) ? 'Owned' : 'On its way'}</button>`;
    else if (!usable) btn = '<button type="button" class="sic-btn" disabled>Not available</button>';
    else btn = `<button type="button" class="sic-btn" data-hol-act="deal" data-id="${h(id)}"${ready ? '' : ' disabled'}>${price === 0 ? 'Claim' : 'Buy'}</button>`;
    const status = ready ? '<span class="hol-ready">Ready</span>'
      : `<span class="hol-ready is-wait">Ready in <b data-hol-until="${readyAt}">${fmtLeft(readyAt - now)}</b></span>`;
    return `<div class="hol-deal${d.kind === 'weekly' ? ' is-weekly' : ''}${ready ? '' : ' is-wait'}${have || !usable ? ' is-done' : ''}" data-deal="${h(id)}">
      <div class="hol-deal-top"><span class="hol-deal-title">${h(d.title || 'Deal')}</span>${status}</div>
      ${d.text ? `<div class="hol-deal-text">${h(d.text)}</div>` : ''}
      ${rows ? `<div class="hol-items">${rows}</div>` : ''}
      ${priceRow}${note}
      ${btn}
    </div>`;
  }

  function dealsSecHTML(kind) {
    const d = st.data || {}, list = (Array.isArray(d[kind]) ? d[kind] : []).filter(x => x && x.id != null);
    const weekly = kind === 'weekly', now = nowS(), over = eventEnded();
    const reset = over ? 0 : resetAt(kind), look = catalogLookup();
    const resetHTML = reset > now ? `<span class="hol-reset">New set in <b data-hol-until="${reset}" data-hol-refetch="1">${fmtLeft(reset - now)}</b></span>` : '';
    const every = everyPhrase(cooldownMs(kind));
    const note = weekly ? `Each deal can be used ${every}. New deals every week.`
      : `Each deal can be used ${every}. New deals every day.`;
    const body = list.length ? `<div class="hol-deals">${list.map(x => dealCardHTML(x, look)).join('')}</div>`
      : `<div class="shop-note">${over ? 'The deals ended with the event.' : `No ${weekly ? 'weekly' : 'daily'} deals right now.`}</div>`;
    return `<div class="shop-section-label">${weekly ? 'Weekly Deals' : 'Daily Deals'}${resetHTML}</div>${list.length ? `<div class="shop-note">${h(note)}</div>` : ''}${body}`;
  }

  // What you own keeps its price, beside its button (script.js, sicOwnHTML) or over it (tall)
  const priced = (price, btn, tall) => (num(price) > 0 ? `<div class="sic-own${tall ? ' is-tall' : ''}"><span class="sic-price" title="${h(fmt(price))} Orbs">${orb(13)}<span>${h(fmt(price))}</span></span>${btn}</div>` : btn);
  function upgradesSecHTML() {
    const ended = eventEnded();
    const cards = upgradesList().map(u => {
      const btn = u.owned ? priced(u.cost, '<button type="button" class="sic-btn is-equipped" disabled>Owned</button>')
        : ended ? '<button type="button" class="sic-btn is-owned" disabled>Event over</button>'
        : st.busy === 'upgrade:' + u.id ? '<button type="button" class="sic-btn" disabled>Buying...</button>'
        : `<button type="button" class="sic-btn" data-hol-act="upgrade" data-id="${h(u.id)}">${orb(13)}<span>${h(fmt(u.cost))}</span></button>`;
      return `<div class="hol-upg${u.owned ? ' is-owned' : ''}"><div class="hol-upg-head"><span class="hol-upg-name">${h(u.name)}</span>${u.owned ? '<span class="hol-pill is-owned">Owned</span>' : ''}</div><div class="hol-upg-desc">${h(u.desc)}</div>${btn}</div>`;
    }).join('');
    const note = ended ? 'The event is over, so these can\'t be bought now.' : 'Permanent upgrades for event deals.';
    return `<div class="shop-section-label">Deal Upgrades</div><div class="shop-note">${note}</div><div class="hol-upgs">${cards}</div>`;
  }

  function winterCardHTML(it, look, ended) {
    const cat = it.cat, id = idOf(it), full = Object.assign({}, it, look(cat, id) || {});
    const owned = isOwned(it), pend = owned ? null : pendingOf(it);
    const price = it.price == null ? null : Math.max(0, Math.round(num(it.price)));
    const fromData = st.hd && typeof st.hd.limitedItemById === 'function' ? st.hd.limitedItemById(id) : null;
    const base = Math.round(num(it.full) || num(fromData && fromData.price));
    const nameInside = NAME_IN_PREVIEW.includes(cat);
    let btn;
    if (owned) {
      if (cat === 'music' || !catDefs()[cat] || !fn('equipShopItem')) btn = '<button type="button" class="sic-btn is-equipped" disabled>Owned</button>';
      else {
        const on = isEquipped(cat, id);
        btn = `<button type="button" class="sic-btn ${on ? 'is-equipped' : 'is-owned'}" data-hol-act="${on ? 'unequip' : 'equip'}" data-cat="${h(cat)}" data-id="${h(id)}">${on ? 'Unequip' : 'Equip'}</button>`;
      }
    } else if (pend) {
      const sp = plus();
      let ready = '';
      if (sp && typeof sp.cardButtonHTML === 'function') { try { ready = sp.cardButtonHTML(cat, id) || ''; } catch (_) { ready = ''; } }
      const left = pend.at - nowS();
      btn = ready || (pend.at > 0 && left > 0
        ? `<button type="button" class="sic-btn is-owned" disabled>On its way&nbsp;<b data-hol-until="${pend.at}">${fmtLeft(left)}</b></button>`
        : `<button type="button" class="sic-btn is-owned" disabled>${pend.at > 0 ? 'Arriving...' : 'On its way'}</button>`);
    } else if (ended || price == null) btn = '<button type="button" class="sic-btn is-owned" disabled>Event over</button>';
    else if (st.busy === 'winter:' + id) btn = '<button type="button" class="sic-btn" disabled>Buying...</button>';
    else {
      const tip = base > price ? ` title="${h(fmt(base))} Orbs before your discounts"` : '';
      btn = `<button type="button" class="sic-btn" data-hol-act="winter" data-id="${h(id)}"${tip}>${price > 0 ? `${orb(13)}<span>${h(fmt(price))}</span>` : 'Free'}</button>`;
    }
    if (owned || pend) btn = priced(price, btn, !owned);
    const kind = kindLabels()[cat] || '';
    return `<div class="shop-item-card hol-wcard${cat === 'themes' ? ' is-theme-card' : ''}${cat === 'music' || cat === 'pings' ? ' is-music-card' : ''}" data-cat="${h(cat)}" data-hol-item="${h(id)}">
      <span class="hol-limited">Limited</span>
      ${owned || !ended ? heart(cat, id, full.name || id) : ''}
      <div class="sic-preview">${previewHTML(cat, full, nameInside)}</div>
      ${kind ? `<div class="sic-kind">${h(kind)}</div>` : ''}
      ${nameInside ? '' : `<div class="sic-name">${h(full.name || id)}</div>`}
      ${full.desc ? `<div class="sic-desc">${h(full.desc)}</div>` : ''}
      ${!owned && !pend && price != null && base > price ? `<div class="hol-wprice"><s>${h(fmt(base))}</s></div>` : ''}
      ${btn}
    </div>`;
  }

  function winterSecHTML() {
    const d = st.data || {}, list = (Array.isArray(d.winter) ? d.winter : []).filter(x => x && x.cat && idOf(x));
    if (!list.length) return '';
    const box = typeof document !== 'undefined' && document.getElementById('shop-search');
    const q = box ? String(box.value || '').trim().toLowerCase() : '';
    const rank = c => { const i = CAT_ORDER.indexOf(c); return i < 0 ? CAT_ORDER.length : i; };
    const kinds = CAT_ORDER.filter(c => list.some(x => x.cat === c)), pickd = kinds.includes(st.kindPick) ? st.kindPick : '';
    const shown = list.filter(x => (!pickd || x.cat === pickd) && (!q || String(x.name || '').toLowerCase().includes(q) || String(x.desc || '').toLowerCase().includes(q)))
      .map((x, i) => ({ x, i })).sort((a, b) => rank(a.x.cat) - rank(b.x.cat) || a.i - b.i).map(o => o.x);
    const ended = eventEnded(), look = catalogLookup(), ownedN = list.filter(isOwned).length;
    const note = ended ? 'The event is over. You keep everything you got.' : 'Available until the event ends. You keep everything you get.';
    const plural = { themes: 'Themes', nameplates: 'Nameplates', profile_frames: 'Frames', profile_effects: 'Effects', banners: 'Banners', decorations: 'Decorations', masks: 'Masks', badges: 'Badges', fonts: 'Fonts' };
    const chip = (c, text, n) => `<button type="button" class="${pickd === c ? 'on' : ''}" data-hol-act="kind" data-id="${h(c)}">${h(text)} <i>${n}</i></button>`;
    const ev = eventOf();
    return `<div class="shop-section-label">${h((ev && ev.shop) || 'Limited Shop')}<span class="hol-count">${ownedN} of ${list.length} owned</span></div><div class="shop-note">${h(note)}</div>`
      + `<div class="hol-nav is-kinds">${chip('', 'All', list.length)}${kinds.map(c => chip(c, plural[c] || kindLabels()[c] || c, list.filter(x => x.cat === c).length)).join('')}</div>`
      + (shown.length ? `<div class="shop-grid shop-collection hol-winter-grid">${shown.map(x => winterCardHTML(x, look, ended)).join('')}</div>`
        : '<div class="shop-note">No items match your search.</div>');
  }

  const SECTIONS = {
    hero: heroHTML,
    box: boxSecHTML,
    daily: () => dealsSecHTML('daily'),
    weekly: () => dealsSecHTML('weekly'),
    upgrades: upgradesSecHTML,
    winter: winterSecHTML,
  };

  function wireFx(el) {
    const f = fn('wireFxPreviews');
    if (el && f) { try { f(el); } catch (_) {} }
  }
  const WITH_FX = ['winter', 'daily', 'weekly'];     // (where profile effects have a picture)
  function draw() {
    const pane = st.pane;
    if (!pane || !pane.isConnected) return;
    let body;
    if (!st.view && season()) season().view().then(m => { if (!st.view) { st.view = m; draw(); } }, () => {});
    if (!myId()) body = '<div class="shop-empty-state"><b>Sign in first</b><span>The deals are tied to your account.</span></div>';
    else if (!st.data && st.error) body = `<div class="shop-empty-state"><b>The deals didn't load</b><span>${h(st.error)}</span><button type="button" class="btn-accent-inline slim" data-hol-act="retry">Try again</button></div>`;
    else if (!st.data) body = '<div class="hol-loading"><span class="hol-spin" aria-hidden="true"></span>Loading the deals...</div>';
    else body = sectionsNow().map(s => `<section class="hol-sec" data-hol-sec="${s}">${SECTIONS[s]()}</section>`).join('');
    pane.innerHTML = `<div class="hol-wrap"><div data-hol-sec="hero">${heroHTML()}</div>${body}</div>`;
    for (const x of WITH_FX) wireFx(pane.querySelector(`[data-hol-sec="${x}"]`));
    if (st.view) st.view.mounted(pane);
    st.ownSig = ownSig();
    startTick();
  }
  function drawSection(sec) {
    const pane = st.pane;
    if (!pane || !pane.isConnected) return;
    const el = pane.querySelector(`[data-hol-sec="${sec}"]`), f = SECTIONS[sec];
    if (!el || !f || (!st.data && sec !== 'hero')) { draw(); return; }
    el.innerHTML = f();
    if (WITH_FX.includes(sec)) wireFx(el);
    if ((sec === 'hero' || sec === 'box') && st.view) st.view.mounted(pane);
  }
  // Changes when something here is bought, arrives, or is put on or taken off: those redraw the cards.
  function ownSig() {
    const d = st.data;
    if (!d) return '';
    const out = [];
    const mark = it => (it && it.cat ? (isOwned(it) ? (isEquipped(it.cat, idOf(it)) ? 2 : 1) : pendingOf(it) ? 3 : 0) : 0);
    (Array.isArray(d.winter) ? d.winter : []).forEach(it => out.push(mark(it)));
    ['daily', 'weekly'].forEach(k => (Array.isArray(d[k]) ? d[k] : []).forEach(x => (x && Array.isArray(x.items) ? x.items : []).forEach(it => out.push(mark(it)))));
    return out.join('');
  }

  // ---- the clock: countdowns tick, a deal flips to Ready, and a new set of deals is fetched when it's due ----
  const paneVisible = () => {
    const p = st.pane;
    if (!p || !p.isConnected || p.closest('.hidden')) return false;
    const v = typeof document !== 'undefined' && document.getElementById('shop-view');
    return !(v && v.classList.contains('hidden'));
  };
  function startTick() { if (!st.timer) st.timer = setInterval(tick, SEC); }
  function stopTick() { if (st.timer) { clearInterval(st.timer); st.timer = 0; } }
  function tick() {
    if (!paneVisible()) { stopTick(); return; }
    if (typeof document !== 'undefined' && document.hidden) return;
    const now = nowS(), redraw = new Set();
    let refetch = false;
    st.pane.querySelectorAll('[data-hol-until]').forEach(el => {
      const left = num(el.dataset.holUntil) - now;
      if (left > 0) { const t = fmtLeft(left); if (el.textContent !== t) el.textContent = t; return; }
      el.removeAttribute('data-hol-until');
      if (el.hasAttribute('data-hol-refetch')) refetch = true;
      const sec = el.closest('[data-hol-sec]');
      redraw.add(sec ? sec.dataset.holSec : '*');
    });
    if (++st.ticks % 2 === 0 && st.data) {
      prunePending(now);
      const sig = ownSig();
      if (sig !== st.ownSig) { st.ownSig = sig; ['daily', 'weekly', 'winter'].forEach(s => redraw.add(s)); }
    }
    if (refetch && autoRefetch()) return;   // the new status redraws everything
    if (redraw.has('*')) { draw(); return; }
    redraw.forEach(drawSection);
  }
  // From the clock: at most one status every 15 seconds and 3 every 5 minutes, so a wrong clock can't spam the server.
  function autoRefetch() {
    const t = Date.now();
    st.autoLog = st.autoLog.filter(x => t - x < 5 * MIN);
    if (st.loading || st.autoLog.length >= 3 || (st.autoLog.length && t - st.autoLog[st.autoLog.length - 1] < 15 * SEC)) return false;
    st.autoLog.push(t);
    load(true);
    return true;
  }

  // ---- talking to the server ----
  async function ask(body) {
    const f = fn('orbsCall');
    if (!f) throw new Error('Sign in again, then try once more.');
    return f(ROUTE, body);
  }
  function loadData() {
    if (!st.hd && W.FxHolidayData && typeof W.FxHolidayData === 'object') st.hd = W.FxHolidayData;   // (when the page loaded it already)
    if (st.hd) return Promise.resolve(st.hd);
    if (!st.hdLoad) st.hdLoad = import('./holiday-data.js?v=4').then(m => (st.hd = m), () => { st.hdLoad = null; return null; });
    return st.hdLoad;
  }
  function take(r) {
    if (!r || typeof r !== 'object') return;
    if (Array.isArray(r.daily) || Array.isArray(r.weekly) || Array.isArray(r.winter) || 'event' in r) {
      st.data = r; st.dataUid = myId(); st.fetchedAt = Date.now(); st.resetCache = {};
      const sn = num(r.now);
      if (sn > 0) { st.skew = sn - Date.now(); if (season()) season().clock(sn); }
    }
    const p = me();
    if (p && r.orbs != null && Number.isFinite(Number(r.orbs)) && p.infOrbs !== true) p.orbs = Number(r.orbs);
  }
  // Your gifts and poppers, only asked about once there can be any: when the tab opens, and again after the deals and the
  // event's dates are in (the tab can be open before they are)
  function askSeason() {
    const s = season(), h = st.hd || W.FxHolidayData;
    if (s && myId() && h && s.now() >= h.CHRISTMAS_AT && !s.fresh(20 * SEC) && !s.loading()) s.load();
  }
  function load(force) {
    if (st.loading) return st.loading;
    if (!myId()) { draw(); return Promise.resolve(null); }
    if (!force && st.data && Date.now() - st.fetchedAt < STALE_MS) return Promise.resolve(st.data);
    loadData();   // (only a fallback for the status's own fields, so nothing waits for it)
    st.loading = (async () => {
      try {
        take(await ask({ action: 'status' }));
        st.error = '';
        loadData().then(askSeason);
      } catch (e) {
        st.error = (e && e.message) || 'Could not reach Frixion.';
      } finally { st.loading = null; }
      draw();
      return st.data;
    })();
    return st.loading;
  }

  function syncChip() {
    const el = typeof document !== 'undefined' && document.getElementById('shop-orb-amt'), lab = fn('orbsLabel'), p = me();
    if (el && lab && p) el.textContent = lab(p);
    const b = fn('updateBuyEntireShopBtn');
    if (b) { try { b(); } catch (_) {} }
  }
  function findDeal(id) {
    const d = st.data || {};
    return [...(Array.isArray(d.daily) ? d.daily : []), ...(Array.isArray(d.weekly) ? d.weekly : [])].find(x => x && String(x.id) === id) || null;
  }
  function eggsFrom(r) {
    const f = fn('eggFind');
    if (!f || !r) return;
    [].concat(r.egg || [], r.eggs || []).forEach(id => { if (typeof id === 'string' && id) f(id); });
  }
  // A purchase went through: take the new status, note what's yours now and what's on its way, then say so.
  function bought(kind, name, r) {
    r = r || {};
    take(r);
    const deliveries = (Array.isArray(r.deliveries) ? r.deliveries : []).filter(x => x && x.cat && entryItem(x));
    const coming = new Set();
    deliveries.forEach(x => { const k = keyOf(x.cat, entryItem(x)); coming.add(k); st.pending.set(k, num(x.readyAt)); });
    const got = (Array.isArray(r.bought) ? r.bought : []).filter(x => x && typeof x === 'object' && x.cat);
    got.forEach(x => { if (!coming.has(keyOf(x.cat, idOf(x)))) markOwned(x.cat, idOf(x)); });
    (Array.isArray(r.granted) ? r.granted : []).forEach(x => { if (x && typeof x === 'object' && x.cat && (!x.to || x.to === myId())) markOwned(x.cat, entryItem(x)); });
    const sp = plus(), hand = deliveries.length && sp && typeof sp.afterBuy === 'function';
    const fee = num(r.fee), back = num(r.cashback), names = got.map(x => String(x.name || '')).filter(Boolean);
    // (shop-plus.js says what's on its way and when, so with a delivery this only adds what it doesn't: Orbs back, tax)
    let msg;
    if (kind === 'upgrade') msg = `Upgrade bought: ${name}.`;
    else if (deliveries.length) msg = kind === 'deal' ? `Deal used: ${name}.` : `Bought ${name}.`;
    else msg = names.length ? `Got ${listText(names)}.` : `Bought ${name}.`;
    if (back > 0) msg += ` ${fmt(back)} Orbs were returned to you.`;
    if (deliveries.length && !hand) msg += deliveries.length > 1 ? ' They\'re on their way.' : ' It\'s on its way.';
    if (fee > 0) msg += ` (+${fmt(fee)} tax)`;
    if (!hand || back > 0 || fee > 0) say(msg);
    if (fee > 0 && fn('eggFindOnce')) fn('eggFindOnce')('taxseason');
    if (hand) { try { sp.afterBuy(r); } catch (_) {} }
    eggsFrom(r);
    syncChip();
  }
  async function purchase(kind, id) {
    if (st.busy || !st.data) return;
    let action, body, name, amount, label;
    if (kind === 'deal') {
      const deal = findDeal(id);
      if (!deal) return;
      if (num(deal.readyAt) > nowS()) { say('That deal isn\'t ready yet.'); return; }
      action = 'buy_deal'; body = { id: deal.id }; name = deal.title || 'Deal'; amount = dealPrice(deal) || 0; label = `Event Deal: ${name}`;
    } else if (kind === 'winter') {
      const it = (Array.isArray(st.data.winter) ? st.data.winter : []).find(x => x && idOf(x) === id);
      if (!it) return;
      if (isOwned(it)) { say('You already have this.'); return; }
      action = 'buy_winter'; body = { id: it.id != null ? it.id : id }; name = it.name || 'it'; amount = Math.max(0, num(it.price)); label = `Buy ${name}`;
    } else if (kind === 'upgrade') {
      const u = upgradesList().find(x => x.id === id);
      if (!u || u.owned) return;
      action = 'upgrade'; body = { item: id }; name = u.name; amount = u.cost; label = `Buy ${name}`;
    } else return;
    const guard = fn('bankGuardAction');
    if (guard && !guard('buy shop items')) return;
    st.busy = `${kind}:${id}`;
    drawSection(kind === 'upgrade' ? 'upgrades' : kind === 'winter' ? 'winter' : (findDeal(id) || {}).kind === 'weekly' ? 'weekly' : 'daily');
    try {
      const flush = fn('flushEarn');
      if (flush) { try { await flush(); } catch (_) {} }   // Orbs a game just paid count too
      const call = pay => ask(Object.assign({ action }, body, pay || {}));
      const pay = fn('bankWithPayment');
      const r = pay ? await pay(label, amount, call) : await call({});
      st.busy = '';
      bought(kind, name, r);
    } catch (e) {
      st.busy = '';
      if (!e || !e.cancelled) say((e && e.message) || 'Could not buy that.', 'error');
      if (e && [404, 409, 410].includes(e.status)) load(true);   // the deal or item changed under us
    } finally {
      st.busy = '';
      draw();
    }
  }
  async function equip(cat, id, off) {
    const f = fn('equipShopItem');
    if (!f || st.busy) return;
    st.quietUntil = Date.now() + 3 * SEC;   // (equipping refreshes the Shop's panes; nothing here changed on the server)
    try { await f(cat, id, off); } catch (_) {}
    st.ownSig = ownSig();
    drawSection('winter');
  }
  function onClick(e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-hol-act]') : null;
    if (!b || b.disabled) return;
    const act = b.dataset.holAct, id = b.dataset.id || '';
    if (act === 'deal' || act === 'winter' || act === 'upgrade') purchase(act, id);
    else if (act === 'equip' || act === 'unequip') equip(b.dataset.cat, id, act === 'unequip');
    else if (act === 'retry') { st.error = ''; draw(); load(true); }
    else if (act === 'kind') { st.kindPick = id; drawSection('winter'); }
    else if (act === 'jump') { const to = st.pane.querySelector(`[data-hol-sec="${id}"]`); if (to) to.scrollIntoView({ block: 'start', behavior: W.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }

  // Draws the tab into pane (the Shop's #shop-pane-holiday when left out). A status under 20 seconds old is drawn as it
  // is; an older one is drawn at once and fetched again.
  function render(pane) {
    const el = pane || (typeof document !== 'undefined' && document.getElementById('shop-pane-holiday'));
    if (!el) return;
    st.pane = el;
    if (!el.__fxHolWired) { el.addEventListener('click', onClick); el.__fxHolWired = true; }
    if (st.data && st.dataUid !== myId()) { st.data = null; st.dataUid = null; st.error = ''; st.pending.clear(); }
    draw();
    load(false);
    askSeason();
  }
  // Fetches the status again and redraws the tab. While the tab isn't showing it only marks what it has as old, and
  // right after an answer (or during an equip) it just redraws, so echoes don't cost the server a read.
  function refresh() {
    if (!paneVisible()) { st.fetchedAt = 0; return Promise.resolve(st.data); }
    if (st.data && st.dataUid === myId() && (Date.now() - st.fetchedAt < ECHO_MS || Date.now() < st.quietUntil)) { draw(); return Promise.resolve(st.data); }
    return load(true);
  }

  // What season-pass.js tells: another event started (its deals too), or your gifts and poppers changed
  if (season()) {
    season().onChange(why => {
      if (!paneVisible()) return;
      if (why === 'phase') { draw(); load(true); } else if (why === 'view') draw(); else if (st.data) drawSection('box');
    });
  }

  W.FxHoliday = { render, refresh };
  // (Node tests only: the helpers. In the browser `module` doesn't exist.)
  if (typeof module === 'object' && module && module.exports) {
    module.exports = { st, fmtLeft, everyPhrase, dealPrice, dealBefore, dealBack, itemDealTags, periodSearch, resetAt, cooldownMs, upgradesList, eventEnded, isOwned, pendingOf, dealCardHTML, winterCardHTML, heroHTML, dealsSecHTML, upgradesSecHTML, winterSecHTML, catalogLookup };
  }
})();
