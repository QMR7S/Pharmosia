/* Pharmosia — opening screen controller (v2).
   The animation is pure CSS on the graphics processor (splash.css) and starts with the first paint, so it never stalls
   while the app loads. This file only:
   · picks the full 6.5 s sequence on a cold start, or a short version if the app was opened in the last 30 minutes;
   · runs the meter: the bar fills on its own (CSS) toward 93 %, and finishes when the app has really rendered
     ('ph:ready') and the page has loaded; the % counter and status follow;
   · removes the layer, never earlier than the sequence and never later than 12 s. */
'use strict';
(function () {
  var sp = document.getElementById('splash');
  if (!sp) return;
  var root = document.documentElement, KEY = 'ph.splashAt', now = Date.now(), quick = false, en = false;
  try {
    var last = +localStorage.getItem(KEY) || 0; quick = now - last < 20 * 3600 * 1000;   // the full opening once a day; a short one the rest of the day localStorage.setItem(KEY, String(now));
    var lg = localStorage.getItem('ph.lang'); en = lg ? lg === 'en' : !/^ar/i.test(navigator.language || 'ar');
  } catch (e) { /* private mode */ }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (quick) sp.classList.add('quick');
  var minMs = reduce ? 500 : quick ? 1950 : 6600, fillMs = Math.max(400, minMs - 200);
  sp.style.setProperty('--dur', fillMs + 'ms');
  var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', '#081522');   // dark status bar under the splash
  var fill = sp.querySelector('.sp-fill'), pct = sp.querySelector('.sp-pct'), st = sp.querySelector('.sp-st'), t0 = performance.now();
  var T = en ? ['Getting ready', 'Preparing your space', 'Ready'] : ['جارٍ التحضير', 'نجهّز واجهتك', 'جاهز'];
  if (st) st.textContent = T[0];
  var ready = false, loaded = document.readyState === 'complete', done = false, shown = 0, phase = 0;
  // the counter mirrors the CSS fill curve (ease-out toward 93 %) so the number and the bar agree
  function curve(x) { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 2.2); }
  function tick() {
    if (done) return;
    var el = performance.now() - t0, target = Math.round(93 * curve((el - 150) / fillMs));
    if (target > shown) { shown = target; if (pct) pct.textContent = shown + '%'; }
    if (ready && phase === 0 && st) { phase = 1; st.textContent = T[1]; }
    if (ready && loaded && el >= minMs) return complete();
    requestAnimationFrame(tick);
  }
  function complete() {
    if (done) return; done = true;
    // freeze the bar where it is, then let it run to 100 % smoothly
    if (fill) { var m = getComputedStyle(fill).transform, x = -7; if (m && m !== 'none') { var w = fill.offsetWidth || 1, v = m.match(/-?[\d.]+/g); if (v && v.length >= 6) x = Math.min(0, +v[4] / w * 100); } sp.style.setProperty('--from', x.toFixed(2) + '%'); }
    sp.classList.add('done'); if (st) st.textContent = T[2];
    var from = shown, s0 = performance.now();
    (function count() { var k = Math.min(1, (performance.now() - s0) / 400); if (pct) pct.textContent = Math.round(from + (100 - from) * k) + '%'; if (k < 1) requestAnimationFrame(count); })();
    setTimeout(finish, 460);
  }
  function finish() {
    sp.classList.add('out'); root.classList.remove('splashing');
    setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 560);
  }
  document.addEventListener('ph:ready', function () { ready = true; });
  window.addEventListener('load', function () { loaded = true; });
  window.addEventListener('pagehide', function () { done = true; });   // redirected to sign-in before rendering
  var skip = sp.querySelector('.sp-skip');
  if (skip) skip.addEventListener('click', function () { if (ready) { minMs = 0; complete(); } });
  setTimeout(function () { if (!done) { ready = true; loaded = true; minMs = 0; } }, 12000);   // never wait forever
  requestAnimationFrame(tick);
})();
