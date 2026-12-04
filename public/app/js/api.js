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
  /* One phone, several accounts: everything this app keeps in the browser for a person (assistant chats, notes,
     saved items, progress…) belongs to the account that wrote it. When a different account signs in on the same
     device — or someone signs out — that data is cleared, so no one ever sees another person's chats.
     Device settings (language, theme, text size, numbers) stay. */
  var KEEP = /^ph\.(lang|theme|fs|nums|palette|style|fa|fe|fold|font|ui|motion|contrast|a11y|live|owner|user|splashAt)$/;
  function clearPersonal(keepUser) {
    try {
      var ks = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^ph\./.test(k) && !KEEP.test(k)) ks.push(k); }
      ks.forEach(function (k) { localStorage.removeItem(k); });
      if (!keepUser) { localStorage.removeItem('ph.user'); localStorage.removeItem('ph.owner'); }
    } catch (e) { /* storage unavailable */ }
    // lecture files kept for offline reading go with the account's other data on this device
    try { if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { if (/^phx-dl-/.test(k)) caches.delete(k); }); }).catch(function () {}); } catch (e) { /* */ }
  }
  function claimDevice() {
    try {
      var u = JSON.parse(localStorage.getItem('ph.user') || 'null'), id = u && u.id ? String(u.id) : '', owner = localStorage.getItem('ph.owner');
      if (!id) return;
      if (owner !== id) { clearPersonal(true); localStorage.setItem('ph.owner', id); }
    } catch (e) { /* storage unavailable */ }
  }
  claimDevice();
  // Batch 2: loading placeholders shaped like the cards that are coming (instead of an empty box with a clock).
  window.PH_SKEL = function (n, label) {
    var c = ''; for (var i = 0; i < (n || 3); i++) c += '<div class="sk-card card glass"><i class="sk sk-a"></i><span class="sk-t"><i class="sk sk-h"></i><i class="sk"></i><i class="sk sk-s"></i></span></div>';
    return '<div class="sk-wrap" role="status" aria-live="polite" aria-busy="true"><span class="sr">' + (label || '…') + '</span>' + c + '</div>';
  };
  // Appearance chosen on this device (theme palette, fonts, text size) applies before anything is drawn, on every page.
  try { ['palette', 'fa', 'fe', 'fs'].forEach(function (k) { var v = localStorage.getItem('ph.' + k); if (v && /^[a-z]{1,10}$/.test(v)) document.documentElement.dataset[k] = v; }); } catch (e) { /* */ }
  window.PH_CLAIM_DEVICE = claimDevice;
  window.PH_CLEAR_PERSONAL = clearPersonal;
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
      disc: null, uni: null, stage: null, college: '', phone: '', photo: extra.photo || null };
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
    /* On the real address the platform always has a server: a slow first answer (cold start, weak mobile
       network) must never drop the tab into the offline preview, where sign-up is only a demo form. */
    detect: function () {
      var c = sget(KEY), prod = /(^|\.)pharmosia\.pages\.dev$/.test(location.hostname);
      if (c === '1' || (c === '0' && !prod)) { API.live = c === '1'; API.checked = true; return Promise.resolve(API.live); }
      function once(n) {
        return call('/api/health', { timeout: prod ? 7000 : 2500 }).then(function (r) {
          var ok = !!(r.ok && r.data && r.data.service === 'pharmosia' && r.data.authentication === 'configured');
          if (!ok && prod && r.status === 0 && n < 2) return new Promise(function (res) { setTimeout(res, 1200); }).then(function () { return once(n + 1); });
          return ok || (prod && r.status === 0);   // production but unreachable: stay live; requests retry when the network returns
        });
      }
      return once(0).then(function (live) { API.live = live; API.checked = true; if (live || !prod) sset(KEY, live ? '1' : '0'); return live; });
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
          try { if (localStorage.getItem('ph.owner') !== String(u.id)) { clearPersonal(true); localStorage.setItem('ph.owner', String(u.id)); } } catch (e) { /* */ }   // another account used this phone: its data goes first
          var prev = lget('user');
          if (!prev || prev.id !== u.id || !prev.live) { try { sessionStorage.setItem('ph.welcome', prev && prev.id === u.id ? '' : '1'); } catch (e) { /* */ } }
          var view = prev && prev.id === u.id && prev.view && u.roles.length ? prev.view : u.role;   // a real owner may look at the student view
          u.view = view; u.role = API.canView(u, view) ? view : u.role;
          return API.loadAccount(u).then(function () {
          lset('user', u); claimDevice();
          if (!window.PH_LIVE || !window.DB) { boot(); return; }
          var studioLoad = u.role === 'doctor' && window.PH_LSTUDIO ? window.PH_LSTUDIO.load(u.roles).catch(function (e) { if (e && e.message === 'unauthenticated') throw e; window.PH_LSTUDIO.ready = false; }) : Promise.resolve();
          var ownerLoad = u.role === 'owner' && window.PH_LOWNER ? window.PH_LOWNER.load().catch(function (e) { if (e && e.message === 'unauthenticated') throw e; }) : Promise.resolve();
          return Promise.all([window.PH_LIVE.load(window.DB), studioLoad, ownerLoad]).then(function () { boot(); }, function (e) { if (e && e.message === 'unauthenticated') { location.replace('auth.html'); return; } window.PH_LIVE.error = 'load_failed'; window.DB.courses = []; window.DB.doctors = []; window.DB.reviews = []; window.DB.live = []; window.DB.notifications = []; boot(); });
          });
        });
      }).catch(function () { API.offline(boot); });
    },
    /* student: everyone · instructor view: instructors, owners/admins, or an account that chose the instructor path
       (its join application lives there) · owner: owners/admins. Ordinary accounts never get a "preview". */
    canView: function (u, view) {
      var r = u.roles || [], boss = r.indexOf('owner') >= 0 || r.indexOf('admin') >= 0;
      if (view === 'student') return true;
      if (view === 'doctor') return boss || r.indexOf('instructor') >= 0 || lget('intent.' + u.id) === 'instructor';
      return view === 'owner' && boss;
    },
    offline: function (boot) {
      var u = lget('user');
      if (u && u.live) { u.offline = true; lset('user', u); boot(); return; }   // keep working read-only from the last session
      location.replace('auth.html');
    },
    googleStart: function () {
      if (window.PH_NATIVE && window.PH_NATIVE.app && window.PH_NATIVE.has && window.PH_NATIVE.has('Browser')) return window.PH_NATIVE.googleStart();   // Android app: Google signs in through the phone's browser
      return call('/api/auth/google/start', { method: 'POST', headers: { 'X-Pharmosia-Auth': 'start', 'X-Pharmosia-Next': 'app' } }).then(function (r) {
        if (!r.ok || !r.data || !r.data.authorizationUrl) throw new Error(r.data && r.data.error || 'start_failed');
        var url = new URL(r.data.authorizationUrl);
        if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth') throw new Error('bad_authorization_url');
        location.assign(url.href);
      });
    },
    logout: function () {
      return call('/api/auth/logout', { method: 'POST', headers: { 'X-Pharmosia-Next': 'app' } }).then(function () {
        clearPersonal(false); try { sessionStorage.removeItem(KEY); } catch (e) { /* */ }
        location.replace('auth.html');
      });
    },
    /* I1: profile, synced preferences and notification read state come from /api/account/*.
       The photo stays on this device until media storage (R2) is connected. */
    saveProfile: function (u) {
      if (!u || !u.id) return;
      lset('profile.' + u.id, { photo: u.photo, contact: u.contact });
      var now = { name: u.name, field: u.disc || null, university: u.uni && u.uni !== 'pending' ? u.uni : null, study_year: u.stage === null || u.stage === undefined || u.stage === '' ? null : +u.stage, college: u.college || null, phone: u.phone ? String(u.phone).replace(/\D/g, '') || null : null, photo: typeof u.photo === 'string' && /^data:image\/jpeg;base64,/.test(u.photo) && u.photo.length <= 60000 ? u.photo : null };
      var last = API.synced || {}, diff = {};
      Object.keys(now).forEach(function (k) { if (now[k] !== last[k] && !(k === 'name' && (!now.name || now.name.length < 2))) diff[k] = now[k]; });
      if (!Object.keys(diff).length) return;
      call('/api/account/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(diff) }).then(function (r) {
        if (r.ok) { API.synced = Object.assign({}, last, diff); return; }
        if (window.PH_TOAST) PH_TOAST.say('k-red', 'warn', r.status === 400 ? 'تعذّر حفظ بعض الحقول — تحقّق منها. · Some fields couldn’t be saved.' : 'تعذّر الحفظ على الخادم، سنعيد المحاولة. · Couldn’t save to the server.', 4000);
      });
    },
    loadAccount: function (u) {
      return Promise.all([call('/api/account/profile'), call('/api/account/notifications')]).then(function (rs) {
        var a = rs[0], n = rs[1];
        if (a.ok && a.data && a.data.profile) {
          var p = a.data.profile;
          u.name = p.name || u.name; u.disc = p.field || null; u.uni = p.university || null; u.stage = p.study_year === null || p.study_year === undefined ? null : String(p.study_year); u.college = p.college || ''; u.phone = p.phone || ''; if (p.photo) u.photo = p.photo;
          API.synced = { name: u.name, field: p.field, university: p.university, study_year: p.study_year, college: p.college, phone: p.phone, photo: p.photo || null };
          var pf = a.data.prefs || {}; if (pf.intent) { lset('intent.' + u.id, pf.intent); delete pf.intent; } API.applyPrefs(pf);
          u.signIn = a.data.sign_in || null;
          if (a.data.deletion) u.deletion = a.data.deletion; else delete u.deletion;
        }
        if (n.ok && n.data && Array.isArray(n.data.read)) {
          var k = 'notes.read', local = []; try { local = JSON.parse(localStorage.getItem('ph.nread.' + u.id) || '[]'); } catch (e) { /* */ }
          var all = local.concat(n.data.read.filter(function (x) { return local.indexOf(x) < 0; })); void k;
          try { localStorage.setItem('ph.nread.' + u.id, JSON.stringify(all.slice(-300))); } catch (e) { /* */ }
        }
      }, function () { /* offline: keep the local copy */ });
    },
    /* server → local keys the app already reads at start-up */
    applyPrefs: function (p) {
      var raw = { lang: 'lang', theme: 'theme', fs: 'fs', nums: 'nums', palette: 'palette', fa: 'fa', fe: 'fe' }, json = { goal: 'goal', autoNext: 'autoNext', quiet: 'quiet', exams: 'exams' }, local = lget('prefs') || {};
      Object.keys(p).forEach(function (k) {
        try {
          if (raw[k]) { if (p[k] === null) localStorage.removeItem('ph.' + k); else localStorage.setItem('ph.' + k, p[k]); }
          else if (json[k]) lset(k, p[k]);
          else local[k] = p[k];
        } catch (e) { /* storage unavailable */ }
      });
      lset('prefs', local);
    },
    /* local change → server, batched */
    queuePref: function (k, v) {
      if (!API.user) return;
      if (k === 'prefs') { Object.keys(v || {}).forEach(function (x) { API.pending[x] = v[x]; }); } else API.pending[k] = v;
      clearTimeout(API.pt); API.pt = setTimeout(API.flushPrefs, 700);
    },
    pending: {},
    flushPrefs: function () {
      var b = API.pending; API.pending = {};
      var allow = ['lang', 'theme', 'fs', 'nums', 'goal', 'autoNext', 'exams', 'intent', 'playSpeed', 'playQual', 'resume', 'saver', 'aiVoice', 'aiRate', 'motion', 'contrast', 'haptics', 'newCourses', 'live', 'expiry', 'offers', 'showName', 'visible', 'quiet'];
      Object.keys(b).forEach(function (k) { if (allow.indexOf(k) < 0) delete b[k]; });
      if (b.playSpeed !== undefined) b.playSpeed = +b.playSpeed; if (b.aiRate !== undefined) b.aiRate = +b.aiRate; if (b.playQual !== undefined) b.playQual = String(b.playQual);
      if (!Object.keys(b).length) return;
      call('/api/account/prefs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    },
    markRead: function (ids) {
      ids = (ids || []).filter(function (x) { return typeof x === 'string' && /^[A-Za-z0-9:_.-]{1,96}$/.test(x); }).slice(0, 100);
      if (ids.length) call('/api/account/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ read: ids }) });
    },
    errorText: function (code, lang) { var e = ERRORS[code] || (code ? ERRORS.login : null); return e ? e[lang === 'en' ? 1 : 0] : ''; },
    call: call
  };
  window.PH_API = API;
  /* Phase 2, batch 6: errors on this device reach the team (message and page only; never names, ids or typed text).
     At most 5 per page load, only when the real server is in use. */
  var sent = 0, seen = {};
  function report(msg, src) {
    if (!API.live || sent >= 5 || !msg) return;
    msg = String(msg).slice(0, 300); if (seen[msg]) return; seen[msg] = 1; sent++;
    var body = JSON.stringify({ message: msg, source: src ? String(src).split('/').pop().slice(0, 120) : null, page: (location.hash || '').split('-')[0], app: (window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'installed' : 'browser') + (window.PH_TGAPP ? '-telegram' : '') });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/log/error', body)) return; } catch (e) { /* */ }
    try { fetch('/api/log/error', { method: 'POST', body: body, keepalive: true, credentials: 'same-origin' }); } catch (e) { /* */ }
  }
  // "Script error." without a file comes from scripts of other sites (the Telegram web view, extensions): not ours
  window.addEventListener('error', function (e) { if (e && e.message && !(/^Script error\.?$/.test(e.message) && !e.filename)) report(e.message, e.filename + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; report(r && (r.message || String(r)), r && r.stack && String(r.stack).split('\n')[1]); });
})();
