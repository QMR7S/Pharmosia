const CACHE = 'pharmosia-public-prism-extended-v2';
const OFFLINE = '/site/offline.html';
const PUBLIC_ROUTES = new Set([
  '/', '/about/', '/help/', '/install/', '/privacy/', '/terms/',
  '/subscriptions/', '/instructor-policy/', '/content-policy/', '/contact/', '/accessibility/',
]);
const PUBLIC_ASSETS = new Set([
  OFFLINE, '/app.js', '/site.css', '/site/prism.css', '/site/prism-icons.svg', '/site/prism-content.js', '/site/preferences.js', '/site/install.js',
  '/app/fonts.css', '/app/cairo-0.woff2', '/app/cairo-1.woff2', '/app/space-2.woff2',
  '/site/icon-64.png', '/site/icon-180.png', '/site/icon-192.png',
  '/manifest.webmanifest', '/site/icon-512.png', '/site/icon-maskable.png',
]);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll([...PUBLIC_ROUTES, ...PUBLIC_ASSETS].map(path => new Request(location.origin + path, {
      credentials: 'omit', redirect: 'error', cache: 'reload',
    })));
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('pharmosia-public-') && key !== CACHE)
      .map(key => caches.delete(key)),
  )));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const publicAsset = PUBLIC_ASSETS.has(url.pathname) && !url.search;
  const pagePath = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
  const publicPage = request.mode === 'navigate' && PUBLIC_ROUTES.has(pagePath);
  const appEntry = request.mode === 'navigate' && pagePath === '/app/';
  if (!publicAsset && !publicPage && !appEntry) return;

  // Match only the credential-free shell. Public queries and slashless routes
  // may use its page offline, while app entry receives the offline explanation.
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    if (publicAsset) return (await cache.match(url.pathname)) || Response.error();
    const cached = publicPage && await cache.match(pagePath);
    return cached || (await cache.match(OFFLINE)) || Response.error();
  }));
});
