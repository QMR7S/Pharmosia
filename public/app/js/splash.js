/* Pharmosia — opening screen controller (v3). The screen is drawn by CSS from the first paint. This file removes it
   as soon as the app has rendered ('ph:ready'), never before a short minimum (so it doesn't flash) and never later
   than 8 s. No counter: the line simply runs until the app is ready. */
'use strict';
(function () {
  var sp = document.getElementById('splash');
  if (!sp) return;
  var root = document.documentElement, en = false, quick = root.classList.contains('sp-quick');
  try { var lg = localStorage.getItem('ph.lang'); en = lg ? lg === 'en' : !/^ar/i.test(navigator.language || 'ar'); } catch (e) { /* private mode */ }
  if (quick) sp.classList.add('quick');
  var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', '#081522');
  var st = sp.querySelector('.sp-st'); if (st) st.textContent = en ? 'Getting ready' : 'جارٍ التحضير';
  var t0 = Date.now(), minMs = quick ? 350 : 900, done = false;
  function finish() {
    if (done) return; done = true;
    sp.classList.add('done'); if (st) st.textContent = en ? 'Ready' : 'جاهز';
    setTimeout(function () {
      sp.classList.add('out'); root.classList.remove('splashing');
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 480);
    }, 220);
  }
  document.addEventListener('ph:ready', function () { setTimeout(finish, Math.max(0, minMs - (Date.now() - t0))); });
  window.addEventListener('pagehide', function () { done = true; });   // redirected to sign-in before rendering
  setTimeout(function () { if (!done && st) st.textContent = en ? 'Almost there…' : 'لحظات…'; }, 4000);
  setTimeout(finish, 8000);   // never wait forever
})();
