/* Pharmosia — connection to the real backend (Stage 4.1).
   When /app/ is served by the Pharmosia Worker (same origin as /api/*), the app runs in LIVE mode:
   Google sign-in, the session cookie and the account come from the server. Anywhere else (the
   artifact preview, a local file) /api/health is missing and the app stays in PREVIEW mode with
   sample data in this browser. Nothing here stores tokens: the session is an HttpOnly cookie. */
'use strict';
(function () {
  var KEY = 'ph.live', TIMEOUT = 4000;
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* unavailable */ } }
  function lget(k) { try { return JSON.parse(localStorage.getItem('ph.' + k) || 'null'); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* unavailable */ } }
  function call(path, opt) {
    opt = opt || {};
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, opt.timeout || TIMEOUT) : 0;
    return fetch(path, { method: opt.method || 'GET', mode: 'same-origin', credentials: 'same-origin', referrerPolicy: 'same-origin', cache: 'no-store', headers: opt.headers || {}, body: opt.body, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(t); var ct = r.headers.get('Content-Type') || ''; return (ct.indexOf('application/json') === 0 ? r.json() : Promise.resolve(null)).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .catch(function () { clearTimeout(t); return { ok: false, status: 0, data: null }; });
  }
  /* server roles → the app's three views */
  function viewOf(roles) { roles = roles || []; return roles.indexOf('owner') >= 0 || roles.indexOf('admin') >= 0 ? 'owner' : roles.indexOf('instructor') >= 0 ? 'doctor' : 'student'; }
  function toUser(p) {
    var extra = lget('profile.' + p.id) || {};                       // study details the server does not keep yet
    return { id: p.id, live: true, name: p.display_name || 'Pharmosia', contact: extra.contact || '', via: 'google', roles: p.roles || [], role: viewOf(p.roles),
      disc: extra.disc || null, uni: extra.uni || null, stage: extra.stage != null ? extra.stage : null, college: extra.college || '', photo: extra.photo || null };
  }
  var ERRORS = {
    google_access_denied: ['ألغيت الدخول من Google.', 'You cancelled the Google sign-in.'],
    account_not_allowed: ['هذا الحساب غير مسموح في مرحلة المعاينة الحالية. التسجيل مفتوح لحسابات محددة فقط.', 'This account isn’t allowed in the current preview; sign-in is limited to approved accounts.'],
    state_cookie_missing: ['المتصفح لم يحتفظ بملف تعريف الارتباط. افتح الرابط في Chrome أو Safari مباشرة وأعد المحاولة.', 'Your browser didn’t keep the sign-in cookie. Open the link directly in Chrome or Safari and retry.'],
    state_mismatch: ['محاولة دخول أخرى كانت مفتوحة. أغلق التبويبات الأخرى وأعد المحاولة.', 'Another sign-in attempt was open. Close other tabs and retry.'],
    state_expired_or_used: ['انتهت مهلة محاولة الدخول. أعد المحاولة.', 'The sign-in attempt expired. Please retry.'],
    closed: ['التسجيل الجديد مغلق حالياً.', 'New registration is closed for now.'],
    login: ['تعذّر تسجيل الدخول. أعد المحاولة.', 'Sign-in failed. Please retry.'],
    rate_limited: ['محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.', 'Too many attempts. Wait a minute and retry.']
  };

  var API = {
    live: false, checked: false, user: null,
    /* Detect the backend once per tab; cached so the preview never waits twice. */
    detect: function () {
      var c = sget(KEY);
      if (c === '0') { API.checked = true; return Promise.resolve(false); }
      return call('/api/health', { timeout: 2500 }).then(function (r) {
        API.live = !!(r.ok && r.data && r.data.service === 'pharmosia' && r.data.authentication === 'configured');
        API.checked = true; sset(KEY, API.live ? '1' : '0'); return API.live;
      });
    },
    me: function () {
      return call('/api/me').then(function (r) {
        if (r.status === 401) return null;
        if (!r.ok || !r.data || !r.data.user) throw new Error('me_failed');
        API.user = toUser(r.data.user); return API.user;
      });
    },
    /* Run the app: in live mode require a server session first. */
    ready: function (boot) {
      API.detect().then(function (live) {
        if (!live) { boot(); return; }
        return API.me().then(function (u) {
          if (!u) { location.replace('auth.html'); return; }
          var prev = lget('user');
          if (!prev || prev.id !== u.id || !prev.live) { try { sessionStorage.setItem('ph.welcome', prev && prev.id === u.id ? '' : '1'); } catch (e) { /* */ } }
          var view = prev && prev.id === u.id && prev.view && u.roles.length ? prev.view : u.role;   // a real owner may look at the student view
          u.view = view; u.role = API.canView(u, view) ? view : u.role;
          lset('user', u);
          if (!window.PH_LIVE || !window.DB) { boot(); return; }
          var studioLoad = u.role === 'doctor' && window.PH_LSTUDIO ? window.PH_LSTUDIO.load(u.roles).catch(function (e) { if (e && e.message === 'unauthenticated') throw e; window.PH_LSTUDIO.ready = false; }) : Promise.resolve();
          var ownerLoad = u.role === 'owner' && window.PH_LOWNER ? window.PH_LOWNER.load().catch(function (e) { if (e && e.message === 'unauthenticated') throw e; }) : Promise.resolve();
          return Promise.all([window.PH_LIVE.load(window.DB), studioLoad, ownerLoad]).then(function () { boot(); }, function (e) { if (e && e.message === 'unauthenticated') { location.replace('auth.html'); return; } window.PH_LIVE.error = 'load_failed'; window.DB.courses = []; window.DB.doctors = []; window.DB.reviews = []; window.DB.live = []; window.DB.notifications = []; boot(); });
        });
      }).catch(function () { API.offline(boot); });
    },
    canView: function (u, view) { var r = u.roles || []; return view === 'student' || view === 'doctor' || (view === 'owner' && (r.indexOf('owner') >= 0 || r.indexOf('admin') >= 0)); },
    offline: function (boot) {
      var u = lget('user');
      if (u && u.live) { u.offline = true; lset('user', u); boot(); return; }   // keep working read-only from the last session
      location.replace('auth.html');
    },
    googleStart: function () {
      return call('/api/auth/google/start', { method: 'POST', headers: { 'X-Pharmosia-Auth': 'start', 'X-Pharmosia-Next': 'app' } }).then(function (r) {
        if (!r.ok || !r.data || !r.data.authorizationUrl) throw new Error(r.data && r.data.error || 'start_failed');
        var url = new URL(r.data.authorizationUrl);
        if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth') throw new Error('bad_authorization_url');
        location.assign(url.href);
      });
    },
    logout: function () {
      return call('/api/auth/logout', { method: 'POST', headers: { 'X-Pharmosia-Next': 'app' } }).then(function () {
        try { localStorage.removeItem('ph.user'); sessionStorage.removeItem(KEY); } catch (e) { /* */ }
        location.replace('auth.html');
      });
    },
    saveProfile: function (u) { if (!u || !u.id) return; lset('profile.' + u.id, { disc: u.disc, uni: u.uni, stage: u.stage, college: u.college, photo: u.photo, contact: u.contact }); },
    errorText: function (code, lang) { var e = ERRORS[code] || (code ? ERRORS.login : null); return e ? e[lang === 'en' ? 1 : 0] : ''; },
    call: call
  };
  window.PH_API = API;
})();
