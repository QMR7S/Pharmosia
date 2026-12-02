/* Pharmosia service worker — offline shell + versioned app cache. VERSION/HASH are written by scripts/build.py */
const VERSION = '4.0.0', HASH = 'db9c57e6f7';
const CACHE = `pharmosia-app-${VERSION}-${HASH}`;

const at = u => new URL(u === '/' ? './' : u.replace(/^\//, ''), self.registration.scope).href; // resolve inside the worker's scope
async function fileList() {
  try { const r = await fetch(at('/install-manifest.json'), { cache: 'no-store' }); const m = await r.json(); return m.files.map(f => at(f.url)); }
  catch { return ['/', '/styles.css', '/app.js', '/install.js', '/manifest.webmanifest', '/icons/icon-192.png'].map(at); }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = await fileList();
    // the in-page installer may already have stored (and verified) these files — only fetch what is missing
    await Promise.all(urls.map(async u => { if (!(await cache.match(u))) { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await cache.put(u, r); } }));
    if (!(await cache.match(at('/index.html')))) { const r = await cache.match(at('/')); if (r) await cache.put(at('/index.html'), r.clone()); }
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => (k.startsWith('pharmosia-app-') || k.startsWith('pharmosia-public-')) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data?.type === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/install-manifest.json') || url.pathname.endsWith('/sw.js')) return; // always network
  if (req.mode === 'navigate') {
    // network first so visitors always get the latest page; cached shell when offline
    e.respondWith(fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match(at('/'))) || Response.error()));
    return;
  }
  // static assets: cache first, then network (and keep a copy)
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') { const c = await caches.open(CACHE); c.put(req, res.clone()); }
    return res;
  })());
});
