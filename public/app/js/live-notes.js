/* Pharmosia — notifications in live mode (Stage 4.6).
   The server has no notification feed yet, so each role's notifications are derived from real server state
   already loaded by the app (library and catalogue, the instructor's application/licence/courses, the owner's
   Control lists). Each notification has a stable id; read state is kept per account by id, so it survives
   reordering and reloads. Nothing here is sample data. */
'use strict';
(function () {
  var DAY = 864e5;
  function key(uid) { return 'ph.nread.' + uid; }
  function readIds(uid) { try { return JSON.parse(localStorage.getItem(key(uid)) || '[]'); } catch (e) { return []; } }
  function saveIds(uid, ids) { try { localStorage.setItem(key(uid), JSON.stringify(ids.slice(-300))); } catch (e) { /* storage unavailable */ } }
  function ago(t) {
    if (!t) return ['', ''];
    var m = Math.max(0, Math.round((Date.now() - t) / 6e4)), h = Math.round(m / 60), d = Math.round(h / 24);
    var ar = function (x) { return x.toLocaleString('ar-IQ'); };
    if (m < 60) return [m < 1 ? 'الآن' : 'قبل ' + ar(m) + ' د', m < 1 ? 'Just now' : m + ' min ago'];
    if (h < 24) return ['قبل ' + ar(h) + ' س', h + ' h ago'];
    return ['قبل ' + ar(d) + ' يوم', d + ' d ago'];
  }
  function note(id, k, icon, t, s, at, link) { return { id: id, k: k, icon: icon, t: t, s: s, at: at || 0, when: ago(at), unread: true, link: link || '#notifications' }; }
  function secs(x) { if (!x) return 0; if (typeof x === 'number') return x < 1e12 ? x * 1000 : x; var t = Date.parse(String(x).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(x) ? '' : 'Z')); return isNaN(t) ? 0 : t; }

  function student(DB, user) {
    var LV = window.PH_LIVE, out = [], en = (LV && LV.state && LV.state.enroll) || {};
    out.push(note('welcome', 'k-mint', 'sparkle', ['أهلاً بك في فارموسيا', 'Welcome to Pharmosia'], ['تصفّح الكورسات وفعّل كودك من صفحة الكورس', 'Browse courses and redeem your code on the course page'], 0, '#explore'));
    (DB.courses || []).forEach(function (c) {
      if (!c.srv) return;
      var e = en[c.id];
      if (e) {
        out.push(note('en-' + c.id, 'k-green', 'checkc', ['اشتراكك فعّال', 'Your access is active'], [c.t[0], c.t[1]], 0, '#course-' + c.id));
        var total = e.total || (c.lessons || []).length, done = e.completed || 0;
        if (total && done >= total) out.push(note('done-' + c.id, 'k-gold', 'cert', ['أنهيت كل دروس الكورس', 'You finished every lesson'], [c.t[0], c.t[1]], 0, '#course-' + c.id));
      }
    });
    (DB.courses || []).filter(function (c) { return c.srv && !en[c.id] && user.disc && c.disc === user.disc; }).slice(0, 3).forEach(function (c) {
      out.push(note('new-' + c.id, 'k-sky', 'layers', ['كورس في تخصصك', 'A course in your field'], [c.t[0], c.t[1]], 0, '#course-' + c.id));
    });
    return out;
  }

  function doctor() {
    var LS = window.PH_LSTUDIO, out = [];
    if (!LS || !LS.ready) return out;
    var a = LS.app, st = LS.state();
    out.push(note('base', 'k-mint', 'teacher', ['حساب الأستاذ', 'Instructor account'], ['تصلك هنا قرارات طلبك وحالة كورساتك', 'Your application decisions and course status arrive here'], 0, '#home'));
    if (a) {
      var at = secs(a.reviewed_at) || secs(a.submitted_at), rev = a.revision || 1;
      var M = {
        review: ['k-sky', 'send', ['طلبك قيد المراجعة', 'Your application is in review'], ['يصلك القرار هنا', 'The decision will arrive here']],
        changes: ['k-gold', 'edit', ['مطلوب تعديل على طلبك', 'Changes requested'], [a.public_message || 'افتح الطلب لمعرفة المطلوب', a.public_message || 'Open your application to see what’s needed']],
        rejected: ['k-rose', 'xc', ['لم يُقبل طلبك', 'Your application was declined'], [a.public_message || 'راسل الدعم للاستفسار', a.public_message || 'Contact support for details']],
        approved: ['k-green', 'key', ['قُبل طلبك', 'You were approved'], ['أدخل كود التفعيل السنوي الذي يرسله لك المالك', 'Enter the annual activation code the owner sends you']],
        active: ['k-green', 'checkc', ['الاستوديو مفعّل', 'Your studio is active'], ['ابدأ بإنشاء كورسك', 'Start creating your course']],
        suspended: ['k-rose', 'hold', ['الحساب موقوف', 'Account suspended'], ['راسل الدعم', 'Contact support']],
        expired: ['k-rose', 'clock', ['انتهى ترخيصك السنوي', 'Your annual licence ended'], ['اطلب كود تجديد سنوي من المالك', 'Ask the owner for an annual renewal code']]
      }[st];
      if (M) out.push(note('app-' + st + '-' + rev, M[0], M[1], M[2], M[3], at, st === 'active' ? '#studio' : '#join'));
    }
    var lic = LS.licence();
    if (lic && lic.end && lic.end - Date.now() < 30 * DAY && lic.end > Date.now()) {
      var dl = Math.ceil((lic.end - Date.now()) / DAY);
      out.push(note('lic-' + lic.end, 'k-gold', 'warn', ['ترخيصك ينتهي قريباً', 'Your licence ends soon'], ['بعد ' + dl.toLocaleString('ar-IQ') + ' يوم — اطلب كود تجديد سنوي', 'In ' + dl + ' days — ask for an annual renewal code'], 0, '#join'));
    }
    ((LS.overview && LS.overview.courses) || []).forEach(function (c) {
      var M = { review: ['k-sky', 'review', ['كورسك قيد المراجعة', 'Your course is in review']], published: ['k-green', 'checkc', ['نُشر كورسك', 'Your course is live']], rejected: ['k-rose', 'xc', ['لم يُقبل كورسك', 'Your course was declined']] }[c.status];
      if (M) out.push(note('c-' + c.id + '-' + c.status, M[0], M[1], M[2], [c.title, c.title], 0, '#studio'));
    });
    return out;
  }

  function owner() {
    var LO = window.PH_LOWNER, out = [];
    out.push(note('base', 'k-mint', 'shield', ['حساب المالك', 'Owner account'], ['تصلك هنا طلبات الأساتذة والكورسات المرسلة للمراجعة', 'Instructor requests and courses sent for review arrive here'], 0, '#home'));
    if (!LO || LO.state !== 'ok') { out.push(note('mfa', 'k-gold', 'lock', ['أكّد هويتك لعرض التنبيهات', 'Verify to see alerts'], ['أدخل رمز المصادقة من لوحة المالك', 'Enter your authenticator code on the dashboard'], 0, '#home')); return out; }
    var apps = (LO.apps && LO.apps.items) || [];
    apps.filter(function (a) { return a.status === 'pending'; }).forEach(function (a) {
      var ch = !!a.action_required;
      out.push(note('app-' + a.user_id + '-' + a.revision + (ch ? '-w' : ''), ch ? 'k-slate' : 'k-sky', ch ? 'clock' : 'bell', ch ? ['بانتظار رد الأستاذ', 'Waiting for the instructor'] : a.revision > 1 ? ['أُعيد إرسال طلب', 'Request resubmitted'] : ['طلب انضمام جديد', 'New join request'], [(a.display_name || '') + ' · ' + (a.specialization || ''), (a.display_name || '') + ' · ' + (a.specialization || '')], secs(a.submitted_at), '#requests'));
    });
    if (!LO.apps && LO.ov && LO.ov.pending_applications) out.push(note('apps-' + LO.ov.pending_applications, 'k-sky', 'bell', ['طلبات انضمام بانتظارك', 'Join requests waiting'], [String(LO.ov.pending_applications), String(LO.ov.pending_applications)], 0, '#requests'));
    ((LO.courses && LO.courses.items) || []).filter(function (c) { return c.status === 'review'; }).forEach(function (c) {
      out.push(note('rev-' + c.id, 'k-gold', 'review', ['كورس بانتظار المراجعة', 'Course waiting for review'], [c.title + ' · ' + (c.academy || ''), c.title + ' · ' + (c.academy || '')], 0, '#moderation'));
    });
    ((LO.lic && LO.lic.items) || []).forEach(function (l) {
      var end = l.ends_at ? l.ends_at * 1000 : 0;
      if (l.status === 'active' && end && end - Date.now() < 30 * DAY) out.push(note('lx-' + l.id + '-' + l.ends_at, 'k-gold', 'warn', ['ترخيص أستاذ ينتهي قريباً', 'Instructor licence ending'], [l.display_name || '', l.display_name || ''], 0, '#instructors'));
    });
    return out;
  }

  window.PH_LNOTES = {
    /* replace DB.notifications with live ones and map the stored read ids onto indexes */
    apply: function (DB, S, user) {
      var role = user.role, list = (role === 'owner' ? owner() : role === 'doctor' ? doctor() : student(DB, user)).concat(window.PH_LENG_NOTES ? window.PH_LENG_NOTES() : []);
      var base = list.filter(function (x) { return x.id === 'base' || x.id === 'welcome'; }), rest = list.filter(function (x) { return base.indexOf(x) < 0; });
      rest.sort(function (a, b) { return b.at - a.at; });
      DB.notifications = role === 'owner' || role === 'doctor' ? base.concat(rest.slice().reverse()) : rest.concat(base);   // owner/instructor pages list newest-first by reversing
      var ids = readIds(user.id);
      S.read = DB.notifications.map(function (x, i) { return ids.indexOf(x.id) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    },
    mark: function (DB, user, idx) {
      var ids = readIds(user.id);
      idx.forEach(function (i) { var x = DB.notifications[i]; if (x && x.id && ids.indexOf(x.id) < 0) ids.push(x.id); });
      saveIds(user.id, ids);
      if (window.PH_API && PH_API.markRead) PH_API.markRead(idx.map(function (i) { var x = DB.notifications[i]; return x && x.id; }).filter(Boolean));
    }
  };
})();
