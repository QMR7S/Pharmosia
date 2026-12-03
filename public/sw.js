/* Pharmosia service worker v1.1.0 — VERSION/HASH are stamped by scripts/build.py
 * - Ordinary visitors: nothing is stored; requests go to the network.
 * - After an installation: the installed files are served offline; navigations are network-first.
 * - New release: installed copies download the new files in the background, then the page offers "Update"
 *   (and a system notification is shown if the user allowed notifications).
 */
const VERSION = '1.1.0', HASH = 'f5ee3ba9ce';
const CACHE = `pharmosia-app-${VERSION}-${HASH}`;
const at = u => new URL(u === '/' ? './' : u.replace(/^\//, ''), self.registration.scope).href;
const T = (lang, ar, en) => (lang === 'en' ? en : ar);

// Website caches are named pharmosia-app-<version>-<hash> (version starts with a digit). Other names on this origin
// belong to the platform (/app) or to the retired first website (pharmosia-public-*) and are never read here.
const SITE = /^pharmosia-app-\d/;
async function installedBefore() {
  const keys = await caches.keys();
  return keys.some(k => SITE.test(k) && k !== CACHE);
}
// look up this release's files only — never another cache on the same origin (that served an old stylesheet)
async function mine(req) { if (!(await caches.has(CACHE))) return undefined; const c = await caches.open(CACHE); return c.match(req, { ignoreSearch: true }); }

self.addEventListener('install', e => {
  self.skipWaiting();   // v1.0.1: take over at once so pages left broken by the old worker repair themselves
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
    const cache = await caches.open(CACHE), keys = await caches.keys();
    // the retired first website's copies are always removed: they are what made pages load an old stylesheet
    await Promise.all(keys.filter(k => k.startsWith('pharmosia-public-')).map(k => caches.delete(k)));
    if ((await cache.keys()).length) { // only drop old website releases once this one is complete
      await Promise.all(keys.filter(k => SITE.test(k) && k !== CACHE).map(k => caches.delete(k)));
    } else await caches.delete(CACHE);
    await self.clients.claim();
  })().then(() => {
    // once active (not inside waitUntil: a page's reload must be able to reach this worker), reload open website
    // pages once so they pick up matching files — platform pages are left alone
    setTimeout(async () => {
      const wins = await self.clients.matchAll({ type: 'window' });
      wins.filter(w => !PLATFORM_PATH.test(new URL(w.url).pathname)).forEach(w => w.navigate(w.url).catch(() => {}));
    }, 50);
  }));
});

self.addEventListener('message', e => { if (e.data?.type === 'skip-waiting') self.skipWaiting(); });

const PLATFORM_PATH = /^\/(app|api|control|account|studio|learn|support|open|install)(\/|$)/;
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/install-manifest.json') || url.pathname.endsWith('/sw.js') || url.pathname.includes('/api/') || PLATFORM_PATH.test(url.pathname)) return;   // the platform has its own service worker and data
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(async () => (await mine(req)) || (await mine(at('/'))) || Response.error()));
    return;
  }
  e.respondWith((async () => (await mine(req)) || fetch(req))());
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
