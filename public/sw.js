const CACHE = 'pharmosia-public-v02';
const SHELL = [
  '/app/', '/app/auth.css', '/app/auth.js', '/app/fonts.css',
  '/app/cairo-0.woff2', '/app/cairo-1.woff2', '/app/space-2.woff2',
  '/brand.svg', '/manifest.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('pharmosia-public-') && key !== CACHE)
      .map(key => caches.delete(key)),
  )));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !SHELL.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    return (await caches.match(url.pathname)) || Response.error();
  }));
});
