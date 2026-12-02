/* Pharmosia — installed-app support (I6b): registers the service worker (served from /app/ only, never in the
   artifact preview), and tells the user when the connection drops or comes back. */
'use strict';
(function () {
  var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure && /\/app\//.test(location.pathname)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        // A new version never swaps files under an open screen: it waits, and takes over once the app is put away,
        // so the next opening is the new version — no reload, no flicker mid-use.
        function handOver() { if (reg.waiting && document.visibilityState === 'hidden') reg.waiting.postMessage('skip-waiting'); }
        document.addEventListener('visibilitychange', handOver);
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
