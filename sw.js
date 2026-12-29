// Frixion's service worker: shows push notifications (sent by functions/api/push) even when Frixion is closed, and opens
// the right chat when one is tapped. It caches no pages, so every page still comes straight from the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Safari (every iPhone browser, and home screen apps) takes notifications away from sites that receive a push without
// showing one, so there it always shows. Elsewhere it stays quiet while you're looking at Frixion.
// (Told apart by WebKit: an iPhone's home screen app doesn't say Safari.)
const SAFARI = /AppleWebKit\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent);

// The number on the icon and whether it's on. Kept in the cache too: the browser stops this worker soon after it's idle.
let swBadgeCount = 0;
let swBadgeEnabled = true;
let swBadgeRead = null;
const BADGE_KEY = '/frixion-badge';
const loadBadge = () => swBadgeRead || (swBadgeRead = (async () => {
  try {
    const r = await (await caches.open('frixion-badge')).match(BADGE_KEY), d = r && await r.json();
    if (d) { swBadgeEnabled = d.enabled !== false; swBadgeCount = Math.max(0, Math.floor(Number(d.count) || 0)); }
  } catch (err) {}
})());
async function saveBadge() {
  try { await (await caches.open('frixion-badge')).put(BADGE_KEY, new Response(JSON.stringify({ count: swBadgeCount, enabled: swBadgeEnabled }))); } catch (err) {}
}
async function applySwBadge(c) {
  try {
    if (!self.navigator) return;
    if (c > 0 && typeof self.navigator.setAppBadge === 'function') await self.navigator.setAppBadge(c);
    else if (c <= 0 && typeof self.navigator.clearAppBadge === 'function') await self.navigator.clearAppBadge();
  } catch (err) {}
}

self.addEventListener('message', e => {
  const d = e && e.data;
  if (!d || d.type !== 'frixion-badge') return;
  swBadgeEnabled = d.enabled !== false;
  swBadgeCount = Math.max(0, Math.floor(Number(d.count) || 0));
  swBadgeRead = Promise.resolve();   // (the page knows best)
  e.waitUntil(Promise.all([saveBadge(), applySwBadge(swBadgeEnabled ? swBadgeCount : 0)]));
});

self.addEventListener('push', e => {
  let n = {};
  try { n = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil((async () => {
    if (!SAFARI) {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (wins.some(w => w.visibilityState === 'visible' && w.focused)) return;
    }
    await loadBadge();
    if (swBadgeEnabled) {
      swBadgeCount = (typeof n.badgeCount === 'number' && n.badgeCount >= 0) ? Math.floor(n.badgeCount) : (swBadgeCount + 1);
      await Promise.all([applySwBadge(swBadgeCount), saveBadge()]);
    }
    await self.registration.showNotification(n.title || 'Frixion', {
      body: n.body || '',
      icon: n.icon || '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: n.tag || undefined,
      renotify: !!n.tag,
      data: { open: n.open || null },
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const open = (e.notification.data || {}).open || null;
  e.waitUntil((async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(w => w.frameType !== 'nested');   // (nested: Frixion on the Main Hall's phone)
    if (wins.length) {
      const w = wins.find(x => x.focused) || wins[0];
      try { await w.focus(); } catch (err) {}
      if (open) w.postMessage({ type: 'frixion-open', open });
      return;
    }
    await self.clients.openWindow('/' + (open ? '?open=' + encodeURIComponent(JSON.stringify(open)) : ''));
  })());
});
