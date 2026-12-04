/* Pharmosia — the Android app's native layer (Phase 3). Does nothing in a browser.
   Inside the app (Capacitor shell, see /mobile) the page gets the phone's abilities through window.Capacitor:
   - Google sign-in in the phone's browser (Google blocks it in app web views), handed back with a one-time code
     + a verifier that never leaves this app (server: src/appauth.mjs);
   - the system back button: closes what is open, then goes back, then «press again to leave» on the home screen;
   - status-bar icons that follow the opening screen and the light/dark theme;
   - voice: speech recognition and reading aloud through Android (web views have neither), mic asked on first use;
   - lessons and lecture files can't be screenshotted or screen-recorded while open;
   - «download my data» saves into Downloads/Pharmosia;
   - a quiet notice when a newer app version is out.
   Every native call is guarded: if a plugin is missing the page keeps its normal web behaviour. */
'use strict';
(function () {
  var C = window.Capacitor;
  var app = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform() && typeof C.nativePromise === 'function');
  var NATIVE = window.PH_NATIVE = { app: app };
  if (!app) return;
  var H = document.documentElement;
  H.classList.add('is-app', 'is-native');
  var headers = C.PluginHeaders || [];
  function has(p) { return headers.some(function (h) { return h.name === p; }); }
  function call(p, m, o) { return has(p) ? C.nativePromise(p, m, o || {}) : Promise.reject(new Error('unavailable')); }
  function on(p, ev, fn) { if (!has(p)) return null; try { return C.nativeCallback(p, 'addListener', { eventName: ev }, function (d) { fn(d || {}); }); } catch (e) { return null; } }
  function L(a, e) { return (H.lang || 'ar') === 'en' ? e : a; }
  function toast(k, ic, t, ms) { try { if (window.PH_TOAST) PH_TOAST.say(k, ic, t, ms); } catch (e) { /* */ } }
  NATIVE.call = call; NATIVE.on = on; NATIVE.has = has;
  window.PH_STANDALONE = true;

  /* ---------- status bar: light icons over the dark opening and dark theme, dark icons over the light theme ---------- */
  var barStyle = '';
  function bars() {
    var dark = H.classList.contains('splashing') || H.classList.contains('fv-open') || H.dataset.theme === 'dark' || !!document.getElementById('splash');
    var s = dark ? 'DARK' : 'LIGHT';
    if (s === barStyle) return; barStyle = s;
    call('SystemBars', 'setStyle', { style: s }).catch(function () { barStyle = ''; });
  }

  /* ---------- screen protection on lessons and lecture files ---------- */
  var secured = null;
  function guard() {
    var want = H.classList.contains('fv-open') || /^#lesson(?:[-/]|$)/.test(location.hash);
    if (want === secured) return; secured = want;
    call('PharmoNative', 'secure', { on: want }).catch(function () { secured = null; });
  }
  new MutationObserver(function () { bars(); guard(); }).observe(H, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  window.addEventListener('hashchange', guard);
  document.addEventListener('DOMContentLoaded', function () { bars(); guard(); });
  bars(); guard();

  /* ---------- back button ---------- */
  var lastBack = 0;
  on('App', 'backButton', function (d) {
    // Open sheets, viewers and pages all live in the history, so going back closes them in order.
    // The assistant's side drawer and mode menu close first.
    var scrim = document.querySelector('.as2-scrim.open');
    if (scrim) { scrim.click(); return; }
    var mp = document.querySelector('.as2-menu') && document.querySelector('[data-act="as-mpick"]');
    if (mp) { mp.click(); return; }
    if (d.canGoBack) { history.back(); return; }
    var home = /\/auth(\.html)?$/.test(location.pathname) || !location.hash || /^#(home)?$/.test(location.hash);
    if (!home) { location.replace('#home'); return; }
    var now = Date.now();
    if (now - lastBack < 2000) { lastBack = 0; call('App', 'minimizeApp').catch(function () { call('App', 'exitApp'); }); return; }
    lastBack = now;
    toast('k-sky', 'info', L('اضغط رجوع مرة أخرى للخروج', 'Press back again to leave'), 1800);
  });

  /* ---------- Google sign-in through the phone's browser ---------- */
  var KEY = 'ph.appauth';
  function b64url(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function sha(v) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (d) { return b64url(new Uint8Array(d)); }); }
  NATIVE.googleStart = function () {
    var v = b64url(crypto.getRandomValues(new Uint8Array(32)));
    try { localStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) { return Promise.reject(new Error('storage')); }
    return sha(v).then(function (c) {
      return call('Browser', 'open', { url: location.origin + '/api/auth/google/app?c=' + c, toolbarColor: '#081522', presentationStyle: 'popover' });
    });
  };
  var claiming = false;
  function claim(code) {
    if (claiming) return; claiming = true;
    var st = null; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { st = null; }
    try { localStorage.removeItem(KEY); } catch (e) { /* */ }
    call('Browser', 'close').catch(function () { /* already closed */ });
    if (!st || !st.v || Date.now() - st.t > 15 * 60 * 1000) { claiming = false; location.replace('/app/auth.html?error=login'); return; }
    fetch('/api/auth/app/claim', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code, verifier: st.v }) })
      .then(function (r) { claiming = false; location.replace(r.ok ? '/app/index.html#home' : '/app/auth.html?error=login'); })
      .catch(function () { claiming = false; location.replace('/app/auth.html?error=network'); });
  }
  function opened(url) {
    var u; try { u = new URL(url); } catch (e) { return; }
    if (u.protocol === 'pharmosia:' && (u.host === 'auth' || u.pathname.replace(/^\/+/, '') === 'auth')) {
      var code = u.searchParams.get('code'), err = u.searchParams.get('error');
      if (code && /^[A-Za-z0-9_-]{43}$/.test(code)) claim(code);
      else { call('Browser', 'close').catch(function () {}); location.replace('/app/auth.html?error=' + (err === 'closed' ? 'closed' : 'login')); }
      return;
    }
    // back from the lesson player (…/app/index.html?back=lesson-… or pharmosia://watch?back=…): close it and show that same lesson
    if ((u.protocol === 'pharmosia:' && (u.host === 'watch' || u.pathname.replace(/^\/+/, '') === 'watch')) || (u.origin === location.origin && /^\/app\//.test(u.pathname) && u.searchParams.get('back'))) {
      call('Browser', 'close').catch(function () { /* already closed */ });
      var back = u.searchParams.get('back') || '';
      if (/^[A-Za-z0-9_-]{1,160}$/.test(back) && location.hash !== '#' + back) { if (/\/app\/(index\.html)?$/.test(location.pathname)) location.hash = back; else location.assign('/app/index.html#' + back); }
      return;
    }
    // a link to a page of the app (opened from the bot, a notification, the website): show that page — on the same
    // page only the address hash changes (no reload), so a launch link can never restart the app over and over
    if (u.origin === location.origin && /^\/app\//.test(u.pathname)) {
      var home = /^\/app\/(index\.html)?$/;
      if (u.pathname === location.pathname || (home.test(u.pathname) && home.test(location.pathname))) { if (u.hash && u.hash !== location.hash) location.hash = u.hash; return; }
      location.assign(u.pathname + u.search + u.hash);
    }
  }
  on('App', 'appUrlOpen', function (d) { if (d.url) opened(d.url); });
  // Closed the browser without finishing: give the sign-in screen back (unless a hand-back is already on its way).
  on('Browser', 'browserFinished', function () {
    setTimeout(function () { if (!claiming && /\/auth(\.html)?$/.test(location.pathname)) location.reload(); }, 1500);
  });
  // the link that started the app is handled once per start (the page may load again later with the same launch link)
  call('App', 'getLaunchUrl').then(function (r) {
    if (!r || !r.url) return;
    var seen = null; try { seen = sessionStorage.getItem('ph.launch'); sessionStorage.setItem('ph.launch', r.url); } catch (e) { /* */ }
    if (seen !== r.url) opened(r.url);
  }).catch(function () {});

  /* ---------- voice: speech recognition and reading aloud ---------- */
  var active = null;
  function Rec() { this.lang = 'ar-IQ'; this.interimResults = false; this.continuous = false; this.onresult = this.onend = this.onerror = this.onstart = null; }
  Rec.prototype.start = function () {
    var me = this; if (active && active !== me) active.abort(); active = me; me._ended = false;
    call('PharmoNative', 'speechStart', { lang: me.lang }).catch(function (e) { me._fail((e && (e.code || e.message)) || 'error'); });
  };
  Rec.prototype.stop = function () { call('PharmoNative', 'speechStop').catch(function () {}); };
  Rec.prototype.abort = function () { call('PharmoNative', 'speechAbort').catch(function () {}); };
  Rec.prototype._fail = function (err) {
    if (this._ended) return;
    if (err === 'not-allowed') toast('k-gold', 'lock', L('اسمح لفارموسيا باستخدام الميكروفون من إعدادات الهاتف ← التطبيقات ← فارموسيا ← الأذونات.', 'Allow Pharmosia to use the microphone in phone Settings → Apps → Pharmosia → Permissions.'), 5000);
    if (err === 'language-not-supported') toast('k-gold', 'info', L('لغة التعرّف على الصوت غير مثبّتة على هاتفك. أضفها من إعدادات «التعرّف على الكلام» في الهاتف.', 'This speech language isn’t installed on your phone.'), 5000);
    if (typeof this.onerror === 'function') this.onerror({ error: err });
    this._end();
  };
  Rec.prototype._end = function () { if (this._ended) return; this._ended = true; if (active === this) active = null; if (typeof this.onend === 'function') this.onend({}); };
  if (has('PharmoNative')) {
    on('PharmoNative', 'speechResult', function (d) {
      if (!active || typeof active.onresult !== 'function') return;
      if (!d.final && !active.interimResults) return;
      var r = [{ transcript: d.text || '', confidence: 1 }]; r.isFinal = !!d.final;
      active.onresult({ resultIndex: 0, results: [r] });
    });
    on('PharmoNative', 'speechError', function (d) { if (active) active._fail(d.error === 'no-speech' ? 'no-speech' : d.error || 'error'); });
    on('PharmoNative', 'speechState', function (d) { if (!active) return; if (d.state === 'start' && typeof active.onstart === 'function') active.onstart({}); if (d.state === 'end') active._end(); });
    on('PharmoNative', 'speechLevel', function (d) {
      var lv = Math.max(0, Math.min(1, +d.level || 0));
      document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.style.setProperty('--lv', lv.toFixed(2)); });
    });
    window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
    NATIVE.voice = true;
    // Reading aloud: the web view has no speechSynthesis, so the page's calls are answered by Android's text-to-speech.
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      window.SpeechSynthesisUtterance = function (text) { this.text = String(text || ''); this.lang = 'ar-SA'; this.rate = 1; this.voice = null; this.onend = this.onerror = this.onstart = null; };
      window.speechSynthesis = {
        speaking: false,
        getVoices: function () { return []; },
        cancel: function () { this.speaking = false; call('PharmoNative', 'stopSpeaking').catch(function () {}); },
        pause: function () {}, resume: function () {},
        speak: function (u) {
          var me = this; me.speaking = true;
          if (typeof u.onstart === 'function') u.onstart({});
          call('PharmoNative', 'speak', { text: u.text, lang: u.lang || 'ar-SA', rate: +u.rate || 1 }).then(function () {
            me.speaking = false; if (typeof u.onend === 'function') u.onend({});
          }, function (e) {
            me.speaking = false;
            if (e && (e.code === 'language-unavailable' || e.message === 'language-unavailable')) toast('k-gold', 'info', L('صوت القراءة العربي غير مثبّت على هاتفك. ثبّته من إعدادات «تحويل النص إلى كلام».', 'No voice for this language on your phone.'), 5000);
            if (typeof u.onerror === 'function') u.onerror({ error: 'synthesis-failed' });
            if (typeof u.onend === 'function') u.onend({});
          });
        }
      };
    }
  }

  /* ---------- saving a file the person asked for ---------- */
  NATIVE.save = function (blob, name) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ''), i = s.indexOf(','); call('PharmoNative', 'saveFile', { name: name, mime: blob.type || 'application/octet-stream', data: i >= 0 ? s.slice(i + 1) : '' }).then(ok, no); };
      r.onerror = function () { no(new Error('read')); };
      r.readAsDataURL(blob);
    });
  };

  /* ---------- a newer app version ---------- */
  window.addEventListener('load', function () {
    setTimeout(function () {
      Promise.all([call('PharmoNative', 'info'), fetch('/app/android.json', { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })]).then(function (a) {
        var me = a[0] || {}, latest = a[1] || {};
        NATIVE.version = me.versionName; H.dataset.appVersion = me.versionName || '';
        if (!latest.versionCode || !(+me.versionCode) || +me.versionCode >= +latest.versionCode) return;
        var seen = 0; try { seen = +localStorage.getItem('ph.appUpdateSeen') || 0; } catch (e) { /* */ }
        if (Date.now() - seen < 3 * 864e5 && !(+latest.minVersionCode > +me.versionCode)) return;
        try { localStorage.setItem('ph.appUpdateSeen', String(Date.now())); } catch (e) { /* */ }
        toast('k-sky', 'download', L('<b>تحديث جديد لتطبيق فارموسيا</b> (' + latest.versionName + ') — <a href="' + latest.url + '">نزّله الآن</a>', '<b>Pharmosia app update</b> (' + latest.versionName + ') — <a href="' + latest.url + '">download</a>'), 9000);
      }).catch(function () { /* offline: try next time */ });
    }, 4000);
  });
})();
