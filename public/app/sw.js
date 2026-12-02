/* Pharmosia app — service worker (I6b). Scope: /app/.
   Makes the installed app open without a connection and load fast on weak networks:
   network first (4 s) for every same-origin GET under /app/, falling back to the last good copy; pages fall back
   to the cached app shell. /api/ requests, other origins and non-GET requests are never touched or cached. */
'use strict';
var CACHE = 'pharmosia-app-v1';
var SHELL = ['./', 'index.html', 'app.css', 'ui.css', 'student.css', 'orb.css', 'doctor.css', 'studio.css', 'manifest.webmanifest', 'assets/fonts.css', 'assets/icon-192.png', 'assets/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () { /* optional file */ }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('pharmosia-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
function timeout(p, ms) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error('timeout')); }, ms); p.then(function (r) { clearTimeout(t); res(r); }, function (x) { clearTimeout(t); rej(x); }); }); }
self.addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || u.pathname.indexOf('/api/') === 0 || u.pathname.indexOf(new URL('./', self.registration.scope).pathname) !== 0) return;
  var nav = req.mode === 'navigate';
  e.respondWith(timeout(fetch(req), nav ? 6000 : 4000).then(function (res) {
    if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(nav ? 'index.html' : req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(nav ? 'index.html' : req, { ignoreSearch: nav }).then(function (r) { return r || (nav ? caches.match('./') : null) || Response.error(); });
  }));
});
self.addEventListener('message', function (e) { if (e.data === 'skip-waiting') self.skipWaiting(); });
