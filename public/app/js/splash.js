/* Pharmosia — opening screen controller.
   The animation itself is CSS (splash.css) and starts with the first paint. This file:
   · shows the full 6.5 s sequence on a cold start, and a short version if the app was opened in the last 30 minutes;
   · drives the loading meter from real progress (page resources + the first render signalled by 'ph:ready');
   · removes the layer once both the sequence and the app are ready (or on tap after 2.5 s). */
'use strict';
(function () {
  var sp = document.getElementById('splash');
  if (!sp) return;
  var root = document.documentElement, KEY = 'ph.splashAt', now = Date.now(), quick = false;
  try { var last = +localStorage.getItem(KEY) || 0; quick = now - last < 30 * 60 * 1000; localStorage.setItem(KEY, String(now)); } catch (e) { /* private mode */ }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (quick) sp.classList.add('quick');
  var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', '#081522');   // dark status bar under the splash
  var minMs = reduce ? 500 : quick ? 1950 : 6600;
  var bar = sp.querySelector('.sp-bar i'), pct = sp.querySelector('.sp-pct'), t0 = performance.now();
  var ready = false, loaded = document.readyState === 'complete', shown = 0, done = false;
  function target() {
    var time = Math.min(1, (performance.now() - t0) / minMs);           // the sequence itself
    var res = ready && loaded ? 1 : (loaded ? 0.35 : 0.2) + (ready ? 0.45 : 0);   // resources + first render
    // the meter follows the sequence and reaches 100% exactly as it ends (never before the app is ready)
    return Math.min(ready && loaded ? 1 : 0.94, Math.min(time, res));
  }
  function tick() {
    if (done) return;
    var t = target(); shown += (t - shown) * 0.18; if (t - shown < 0.004) shown = t;
    if (bar) bar.style.setProperty('--p', shown.toFixed(3));
    if (pct) pct.textContent = Math.round(shown * 100) + '%';
    if (ready && loaded && performance.now() - t0 >= minMs && shown >= 0.995) return finish();
    requestAnimationFrame(tick);
  }
  function finish() {
    if (done) return; done = true;
    if (bar) bar.style.setProperty('--p', '1'); if (pct) pct.textContent = '100%';
    sp.classList.add('out'); root.classList.remove('splashing');
    setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 600);
  }
  document.addEventListener('ph:ready', function () { ready = true; });
  window.addEventListener('load', function () { loaded = true; });
  // if the app redirects to sign-in before rendering, don't hold the user here
  window.addEventListener('pagehide', function () { done = true; });
  var skip = sp.querySelector('.sp-skip');
  if (skip) skip.addEventListener('click', function () { if (ready) { minMs = 0; shown = 1; finish(); } });
  setTimeout(function () { if (!done) { ready = true; loaded = true; } }, 12000);   // never wait forever
  requestAnimationFrame(tick);
})();
