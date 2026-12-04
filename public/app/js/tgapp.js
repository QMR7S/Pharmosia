/* Pharmosia inside Telegram (opened from the @Pharmoapp "Open Pharmosia" button or its Main Mini App).
   Telegram adds its launch data to the address (#tgWebAppData=…), which would otherwise be read as an app page,
   and by default a vertical swipe pulls the whole Mini App down — inside a scrolling page that feels like the app
   "doesn't respond to touch". Here we keep the launch data for this tab only, restore a clean address, and tell
   Telegram: ready, full height, no swipe-to-close, our colours. Outside Telegram nothing happens. */
'use strict';
(function () {
  var h = location.hash || '', inTg = /(^#|&)tgWebApp(Data|Version|Platform)=/.test(h) || !!window.TelegramWebviewProxy;
  if (!inTg) { try { inTg = sessionStorage.getItem('ph.tgapp') === '1'; } catch (e) { /* */ } }
  if (!inTg) return;
  try { sessionStorage.setItem('ph.tgapp', '1'); } catch (e) { /* */ }
  if (/tgWebApp/.test(h)) {
    try { sessionStorage.setItem('ph.tginit', h.slice(1)); } catch (e) { /* */ }
    var page = /auth\.html$/.test(location.pathname) ? '' : '#home';
    try { history.replaceState(null, '', location.pathname + location.search + page); } catch (e) { location.hash = page; }
  }
  document.documentElement.classList.add('in-tg');
  function post(type, data) {
    var d = data === undefined ? '' : JSON.stringify(data);
    try {
      if (window.TelegramWebviewProxy && window.TelegramWebviewProxy.postEvent) window.TelegramWebviewProxy.postEvent(type, d);
      else if (window.external && 'notify' in window.external) window.external.notify(JSON.stringify({ eventType: type, eventData: data }));
      else if (window.parent !== window) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), 'https://web.telegram.org');
    } catch (e) { /* not a Telegram webview after all */ }
  }
  post('web_app_ready');
  post('web_app_expand');
  post('web_app_setup_swipe_behavior', { allow_vertical_swipe: false });
  post('web_app_set_header_color', { color: '#081522' });
  post('web_app_set_background_color', { color: '#081522' });
  post('web_app_set_bottom_bar_color', { color: '#081522' });
  window.PH_TGAPP = { inside: true, post: post };
  /* The phone's Telegram keeps one set of cookies for every Telegram account on it. Make sure the Pharmosia session
     here belongs to the Telegram account that opened the Mini App; otherwise the server closes it and we sign in again. */
  var init = null; try { init = new URLSearchParams(sessionStorage.getItem('ph.tginit') || '').get('tgWebAppData'); } catch (e) { /* */ }
  if (init && !/auth\.html$/.test(location.pathname)) {
    document.documentElement.classList.add('tg-checking');
    fetch('/api/auth/telegram/check', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init_data: init }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.status === 'signed_out') {
          try { ['user', 'enroll', 'saved', 'notes', 'chat', 'pos', 'log'].forEach(function (k) { localStorage.removeItem('ph.' + k); }); } catch (e) { /* */ }
          location.replace('/app/auth.html'); return;
        }
        document.documentElement.classList.remove('tg-checking');
      }).catch(function () { document.documentElement.classList.remove('tg-checking'); });
  }
})();
