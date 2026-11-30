const CACHE = 'pharmosia-public-prism-v2-1';
const OFFLINE = '/site/offline.html';
const PUBLIC_ROUTES = new Set([
  '/', '/about/', '/help/', '/install/', '/privacy/', '/terms/',
  '/subscriptions/', '/instructor-policy/', '/content-policy/', '/contact/', '/accessibility/',
]);
const PUBLIC_SHELL = [
  '/', OFFLINE, '/app.js', '/site.css', '/site/preferences.js', '/site/install.js',
  '/app/fonts.css', '/app/cairo-0.woff2', '/app/cairo-1.woff2', '/app/space-2.woff2',
  '/site/icon-64.png', '/site/icon-180.png', '/site/icon-192.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(PUBLIC_SHELL.map(path => new Request(location.origin + path, {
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
  const publicAsset = PUBLIC_SHELL.includes(url.pathname) && !url.search;
  const safeNavigation = request.mode === 'navigate' && (PUBLIC_ROUTES.has(url.pathname) || url.pathname === '/app/');
  if (!publicAsset && !safeNavigation) return;

  // Only fixed public responses are cached. An app navigation gets a generic
  // offline explanation when disconnected, including on entry via a signup link.
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    const cached = publicAsset && await cache.match(url.pathname);
    return cached || (safeNavigation && await cache.match(OFFLINE)) || Response.error();
  }));
});
