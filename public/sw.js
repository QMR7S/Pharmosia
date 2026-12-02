/* Pharmosia service worker v1.0 — VERSION/HASH are stamped by scripts/build.py
 * - Ordinary visitors: nothing is stored; requests go to the network.
 * - After an installation: the installed files are served offline; navigations are network-first.
 * - New release: installed copies download the new files in the background, then the page offers "Update"
 *   (and a system notification is shown if the user allowed notifications).
 */
const VERSION = '1.0.0', HASH = 'a75e28d032';
const CACHE = `pharmosia-app-${VERSION}-${HASH}`;
const at = u => new URL(u === '/' ? './' : u.replace(/^\//, ''), self.registration.scope).href;
const T = (lang, ar, en) => (lang === 'en' ? en : ar);

async function installedBefore() {
  const keys = await caches.keys();
  return keys.some(k => k.startsWith('pharmosia-app-') && k !== CACHE);
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const had = (await cache.keys()).length > 0;            // the in-page installer already stored this release
    if (!had && !(await installedBefore())) { await caches.delete(CACHE); return; } // plain visitor: store nothing
    const m = await (await fetch(at('/install-manifest.json'), { cache: 'no-store' })).json();
    await Promise.all(m.files.map(async f => {
      const u = at(f.url);
      if (await cache.match(u)) return;
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) throw new Error(u);
      await cache.put(u, r.clone());
      if (f.url === '/') await cache.put(at('/index.html'), r);
    }));
    await cache.put(at('/install-manifest.json'), new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } }));
    if (!had && self.registration.showNotification && self.Notification?.permission === 'granted') {
      await self.registration.showNotification('فارموسيا · Pharmosia', {
        body: `تحديث جديد جاهز (الإصدار ${VERSION}) — افتح التطبيق للتحديث. · Update ${VERSION} is ready.`,
        icon: at('/icons/icon-192.png'), badge: at('/icons/badge-96.png'), tag: 'pharmosia-update', data: { url: at('/') }
      });
    }
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if ((await cache.keys()).length) { // only drop old releases once this one is complete
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => (k.startsWith('pharmosia-app-') || k.startsWith('pharmosia-public-')) && k !== CACHE).map(k => caches.delete(k)));
    } else await caches.delete(CACHE);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data?.type === 'skip-waiting') self.skipWaiting(); });

const PLATFORM_PATH = /^\/(app|api|control|account|studio|learn|support|open|install)(\/|$)/;
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/install-manifest.json') || url.pathname.endsWith('/sw.js') || url.pathname.includes('/api/') || PLATFORM_PATH.test(url.pathname)) return;   // the platform has its own service worker and data
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match(at('/'))) || Response.error()));
    return;
  }
  e.respondWith((async () => (await caches.match(req, { ignoreSearch: true })) || fetch(req))());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = e.notification.data?.url || at('/');
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(c => c.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); return; }
    await self.clients.openWindow(target);
  })());
});
