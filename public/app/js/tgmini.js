/* Pharmosia Mini App inside Telegram (@Pharmoapp).
   Sign-in: the signed launch data (initData) proves the Telegram account. The server first closes any Pharmosia session
   in this web view that belongs to someone else (/api/auth/telegram/check), then signs the linked account in
   (/api/auth/telegram/webapp). An unlinked Telegram account sees how to link — never anyone else's data.
   Data: /api/tg/home and /api/tg/course; actions reuse the platform endpoints (codes, engage, watch, social). */
'use strict';
(function () {
  var $m = document.getElementById('m'), H = document.documentElement;
  var ic = window.ic || function () { return ''; };
  var S = { view: 'home', stack: [], data: null, course: {}, drawer: false, busy: false, tg: {}, code: '', dur: 365, issue: null, reply: {}, err: '' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { return Number(v || 0).toLocaleString('ar-IQ'); }
  function ago(t) { var m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); return m < 60 ? 'قبل ' + n(m) + ' د' : m < 1440 ? 'قبل ' + n(Math.round(m / 60)) + ' س' : 'قبل ' + n(Math.round(m / 1440)) + ' يوم'; }
  function days(t) { return Math.max(0, Math.ceil((t - Date.now() / 1000) / 86400)); }
  function img(id) { return id ? '/api/img/' + encodeURIComponent(id) : ''; }

  /* ---------- Telegram bridge (no external script: the strict CSP allows only our own files) ---------- */
  var raw = location.hash.slice(1), init = '';
  try { var hp = new URLSearchParams(raw); init = hp.get('tgWebAppData') || ''; if (init) sessionStorage.setItem('ph.tgmini', raw); else { hp = new URLSearchParams(sessionStorage.getItem('ph.tgmini') || ''); init = hp.get('tgWebAppData') || ''; }
    var th = JSON.parse(hp.get('tgWebAppThemeParams') || '{}'); S.theme = th;
    S.start = String(hp.get('tgWebAppStartParam') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);   // t.me/<bot>/app?startapp=qbank opens that screen
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }
    var u = new URLSearchParams(init).get('user'); S.tg = u ? JSON.parse(u) : {};
  } catch (e) { /* not in Telegram */ }
  function post(type, data) {
    var d = data === undefined ? '' : JSON.stringify(data);
    try {
      if (window.TelegramWebviewProxy && window.TelegramWebviewProxy.postEvent) window.TelegramWebviewProxy.postEvent(type, d);
      else if (window.external && 'notify' in window.external) window.external.notify(JSON.stringify({ eventType: type, eventData: data }));
      else if (window.parent !== window) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), 'https://web.telegram.org');
    } catch (e) { /* */ }
  }
  var handlers = {};
  function receive(type, data) { (handlers[type] || []).forEach(function (f) { try { f(data || {}); } catch (e) { /* */ } }); }
  window.Telegram = window.Telegram || {}; window.Telegram.WebView = { receiveEvent: receive }; window.TelegramGameProxy = { receiveEvent: receive };
  window.addEventListener('message', function (e) { try { var d = JSON.parse(e.data); if (d && d.eventType) receive(d.eventType, d.eventData); } catch (x) { /* */ } });
  function on(t, f) { (handlers[t] = handlers[t] || []).push(f); }
  function haptic(k) { post('web_app_trigger_haptic_feedback', k === 'ok' ? { type: 'notification', notification_type: 'success' } : k === 'err' ? { type: 'notification', notification_type: 'error' } : { type: 'impact', impact_style: 'light' }); }
  function openLink(url) { if (/^https:\/\/t\.me\//.test(url)) post('web_app_open_tg_link', { path_full: url.slice(12) }); else post('web_app_open_link', { url: url, try_instant_view: false }); }
  function lget(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }
  S.themeMode = lget('ph.tgtheme', 'auto'); S.lang = lget('ph.tglang', /^en/.test(S.tg.language_code || '') ? 'en' : 'ar');
  var tgLight = !!(S.theme && S.theme.bg_color && parseInt(String(S.theme.bg_color).slice(1, 3), 16) > 160), light = false;
  function applyLook() {
    light = S.themeMode === 'light' || (S.themeMode === 'auto' && tgLight);
    H.classList.toggle('light', light); H.lang = S.lang; H.dir = S.lang === 'en' ? 'ltr' : 'rtl';
    var bg = light ? '#F3F6FC' : '#070B16';
    post('web_app_set_header_color', { color: bg }); post('web_app_set_background_color', { color: bg }); post('web_app_set_bottom_bar_color', { color: bg });
  }
  applyLook(); post('web_app_ready'); post('web_app_expand');
  post('web_app_setup_swipe_behavior', { allow_vertical_swipe: false });
  on('back_button_pressed', back);
  on('settings_button_pressed', function () { S.drawer = true; render(); });
  post('web_app_setup_settings_button', { is_visible: true });
  on('theme_changed', function () { /* the new colours arrive with the next launch; the auto setting follows them */ });

  /* ---------- API ---------- */
  function call(path, body) {
    return fetch(path, body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .catch(function () { return { ok: false, status: 0, data: {} }; });
  }
  function toast(k, title, text) {
    var box = document.getElementById('toasts'), el = document.createElement('div');
    el.className = 'al a-' + k; el.innerHTML = '<div class="tx"><b>' + esc(title) + '</b>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div>';
    box.appendChild(el); setTimeout(function () { el.remove(); }, 4200);
  }
  function fail(r, what) { haptic('err'); var e = r && r.data && r.data.error; toast('red', what || 'تعذّر التنفيذ', e === 'code_unavailable' || e === 'invalid_code' ? 'الكود غير صالح: قد يكون مستخدماً أو منتهياً أو صادراً لحساب آخر.' : e === 'rate_limited' || r.status === 429 ? 'محاولات كثيرة، انتظر دقيقة.' : e === 'instructor_license_required' ? 'يلزم ترخيص أستاذ فعّال.' : e === 'not_enrolled' ? 'متاح للمشتركين فقط.' : r.status === 0 ? 'تحقّق من الاتصال بالإنترنت.' : 'حاول مرة أخرى بعد قليل.'); }

  /* ---------- sign-in ---------- */
  function boot() {
    if (!init) return outside();
    call('/api/auth/telegram/check', { init_data: init }).then(function (r) {
      var st = r.data && r.data.status;
      if (st === 'ok') return load();
      if (st === 'unverified') return screen('expired');
      return call('/api/auth/telegram/webapp', { init_data: init }).then(function (w) {
        if (w.data && w.data.status === 'signed_in') return load();
        if (w.data && w.data.status === 'not_linked') return screen('link');
        return screen(w.status === 409 ? 'expired' : 'error');
      });
    });
  }
  function load(silent) {
    return call('/api/tg/home').then(function (r) {
      if (r.status === 401) return screen('expired');
      if (!r.ok) return screen('error');
      // the account on the server must be the Telegram account that opened us (never someone else's)
      S.data = r.data; if (!silent) S.view = S.view || 'home';
      if (!silent && S.start && !S.startDone) { S.startDone = true; var sv = { qbank: 'qb', qb: 'qb', ask: 'ai', ai: 'ai', assistant: 'ai', me: 'me', courses: 'courses' }[S.start]; if (sv) S.view = sv; }
      // one language everywhere: the account's language (also changed from the bot or the app) wins
      var sl = r.data && r.data.me && r.data.me.lang; if ((sl === 'ar' || sl === 'en') && sl !== S.lang) { S.lang = sl; lset('ph.tglang', sl); applyLook(); }
      render();
    });
  }
  function screen(kind) {
    S.data = null; post('web_app_setup_back_button', { is_visible: false });
    var t = {
      link: ['ربط حسابك بفارموسيا', 'حساب تيليجرام هذا غير مرتبط بحساب في فارموسيا بعد. اربطه مرة واحدة لتظهر لك كورساتك وإشعاراتك وتصلك رموز التحقق والاسترداد هنا.'],
      expired: ['افتح التطبيق من البوت من جديد', 'انتهت صلاحية بيانات الدخول. أغلق النافذة وافتحها من زر البوت.'],
      error: ['تعذّر التحميل', 'تحقّق من الإنترنت ثم أعد المحاولة.'],
      outside: ['افتح من تيليجرام', 'هذه الواجهة تعمل داخل بوت فارموسيا @Pharmoapp.']
    }[kind];
    $m.innerHTML = '<div class="view stack"><div class="card hero stack"><img src="assets/app-icon-192.png" alt="" width="56" height="56"><h1>' + t[0] + '</h1><p class="prose">' + t[1] + '</p></div>' +
      (kind === 'link' ? linkSteps() + '<a class="btn pri full" href="/app/index.html#account" data-out="1">' + ic('link', 's') + 'افتح فارموسيا واربط الحساب</a><button class="btn full" data-a="retry">' + ic('refresh', 's') + 'ربطت حسابي — حدّث</button>' : '<button class="btn pri full" data-a="retry">' + ic('refresh', 's') + 'إعادة المحاولة</button>') + '</div>';
  }
  function outside() { screen('outside'); }
  function linkSteps() {
    return '<div class="card stack"><h2>' + ic('link') + ' كيف أربط حسابي؟</h2><ol class="steps">' + [
      ['افتح فارموسيا وسجّل الدخول', 'من التطبيق أو الموقع بحسابك (Google أو تيليجرام).'],
      ['حسابي ← الحسابات المرتبطة ← تيليجرام', 'اضغط «ربط تيليجرام» فيفتح البوت تلقائياً.'],
      ['اضغط «Start» في البوت', 'يظهر «تم ربط حسابك». بعدها تصلك هنا رموز التحقق والاسترداد والتنبيهات.'],
      ['ارجع هنا واضغط «حدّث»', 'تظهر لوحتك فوراً.']].map(function (s, i) { return '<li class="st' + (i === 0 ? ' on' : '') + '"><span class="sn">' + n(i + 1) + '</span><div><b>' + s[0] + '</b><p>' + s[1] + '</p></div></li>'; }).join('') + '</ol></div>';
  }

  /* ---------- navigation ---------- */
  function go(view, arg) { haptic(); if (view !== S.view || arg) { S.stack.push([S.view, S.arg]); S.view = view; S.arg = arg; } S.drawer = false; render(); window.scrollTo(0, 0); }
  function tab(view) { haptic(); S.stack = []; S.view = view; S.arg = null; S.drawer = false; render(); window.scrollTo(0, 0); }
  function back() { if (S.drawer) { S.drawer = false; render(); return; } var p = S.stack.pop(); if (p) { S.view = p[0]; S.arg = p[1]; render(); } else { post('web_app_close'); } }

  /* ---------- pieces ---------- */
  function avatar(cls) { var d = S.data, tp = S.tg.photo_url; var src = (d && d.me.photo && /^data:image\/jpeg;base64,/.test(d.me.photo)) ? d.me.photo : tp && /^https:\/\/t\.me\//.test(tp) ? tp : ''; return '<span class="av ' + (cls || '') + '">' + (src ? '<img src="' + esc(src) + '" alt="">' : esc(String((d && d.me.name) || S.tg.first_name || '؟').trim().charAt(0))) + '</span>'; }
  function header() {
    var d = S.data, unread = (d.notifications || []).filter(function (x) { return x.created_at > (+localStorage.getItem('ph.tgseen') || 0); }).length;
    var role = d.me.owner ? 'المالك' : d.me.teacher ? 'أستاذ معتمد' : 'طالب';
    return '<header class="hd"><button class="me-b" data-a="go" data-v="me">' + avatar() + '<span class="me-t"><b>' + esc(d.me.name) + '</b><span>' + (S.tg.username ? '@' + esc(S.tg.username) : role) + '</span></span></button>' +
      '<button class="ib" data-a="go" data-v="alerts" aria-label="الإشعارات">' + ic('bell') + (unread ? '<i class="dot"></i>' : '') + '</button><button class="ib" data-a="drawer" aria-label="القائمة">' + ic('sidebar') + '</button></header>';
  }
  function ring(p, color) { var r = 18, c = 2 * Math.PI * r; return '<svg class="ring" viewBox="0 0 46 46"><circle class="bgc" cx="23" cy="23" r="' + r + '"/><circle cx="23" cy="23" r="' + r + '" stroke="' + color + '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - Math.min(1, p))).toFixed(1) + '"/></svg>'; }
  function stat(p, color, val, label) { return '<div class="stat">' + ring(p, color) + '<div><b>' + val + '</b><span>' + label + '</span></div></div>'; }
  function pct(c) { return c.lessons ? Math.round(c.done / c.lessons * 100) : 0; }
  function courseRow(c) {
    var p = pct(c);
    return '<button class="crs" data-a="go" data-v="course" data-id="' + esc(c.id) + '"><span class="cv">' + (c.cover_id ? '<img src="' + img(c.cover_id) + '" alt="" loading="lazy">' : ic('book', 'l')) + '</span><span class="grow stack"><b class="sm">' + esc(c.title) + '</b><span class="xs mut">' + esc(c.instructor) + '</span><span class="bar"><i data-w="' + p + '"></i></span><span class="row xs"><span class="mut grow">' + n(p) + '٪ · ' + n(c.done) + '/' + n(c.lessons) + '</span>' + (c.forever > 0 ? '<span class="pill p-vio">' + ic('sparkle') + 'بلا حدود</span>' : days(c.ends) <= 7 ? '<span class="pill p-red">' + ic('clock') + n(days(c.ends)) + ' يوم</span>' : '<span class="pill p-green">' + ic('checkc') + n(days(c.ends)) + ' يوم</span>') + '</span></span></button>';
  }
  function empty(icon, t, s, btn) { return '<div class="card empty"><span class="ti">' + ic(icon, 'l') + '</span><b>' + t + '</b><span class="sm">' + s + '</span>' + (btn || '') + '</div>'; }
  function alertCard(x) {
    var k = x.kind === 'request' ? 'a-green' : x.kind === 'report' ? 'a-red' : /رفض|لم يُقبل|اعتذر/.test(x.title) ? 'a-gold' : x.kind === 'nudge' ? 'a-vio' : 'a-sky';
    return '<div class="al ' + k + '"><div class="tx"><b>' + esc(x.title) + '</b>' + (x.body ? '<p>' + esc(x.body) + '</p>' : '') + '<span class="t">' + ago(x.created_at) + '</span></div></div>';
  }

  /* ---------- views ---------- */
  function vHome() {
    var d = S.data, cs = d.courses || [], h = new Date().getHours(), hi = h < 12 ? 'صباح الخير' : h < 18 ? 'نهارك سعيد' : 'مساء الخير';
    var cont = cs[0], done = cs.reduce(function (t, c) { return t + c.done; }, 0), total = cs.reduce(function (t, c) { return t + c.lessons; }, 0);
    var out = '<section class="card hero stack"><span class="hi">' + hi + ' 👋</span><h1>' + esc(String(d.me.name).split(' ')[0]) + '</h1><span class="sm mut">' + (cs.length ? 'لديك ' + n(cs.length) + ' كورس فعّال. استمر من حيث توقفت.' : 'ابدأ بتفعيل أول كورس لك.') + '</span>' +
      (cont ? '<button class="btn pri full" data-a="go" data-v="course" data-id="' + esc(cont.id) + '">' + ic('play', 's') + 'تابع: ' + esc(cont.title) + '</button>' : '<button class="btn pri full" data-a="tab" data-v="activate">' + ic('key', 's') + 'فعّل كورساً بالكود</button>') + '</section>';
    out += '<div class="grid2">' + stat(total ? done / total : 0, '#52E5C5', '<bdi>' + n(total ? Math.round(done / total * 100) : 0) + '٪</bdi>', 'إنجازك الكلي') + stat(Math.min(1, cs.length / 5), '#A78BFA', n(cs.length), 'كورسات فعّالة') + '</div>';
    var reqs = (d.requests || []).filter(function (r) { return r.status === 'issued'; });
    if (reqs.length) out += '<div class="sec"><h2>' + ic('gift') + 'اشتراك جاهز للتفعيل</h2></div><div class="stack">' + reqs.map(function (r) { return '<div class="al a-green"><div class="tx grow"><b>' + esc(r.course) + '</b><p>أصدر الأستاذ اشتراكك. فعّله بضغطة واحدة.</p></div><button class="btn ok sm" data-a="activate-req" data-id="' + esc(r.id) + '">' + ic('unlock', 's') + 'فعّل</button></div>'; }).join('') + '</div>';
    out += '<div class="sec"><h2>' + ic('grid') + 'اختصارات</h2></div><div class="grid2">' + [
      ['courses', 'book', 'k-indigo', 'كورساتي', n(cs.length) + ' فعّال'], ['activate', 'key', 'k-mint', 'تفعيل كود', 'لصق وتفعيل'], ['alerts', 'bell', 'k-gold', 'الإشعارات', n((d.notifications || []).length)], ['saved', 'bookmark', 'k-rose', 'المحفوظات', n((d.saved || []).length)]].map(function (t) { return '<button class="tile" data-a="' + (t[0] === 'courses' || t[0] === 'activate' || t[0] === 'alerts' ? 'tab' : 'go') + '" data-v="' + t[0] + '"><span class="ti ' + t[2] + '">' + ic(t[1]) + '</span><b>' + t[3] + '</b><span>' + t[4] + '</span></button>'; }).join('') + '</div>';
    if (d.qb && d.qb.questions) out += '<div class="sec"><h2>' + ic('quiz') + T('بنك الأسئلة', 'Question bank') + '</h2><button class="link" data-a="go" data-v="qb">' + T('فتح', 'Open') + '</button></div><div class="grid2">' + stat((d.qb.pct || 0) / 100, '#52E5C5', '<bdi>' + n(d.qb.pct || 0) + '٪</bdi>', T('دقة إجاباتك', 'Your accuracy')) + stat(Math.min(1, (d.qb.due || 0) / 20), '#FB7185', n(d.qb.due || 0), T('أخطاء للمراجعة', 'Mistakes to review')) + '</div>';
    if (d.teacher) { var ts = d.teacher.stats || {}; out += '<div class="sec"><h2>' + ic('teacher') + 'لوحة الأستاذ</h2><button class="link" data-a="go" data-v="teacher">فتح</button></div><div class="grid3">' + [[n(ts.students), 'مشترك', 'k-mint'], [n(d.teacher.requests.length), 'طلب', 'k-gold'], [n(d.teacher.questions.length), 'سؤال', 'k-sky']].map(function (s) { return '<button class="tile" data-a="go" data-v="teacher"><span class="ti ' + s[2] + '">' + ic(s[1] === 'مشترك' ? 'users' : s[1] === 'طلب' ? 'send' : 'help') + '</span><b>' + s[0] + '</b><span>' + s[1] + '</span></button>'; }).join('') + '</div>'; }
    if (d.owner) { var os = d.owner.stats || {}; out += '<div class="sec"><h2>' + ic('shield') + 'لوحة المالك</h2><button class="link" data-a="go" data-v="owner">فتح</button></div><div class="grid2">' + stat(Math.min(1, (os.new7 || 0) / Math.max(1, os.users || 1)), '#38BDF8', n(os.users), 'مستخدم · +' + n(os.new7) + ' أسبوع') + stat(Math.min(1, (os.subscriptions || 0) / 50), '#F5B83D', n(os.subscriptions), 'اشتراك فعّال') + '</div>'; }
    var last = (d.notifications || []).slice(0, 3);
    if (last.length) out += '<div class="sec"><h2>' + ic('bell') + 'آخر التنبيهات</h2><button class="link" data-a="tab" data-v="alerts">الكل</button></div><div class="stack">' + last.map(alertCard).join('') + '</div>';
    return out;
  }
  function vCourses() {
    var cs = S.data.courses || [];
    return '<div class="sec"><h2>' + ic('book') + 'كورساتي</h2><span class="xs mut">' + n(cs.length) + '</span></div>' + (cs.length ? '<div class="stack">' + cs.map(courseRow).join('') + '</div>' : empty('book', 'لا اشتراكات بعد', 'تصفّح الكورسات في فارموسيا، واطلب الاشتراك من الأستاذ، ثم فعّل الكود هنا.', '<button class="btn pri" data-a="tab" data-v="activate">' + ic('key', 's') + 'تفعيل كود</button>')) +
      '<div class="sec"><h2>' + ic('bookmark') + 'المحفوظات</h2></div>' + vSavedList();
  }
  function vSavedList() { var s = S.data.saved || []; return s.length ? '<div class="stack">' + s.map(function (c) { return '<button class="crs" data-a="go" data-v="course" data-id="' + esc(c.id) + '"><span class="cv">' + (c.cover_id ? '<img src="' + img(c.cover_id) + '" alt="" loading="lazy">' : ic('bookmark', 'l')) + '</span><span class="grow"><b class="sm">' + esc(c.title) + '</b><span class="xs mut" data-block="1"> · ' + esc(c.instructor) + '</span></span>' + ic('chevl', 's') + '</button>'; }).join('') + '</div>' : empty('bookmark', 'لا محفوظات', 'احفظ الكورسات من صفحتها في فارموسيا لتجدها هنا.'); }
  function vCourse(id) {
    var c = S.course[id];
    if (!c) { S.course[id] = { loading: true }; call('/api/tg/course?id=' + encodeURIComponent(id)).then(function (r) { S.course[id] = r.ok ? r.data : { error: true }; render(); }); return '<div class="boot"><span class="spin"></span></div>'; }
    if (c.loading) return '<div class="boot"><span class="spin"></span></div>';
    if (c.error) return empty('warn', 'الكورس غير متاح', 'قد يكون أُوقف أو لم يعد منشوراً.');
    var co = c.course, ls = c.lessons || [], sec = '', out = '<section class="card hero stack">' + (co.cover_id ? '<img class="cov" src="' + img(co.cover_id) + '" alt="">' : '') + '<h1>' + esc(co.title) + '</h1><span class="row sm mut">' + ic('teacher', 's') + esc(co.instructor) + '</span>' + (co.enrolled ? '<span class="pill p-green">' + ic('checkc') + 'مشترك</span>' : '<span class="pill p-gold">' + ic('lock') + 'غير مشترك — العيّنات فقط</span>') + '</section>';
    var links = [];
    if (co.channel) links.push('<button class="btn sm" data-a="open" data-url="https://t.me/' + esc(co.channel) + '">' + ic('tg', 's') + 'قناة الكورس</button>');
    if (co.teacher_tg) links.push('<button class="btn sm" data-a="open" data-url="https://t.me/' + esc(co.teacher_tg) + '">' + ic('msg', 's') + 'راسل الأستاذ</button>');
    if (co.teacher_wa) links.push('<button class="btn sm" data-a="open" data-url="https://wa.me/' + esc(co.teacher_wa) + '">' + ic('wa', 's') + 'واتساب</button>');
    if (links.length) out += '<div class="chips" data-gap="1">' + links.join('') + '</div>';
    out += '<div class="sec"><h2>' + ic('video') + 'المحاضرات</h2><span class="xs mut">' + n(ls.length) + '</span></div><div class="stack">';
    ls.forEach(function (l, i) {
      if (l.section !== sec) { sec = l.section; out += '<div class="sec-t">' + esc(sec) + '</div>'; }
      out += '<div class="les' + (l.done ? ' done' : '') + '"><span class="n">' + (l.done ? ic('check', 's') : n(i + 1)) + '</span><span class="grow"><b class="sm">' + esc(l.title) + '</b><span class="xs mut" data-block="1">' + (l.video ? 'فيديو' : l.kind === 'quiz' ? 'اختبار' : l.kind === 'file' ? 'ملف' : 'قراءة') + (l.files ? ' · ' + n(l.files) + ' ملف' : '') + (l.preview && !co.enrolled ? ' · عيّنة مجانية' : '') + '</span></span>' +
        (l.video ? '<button class="pl" data-a="watch" data-id="' + esc(l.id) + '" aria-label="تشغيل">' + ic('play', 's') + '</button>' : '<button class="lk" data-a="open-app" data-v="course-' + esc(co.id) + '" aria-label="فتح">' + ic('chevl', 's') + '</button>') + '</div>';
    });
    out += '</div>';
    if (!co.enrolled) out += '<div class="sec"><h2>' + ic('key') + 'الاشتراك</h2></div><div class="card stack"><p class="prose">اطلب الاشتراك من الأستاذ، ادفع له خارج المنصة، ثم فعّل الكود الذي يصلك.</p><button class="btn pri full" data-a="request" data-id="' + esc(co.id) + '">' + ic('send', 's') + 'أرسل طلب اشتراك</button><button class="btn full" data-a="tab" data-v="activate">' + ic('key', 's') + 'عندي كود</button></div>';
    out += '<button class="btn full" data-a="open-app" data-v="course-' + esc(co.id) + '">' + ic('globe', 's') + 'صفحة الكورس الكاملة (التقييمات والنقاش)</button>';
    return out;
  }
  function vActivate() {
    var reqs = (S.data.requests || []);
    return '<div class="sec"><h2>' + ic('key') + 'تفعيل اشتراك</h2></div><div class="card stack"><p class="prose">الصق الكود الذي أرسله لك الأستاذ. الكود خاص بحسابك، ومدة الاشتراك (محددة، سنوية، أو بلا حدود) تبدأ من لحظة التفعيل.</p>' +
      '<label class="fld">' + ic('key') + '<input id="code" class="ltr" placeholder="الصق الكود هنا" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(S.code) + '"></label>' +
      '<div class="row"><button class="btn sm" data-a="paste">' + ic('copy', 's') + 'لصق</button><span class="grow"></span><button class="btn pri" data-a="redeem"' + (S.busy ? ' disabled' : '') + '>' + ic('unlock', 's') + 'فعّل الآن</button></div></div>' +
      '<div class="sec"><h2>' + ic('send') + 'طلبات اشتراكي</h2></div>' + (reqs.length ? '<div class="stack">' + reqs.map(function (r) { var st = { sent: ['p-gold', 'بانتظار الأستاذ'], accepted: ['p-sky', 'مقبول — أكمل الدفع'], issued: ['p-green', 'جاهز للتفعيل'] }[r.status] || ['p-slate', r.status]; return '<div class="card row"><span class="grow"><b class="sm">' + esc(r.course) + '</b>' + (r.note ? '<span class="xs mut" data-block="1">' + esc(r.note) + '</span>' : '') + '</span>' + (r.status === 'issued' ? '<button class="btn ok sm" data-a="activate-req" data-id="' + esc(r.id) + '">فعّل</button>' : '<span class="pill ' + st[0] + '">' + st[1] + '</span>') + '</div>'; }).join('') + '</div>' : empty('send', 'لا طلبات مفتوحة', 'أرسل طلب اشتراك من صفحة أي كورس.')) +
      '<div class="sec"><h2>' + ic('info') + 'كيف أشترك؟</h2></div><div class="card"><ol class="steps">' + [['اختر الكورس وشاهد العيّنات', ''], ['اقرأ شروط الأستاذ وتواصل معه', 'من صفحة الكورس: تيليجرام أو واتساب أو طلب داخل التطبيق.'], ['ادفع للأستاذ خارج المنصة', 'فارموسيا لا تستلم أي مبلغ.'], ['استلم الكود وفعّله هنا', 'أو بضغطة واحدة إن وصلك كطلب جاهز.']].map(function (s, i) { return '<li class="st' + (i === 3 ? ' on' : '') + '"><span class="sn">' + n(i + 1) + '</span><div><b>' + s[0] + '</b>' + (s[1] ? '<p>' + s[1] + '</p>' : '') + '</div></li>'; }).join('') + '</ol></div>';
  }
  function vAlerts() {
    var a = S.data.notifications || [];
    try { if (a[0]) localStorage.setItem('ph.tgseen', a[0].created_at); } catch (e) { /* */ }
    return '<div class="sec"><h2>' + ic('bell') + 'الإشعارات</h2><span class="xs mut">' + n(a.length) + '</span></div>' + (a.length ? '<div class="stack">' + a.map(alertCard).join('') + '</div>' : empty('bell', 'لا إشعارات', 'ستصلك هنا وفي البوت تنبيهات الاشتراك والردود والتقييمات.'));
  }
  function vMe() {
    var d = S.data, me = d.me;
    return '<section class="card stack" data-center="1"><div class="row">' + avatar('xl') + '<div class="grow stack" data-gap="4"><h1>' + esc(me.name) + '</h1><span class="sm mut ltr">' + (S.tg.username ? '@' + esc(S.tg.username) : '') + '</span><span class="row">' + (me.owner ? '<span class="pill p-vio">' + ic('shield') + 'المالك</span>' : '') + (me.teacher ? '<span class="pill p-sky">' + ic('teacher') + 'أستاذ معتمد</span>' : '') + '<span class="pill p-green">' + ic('user') + 'طالب</span></span></div></div></section>' +
      '<div class="dg"><div class="di"><span class="ti k-indigo">' + ic('cap') + '</span><span class="grow">الدراسة<small>' + esc(me.college || 'غير محددة') + (me.study_year ? ' · المرحلة ' + n(me.study_year) : '') + '</small></span></div><div class="di"><span class="ti k-sky">' + ic('tg') + '</span><span class="grow">تيليجرام مرتبط<small>منذ ' + (me.linked_at ? new Date(me.linked_at * 1000).toISOString().slice(0, 10) : '—') + ' · رموز التحقق والاسترداد تصلك عبر البوت</small></span><span class="pill p-green">' + ic('checkc') + 'متزامن</span></div><div class="di"><span class="ti k-slate">' + ic('cal') + '</span><span class="grow">عضو منذ<small>' + esc(String(me.created_at || '').slice(0, 10)) + '</small></span></div></div>' +
      '<button class="btn full" data-a="open-app" data-v="account">' + ic('edit', 's') + 'تعديل ملفي في فارموسيا</button>';
  }
  function vTeacher() {
    var t = S.data.teacher; if (!t) return empty('lock', 'للأساتذة المعتمدين', '');
    var ts = t.stats || {}, lic = ts.licence;
    var out = '<div class="grid2">' + stat(Math.min(1, (ts.students || 0) / 100), '#52E5C5', n(ts.students), 'مشترك فعّال') + stat((ts.rating || 0) / 5, '#F5B83D', ts.rating ? ts.rating : '—', 'التقييم · ' + n(ts.reviews)) + '</div>' +
      '<div class="al ' + (lic ? 'a-green' : 'a-red') + '"><div class="tx"><b>' + (lic ? 'الترخيص فعّال' : 'الترخيص غير مفعّل') + '</b><p>' + (lic ? (lic >= 4102444800 ? 'بلا حدود' : 'حتى ' + new Date(lic * 1000).toISOString().slice(0, 10)) : 'فعّل ترخيصك بالكود من الإدارة لتصدر أكواد الطلاب.') + '</p></div></div>';
    out += '<div class="sec"><h2>' + ic('send') + 'طلبات الاشتراك</h2><span class="xs mut">' + n(t.requests.length) + '</span></div>' + (t.requests.length ? '<div class="stack">' + t.requests.map(function (r) {
      var open = S.issue === r.id;
      return '<div class="card stack"><div class="row"><span class="av">' + esc(String(r.student).charAt(0)) + '</span><span class="grow"><b class="sm">' + esc(r.student) + '</b><span class="xs mut" data-block="1">' + esc(r.course) + '</span></span><span class="pill ' + (r.status === 'sent' ? 'p-gold' : 'p-sky') + '">' + (r.status === 'sent' ? 'جديد' : 'مقبول') + '</span></div>' + (r.message ? '<p class="prose">«' + esc(r.message) + '»</p>' : '') +
        (open ? '<div class="stack"><b class="sm">مدة الاشتراك</b><div class="chips">' + [[30, '٣٠ يوماً'], [90, '٣ أشهر'], [180, '٦ أشهر'], [365, 'سنة'], [null, 'بلا حدود']].map(function (x) { return '<button class="chip" data-a="dur" data-v="' + x[0] + '" aria-pressed="' + (S.dur === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><button class="btn ok full" data-a="issue" data-id="' + esc(r.id) + '"' + (S.busy ? ' disabled' : '') + '>' + ic('key', 's') + 'أصدر الكود وأرسله للطالب</button><p class="xs mut">يُربط الكود بحساب الطالب ويصله إشعار ليفعّله بضغطة.</p></div>'
          : '<div class="row">' + (r.status === 'sent' ? '<button class="btn ok sm" data-a="decide" data-v="accept" data-id="' + esc(r.id) + '">' + ic('check', 's') + 'قبول</button><button class="btn no sm" data-a="decide" data-v="decline" data-id="' + esc(r.id) + '">' + ic('x', 's') + 'اعتذار</button>' : '') + '<span class="grow"></span><button class="btn vio sm" data-a="issue-open" data-id="' + esc(r.id) + '">' + ic('key', 's') + 'إصدار كود</button></div>') + '</div>';
    }).join('') + '</div>' : empty('send', 'لا طلبات جديدة', 'تصلك هنا وفي البوت فور وصولها.'));
    out += '<div class="sec"><h2>' + ic('help') + 'أسئلة بانتظار ردّك</h2><span class="xs mut">' + n(t.questions.length) + '</span></div>' + (t.questions.length ? '<div class="stack">' + t.questions.map(function (q) {
      return '<div class="card stack"><div class="row"><b class="sm grow">' + esc(q.student) + '</b><span class="xs mut">' + ago(q.created_at) + '</span></div><span class="xs mut">' + esc(q.course) + '</span><p class="prose">' + esc(q.body) + '</p><label class="fld"><textarea data-reply="' + esc(q.id) + '" rows="2" maxlength="1000" placeholder="اكتب ردّك…">' + esc(S.reply[q.id] || '') + '</textarea></label><button class="btn pri sm" data-a="answer" data-id="' + esc(q.id) + '" data-c="' + esc(q.course_id) + '">' + ic('send', 's') + 'نشر الرد</button></div>';
    }).join('') + '</div>' : empty('help', 'لا أسئلة معلّقة', 'أحسنت! كل الأسئلة لها رد.'));
    out += '<div class="sec"><h2>' + ic('layers') + 'كورساتي</h2></div><div class="stack">' + t.courses.map(function (c) { var st = { published: ['p-green', 'منشور'], review: ['p-gold', 'قيد المراجعة'], draft: ['p-slate', 'مسودة'], rejected: ['p-red', 'أُعيد للتعديل'] }[c.status] || ['p-slate', c.status]; return '<button class="crs" data-a="open-app" data-v="scourse-' + esc(c.id) + '"><span class="cv">' + ic('layers', 'l') + '</span><span class="grow"><b class="sm">' + esc(c.title) + '</b><span class="row xs mut">' + ic('users', 's') + n(c.students) + (c.rating ? ' · ⭐ ' + c.rating : '') + '</span></span><span class="pill ' + st[0] + '">' + st[1] + '</span></button>'; }).join('') + '</div>' +
      '<p class="xs mut">إضافة ملف لمحاضرة: أرسله مباشرة في محادثة البوت بعد /teacher ← 📎.</p>';
    return out;
  }
  function vOwner() {
    var o = S.data.owner; if (!o) return empty('lock', 'للمالك فقط', '');
    var s = o.stats || {};
    var out = '<div class="grid2">' + stat(Math.min(1, (s.new7 || 0) / Math.max(1, s.users)), '#38BDF8', n(s.users), 'مستخدم · +' + n(s.new7)) + stat(Math.min(1, (s.subscriptions || 0) / 50), '#F5B83D', n(s.subscriptions), 'اشتراك فعّال') + stat(Math.min(1, (s.teachers || 0) / 20), '#52E5C5', n(s.teachers), 'أستاذ معتمد') + stat(Math.min(1, (s.published || 0) / 20), '#A78BFA', n(s.published), 'كورس منشور') + '</div>';
    out += '<div class="stack" data-mt="1">' + [[s.applications, 'طلبات انضمام أساتذة', 'a-vio'], [s.review, 'كورسات بانتظار المراجعة', 'a-gold'], [s.reports, 'بلاغات مفتوحة', 'a-red'], [s.open_requests, 'طلبات اشتراك مفتوحة', 'a-sky'], [s.plays_today, 'تشغيل محاضرات اليوم', 'a-green'], [s.errors_today, 'أخطاء الواجهة اليوم', s.errors_today ? 'a-red' : 'a-slate']].map(function (x) { return '<div class="al ' + x[2] + '"><div class="tx row grow"><b class="grow">' + x[1] + '</b><b>' + n(x[0]) + '</b></div></div>'; }).join('') + '</div>';
    if (o.applications.length) out += '<div class="sec"><h2>' + ic('teacher') + 'طلبات الأساتذة</h2></div><div class="stack">' + o.applications.map(function (a) { return '<div class="card"><b class="sm">' + esc(a.name) + '</b><span class="xs mut" data-block="1">' + esc(a.specialization) + (a.institution ? ' · ' + esc(a.institution) : '') + '</span></div>'; }).join('') + '</div>';
    if (o.review.length) out += '<div class="sec"><h2>' + ic('review') + 'بانتظار المراجعة</h2></div><div class="stack">' + o.review.map(function (c) { return '<div class="card"><b class="sm">' + esc(c.title) + '</b><span class="xs mut" data-block="1">' + esc(c.teacher) + '</span></div>'; }).join('') + '</div>';
    out += '<div class="sec"><h2>' + ic('users') + 'آخر التسجيلات</h2></div><div class="dg">' + o.signups.map(function (u) { return '<div class="di"><span class="av" data-s="1">' + esc(String(u.name).charAt(0)) + '</span><span class="grow">' + esc(u.name) + '<small>' + esc(String(u.created_at).slice(0, 16)) + '</small></span></div>'; }).join('') + '</div>';
    out += '<div class="al a-gold" data-mt="1"><div class="tx"><b>القرارات تتم من لوحة التحكم</b><p>القبول والنشر والإعدادات وإصدار تراخيص الأساتذة تحتاج التحقق الثنائي في التطبيق، حمايةً لحسابك.</p></div></div><button class="btn vio full" data-a="open-app" data-v="home">' + ic('shield', 's') + 'فتح لوحة التحكم</button>';
    return out;
  }
  var INFO = {
    terms: ['شروط الاستخدام', '<b>فارموسيا منصة تعليمية</b> تربط الطلاب بأساتذة معتمدين. المحتوى ملك أساتذته، ولا يجوز نسخه أو تسجيله أو مشاركته.<br><br><b>الاشتراك:</b> يتم الاتفاق والدفع بين الطالب والأستاذ مباشرة، وتصدر المنصة كوداً مرتبطاً بحساب الطالب. مدة الاشتراك تبدأ من التفعيل.<br><br><b>الحساب شخصي:</b> يعمل على ٣ أجهزة كحد أقصى، والدخول من جهاز رابع يُخرج الأقدم.<br><br><b>المحتوى المخالف</b> (إساءة، تسريب أسئلة، ادعاء اعتماد غير صحيح) يُبلَّغ عنه ويُراجع ويُخفى.'],
    privacy: ['الخصوصية', 'نحفظ فقط ما يلزم لحسابك: الاسم، الدراسة، الاشتراكات، التقدّم، وما تكتبه في النقاش.<br><br><b>تيليجرام:</b> نحفظ معرّف حسابك واسم المستخدم لربط الحساب وإرسال الرموز والتنبيهات. يمكنك فصل الربط في أي وقت بـ /unlink.<br><br><b>لا نبيع بياناتك</b> ولا نعرض رقم هاتفك للأساتذة أو الطلاب. يمكنك تنزيل بياناتك أو حذف حسابك من «حسابي».'],
    bot: ['تعليمات البوت', '<b>/menu</b> لوحتك (كورساتك، الإشعارات، ملفك)<br><b>/courses</b> كورساتي والمحاضرات — اضغط محاضرة فيصلك رابط تشغيل خاص بك<br><b>/me</b> ملفي<br><b>/teacher</b> لوحة الأستاذ: الطلبات، الأسئلة (اكتب ردّك في المحادثة)، وإضافة ملف لمحاضرة بإرساله<br><b>/status</b> حالة الربط · <b>/unlink</b> فصل الحساب<br><br><b>رموز التحقق والاسترداد</b> تصلك هنا فقط. لا تشاركها مع أحد، ولن نطلبها منك أبداً.'],
    link: ['ربط الحساب بتيليجرام', '']
  };
  function vInfo(k) { var x = INFO[k]; return '<div class="sec"><h2>' + ic('info') + x[0] + '</h2></div>' + (k === 'link' ? linkSteps() : '<div class="card prose">' + x[1] + '</div>'); }

  /* ---------- assistant (its own model connections and keys, set by the owner for the Telegram bot) ---------- */
  S.ai = { msgs: [], busy: false, mode: 'free', state: null, draft: '' };
  var MODES = [['free', 'sparkle', 'حر'], ['explain', 'book', 'اشرح'], ['summary', 'list', 'لخّص'], ['quiz', 'quiz', 'اختبرني'], ['plan', 'cal', 'خطة']];
  function md(t) {
    // tables first (| a | b | rows), then the light inline formatting
    t = String(t).replace(/(?:^\|.*\|\s*$\n?){2,}/gm, function (blk) {
      var rows = blk.trim().split('\n').filter(function (r) { return !/^\|\s*:?-{2,}/.test(r); });
      return '\u0000T' + rows.map(function (r, i) { return '<tr>' + r.replace(/^\||\|\s*$/g, '').split('|').map(function (c) { return (i ? '<td>' : '<th>') + esc(c.trim()) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '\u0000E';
    });
    var parts = t.split(/\u0000T|\u0000E/), out = '';
    parts.forEach(function (p, i) { out += i % 2 ? '<table class="md-t">' + p + '</table>' : esc(p).replace(/```([\s\S]*?)```/g, '<pre class="code">$1</pre>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/^&gt;\s?(.+)$/gm, '<span class="md-q">$1</span>').replace(/^[-*]\s+(.+)$/gm, '• $1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\n/g, '<br>'); });
    return out;
  }
  /* ---------- owner: the bot's AI models (same rules as the Control panel; needs the authenticator code) ---------- */
  function aiLoad() {
    var X = S.aiset; X.loading = true; X.err = ''; render();
    return call('/api/control/ai').then(function (r) {
      X.loading = false;
      if (r.ok) { X.step = 'list'; X.data = r.data; }
      else if (r.data && r.data.error === 'mfa_required') X.step = 'mfa';
      else if (r.status === 503) { X.step = 'off'; }
      else { X.step = 'err'; X.err = r.status === 403 ? 'للمالك فقط' : 'تعذّر التحميل'; }
      render();
    });
  }
  var AIERR = { auth: 'المفتاح غير صحيح أو بلا صلاحية', rate_limited: 'تجاوزت حدّ المزوّد الآن — جرّب بعد قليل', model_not_found: 'اسم النموذج غير موجود عند المزوّد', bad_request: 'المزوّد رفض الطلب', network: 'تعذّر الوصول للمزوّد', interrupted: 'انقطع الفحص', key_missing: 'المفتاح غير مضاف', key_secret_missing: 'خزن المفاتيح غير مهيّأ على الخادم — استخدم «اسم السر» بدل اللصق', key_required: 'الصق المفتاح', too_many: 'الحد الأقصى ٢٠ نموذجاً', invalid_input: 'تحقق من الحقول: الاسم، رقم النموذج، والمفتاح' };
  function aiErr(e) { var k = String(e || '').split(':')[0]; return AIERR[k] || String(e || 'خطأ غير معروف'); }
  function vAiSet() {
    var X = S.aiset, D = X.data, head = '<div class="sec"><button class="ib" data-a="ai-setx" aria-label="رجوع">' + ic('back') + '</button><h2>' + ic('settings') + 'نماذج المساعد</h2><span></span></div>';
    if (X.loading && !D) return head + '<div class="boot"><span class="spin"></span></div>';
    if (X.step === 'off') return head + empty('lock', 'لوحة التحكم متوقفة على الخادم', 'فعّلها أولاً ثم عد هنا.');
    if (X.step === 'err') return head + empty('warn', X.err || 'تعذّر التحميل', '', '<button class="btn" data-a="ai-reload">' + ic('refresh', 's') + 'إعادة المحاولة</button>');
    if (X.step === 'mfa') return head + '<section class="card stack"><div class="row"><span class="ti k-indigo">' + ic('shield') + '</span><div class="grow stack" data-gap="2"><b>تأكيد هويتك</b><span class="sm mut">إضافة النماذج ومفاتيحها تحتاج رمز تطبيق المصادقة (6 أرقام) — نفس رمز لوحة التحكم. يبقى التأكيد صالحاً لدقائق.</span></div></div>' +
      '<div class="fld"><input class="ltr num" id="ai-mfa" data-f="mfa" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" value="' + esc(X.code || '') + '"></div>' + (X.err ? '<span class="sm err">' + esc(X.err) + '</span>' : '') + '<button class="btn pri full" data-a="ai-mfa"' + (X.busy ? ' disabled' : '') + '>' + ic('check', 's') + 'تأكيد</button></section>';
    if (X.form) return head + aiForm();
    var ps = (D.providers || []), bot = ps.filter(function (p) { return p.scope === 'bot'; }), app = ps.filter(function (p) { return p.scope !== 'bot'; });
    function row(p) {
      var t = X.res[p.id], ok = p.last_test_ok === 1 || p.last_test_ok === true;
      return '<div class="ai-p' + (p.enabled ? '' : ' off') + '"><div class="row"><span class="ti ' + (p.enabled && p.key_ready ? 'k-mint' : 'k-gold') + '">' + ic('sparkle', 's') + '</span><div class="grow stack" data-gap="2"><b>' + esc(p.label) + '</b><span class="xs mut ltr">' + esc(p.model) + '</span></div>' +
        '<label class="sw"><input type="checkbox" data-ai-on="' + esc(p.id) + '"' + (p.enabled ? ' checked' : '') + '><i></i></label></div>' +
        '<div class="row wrap" data-gap="6"><span class="pill ' + (p.key_ready ? 'p-green' : 'p-red') + '">' + (p.key_ready ? 'المفتاح جاهز' : 'المفتاح ناقص') + '</span>' + (p.last_test_at ? '<span class="pill ' + (ok ? 'p-green' : 'p-red') + '">' + (ok ? 'آخر فحص ناجح' : 'آخر فحص فشل') + '</span>' : '<span class="pill p-slate">لم يُفحص</span>') + '</div>' +
        (X.testing === p.id ? '<span class="sm mut">' + ic('refresh', 's') + ' جارٍ الفحص…</span>' : t ? '<span class="sm ' + (t.ok ? 'ok' : 'err') + '">' + (t.ok ? '✓ يعمل' + (t.ms ? ' · ' + n(t.ms) + ' ms' : '') + (t.sample ? ' — «' + esc(String(t.sample).slice(0, 60)) + '»' : '') : '✕ ' + esc(aiErr(t.error))) + '</span>' : '') +
        (X.del === p.id ? '<div class="row" data-gap="6"><span class="sm grow">حذف هذا النموذج نهائياً؟</span><button class="btn" data-a="ai-delno">إلغاء</button><button class="btn danger" data-a="ai-delyes" data-id="' + esc(p.id) + '">حذف</button></div>'
          : '<div class="row wrap" data-gap="6"><button class="btn sm" data-a="ai-test" data-id="' + esc(p.id) + '"' + (X.testing ? ' disabled' : '') + '>' + ic('pulse', 's') + 'فحص</button><button class="btn sm" data-a="ai-edit" data-id="' + esc(p.id) + '">' + ic('edit', 's') + 'تعديل</button><button class="btn sm" data-a="ai-move" data-v="up" data-id="' + esc(p.id) + '" aria-label="للأعلى">' + ic('chevu', 's') + '</button><button class="btn sm" data-a="ai-move" data-v="down" data-id="' + esc(p.id) + '" aria-label="للأسفل">' + ic('chev', 's') + '</button><button class="btn sm" data-a="ai-del" data-id="' + esc(p.id) + '" aria-label="حذف">' + ic('trash', 's') + '</button></div>') + '</div>';
    }
    return head + (X.err ? '<div class="al a-red"><div class="tx"><b>' + esc(X.err) + '</b></div></div>' : '') +
      '<div class="al a-sky"><div class="tx"><b>نماذج البوت منفصلة عن نماذج التطبيق</b><p>يستخدم مساعد البوت نماذج «البوت» فقط وبمفاتيحها، بالترتيب: إن تعطّل الأول انتقل للتالي.</p></div></div>' +
      '<div class="sec"><h2>' + ic('tg') + 'نماذج البوت <span class="xs mut">' + n(bot.length) + '</span></h2><button class="btn pri sm" data-a="ai-add">' + ic('plus', 's') + 'إضافة</button></div>' +
      (bot.length ? '<div class="stack">' + bot.map(row).join('') + '</div>' : empty('sparkle', 'لا نماذج للبوت بعد', 'اضغط «إضافة» واختر مزوّداً مجانياً مثل Gemini أو Groq.')) +
      (app.length ? '<details class="card"><summary><b>نماذج التطبيق والموقع (' + n(app.length) + ')</b></summary><div class="stack" data-gap="8">' + app.map(row).join('') + '</div></details>' : '') +
      (D.today ? '<p class="xs mut">اليوم: ' + n(D.today.calls) + ' طلب · ' + n(D.today.users) + ' مستخدم' + (D.daily_limit ? ' · الحد اليومي لكل مستخدم ' + n(D.daily_limit) : '') + '</p>' : '');
  }
  function aiForm() {
    var X = S.aiset, f = X.form, D = X.data, pre = (D.presets || []);
    if (!f.step) return '<section class="card stack"><b>اختر المزوّد</b><span class="sm mut">المجانية مناسبة للبداية. تحصل على المفتاح من موقع المزوّد ثم تلصقه هنا.</span><div class="stack" data-gap="6">' + pre.map(function (p) { return '<button class="ai-pre" data-a="ai-pick" data-v="' + esc(p.id) + '"><b>' + esc(p.label) + '</b><span class="xs mut ltr">' + esc(p.model || '') + '</span>' + (p.free ? '<span class="pill p-green">مجاني</span>' : '') + '</button>'; }).join('') + '</div><button class="btn full" data-a="ai-formx">إلغاء</button></section>';
    var site = f.site ? '<a class="link" href="' + esc(f.site) + '" data-ext="1">' + ic('link', 's') + 'احصل على المفتاح من موقع المزوّد</a>' : '';
    return '<section class="card stack"><b>' + (f.id ? 'تعديل النموذج' : 'نموذج جديد للبوت') + '</b>' +
      '<label class="sm">الاسم</label><div class="fld"><input data-f="label" maxlength="60" value="' + esc(f.label || '') + '"></div>' +
      '<label class="sm">رقم النموذج</label><div class="fld"><input class="ltr" data-f="model" maxlength="120" value="' + esc(f.model || '') + '"></div>' +
      (f.kind !== 'workers_ai' ? '<label class="sm">رابط الـ API</label><div class="fld"><input class="ltr" data-f="base_url" maxlength="300" inputmode="url" value="' + esc(f.base_url || '') + '"></div>' +
        '<div class="chips"><button class="chip" data-a="ai-km" data-v="stored" aria-pressed="' + (f.key_mode === 'stored') + '">لصق المفتاح هنا</button><button class="chip" data-a="ai-km" data-v="secret" aria-pressed="' + (f.key_mode === 'secret') + '">اسم سر على الخادم</button></div>' +
        (f.key_mode === 'stored' ? '<div class="fld"><input class="ltr" type="password" data-f="key" autocomplete="off" spellcheck="false" placeholder="' + (f.id && f.key_hint ? 'محفوظ ' + esc(f.key_hint) + ' — اتركه فارغاً للإبقاء' : 'الصق المفتاح') + '" value="' + esc(f.key || '') + '"></div><span class="xs mut">يُخزَّن مشفّراً على الخادم ولا يظهر مرة أخرى.</span>' + site
          : '<div class="fld"><input class="ltr" data-f="key_ref" maxlength="64" placeholder="GEMINI_API_KEY" value="' + esc(f.key_ref || '') + '"></div><span class="xs mut">اسم سر مضاف مسبقاً على الخادم (ليس المفتاح نفسه).</span>') : '') +
      (X.err ? '<span class="sm err">' + esc(X.err) + '</span>' : '') +
      '<div class="row" data-gap="6"><button class="btn" data-a="ai-formx">إلغاء</button><span class="grow"></span><button class="btn pri" data-a="ai-save"' + (X.busy ? ' disabled' : '') + '>' + ic('check', 's') + 'حفظ وفحص</button></div></section>';
  }
  function aiPost(path, body) { return call(path, body).then(function (r) { if (r.data && r.data.error === 'mfa_required') { S.aiset.step = 'mfa'; S.aiset.form = null; } return r; }); }
  function aiClick(a, b) {
    var X = S.aiset, id = b.dataset.id, v = b.dataset.v;
    if (a === 'ai-set') { S.aiset = { step: '', res: {}, data: null }; haptic(); aiLoad(); return true; }
    if (!X) return false;
    if (a === 'ai-setx') { S.aiset = null; S.ai.state = null; haptic(); render(); return true; }
    if (a === 'ai-reload') { aiLoad(); return true; }
    if (a === 'ai-mfa') {
      var code = String(X.code || '').replace(/\D/g, ''); if (code.length !== 6) { X.err = 'اكتب الرمز من 6 أرقام'; haptic('err'); render(); return true; }
      X.busy = true; X.err = ''; render();
      call('/api/admin-mfa/stepup', { code: code }).then(function (r) { X.busy = false; X.code = ''; if (!r.ok) { X.err = r.status === 429 ? 'محاولات كثيرة — انتظر 5 دقائق' : 'الرمز غير صحيح أو انتهى وقته'; haptic('err'); render(); return; } haptic('ok'); aiLoad(); });
      return true;
    }
    if (a === 'ai-add') { X.form = {}; X.err = ''; haptic(); render(); return true; }
    if (a === 'ai-formx') { X.form = null; X.err = ''; render(); return true; }
    if (a === 'ai-pick') { var p = (X.data.presets || []).find(function (y) { return y.id === v; }) || {}; X.form = { step: 1, label: p.label || '', kind: p.kind || 'openai', model: p.model || '', base_url: p.base_url || '', site: p.site || '', key_mode: X.data.key_secret_ready ? 'stored' : 'secret', key_ref: p.key_ref || '', vision: !!p.vision, files: !!p.files }; haptic(); render(); return true; }
    if (a === 'ai-km') { X.form.key_mode = v; render(); return true; }
    if (a === 'ai-edit') { var q = (X.data.providers || []).find(function (y) { return y.id === id; }); if (q) { X.form = { step: 1, id: q.id, label: q.label, kind: q.kind, model: q.model, base_url: q.base_url || '', key_mode: q.key_mode, key_ref: q.key_ref || '', key_hint: q.key_hint, vision: !!q.vision, files: !!q.files, enabled: q.enabled, priority: q.priority, temperature: q.temperature, max_tokens: q.max_tokens, scope: q.scope }; X.err = ''; render(); } return true; }
    if (a === 'ai-save') {
      var f = X.form, ps = X.data.providers || [];
      var body = { scope: f.scope || 'bot', label: String(f.label || '').trim(), kind: f.kind, model: String(f.model || '').trim(), vision: !!f.vision, files: !!f.files, temperature: f.temperature != null ? +f.temperature : 0.3, max_tokens: f.max_tokens != null ? +f.max_tokens : 2048 };
      if (f.id) { body.id = f.id; body.enabled = f.enabled !== false; body.priority = f.priority; } else body.priority = Math.min(99, ps.reduce(function (m, x) { return Math.max(m, x.priority); }, 0) + 1);
      if (f.kind !== 'workers_ai') { body.base_url = String(f.base_url || '').trim(); body.key_mode = f.key_mode; if (f.key_mode === 'secret') body.key_ref = String(f.key_ref || '').trim().toUpperCase(); else if (String(f.key || '').trim()) body.key = String(f.key).trim(); } else body.key_mode = 'none';
      if (body.label.length < 2 || !body.model) { X.err = 'اكتب الاسم ورقم النموذج'; haptic('err'); render(); return true; }
      if (!f.id && body.key_mode === 'stored' && !body.key) { X.err = 'الصق المفتاح'; haptic('err'); render(); return true; }
      X.busy = true; X.err = ''; render();
      aiPost('/api/control/ai/save', body).then(function (r) {
        X.busy = false; if (!r.ok) { X.err = aiErr(r.data && r.data.error); haptic('err'); render(); return; }
        var nid = r.data.provider.id; X.form = null; haptic('ok'); toast('green', f.id ? 'حُفظ التعديل' : 'أُضيف النموذج', 'جارٍ الفحص…');
        aiLoad().then(function () { aiTest(nid); });
      });
      return true;
    }
    if (a === 'ai-test') { aiTest(id); return true; }
    if (a === 'ai-move') { aiPost('/api/control/ai/move', { id: id, dir: v }).then(function (r) { if (!r.ok) { X.err = aiErr(r.data && r.data.error); render(); return; } haptic(); aiLoad(); }); return true; }
    if (a === 'ai-del') { X.del = id; haptic(); render(); return true; }
    if (a === 'ai-delno') { X.del = null; render(); return true; }
    if (a === 'ai-delyes') { X.del = null; aiPost('/api/control/ai/delete', { id: id }).then(function (r) { if (!r.ok) { X.err = aiErr(r.data && r.data.error); render(); return; } toast('green', 'حُذف النموذج', ''); aiLoad(); }); return true; }
    return false;
  }
  function aiTest(id) {
    var X = S.aiset; if (!X) return; X.testing = id; delete X.res[id]; render();
    aiPost('/api/control/ai/test', { id: id }).then(function (r) { X.testing = null; X.res[id] = r.ok ? r.data : { ok: false, error: (r.data && r.data.error) || 'network' }; haptic(X.res[id].ok ? 'ok' : 'err'); S.ai.state = null; render(); });
  }
  function vAi() {
    var A = S.ai;
    if (!A.state) { A.state = { loading: true }; call('/api/assistant/state?scope=bot').then(function (r) { A.state = r.ok ? r.data : { available: false }; render(); }); }
    var off = A.state && !A.state.loading && !A.state.available;
    if (S.aiset) return vAiSet();
    var isOwner = !!(S.data && S.data.me && S.data.me.owner);
    var head = '<div class="sec"><h2>' + ic('sparkle') + 'المساعد الذكي</h2><span class="row" data-gap="6">' + (A.msgs.length ? '<button class="link" data-a="ai-new">' + ic('plus', 's') + 'محادثة جديدة</button>' : '') + (isOwner ? '<button class="ib" data-a="ai-set" aria-label="إعدادات نماذج الذكاء الاصطناعي">' + ic('settings') + '</button>' : '') + '</span></div><div class="chips">' + MODES.map(function (m) { return '<button class="chip" data-a="ai-mode" data-v="' + m[0] + '" aria-pressed="' + (A.mode === m[0]) + '">' + m[2] + '</button>'; }).join('') + '</div>';
    if (off) return head + (isOwner ? empty('sparkle', 'المساعد غير مفعّل في البوت بعد', 'أضف نموذجاً خاصاً بالبوت من هنا مباشرة: اختر المزوّد، الصق المفتاح، ثم افحصه.', '<button class="btn pri" data-a="ai-set">' + ic('plus', 's') + 'إضافة نموذج للبوت</button>') : empty('sparkle', 'المساعد غير مفعّل في البوت بعد', 'سيُفعَّل قريباً من إدارة فارموسيا.'));
    var log = A.msgs.length ? A.msgs.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === 'assistant' ? '<span class="ai-av">' + ic('sparkle', 's') + '</span>' : '') + '<div class="bub" dir="auto">' + (m.text ? md(m.text) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div></div>'; }).join('')
      : '<div class="card hero stack"><b>كيف أساعدك اليوم؟</b><span class="sm mut">اسأل عن أي محاضرة أو مفهوم، أو اطلب تلخيصاً أو اختباراً سريعاً.</span><div class="chips">' + ['اشرح لي الحرائك الدوائية ببساطة', 'اختبرني بخمسة أسئلة', 'ضع لي خطة مذاكرة لأسبوع'].map(function (t) { return '<button class="chip" data-a="ai-chip">' + t + '</button>'; }).join('') + '</div></div>';
    var used = A.state && A.state.limit && !A.state.unlimited ? '<span class="xs mut">' + n(A.state.used) + ' / ' + n(A.state.limit) + ' اليوم</span>' : '';
    return head + '<div id="ai-log" class="ai-log stack">' + log + '</div><div class="ai-bar"><label class="fld grow"><textarea id="ai-q" rows="1" maxlength="4000" placeholder="اكتب سؤالك…">' + esc(A.draft || '') + '</textarea></label><button class="ai-send" data-a="ai-send" aria-label="إرسال"' + (A.busy ? ' disabled' : '') + '>' + ic(A.busy ? 'refresh' : 'send') + '</button></div>' + (used ? '<div class="row">' + used + '</div>' : '') + '<p class="xs mut">المساعد قد يخطئ. راجع المصدر وأستاذك في المعلومات المهمة.</p>';
  }
  function aiSend(preset) {
    var A = S.ai, q = String(preset || A.draft || (document.getElementById('ai-q') || {}).value || '').trim();
    if (!q || A.busy) return;
    haptic(); A.draft = ''; A.busy = true; A.msgs.push({ role: 'user', text: q }); var out = { role: 'assistant', text: '' }; A.msgs.push(out); render();
    var hist = A.msgs.slice(0, -1).filter(function (m) { return m.text; }).slice(-20).map(function (m) { return { role: m.role, text: m.text }; });
    fetch('/api/assistant/chat?scope=bot', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: hist, mode: A.mode, lang: S.lang, page: 'telegram' }) }).then(function (r) {
      if (!r.ok || !r.body) return r.json().catch(function () { return {}; }).then(function (d) { throw d.error || 'http'; });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = '', ev = '';
      function pump() { return rd.read().then(function (x) {
        if (x.done) return;
        buf += dec.decode(x.value, { stream: true });
        var parts = buf.split('\n\n'); buf = parts.pop();
        parts.forEach(function (blk) { ev = ''; blk.split('\n').forEach(function (ln) { if (ln.indexOf('event: ') === 0) ev = ln.slice(7); else if (ln.indexOf('data: ') === 0) { var d = {}; try { d = JSON.parse(ln.slice(6)); } catch (e) { /* */ } if (!ev && d.t) out.text += d.t; else if (ev === 'meta' && A.state) A.state.used = d.used; else if (ev === 'error') throw d.error || 'error'; } }); });
        var lg = document.getElementById('ai-log'); if (lg && lg.lastElementChild) { var bub = lg.lastElementChild.querySelector('.bub'); if (bub) { bub.innerHTML = md(out.text); lg.scrollTop = lg.scrollHeight; } }
        return pump(); }); }
      return pump();
    }).then(function () { A.busy = false; if (!out.text) out.text = 'لم يصل رد. حاول مرة أخرى.'; render(); }, function (e) {
      A.busy = false; A.msgs.pop(); A.msgs.pop(); A.draft = q; haptic('err');
      toast('red', e === 'daily_limit' ? 'انتهى حد اليوم' : e === 'assistant_not_configured' ? 'المساعد غير مفعّل في البوت' : 'تعذّر الرد', e === 'daily_limit' ? 'يتجدد الحد غداً.' : 'حاول مرة أخرى بعد قليل.'); render();
    });
  }

  /* ---------- English (labels and headings; course content stays as written) ---------- */
  var EN = { 'الرئيسية': 'Home', 'كورساتي': 'My courses', 'تفعيل': 'Activate', 'المساعد': 'Assistant', 'الأستاذ': 'Instructor', 'المالك': 'Owner', 'حسابي': 'Account', 'اختصارات': 'Shortcuts', 'تفعيل كود': 'Activate a code', 'لصق وتفعيل': 'Paste and activate', 'الإشعارات': 'Notifications', 'المحفوظات': 'Saved', 'إنجازك الكلي': 'Overall progress', 'كورسات فعّالة': 'Active courses', 'لوحة الأستاذ': 'Instructor panel', 'لوحة المالك': 'Owner panel', 'فتح': 'Open', 'الكل': 'All', 'آخر التنبيهات': 'Latest alerts', 'مشترك': 'subscribers', 'طلب': 'requests', 'سؤال': 'questions', 'المحاضرات': 'Lectures', 'الاشتراك': 'Subscription', 'عندي كود': 'I have a code', 'أرسل طلب اشتراك': 'Send a subscription request', 'قناة الكورس': 'Course channel', 'راسل الأستاذ': 'Message the instructor', 'واتساب': 'WhatsApp', 'تفعيل اشتراك': 'Activate a subscription', 'لصق': 'Paste', 'فعّل الآن': 'Activate now', 'طلبات اشتراكي': 'My requests', 'كيف أشترك؟': 'How do I subscribe?', 'فعّل': 'Activate', 'ملفي الشخصي': 'My profile', 'التنزيلات والملفات': 'Downloads & files', 'الموقع الرسمي': 'Official website', 'تثبيت التطبيق (أندرويد)': 'Install the app (Android)', 'فتح المنصة كاملة': 'Open the full platform', 'تعليمات البوت': 'Bot guide', 'ربط الحساب والمزامنة': 'Linking & sync', 'شروط الاستخدام': 'Terms of use', 'الخصوصية': 'Privacy', 'الإعدادات': 'Settings', 'اللغة': 'Language', 'المظهر': 'Appearance', 'تلقائي': 'Auto', 'داكن': 'Dark', 'فاتح': 'Light', 'التواصل والدعم': 'Contact & support', 'فارموسيا': 'Pharmosia', 'المساعدة': 'Help', 'المساعد الذكي': 'AI assistant', 'محادثة جديدة': 'New chat', 'حر': 'Free', 'اشرح': 'Explain', 'لخّص': 'Summarise', 'اختبرني': 'Quiz me', 'خطة': 'Plan', 'كيف أساعدك اليوم؟': 'How can I help today?', 'طلبات الاشتراك': 'Subscription requests', 'أسئلة بانتظار ردّك': 'Questions awaiting you', 'قبول': 'Accept', 'اعتذار': 'Decline', 'إصدار كود': 'Issue a code', 'مدة الاشتراك': 'Subscription length', 'نشر الرد': 'Post reply', 'مشترك فعّال': 'active subscribers', 'طالب': 'Student', 'أستاذ معتمد': 'Approved instructor', 'جديد': 'New', 'مقبول': 'Accepted', 'منشور': 'Published', 'قيد المراجعة': 'In review', 'مسودة': 'Draft', 'بلا حدود': 'Unlimited', 'الدراسة': 'Studies', 'تيليجرام مرتبط': 'Telegram linked', 'متزامن': 'Synced', 'عضو منذ': 'Member since', 'تعديل ملفي في فارموسيا': 'Edit my profile', 'فتح لوحة التحكم': 'Open the control panel', 'آخر التسجيلات': 'Latest sign-ups', 'طلبات الأساتذة': 'Instructor applications', 'بانتظار المراجعة': 'Awaiting review', 'مستخدم': 'users', 'اشتراك فعّال': 'active subscriptions', 'كورس منشور': 'published courses', 'لا اشتراكات بعد': 'No subscriptions yet', 'لا إشعارات': 'No notifications', 'لا محفوظات': 'Nothing saved', 'لا طلبات مفتوحة': 'No open requests', 'لا طلبات جديدة': 'No new requests', 'لا أسئلة معلّقة': 'No pending questions' };
  function translate(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (t) { var k = t.nodeValue.trim(); if (EN[k]) t.nodeValue = t.nodeValue.replace(k, EN[k]); });
    root.querySelectorAll('[placeholder]').forEach(function (el) { var p = el.getAttribute('placeholder'); if (p === 'الصق الكود هنا') el.setAttribute('placeholder', 'Paste the code here'); else if (p === 'اكتب سؤالك…') el.setAttribute('placeholder', 'Ask anything…'); else if (p === 'اكتب ردّك…') el.setAttribute('placeholder', 'Write your reply…'); });
  }
  /* ---------- question bank (the same /api/qbank/* the app uses: answers land in the account's own progress) ---------- */
  function T(ar, en) { return S.lang === 'en' ? en : ar; }
  var QL = 'ABCDEF';
  S.qb = { cat: null, me: null, loading: false, err: '' }; S.qs = null;
  function qSame(a, b) { if (a.length !== b.length) return false; var x = a.slice().sort(), y = b.slice().sort(); return x.every(function (v, i) { return v === y[i]; }); }
  function qbLoad(force) {
    if (S.qb.loading || (S.qb.cat && !force) || (S.qb.err && !force)) return;
    S.qb.loading = true; S.qb.err = '';
    Promise.all([call('/api/qbank/catalog'), call('/api/qbank/me')]).then(function (r) {
      S.qb.loading = false;
      if (!r[0].ok || !r[1].ok) S.qb.err = 'x'; else { S.qb.cat = r[0].data; S.qb.me = r[1].data; }
      if (S.view === 'qb') render();
    });
  }
  function qbWhenReady(fn) {
    if (S.qb.cat && S.qb.me) return fn();
    S.qb.cat = null; S.qb.loading = false; qbLoad(true);
    var t = setInterval(function () { if (S.qb.cat && S.qb.me) { clearInterval(t); fn(); } else if (!S.qb.loading) { clearInterval(t); toast('red', T('تعذّر تحميل بنك الأسئلة', 'Could not load the question bank'), ''); } }, 150);
  }
  function qbStart(title, qs, cases, kind, setId) {
    if (!qs || !qs.length) { toast('gold', T('لا أسئلة هنا الآن', 'Nothing here right now'), ''); return; }
    S.qs = { title: title, qs: qs, cases: cases || {}, kind: kind, setId: setId || null, i: 0, picks: [], res: null, ok: 0, ans: {}, t0: Date.now(), done: false };
    go('qbs');
  }
  function qbSet(id) {
    var s = ((S.qb.cat && S.qb.cat.sets) || []).filter(function (x) { return x.id === id; })[0];
    if (s && s.locked) { haptic('err'); toast('gold', T('هذه المجموعة للمشتركين', 'This set is for subscribers'), T('فعّل اشتراك بنك الأسئلة من التطبيق.', 'Activate the question-bank subscription in the app.')); return; }
    call('/api/qbank/set?id=' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) return fail(r, T('تعذّر فتح المجموعة', 'Could not open the set'));
      var cs = {}; (r.data.cases || []).forEach(function (c) { cs[c.id] = c; });
      qbStart(r.data.set.title, r.data.questions, cs, 'set', id);
    });
  }
  function qbIds(ids, title, kind) {
    ids = ids.slice(0, 50);
    if (!ids.length) { toast('gold', T('لا أسئلة هنا الآن', 'Nothing here right now'), ''); return; }
    call('/api/qbank/questions?ids=' + ids.map(encodeURIComponent).join(',')).then(function (r) {
      if (!r.ok) return fail(r, T('تعذّر فتح الأسئلة', 'Could not open the questions'));
      var cs = {}; r.data.questions.forEach(function (x) { if (x.case) cs[x.case.id] = x.case; });
      qbStart(title, r.data.questions, cs, kind);
    });
  }
  function qbDue() { var w = (S.qb.me && S.qb.me.wrong) || {}, now = Date.now(); return Object.keys(w).filter(function (k) { return w[k].due <= now; }); }
  function qbQuick() {
    qbWhenReady(function () {
      var due = qbDue(); if (due.length) return qbIds(due, T('مراجعة أخطائي', 'Review my mistakes'), 'mist');
      var sets = (S.qb.cat.sets || []).filter(function (x) { return !x.locked; });
      var fresh = sets.filter(function (x) { return !S.qb.me.sets[x.id]; })[0] || sets[0];
      if (!fresh) { toast('gold', T('لا مجموعات متاحة لك الآن', 'No sets are available to you right now'), ''); return; }
      qbSet(fresh.id);
    });
  }
  function qbPick(i) {
    var Z = S.qs, q = Z && Z.qs[Z.i]; if (!q || Z.res) return;
    if (q.kind === 'multi') { var k = Z.picks.indexOf(i); if (k >= 0) Z.picks.splice(k, 1); else Z.picks.push(i); haptic(); render(); return; }
    Z.picks = [i]; qbSubmit();
  }
  function qbSubmit() {
    var Z = S.qs, q = Z && Z.qs[Z.i]; if (!q || Z.res || !Z.picks.length) return;
    var ok = qSame(Z.picks, q.answer), picks = Z.picks.slice();
    Z.res = { ok: ok }; Z.ans[q.id] = picks; if (ok) Z.ok++; haptic(ok ? 'ok' : 'err'); render();
    call('/api/qbank/answers', { items: [{ question_id: q.id, picks: picks }] }).then(function (r) {
      if (!r.ok) toast('gold', r.status === 429 ? T('بلغت حدّ الإجابات اليومي', 'You reached the daily answer limit') : T('لم يُحفظ تقدّمك لهذا السؤال', 'Your progress for this question was not saved'), '');
    });
  }
  function qbNext() {
    var Z = S.qs; if (!Z) return;
    if (Z.i + 1 >= Z.qs.length) { qbFinish(); return; }
    Z.i++; Z.picks = []; Z.res = null; render(); window.scrollTo(0, 0);
  }
  function qbFinish() {
    var Z = S.qs; Z.done = true; render(); window.scrollTo(0, 0);
    var after = function () { qbLoad(true); load(true); };
    if (Z.kind === 'set' && Z.setId && Object.keys(Z.ans).length) call('/api/qbank/attempt', { set_id: Z.setId, mode: 'practice', answers: Z.ans, seconds: Math.min(86400, Math.round((Date.now() - Z.t0) / 1000)) }).then(after); else after();
  }
  function qbMark() {
    var Z = S.qs, q = Z && Z.qs[Z.i]; if (!q || !S.qb.me) return;
    var on = S.qb.me.marks.indexOf(q.id) < 0;
    call('/api/qbank/mark', { question_id: q.id, on: on }).then(function (r) {
      if (!r.ok) return fail(r, T('تعذّر الحفظ', 'Could not save'));
      var m = S.qb.me.marks, k = m.indexOf(q.id); if (on && k < 0) m.push(q.id); if (!on && k >= 0) m.splice(k, 1);
      if (S.data.qb) S.data.qb.marks = m.length; haptic('ok'); render();
    });
  }
  function qbTxt(s) { return '<span dir="auto" class="qt">' + esc(s) + '</span>'; }
  function vQb() {
    qbLoad(false);
    var sm = S.data.qb || {}, Q = S.qb, cat = Q.cat, me = Q.me, out = '';
    out += '<div class="sec"><h2>' + ic('quiz') + T('بنك الأسئلة', 'Question bank') + '</h2></div>';
    if (!sm.questions && !cat) return out + (Q.err ? empty('quiz', T('تعذّر التحميل', 'Could not load'), T('تحقق من الاتصال وحاول مجدداً.', 'Check your connection and try again.'), '<button class="btn pri" data-a="qb-reload">' + ic('refresh', 's') + T('إعادة المحاولة', 'Try again') + '</button>') : '<div class="boot"><span class="spin"></span></div>');
    out += '<div class="grid2">' + stat((sm.pct || 0) / 100, '#52E5C5', '<bdi>' + n(sm.pct || 0) + '٪</bdi>', T('دقة إجاباتك', 'Your accuracy')) + stat(Math.min(1, (sm.ans || 0) / 300), '#A78BFA', n(sm.ans || 0), T('سؤالاً أجبته', 'Answered')) + '</div>';
    out += '<div class="grid2">' + [
      ['qb-quick', 'play', 'k-mint', T('سؤال سريع', 'Quick practice'), T('ابدأ من حيث تحتاج', 'Start where you need it')],
      ['qb-mist', 'refresh', 'k-rose', T('مراجعة أخطائي', 'Review mistakes'), n(sm.due || 0) + ' ' + T('حان وقتها', 'due')],
      ['qb-saved', 'bookmark', 'k-gold', T('أسئلتي المحفوظة', 'Saved questions'), n(sm.marks || 0)],
      ['open-app', 'expand', 'k-sky', T('الامتحانات الموقوتة', 'Timed exams'), T('في التطبيق الكامل', 'In the full app')]
    ].map(function (t) { return '<button class="tile" data-a="' + t[0] + '"' + (t[0] === 'open-app' ? ' data-v="qbank"' : '') + '><span class="ti ' + t[2] + '">' + ic(t[1]) + '</span><b>' + t[3] + '</b><span>' + t[4] + '</span></button>'; }).join('') + '</div>';
    out += '<button class="btn full" data-a="qb-share">' + ic('sparkle', 's') + T('شارك بنك الأسئلة مع زملائك', 'Share the question bank with your classmates') + '</button>';
    if (!cat) return out + '<div class="boot"><span class="spin"></span></div>';
    var bySub = {}; (cat.sets || []).forEach(function (s) { (bySub[s.subject_id] = bySub[s.subject_id] || []).push(s); });
    (cat.subjects || []).forEach(function (sub) {
      var list = bySub[sub.id]; if (!list || !list.length) return;
      out += '<div class="sec-t" dir="auto">' + esc(sub.name) + '</div><div class="stack">' + list.map(function (s) {
        var best = me && me.sets && me.sets[s.id] ? me.sets[s.id].best : null;
        return '<button class="crs" data-a="qb-set" data-id="' + esc(s.id) + '"><span class="cv">' + ic(s.locked ? 'lock' : 'quiz', 'l') + '</span><span class="grow stack"><b class="sm" dir="auto">' + esc(s.title) + '</b><span class="xs mut">' + n(s.count) + ' ' + T('سؤال', 'questions') + (best != null ? ' · ' + T('أفضل نتيجة', 'best') + ' ' + n(Math.round(best)) + '٪' : '') + (s.locked ? ' · ' + T('للمشتركين', 'subscribers') : '') + '</span></span>' + ic('chevl', 's') + '</button>';
      }).join('') + '</div>';
    });
    return out;
  }
  function vQbs() {
    var Z = S.qs;
    if (!Z) return empty('quiz', T('لا جلسة مفتوحة', 'No open session'), '', '<button class="btn pri" data-a="go" data-v="qb">' + T('بنك الأسئلة', 'Question bank') + '</button>');
    var total = Z.qs.length;
    if (Z.done) {
      var p = Math.round(Z.ok * 100 / Math.max(1, Object.keys(Z.ans).length || total));
      return '<section class="card hero stack"><span class="hi">' + T('انتهت الجلسة', 'Session finished') + ' 🏁</span><h1 dir="auto">' + esc(Z.title) + '</h1><div class="grid2">' + stat(p / 100, '#52E5C5', '<bdi>' + n(p) + '٪</bdi>', T('دقتك', 'Accuracy')) + stat(Z.ok / total, '#A78BFA', n(Z.ok) + '/' + n(total), T('إجابة صحيحة', 'Correct')) + '</div><button class="btn pri full" data-a="go" data-v="qb">' + T('العودة إلى بنك الأسئلة', 'Back to the question bank') + '</button><button class="btn full" data-a="qb-again">' + ic('refresh', 's') + T('أعد الجلسة', 'Practise again') + '</button></section>';
    }
    var q = Z.qs[Z.i], c = q.case_id && Z.cases[q.case_id], multi = q.kind === 'multi', marked = S.qb.me && S.qb.me.marks.indexOf(q.id) >= 0;
    var o = '<div class="sec"><h2 dir="auto">' + ic('quiz') + esc(Z.title) + '</h2><span class="xs mut">' + n(Z.i + 1) + '/' + n(total) + '</span></div><div class="bar"><i data-w="' + Math.round(Z.i * 100 / total) + '"></i></div>';
    if (c) o += '<section class="card stack"><b class="sm" dir="auto">' + esc(c.title || T('الحالة', 'Case')) + '</b><div class="sm qt-body" dir="auto">' + esc(c.body) + '</div></section>';
    o += '<section class="card stack"><div class="qstem" dir="auto">' + esc(q.stem) + '</div>' + (multi && !Z.res ? '<span class="xs mut">' + T('اختر كل الإجابات الصحيحة ثم أكّد', 'Select all correct answers, then confirm') + '</span>' : '') + '<div class="stack">' + q.options.map(function (t, i) {
      var cls = Z.res ? (q.answer.indexOf(i) >= 0 ? ' ok' : Z.picks.indexOf(i) >= 0 ? ' no' : '') : (Z.picks.indexOf(i) >= 0 ? ' sel' : '');
      return '<button class="qopt' + cls + '" data-a="qb-pick" data-v="' + i + '"' + (Z.res ? ' disabled' : '') + '><b class="ql">' + QL[i] + '</b>' + qbTxt(t) + '</button>';
    }).join('') + '</div>' + (multi && !Z.res ? '<button class="btn pri full" data-a="qb-confirm"' + (Z.picks.length ? '' : ' disabled') + '>' + ic('check', 's') + T('تأكيد الإجابة', 'Confirm answer') + '</button>' : '') + '</section>';
    if (Z.res) {
      var rat = q.rationale || [], lines = q.options.map(function (t, i) { return (q.answer.indexOf(i) >= 0 || Z.picks.indexOf(i) >= 0) && rat[i] ? '<p class="sm" dir="auto"><b>' + QL[i] + ')</b> ' + esc(rat[i]) + '</p>' : ''; }).join('');
      o += '<section class="card stack"><span class="pill ' + (Z.res.ok ? 'p-green' : 'p-red') + '">' + ic(Z.res.ok ? 'checkc' : 'x') + (Z.res.ok ? T('إجابة صحيحة', 'Correct answer') : T('إجابة غير صحيحة', 'Incorrect answer')) + '</span>' + lines + (q.explanation ? '<p class="sm" dir="auto">' + esc(q.explanation) + '</p>' : '') + (q.pearl ? '<p class="sm" dir="auto">🌟 ' + esc(q.pearl) + '</p>' : '') + (q.reference ? '<p class="xs mut" dir="auto">📖 ' + esc(q.reference) + '</p>' : '') + '</section>';
      o += '<div class="row"><button class="btn pri grow" data-a="qb-next">' + (Z.i + 1 >= total ? T('إنهاء', 'Finish') : T('التالي', 'Next')) + '</button><button class="btn" data-a="qb-mark" aria-pressed="' + !!marked + '">' + ic('bookmark', 's') + (marked ? T('محفوظ', 'Saved') : T('احفظ', 'Save')) + '</button></div>';
    }
    return o;
  }
  function drawer() {
    var d = S.data;
    var g = function (t, items) { return '<span class="dg-t">' + t + '</span><div class="dg">' + items.map(function (x) { return '<button class="di" data-a="' + x[0] + '" data-v="' + (x[1] || '') + '"' + (x[5] ? ' data-url="' + x[5] + '"' : '') + '><span class="ti ' + x[2] + '">' + ic(x[3]) + '</span><span class="grow">' + x[4] + '</span>' + ic('chevl', 's ch') + '</button>'; }).join('') + '</div>'; };
    return '<div class="scrim' + (S.drawer ? ' open' : '') + '" data-a="drawer"></div><aside class="drawer' + (S.drawer ? ' open' : '') + '"' + (S.drawer ? '' : ' inert') + '><div class="row">' + avatar() + '<span class="grow"><b>' + esc(d.me.name) + '</b><span class="xs mut ltr" data-block="1">' + (S.tg.username ? '@' + esc(S.tg.username) : '') + '</span></span><button class="ib" data-a="drawer" aria-label="إغلاق">' + ic('x') + '</button></div>' +
      g(T('بنك الأسئلة', 'Question bank'), [['go', 'qb', 'k-mint', 'quiz', T('بنك الأسئلة', 'Question bank')], ['qb-mist', '', 'k-rose', 'refresh', T('مراجعة أخطائي', 'Review mistakes') + ((d.qb && d.qb.due) ? ' <span class="pill p-gold">' + n(d.qb.due) + '</span>' : '')], ['qb-saved', '', 'k-gold', 'bookmark', T('أسئلتي المحفوظة', 'Saved questions') + ((d.qb && d.qb.marks) ? ' <span class="pill p-sky">' + n(d.qb.marks) + '</span>' : '')], ['open-app', 'qbank', 'k-sky', 'expand', T('الامتحانات والأسئلة الوزارية', 'Exams and ministerial papers')], ['home-screen', '', 'k-mint', 'play', T('أضِف فارموسيا إلى الشاشة الرئيسية', 'Add Pharmosia to the home screen')]]) +
      g('حسابي', [['go', 'me', 'k-indigo', 'user', 'ملفي الشخصي'], ['tab', 'courses', 'k-mint', 'book', 'كورساتي'], ['go', 'saved', 'k-rose', 'bookmark', 'المحفوظات'], ['open-app', 'my', 'k-sky', 'download', 'التنزيلات والملفات']].concat(d.teacher ? [['go', 'teacher', 'k-gold', 'teacher', 'لوحة الأستاذ']] : []).concat(d.owner ? [['go', 'owner', 'k-violet', 'shield', 'لوحة المالك']] : [])) +
      g('فارموسيا', [['open', '', 'k-sky', 'globe', 'الموقع الرسمي', 'https://pharmosia.pages.dev/'], ['open', '', 'k-green', 'download', 'تثبيت التطبيق (أندرويد)', 'https://pharmosia.pages.dev/download/pharmosia.apk'], ['open-app', 'home', 'k-indigo', 'expand', 'فتح المنصة كاملة']]) +
      g('المساعدة', [['go', 'info:bot', 'k-mint', 'help', 'تعليمات البوت'], ['go', 'info:link', 'k-sky', 'link', 'ربط الحساب والمزامنة'], ['go', 'info:terms', 'k-slate', 'review', 'شروط الاستخدام'], ['go', 'info:privacy', 'k-slate', 'shield', 'الخصوصية']]) +
      '<span class="dg-t">الإعدادات</span><div class="dg"><div class="di"><span class="ti k-violet">' + ic('globe') + '</span><span class="grow">اللغة</span><span class="chips">' + [['ar', 'العربية'], ['en', 'English']].map(function (x) { return '<button class="chip" data-a="lang" data-v="' + x[0] + '" aria-pressed="' + (S.lang === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</span></div><div class="di"><span class="ti k-indigo">' + ic('moon') + '</span><span class="grow">المظهر</span><span class="chips">' + [['auto', 'تلقائي'], ['dark', 'داكن'], ['light', 'فاتح']].map(function (x) { return '<button class="chip" data-a="look" data-v="' + x[0] + '" aria-pressed="' + (S.themeMode === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</span></div></div>' +
      g('التواصل والدعم', [['open', '', 'k-sky', 'tg', 'الدعم والتواصل @Farmosia', 'https://t.me/Farmosia'], ['open', '', 'k-indigo', 'megaphone', 'القناة الرئيسية @Pharmosia', 'https://t.me/Pharmosia'], ['open', '', 'k-rose', 'ig', 'إنستغرام @Pharmosia.iq', 'https://www.instagram.com/Pharmosia.iq/'], ['open', '', 'k-red', 'yt', 'يوتيوب @Pharmosia', 'https://www.youtube.com/@Pharmosia'], ['open', '', 'k-gold', 'mail', 'البريد: supportpharmosia@gmail.com', 'mailto:supportpharmosia@gmail.com'], ['open', '', 'k-mint', 'msg', 'بوت فارموسيا @Pharmoapp', 'https://t.me/Pharmoapp']]) +
      '<p class="xs mut" data-center="1">فارموسيا · الواجهة المصغّرة 1.0</p></aside>';
  }
  function dock() {
    var v = S.view, unread = (S.data.notifications || []).filter(function (x) { return x.created_at > (+localStorage.getItem('ph.tgseen') || 0); }).length;
    var items = [['home', 'home', 'الرئيسية'], ['courses', 'book', 'كورساتي'], ['activate', 'key', 'تفعيل'], ['ai', 'sparkle', 'المساعد'], [S.data.teacher ? 'teacher' : S.data.owner ? 'owner' : 'me', S.data.teacher ? 'teacher' : S.data.owner ? 'shield' : 'user', S.data.teacher ? 'الأستاذ' : S.data.owner ? 'المالك' : 'حسابي']];
    return '<nav class="dock">' + items.map(function (x) { return '<button class="dk' + (x[0] === 'activate' ? ' fab' : '') + '" data-a="tab" data-v="' + x[0] + '"' + (v === x[0] ? ' aria-current="page"' : '') + '><span class="dki">' + ic(x[1]) + '</span>' + (x[0] === 'activate' ? '' : x[2]) + (x[0] === 'alerts' && unread ? '<span class="badge">' + n(unread) + '</span>' : '') + '</button>'; }).join('') + '</nav>';
  }
  function render() {
    if (!S.data) return;
    post('web_app_setup_back_button', { is_visible: S.stack.length > 0 || S.drawer });
    var v = S.view, body = v === 'courses' ? vCourses() : v === 'course' ? vCourse(S.arg) : v === 'activate' ? vActivate() : v === 'alerts' ? vAlerts() : v === 'ai' ? vAi() : v === 'qb' ? vQb() : v === 'qbs' ? vQbs() : v === 'me' ? vMe() : v === 'teacher' ? vTeacher() : v === 'owner' ? vOwner() : v === 'saved' ? '<div class="sec"><h2>' + ic('bookmark') + 'المحفوظات</h2></div>' + vSavedList() : /^info:/.test(v) ? vInfo(v.slice(5)) : vHome();
    $m.innerHTML = header() + '<main class="view stack" data-k="' + esc(v) + '">' + body + '</main>' + drawer() + dock();
    $m.querySelectorAll('.bar i[data-w]').forEach(function (el) { el.style.setProperty('width', el.getAttribute('data-w') + '%'); });
    if (S.lang === 'en') translate($m);
    if (v === 'ai') { var lg = document.getElementById('ai-log'); if (lg) lg.scrollTop = lg.scrollHeight; }
  }

  /* ---------- actions ---------- */
  function openApp(route) { openLink(location.origin + '/app/index.html#' + route); }
  document.addEventListener('keydown', function (e) { if (e.target && e.target.id === 'ai-q' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); aiSend(); } });
  document.addEventListener('input', function (e) { var t = e.target; if (t.id === 'ai-q') S.ai.draft = t.value; else if (t.id === 'code') S.code = t.value.trim(); else if (t.dataset.reply) S.reply[t.dataset.reply] = t.value; else if (t.dataset.f && S.aiset) { if (t.dataset.f === 'mfa') S.aiset.code = t.value; else if (S.aiset.form) S.aiset.form[t.dataset.f] = t.value; } });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.dataset || !t.dataset.aiOn || !S.aiset) return;
    var on = t.checked; aiPost('/api/control/ai/toggle', { id: t.dataset.aiOn, enabled: on }).then(function (r) { if (!r.ok) { t.checked = !on; toast('red', 'تعذّر التغيير', aiErr(r.data && r.data.error)); return; } haptic(); toast(on ? 'green' : 'sky', on ? 'فُعّل النموذج' : 'أُوقف النموذج', ''); S.ai.state = null; aiLoad(); });
  });
  document.addEventListener('click', function (e) {
    var a0 = e.target.closest('a[data-out]'); if (a0) { e.preventDefault(); openLink(location.origin + a0.getAttribute('href')); return; }
    var ax = e.target.closest('a[data-ext]'); if (ax) { e.preventDefault(); openLink(ax.getAttribute('href')); return; }
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.dataset.a, v = b.dataset.v, id = b.dataset.id;
    if (a === 'retry') { $m.innerHTML = '<div class="boot"><span class="spin"></span></div>'; boot(); return; }
    if (a === 'drawer') { haptic(); S.drawer = !S.drawer; render(); return; }
    if (a === 'lang') { haptic(); S.lang = v; lset('ph.tglang', v); applyLook(); render(); if (S.data && S.data.me) { S.data.me.lang = v; call('/api/tg/lang', { lang: v }); } return; }
    if (a === 'look') { haptic(); S.themeMode = v; lset('ph.tgtheme', v); applyLook(); render(); return; }
    if (/^ai-(set|setx|reload|mfa|add|formx|pick|km|edit|save|test|move|del|delno|delyes)$/.test(a) && aiClick(a, b)) return;
    if (a === 'ai-mode') { haptic(); S.ai.mode = v; render(); return; }
    if (a === 'ai-new') { haptic(); S.ai.msgs = []; render(); return; }
    if (a === 'ai-send' || a === 'ai-chip') { aiSend(a === 'ai-chip' ? b.textContent : null); return; }
    if (a === 'qb-share') { haptic(); call('/api/tg/share', { kind: 'bank' }).then(function (r) { if (r.ok && r.data && r.data.id) post('web_app_send_prepared_message', { id: r.data.id }); else openLink('https://t.me/share/url?url=' + encodeURIComponent('https://t.me/Pharmoapp?start=qbank') + '&text=' + encodeURIComponent(T('بنك أسئلة فارموسيا 🧠', 'Pharmosia question bank 🧠'))); }); return; }
    if (a === 'home-screen') { haptic(); S.drawer = false; post('web_app_add_to_home_screen'); render(); return; }
    if (a === 'qb-quick') { haptic(); S.drawer = false; qbQuick(); return; }
    if (a === 'qb-mist') { haptic(); S.drawer = false; qbWhenReady(function () { qbIds(qbDue(), T('مراجعة أخطائي', 'Review my mistakes'), 'mist'); }); return; }
    if (a === 'qb-saved') { haptic(); S.drawer = false; qbWhenReady(function () { qbIds((S.qb.me.marks || []).slice().reverse(), T('أسئلتي المحفوظة', 'Saved questions'), 'saved'); }); return; }
    if (a === 'qb-set') { haptic(); qbSet(id); return; }
    if (a === 'qb-pick') { qbPick(+v); return; }
    if (a === 'qb-confirm') { qbSubmit(); return; }
    if (a === 'qb-next') { haptic(); qbNext(); return; }
    if (a === 'qb-mark') { qbMark(); return; }
    if (a === 'qb-reload') { S.qb.cat = null; qbLoad(true); render(); return; }
    if (a === 'qb-again') { var Z = S.qs; if (Z) { Z.i = 0; Z.picks = []; Z.res = null; Z.ok = 0; Z.ans = {}; Z.t0 = Date.now(); Z.done = false; haptic(); render(); window.scrollTo(0, 0); } return; }
    if (a === 'tab') { tab(v); return; }
    if (a === 'go') { if (v === 'course') go('course', id); else go(v); return; }
    if (a === 'open') { haptic(); S.drawer = false; openLink(b.dataset.url); render(); return; }
    if (a === 'open-app') { haptic(); openApp(v); return; }
    if (a === 'watch') {
      haptic(); b.disabled = true;
      call('/api/watch/link', { lesson_id: id }).then(function (r) { b.disabled = false; if (!r.ok || !r.data.url) return fail(r, 'تعذّر تشغيل المحاضرة'); openLink(r.data.url + '&f=tg'); toast('green', 'جارٍ فتح المشغّل', 'يُحفظ موضع مشاهدتك تلقائياً.'); });
      return;
    }
    if (a === 'paste') { haptic(); if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { S.code = String(t || '').trim(); render(); }, function () { toast('gold', 'الصق يدوياً', 'اضغط مطولاً داخل الحقل واختر لصق.'); }); return; }
    if (a === 'redeem') {
      var code = (document.getElementById('code') || {}).value || S.code; code = String(code).trim();
      if (!/^[A-Za-z0-9_-]{43}$/.test(code)) { haptic('err'); toast('gold', 'صيغة الكود غير صحيحة', 'الصقه كما وصلك تماماً.'); return; }
      S.busy = true; render();
      call('/api/codes/redeem', { code: code }).then(function (r) { S.busy = false; if (!r.ok) { render(); return fail(r, 'لم يُفعَّل الكود'); } S.code = ''; haptic('ok'); toast('green', 'تم التفعيل 🎉', 'الكورس متاح الآن في «كورساتي».'); load(true).then(function () { tab('courses'); }); });
      return;
    }
    if (a === 'activate-req') {
      b.disabled = true;
      call('/api/engage/request/activate', { id: id }).then(function (r) { if (!r.ok) { b.disabled = false; return fail(r, 'لم يُفعَّل الاشتراك'); } haptic('ok'); toast('green', 'تم التفعيل 🎉', 'الكورس متاح الآن.'); load(true).then(function () { tab('courses'); }); });
      return;
    }
    if (a === 'request') {
      b.disabled = true;
      call('/api/engage/request', { course_id: id }).then(function (r) { b.disabled = false; if (!r.ok) return fail(r, r.data && r.data.error === 'request_open' ? 'لديك طلب مفتوح لهذا الكورس' : 'تعذّر إرسال الطلب'); haptic('ok'); toast('green', 'أُرسل طلبك', 'يصلك إشعار عند ردّ الأستاذ.'); load(true); });
      return;
    }
    if (a === 'decide') {
      b.disabled = true;
      call('/api/engage/request/decide', v === 'accept' ? { id: id, action: 'accept' } : { id: id, action: 'decline', note: 'اعتذر الأستاذ عن هذا الطلب. تواصل معه للتفاصيل.' }).then(function (r) { if (!r.ok) { b.disabled = false; return fail(r); } haptic('ok'); toast(v === 'accept' ? 'green' : 'gold', v === 'accept' ? 'قُبل الطلب' : 'تم الاعتذار', v === 'accept' ? 'بعد استلام الدفع أصدر الكود.' : ''); load(true); });
      return;
    }
    if (a === 'issue-open') { haptic(); S.issue = S.issue === id ? null : id; render(); return; }
    if (a === 'dur') { haptic(); S.dur = v === 'null' ? null : +v; render(); return; }
    if (a === 'issue') {
      var rq = (S.data.teacher.requests || []).find(function (x) { return x.id === id; }); if (!rq) return;
      S.busy = true; render();
      call('/api/codes/issue', { recipient_id: rq.student_id, course_id: rq.course_id, duration_days: S.dur, reason: 'Issued from the Telegram Mini App for a subscription request' }).then(function (r) {
        if (!r.ok) { S.busy = false; render(); return fail(r, 'لم يُصدر الكود'); }
        return call('/api/engage/request/link', { id: rq.id, code_id: r.data.id }).then(function (l) { S.busy = false; S.issue = null; if (!l.ok) { render(); return fail(l, 'صدر الكود لكن لم يُربط بالطلب'); } haptic('ok'); toast('green', 'صدر الكود ووصل للطالب', 'يفعّله بضغطة واحدة من حسابه.'); load(true); });
      });
      return;
    }
    if (a === 'answer') {
      var text = String(S.reply[id] || '').trim(); if (!text) { haptic('err'); return; }
      b.disabled = true;
      call('/api/social/comment', { course_id: b.dataset.c, parent_id: id, body: text }).then(function (r) { if (!r.ok) { b.disabled = false; return fail(r, 'لم يُنشر الرد'); } delete S.reply[id]; haptic('ok'); toast('green', 'نُشر ردّك', 'وصل للطالب.'); load(true); });
      return;
    }
  });
  boot();
})();
