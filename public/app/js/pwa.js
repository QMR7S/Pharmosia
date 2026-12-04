/* Pharmosia — installed-app support (I6b): registers the service worker (served from /app/ only, never in the
   artifact preview), and tells the user when the connection drops or comes back. */
'use strict';
(function () {
  var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure && /\/app\//.test(location.pathname)) {
    window.addEventListener('load', function () {
      var hadController = !!navigator.serviceWorker.controller, started = Date.now(), touched = false, reloading = false;
      ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { touched = true; }, { passive: true, capture: true }); });
      // A new version took over: reload — at once if the app is in the background or was only just opened (nothing
      // in use yet), otherwise the next time it is put away. Never on the very first install (no old version).
      function freshLoad() {
        if (reloading) return;
        // never more than one automatic reload a minute (a misbehaving web view can't put the app in a loop)
        try { var last = +sessionStorage.getItem('ph.swreload') || 0; if (Date.now() - last < 60000) return; sessionStorage.setItem('ph.swreload', String(Date.now())); } catch (e) { return; }
        reloading = true; location.reload();
      }
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        if (document.visibilityState === 'hidden' || (!touched && Date.now() - started < 15000)) freshLoad();
        else document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') freshLoad(); });
      });
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        // A new version never swaps files under a screen in use: it waits, and takes over once the app is put away
        // (or right away while the app is still opening), so the latest fixes reach the phone on the next opening.
        function handOver() { if (reg.waiting && hadController && (document.visibilityState === 'hidden' || (!touched && Date.now() - started < 15000))) reg.waiting.postMessage('skip-waiting'); }
        function watchInstall(w) { if (w) w.addEventListener('statechange', function () { if (w.state === 'installed') handOver(); }); }
        reg.addEventListener('updatefound', function () { watchInstall(reg.installing); });
        handOver();
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') reg.update().catch(function () {});   // back in the app: look for a newer version now
          handOver();
        });
        setInterval(function () { if (document.visibilityState === 'visible') reg.update().catch(function () {}); }, 30 * 60 * 1000);
      }).catch(function () { /* the app works without it */ });
    });
  }
  function ar() { return (document.documentElement.lang || 'ar') !== 'en'; }
  var was = navigator.onLine !== false;
  function note(on) {
    if (on === was || !window.PH_TOAST) { was = on; return; } was = on;
    document.documentElement.classList.toggle('is-offline', !on);
    PH_TOAST.say(on ? 'k-green' : 'k-gold', on ? 'globe' : 'wifioff', on ? (ar() ? '<b>عاد الاتصال.</b> كل شيء يعمل الآن.' : '<b>Back online.</b> Everything works again.') : (ar() ? '<b>أنت دون اتصال.</b> يمكنك تصفّح ما فتحته سابقاً؛ المساعد والإرسال يعودان مع الاتصال.' : '<b>You’re offline.</b> What you opened before still works; the assistant and sending come back with the connection.'), on ? 2600 : 6000);
  }
  window.addEventListener('online', function () { note(true); });
  window.addEventListener('offline', function () { note(false); });
  window.PH_STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (window.PH_STANDALONE) document.documentElement.classList.add('is-app');
})();
