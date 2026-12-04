/* Pharmosia — owner Control on the real backend (Stage 4.4).
   Every /api/control/* call needs an owner session plus a fresh TOTP step-up (/api/admin-mfa/stepup).
   Applications → decisions (approve · request_info · reject · allow_reapply), then an ANNUAL instructor
   activation code (duration_days 365, bound to the instructor's account, shown once). Instructors and
   licences, course review (return · reject · archive) and the decision audit. The server enforces every
   rule (MFA, roles, revisions, transitions); this file only presents it. */
'use strict';
(function () {
  function A() { return window.PH_API; }
  function get(p) { return A().call(p); }
  function post(p, b) { return A().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  var YEAR = 365;
  var LO = {
    ready: false, state: 'loading', mfa: null, access: null, ov: null, pol: null, disc: null, users: null, acad: null, svc: null, apps: null, ins: null, lic: null, courses: null, audit: null, review: {}, issued: null,
    load: function () {
      var self = this;
      return get('/api/admin-mfa/status').then(function (m) {
        if (m.status === 401) throw new Error('unauthenticated');
        self.mfa = m.ok ? m.data : { stepup: false };
        return self.check();
      }).then(function () { self.ready = true; }, function (e) { if (e && e.message === 'unauthenticated') throw e; self.state = 'error'; self.ready = true; });
    },
    /* access tells us whether the admin step-up is still valid */
    check: function () {
      var self = this;
      return get('/api/control/access').then(function (r) {
        if (r.ok) { self.access = r.data; self.access.at = Date.now(); self.state = 'ok'; return self.refreshAll(); }
        var e = r.data && r.data.error;
        self.access = null;
        self.state = e === 'mfa_required' ? 'mfa' : e === 'control_disabled' ? 'disabled' : e === 'forbidden' ? 'forbidden' : 'error';
      });
    },
    stepup: function (code) { var self = this; return post('/api/admin-mfa/stepup', { code: code }).then(function (r) { if (!r.ok) return r; return self.check().then(function () { return r; }); }); },
    guard: function (r) { if (r && r.status === 403 && r.data && r.data.error === 'mfa_required') { this.state = 'mfa'; this.access = null; } return r; },
    list: function (path, key) { var self = this; return get(path).then(function (r) { self.guard(r); self[key] = r.ok ? (key === 'ov' ? r.data.counts || {} : r.data) : { items: [], error: (r.data && r.data.error) || 'http_' + r.status }; return self[key]; }); },
    /* Control is rate-limited (12 requests/minute per address), so lists load lazily per page and only
       the lists a decision touched are reloaded. */
    PATHS: { ov: '/api/control/overview', apps: '/api/control/applications', ins: '/api/control/instructors', lic: '/api/control/codes/licenses', courses: '/api/control/courses', audit: '/api/control/audit',
      pol: '/api/control/codes/policy', disc: '/api/control/disciplines', users: '/api/control/users', acad: '/api/control/academies', svc: '/api/control/service-status',
      plat: '/api/control/platform', ann: '/api/control/platform/announcements', unis: '/api/control/platform/universities', reps: '/api/control/platform/reports', dels: '/api/control/platform/deletions', ai: '/api/control/ai', qb: '/api/control/qbank' },
    busy: {},
    need: function (keys, done) {
      var self = this, todo = keys.filter(function (k) { return !self[k] && !self.busy[k]; });
      if (!todo.length || this.state !== 'ok') return;
      todo.forEach(function (k) { self.busy[k] = true; });
      todo.reduce(function (p, k) { return p.then(function () { return self.list(self.PATHS[k], k); }).then(function () { self.busy[k] = false; }); }, Promise.resolve()).then(done, done);
    },
    drop: function (keys) { var self = this; keys.forEach(function (k) { self[k] = null; }); },
    refreshAll: function () { this.drop(Object.keys(this.PATHS)); this.review = {}; return Promise.resolve(); },
    decide: function (b) { var self = this; return post('/api/control/decision', b).then(function (r) { self.guard(r); return r; }); },
    issueLicence: function (uid, reason) {
      var self = this;
      return post('/api/control/codes/issue', { recipient_id: uid, duration_days: YEAR, reason: reason }).then(function (r) { self.guard(r); if (r.ok) self.issued = { uid: uid, code: r.data.code, expires_at: r.data.expires_at }; return r; });
    },
    savePolicy: function (b) { var self = this; return post('/api/control/codes/policy', b).then(function (r) { self.guard(r); return r; }); },
    catalog: function (b) { var self = this; return post('/api/control/catalog/decision', b).then(function (r) { self.guard(r); return r; }); },
    manage: function (b) { var self = this; return post('/api/control/manage', b).then(function (r) { self.guard(r); return r; }); },
    cancelCode: function (id, reason) { var self = this; return post('/api/control/codes/cancel', { code_id: id, reason: reason }).then(function (r) { self.guard(r); return r; }); },
    loadReview: function (id) { var self = this; return get('/api/control/course-review?id=' + encodeURIComponent(id)).then(function (r) { self.guard(r); self.review[id] = r.ok ? r.data : { error: (r.data && r.data.error) || 'http_' + r.status }; return self.review[id]; }); },
    error: function (r, lang) {
      var e = r && r.data && r.data.error, ar = lang !== 'en';
      var M = {
        rate_limited: ['محاولات كثيرة. انتظر دقيقة.', 'Too many attempts. Wait a minute.'],
        mfa_required: ['انتهت الجلسة الإدارية. أدخل رمز المصادقة من جديد.', 'The admin session ended. Enter your authenticator code again.'],
        invalid_input: ['تحقق من الحقول: الملاحظة بين ٣ و٥٠٠ حرف.', 'Check the fields: the note must be 3–500 characters.'],
        invalid_application_revision: ['الرسالة للأستاذ بين ٣ و٥٠٠ حرف.', 'The message to the instructor must be 3–500 characters.'],
        applicant_message_required: ['اكتب رسالة للأستاذ توضح المطلوب.', 'Write a message telling the instructor what’s needed.'],
        decision_denied: ['تغيّر الطلب أو لا يسمح الخادم بهذا القرار (لا يمكنك اعتماد طلبك أنت، ولا نشر كورس بلا فيديو أو ملف).', 'The request changed or this decision isn’t allowed (you can’t approve your own).'],
        transition_unavailable: ['هذا الإجراء غير متاح لهذه الحالة.', 'This action isn’t available for this state.'],
        review_changed: ['تغيّرت نسخة المراجعة. حدّث الصفحة.', 'The review changed. Refresh the page.'],
        invalid_review_reference: ['افتح تفاصيل المراجعة أولاً.', 'Open the review details first.'],
        code_policy_denied: ['تغيّرت السياسة من مكان آخر، أو توجد أكواد تجديد ستُبطل. حدّث الصفحة.', 'The policy changed elsewhere or renewals would be invalidated. Refresh.'],
        code_policy_limit_denied: ['القيم خارج الحدود المسموحة.', 'Values are outside the allowed limits.'],
        code_policy_unavailable: ['سياسة الأكواد غير مفعّلة.', 'The code policy isn’t active.'],
        policy_conflict_or_denied: ['لا تسمح السياسة الحالية (قد يملك الأستاذ ترخيصاً فعّالاً).', 'The policy doesn’t allow this (the instructor may hold an active licence).'],
        codes_disabled: ['الأكواد متوقفة مؤقتاً.', 'Codes are paused.'],
        forbidden: ['هذا الحساب لا يملك صلاحية الإدارة.', 'This account has no admin access.'],
        control_disabled: ['لوحة الإدارة متوقفة في هذه البيئة.', 'Control is disabled in this environment.']
      };
      var m = M[e] || (/denied/.test(e || '') ? M.decision_denied : null);
      return m ? m[ar ? 0 : 1] : ar ? 'تعذّر الاتصال بالخادم. حاول مجدداً.' : 'Couldn’t reach the server. Try again.';
    }
  };

  LO.ext = function (H) {
    var S = H.S, user = H.user, L = H.L, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill;
    var tab = 'new', mode = {}, note = {}, busy = false, err = '', otp = '', ctab = 'review', open = {};
    var LP = window.PH_LPLAT ? window.PH_LPLAT(H, LO) : null, LA = window.PH_LAI ? window.PH_LAI(H, LO) : null, LQ = window.PH_LQBA ? window.PH_LQBA(H, LO) : null;
    function loc() { return S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB'; }
    function date(t) { return t ? new Date(t * 1000).toLocaleDateString(loc(), { year: 'numeric', month: 'short', day: 'numeric' }) : '—'; }
    function ini(s) { return String(s || '؟').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join(''); }
    function items(x) { return x && x.items ? x.items : []; }
    function errP() { return err ? '<div class="alert k-rose" role="alert"><span class="ic">' + ic('warn') + '</span><span class="t">' + esc(err) + '</span></div>' : ''; }
    function empty(t, s) { return '<div class="empty glass card"><span class="ti">' + ic('check', 'xl') + '</span><h3>' + t + '</h3>' + (s ? '<p class="muted small">' + s + '</p>' : '') + '</div>'; }
    function loading() { return '<p class="small muted">' + L('جارٍ التحميل…', 'Loading…') + '</p>'; }
    function run(p, ok) {
      if (busy) return; busy = true; err = ''; H.render();
      p.then(function (r) { busy = false; if (r && r.ok === false) { err = LO.error(r, S.lang); H.haptic('err'); } else { H.haptic('ok'); if (ok) ok(r); } H.render(); },
        function () { busy = false; err = LO.error(null, S.lang); H.haptic('err'); H.render(); });
    }
    function refresh(keys, msg) { LO.drop(keys); if (msg) H.say(msg[0], msg[1], msg[2]); H.render(); }
    function mins() { var a = LO.access; if (!a) return 0; return Math.max(0, Math.round((a.mfa_expires_in - (Date.now() - a.at) / 1000) / 60)); }

    /* ---------- MFA gate ---------- */
    function gate() {
      if (LO.state === 'loading') return loading();
      if (LO.state === 'disabled' || LO.state === 'forbidden' || LO.state === 'error') {
        var t = LO.state === 'disabled' ? L('لوحة الإدارة متوقفة في هذه البيئة', 'Control is disabled here') : LO.state === 'forbidden' ? L('لا صلاحية إدارة لهذا الحساب', 'No admin access for this account') : L('تعذّر الوصول إلى لوحة الإدارة', 'Couldn’t reach Control');
        return '<div class="empty glass card" data-key="lo-off"><span class="ti">' + ic('lock', 'xl') + '</span><h3>' + t + '</h3><p class="muted small">' + L('لا يتغيّر شيء في الحسابات من هنا حتى تعمل الإدارة.', 'Nothing changes on accounts until Control is available.') + '</p><button type="button" class="btn" data-act="lo-retry">' + ic('refresh', 's') + L('أعد المحاولة', 'Try again') + '</button></div>';
      }
      var m = LO.mfa || {};
      if (!m.stepup) return '<section class="card glass lg stack lo-gate" data-key="lo-setup"><span class="ic k-gold lo-gic">' + ic('shield', 'l') + '</span><h2>' + L('فعّل المصادقة الثنائية أولاً', 'Set up two-step verification first') + '</h2><p class="small muted">' + L('كل قرار إداري يتطلب رمزاً من تطبيق المصادقة على هاتفك. إعداد المالك يتم مرة واحدة من صفحة الأمان.', 'Every admin decision needs a code from your authenticator app. Owner setup is done once on the security page.') + '</p><a class="gbtn" href="/control/mfa.html">' + ic('key', 's') + L('افتح صفحة إعداد الأمان', 'Open security setup') + '</a></section>';
      return '<section class="card glass lg stack lo-gate" data-key="lo-gate"><span class="ic k-mint lo-gic">' + ic('shield', 'l') + '</span><h2>' + L('تأكيد هوية المالك', 'Confirm it’s you') + '</h2><p class="small muted">' + L('أدخل الرمز المكوّن من ٦ أرقام من تطبيق المصادقة. تبقى الجلسة الإدارية فعّالة ١٠ دقائق.', 'Enter the 6-digit code from your authenticator app. The admin session lasts 10 minutes.') + '</p>' +
        '<div class="fld otp">' + ic('lock') + '<input id="lo-otp" data-lo="otp" class="ltr num" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="' + esc(otp) + '" placeholder="••••••" aria-label="' + L('رمز المصادقة', 'Authenticator code') + '"></div>' + errP() +
        '<button type="button" class="gbtn" data-act="lo-stepup"' + (busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('تأكيد ومتابعة', 'Verify and continue') + '</button></section>';
    }
    function gated(fn, keys) { return function () { if (LO.state !== 'ok') return gate(); LO.need(keys || [], function () { H.render(); }); return sessionChip() + fn(); }; }
    function sessionChip() { var m = mins(); return '<div class="lo-sess xs muted" data-key="lo-sess">' + ic('shield', 's') + L('جلسة إدارية مؤكدة', 'Verified admin session') + (m ? ' · ' + L('تنتهي خلال ' + n(m) + ' د', m + ' min left') : '') + '<button type="button" class="linkbtn xs" data-act="lo-refresh">' + ic('refresh', 's') + L('تحديث', 'Refresh') + '</button></div>'; }

    /* ---------- dashboard ---------- */
    function home() {
      var c = LO.ov || {};
      var stats = [['bell', 'k-sky', c.pending_applications, L('طلبات بانتظار القرار', 'Pending requests'), '#requests'], ['teacher', 'k-mint', c.approved_instructors, L('أساتذة معتمدون', 'Approved instructors'), '#instructors'], ['review', 'k-gold', c.courses_in_review, L('كورسات للمراجعة', 'Courses in review'), '#moderation'],
        ['layers', 'k-indigo', c.published_courses, L('كورسات منشورة', 'Published courses'), '#moderation'], ['users', 'k-violet', c.users, L('المستخدمون', 'Users'), '#audit'], ['ticket', 'k-green', c.active_enrollments, L('اشتراكات فعّالة', 'Active enrolments'), '#audit']];
      return '<section class="hello glass fixed ohello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('لوحة المالك', 'Owner dashboard') + '</h1><div class="chips-l"><span>' + ic('shield', 's') + L('متصل بالخادم الحقيقي', 'Connected to the real server') + '</span></div></div></section>' +
        '<section class="stats fixed ostats" data-key="ostats">' + stats.map(function (s) { return '<a class="stat glass" href="' + s[4] + '"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2] || 0) + '</b><span class="xs muted">' + s[3] + '</span></a>'; }).join('') + '</section>' +
        '<section class="stack" data-key="lo-recent"><div class="sec-h"><h2>' + L('أحدث طلبات الانضمام', 'Latest join requests') + '</h2><a class="small" href="#requests">' + L('الكل', 'All') + '</a></div>' + (items(LO.apps).slice(0, 3).map(appCard).join('') || empty(L('لا توجد طلبات بعد', 'No requests yet'))) + '</section>' +
        (LP ? LP.home() : '') + svcCard() +
        '<p class="xs muted lo-pay">' + ic('info', 's') + L('الدفع الإلكتروني غير مفعّل؛ الاشتراك يتم بالأكواد المرتبطة بالحساب فقط.', 'Online payment is off; access is by account-bound codes only.') + '</p>';
    }

    /* ---------- applications ---------- */
    function aState(a) { return a.status === 'approved' ? 'approved' : a.status === 'rejected' && !a.action_required ? 'rejected' : a.action_required ? 'changes' : 'new'; }
    function aPill(s) { var m = { 'new': ['k-sky', 'bell', L('جديد', 'New')], changes: ['k-gold', 'warn', L('بانتظار رد الأستاذ', 'Awaiting instructor')], approved: ['k-green', 'checkc', L('مقبول', 'Approved')], rejected: ['k-rose', 'xc', L('مرفوض', 'Declined')] }[s]; return pill(m[0], m[1], m[2]); }
    function fact(i, l, v) { return '<div class="fact"><span class="ic k-slate">' + ic(i, 's') + '</span><span class="t"><span class="xs muted">' + l + '</span><b class="small">' + v + '</b></span></div>'; }
    function appCard(a) {
      var s = aState(a), key = 'lo-' + a.user_id, isOpen = S.open === key, own = a.user_id === user.id, md = mode[a.user_id];
      var head = '<button type="button" class="rq-head" data-act="dd" data-v="' + key + '" aria-expanded="' + isOpen + '"><span class="av g2" aria-hidden="true">' + esc(ini(a.display_name)) + '</span><span class="t"><b>' + esc(a.display_name || '—') + '</b><span class="xs muted">' + esc(a.specialization || '') + ' · ' + date(a.submitted_at) + '</span></span>' + aPill(s) + ic('chev', 'dir-chev s') + '</button>';
      if (!isOpen) return '<article class="rq card glass" data-key="' + key + '">' + head + '<div class="rq-panel"></div></article>';
      var body = '<div class="rq-body stack"><div class="grid g2 rq-facts">' + fact('cap', L('التخصص', 'Field'), esc(a.specialization || '—')) + fact('building', L('الجهة', 'Institution'), esc(a.institution || '—')) + fact('ticket', L('المرجع', 'Reference'), '<bdi dir="ltr">' + esc(a.reference || '—') + '</bdi>') + fact('refresh', L('النسخة', 'Revision'), n(a.revision || 1)) + '</div>' +
        '<div class="stack"><span class="xs muted">' + L('النبذة والعيّنة', 'Bio and sample') + '</span><p class="small pre">' + esc(a.bio || '') + '</p></div>' +
        (a.public_message ? '<div class="alert k-gold"><span class="ic">' + ic('msg') + '</span><span class="t small">' + L('آخر رسالة للأستاذ: ', 'Last message: ') + esc(a.public_message) + '</span></div>' : '');
      if (own) body += '<div class="alert k-slate"><span class="ic">' + ic('lock') + '</span><span class="t small">' + L('هذا طلبك أنت — لا يمكن للمالك اعتماد طلبه بنفسه.', 'This is your own request — an owner can’t approve their own.') + '</span></div>';
      else if (s === 'new' || s === 'changes') body += decisionUI(a, md);
      else if (s === 'rejected') body += '<div class="row wrap"><button type="button" class="btn sm" data-act="lo-mode" data-v="' + a.user_id + '|allow_reapply">' + ic('refresh', 's') + L('السماح بإعادة التقديم', 'Allow reapplying') + '</button></div>' + (md ? decisionUI(a, md) : '');
      else if (s === 'approved') body += licenceRow(a.user_id);
      return '<article class="rq card glass open" data-key="' + key + '">' + head + '<div class="rq-panel">' + body + '</div></div></article>';
    }
    function decisionUI(a, md) {
      var id = a.user_id;
      if (!md) return '<div class="row wrap rq-acts"><button type="button" class="gbtn sm" data-act="lo-mode" data-v="' + id + '|approve">' + ic('checkc', 's') + L('قبول وإصدار كود سنوي', 'Approve + annual code') + '</button><button type="button" class="btn sm" data-act="lo-mode" data-v="' + id + '|request_info">' + ic('edit', 's') + L('طلب تعديل', 'Ask for changes') + '</button><button type="button" class="btn sm danger-t" data-act="lo-mode" data-v="' + id + '|reject">' + ic('xc', 's') + L('رفض', 'Decline') + '</button></div>';
      var T = { approve: [L('قبول الأستاذ', 'Approve'), L('رسالة ترحيب اختيارية للأستاذ', 'Optional welcome message'), L('بعد القبول يُصدر كود تفعيل سنوي (٣٦٥ يوماً) مرتبط بحساب الأستاذ، يظهر لك مرة واحدة لتسلّمه له.', 'After approval an annual (365-day) activation code bound to the instructor’s account is issued and shown once for you to hand over.')],
        request_info: [L('طلب تعديل', 'Ask for changes'), L('ما الذي يجب أن يعدّله الأستاذ؟', 'What should the instructor change?'), ''],
        reject: [L('رفض الطلب', 'Decline'), L('سبب الرفض (يصل للأستاذ)', 'Reason (sent to the instructor)'), ''],
        allow_reapply: [L('السماح بإعادة التقديم', 'Allow reapplying'), L('رسالة للأستاذ', 'Message to the instructor'), ''] }[md];
      return '<div class="card glass stack rq-dec reveal" data-key="lo-dec-' + id + '"><b>' + T[0] + '</b>' + (T[2] ? '<p class="xs muted">' + T[2] + '</p>' : '') +
        '<textarea id="lo-note-' + id + '" data-lonote="' + id + '" rows="3" maxlength="500" placeholder="' + T[1] + '">' + esc(note[id] || '') + '</textarea>' + errP() +
        '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-decide" data-v="' + id + '"' + (busy ? ' disabled' : '') + '>' + ic('send', 's') + L('تأكيد', 'Confirm') + '</button><button type="button" class="btn sm" data-act="lo-cancel" data-v="' + id + '">' + L('إلغاء', 'Cancel') + '</button></div></div>';
    }
    function requests() {
      var all = items(LO.apps), tabs = [['new', L('جديدة', 'New')], ['changes', L('تعديل', 'Changes')], ['approved', L('مقبولة', 'Approved')], ['rejected', L('مرفوضة', 'Declined')]];
      var list = all.filter(function (a) { return aState(a) === tab; });
      return '<div class="tabs fixed rq-tabs" role="tablist" data-key="lo-rqtabs">' + tabs.map(function (t) { var c = all.filter(function (a) { return aState(a) === t[0]; }).length; return '<button type="button" role="tab" data-act="lo-tab" data-v="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + (c ? ' <i class="bdg num">' + n(c) + '</i>' : '') + '</button>'; }).join('') + '</div>' +
        issuedTicket() + '<section class="stack" data-key="lo-rq-' + tab + '">' + (LO.apps ? list.map(appCard).join('') || empty(L('لا شيء هنا', 'Nothing here'), tab === 'new' ? L('عندما يرسل أستاذ طلب انضمام يظهر هنا.', 'New join requests appear here.') : '') : loading()) + '</section>';
    }

    /* ---------- instructors + annual licences ---------- */
    function licOf(uid) { return items(LO.lic).filter(function (l) { return l.user_id === uid; })[0] || null; }
    function licPill(l) {
      if (!l) return pill('k-slate', 'key', L('بلا ترخيص', 'No licence'));
      var soon = l.ends_at && l.ends_at * 1000 - Date.now() < 2592e6;
      var m = { active: [soon ? 'k-gold' : 'k-green', soon ? 'warn' : 'checkc', soon ? L('ينتهي قريباً', 'Expiring') : L('ترخيص فعّال', 'Active licence')], expired: ['k-rose', 'clock', L('منتهٍ', 'Expired')], revoked: ['k-rose', 'xc', L('ملغى', 'Revoked')], scheduled: ['k-sky', 'cal', L('مجدول', 'Scheduled')] }[l.status] || ['k-slate', 'key', esc(l.status)];
      return pill(m[0], m[1], m[2]);
    }
    function licenceRow(uid) {
      var l = licOf(uid);
      return '<div class="row wrap lo-lic">' + licPill(l) + (l ? '<span class="xs muted">' + (l.status === 'scheduled' || !l.starts_at ? L('بانتظار تفعيل الأستاذ للكود', 'Waiting for the instructor to redeem') : L('حتى ', 'until ') + (l.ends_at ? date(l.ends_at) : L('بلا انتهاء', 'no expiry'))) + '</span>' : '') +
        '<button type="button" class="btn sm" data-act="lo-issue" data-v="' + uid + '"' + (busy ? ' disabled' : '') + '>' + ic('key', 's') + (l && l.status === 'active' ? L('كود تجديد سنوي', 'Annual renewal code') : L('أصدر كود تفعيل سنوي', 'Issue annual activation code')) + '</button></div>';
    }
    function issuedTicket() {
      var t = LO.issued; if (!t) return '';
      return '<div class="ticket stack reveal" data-key="lo-iss"><b>' + ic('key', 's') + L('كود تفعيل الأستاذ — سنوي (٣٦٥ يوماً)', 'Instructor activation code — annual (365 days)') + '</b><span class="xs muted">' + L('انسخه الآن وسلّمه للأستاذ — لن يظهر مرة أخرى. يعمل لحسابه فقط.', 'Copy it now and give it to the instructor — it won’t be shown again. Works only for their account.') + '</span><div class="code sm brk ltr" dir="ltr">' + esc(t.code) + '</div><div class="cut"></div><div class="row wrap"><button type="button" class="btn sm" data-act="lo-copy" data-v="' + esc(t.code) + '">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button><span class="xs muted">' + L('يُفعَّل قبل ', 'Redeem before ') + date(t.expires_at) + '</span><button type="button" class="linkbtn xs" data-act="lo-hide">' + L('إخفاء', 'Hide') + '</button></div></div>';
    }
    function instructorsPage() {
      var ins = items(LO.ins), lc = (LO.lic && LO.lic.counts) || {};
      var head = '<section class="stats fixed ostats three" data-key="lo-lstats">' + [['checkc', 'k-green', lc.active, L('تراخيص فعّالة', 'Active')], ['warn', 'k-gold', lc.expiring, L('تنتهي خلال ٣٠ يوماً', 'Expiring in 30 days')], ['clock', 'k-rose', lc.expired, L('منتهية', 'Expired')]].map(function (s) { return '<div class="stat glass"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2] || 0) + '</b><span class="xs muted">' + s[3] + '</span></div>'; }).join('') + '</section>';
      var rows = ins.map(function (p) {
        var st = p.verification_status, sus = st === 'suspended', key = 'li-' + p.user_id, md = mode['s:' + p.user_id];
        return '<article class="card glass stack lo-ins" data-key="' + key + '"><div class="row"><span class="av g2" aria-hidden="true">' + esc(ini(p.display_name)) + '</span><span class="t grow"><b>' + esc(p.display_name || '—') + '</b><span class="xs muted">' + esc(p.institution || '') + '</span></span>' + (sus ? pill('k-rose', 'hold', L('موقوف', 'Suspended')) : st === 'approved' ? pill('k-green', 'checkc', L('معتمد', 'Approved')) : pill('k-slate', 'clock', esc(st))) + '</div>' +
          (st === 'approved' ? licenceRow(p.user_id) : '') +
          (md ? '<div class="stack rq-dec reveal"><textarea id="lo-note-s' + p.user_id + '" data-lonote="s:' + p.user_id + '" rows="2" maxlength="500" placeholder="' + (sus ? L('سبب إعادة التفعيل (للسجل)', 'Reason to restore (for the record)') : L('سبب الإيقاف (للسجل)', 'Reason to suspend (for the record)')) + '">' + esc(note['s:' + p.user_id] || '') + '</textarea>' + errP() + '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-sus" data-v="' + p.user_id + '|' + (sus ? 'reactivate' : 'suspend') + '"' + (busy ? ' disabled' : '') + '>' + L('تأكيد', 'Confirm') + '</button><button type="button" class="btn sm" data-act="lo-cancel" data-v="s:' + p.user_id + '">' + L('إلغاء', 'Cancel') + '</button></div></div>'
            : (st === 'approved' || sus ? '<div class="row"><button type="button" class="linkbtn xs' + (sus ? '' : ' danger-t') + '" data-act="lo-mode" data-v="s:' + p.user_id + '|' + (sus ? 'reactivate' : 'suspend') + '">' + ic(sus ? 'unlock' : 'hold', 's') + (sus ? L('إعادة تفعيل الحساب', 'Restore') : L('إيقاف الأستاذ', 'Suspend')) + '</button></div>' : '')) + '</article>';
      }).join('');
      return head + issuedTicket() + '<p class="xs muted">' + ic('info', 's') + L('كود تفعيل الأستاذ سنوي دائماً (٣٦٥ يوماً من لحظة التفعيل). الأستاذ يصدر أكواد طلابه بمدة محددة أو سنوية أو بلا حدود.', 'Instructor activation codes are always annual (365 days from redemption). Instructors issue student codes for a set duration, a year or unlimited.') + '</p>' +
        '<section class="stack" data-key="lo-ins">' + (LO.ins ? rows || empty(L('لا أساتذة بعد', 'No instructors yet')) : loading()) + '</section>';
    }

    /* ---------- course review ---------- */
    var CST = { review: ['k-gold', 'review', ['قيد المراجعة', 'In review']], published: ['k-green', 'checkc', ['منشور', 'Published']], draft: ['k-slate', 'edit', ['مسودة', 'Draft']], rejected: ['k-rose', 'xc', ['مرفوض', 'Rejected']], archived: ['k-slate', 'archive', ['مؤرشف', 'Archived']] };
    function cPill(s) { var m = CST[s] || ['k-slate', 'layers', [s, s]]; return pill(m[0], m[1], H.tx(m[2])); }
    function courseCard(c) {
      var key = 'lc-' + c.id, isOpen = !!open[c.id], rv = LO.review[c.id], md = mode['c:' + c.id];
      var head = '<button type="button" class="rq-head" data-act="lo-copen" data-v="' + c.id + '" aria-expanded="' + isOpen + '"><span class="ic k-indigo">' + ic('layers') + '</span><span class="t"><b>' + esc(c.title) + '</b><span class="xs muted">' + esc(c.academy || '') + ' · ' + n(c.lessons || 0) + ' ' + L('درس', 'lessons') + '</span></span>' + cPill(c.status) + ic('chev', 'dir-chev s') + '</button>';
      if (!isOpen) return '<article class="rq card glass" data-key="' + key + '">' + head + '<div class="rq-panel"></div></article>';
      var body;
      if (!rv) body = loading();
      else if (rv.error) body = '<p class="small muted">' + esc(LO.error({ data: rv }, S.lang)) + '</p>';
      else {
        var co = rv.course, secs = rv.sections || [], les = rv.lessons || [];
        body = '<div class="grid g2 rq-facts">' + fact('teacher', L('الأستاذ', 'Instructor'), esc(co.instructor || '—')) + fact('cap', L('التخصص', 'Field'), esc(S.lang === 'en' ? co.name_en : co.name_ar)) + fact('card', L('السعر', 'Price'), co.price_iqd ? n(co.price_iqd) + ' ' + L('د.ع', 'IQD') : L('مجاني', 'Free')) + fact('shield', L('إقرار الحقوق', 'Rights declaration'), rv.declaration ? esc(rv.declaration.policy_version) : L('لا يوجد', 'None')) + '</div>' +
          (co.description ? '<p class="small pre">' + esc(co.description) + '</p>' : '') +
          '<div class="stack lo-outline">' + secs.map(function (s) { return '<div class="stack"><b class="small">' + esc(s.title) + '</b>' + les.filter(function (l) { return l.section_id === s.id; }).map(function (l) { return '<span class="xs muted">' + ic(l.kind === 'quiz' ? 'quiz' : 'play', 's') + esc(l.title) + (l.preview ? ' · ' + L('معاينة', 'preview') : '') + (l.quarantined_records ? ' · ' + L('ملف معزول', 'quarantined file') : '') + '</span>'; }).join('') + '</div>'; }).join('') + '</div>' +
          '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><span class="t small">' + L('راجع المحتوى وإقرار الحقوق. «موافقة ونشر» يجعل الكورس ظاهراً للطلاب فوراً، ويتطلب درساً واحداً على الأقل فيه فيديو أو ملف. لا دفع داخل المنصة: الاشتراك بالأكواد فقط.', 'Check the content and the rights declaration. “Approve & publish” makes the course visible to students at once and needs at least one lesson with a video or file. No payments in the platform: access is by code only.') + '</span></div>';
        var acts = co.status === 'review' ? [['approve', 'checkc', L('موافقة ونشر', 'Approve & publish')], ['return', 'refresh', L('إرجاع للتعديل', 'Return for edits')], ['reject', 'xc', L('رفض', 'Reject')]] : co.status === 'published' ? [['archive', 'archive', L('أرشفة (إخفاء)', 'Archive (hide)')]] : [];
        if (md) body += '<div class="stack rq-dec reveal"><textarea id="lo-note-c' + c.id + '" data-lonote="c:' + c.id + '" rows="2" maxlength="500" placeholder="' + L('السبب (يظهر في السجل)', 'Reason (kept in the audit)') + '">' + esc(note['c:' + c.id] || '') + '</textarea>' + errP() + '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-cdec" data-v="' + c.id + '|' + md + '"' + (busy ? ' disabled' : '') + '>' + L('تأكيد', 'Confirm') + '</button><button type="button" class="btn sm" data-act="lo-cancel" data-v="c:' + c.id + '">' + L('إلغاء', 'Cancel') + '</button></div></div>';
        else if (acts.length) body += '<div class="row wrap rq-acts">' + acts.map(function (x) { return '<button type="button" class="btn sm' + (x[0] === 'return' ? '' : x[0] === 'approve' ? ' ok-t' : ' danger-t') + '" data-act="lo-mode" data-v="c:' + c.id + '|' + x[0] + '">' + ic(x[1], 's') + x[2] + '</button>'; }).join('') + '</div>';
      }
      return '<article class="rq card glass open" data-key="' + key + '">' + head + '<div class="rq-panel"><div class="rq-body stack">' + body + '</div></div></article>';
    }
    function coursesPage() {
      var all = items(LO.courses), tabs = [['review', L('للمراجعة', 'In review')], ['published', L('منشورة', 'Published')], ['other', L('أخرى', 'Other')]];
      var list = all.filter(function (c) { return ctab === 'other' ? c.status !== 'review' && c.status !== 'published' : c.status === ctab; });
      return '<div class="tabs fixed" role="tablist" data-key="lo-ctabs">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="lo-ctab" data-v="' + t[0] + '" aria-selected="' + (ctab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<section class="stack" data-key="lo-c-' + ctab + '">' + (LO.courses ? list.map(courseCard).join('') || empty(L('لا كورسات هنا', 'No courses here')) : loading()) + '</section>';
    }

    /* ---------- audit ---------- */
    var ACT = { approve: ['قبول', 'Approved'], reject: ['رفض', 'Rejected'], suspend: ['إيقاف', 'Suspended'], reactivate: ['إعادة تفعيل', 'Restored'], 'return': ['إرجاع للتعديل', 'Returned'], archive: ['أرشفة', 'Archived'] };
    function auditPage() {
      var rows = items(LO.audit);
      return '<section class="stack" data-key="lo-audit">' + (LO.audit ? rows.map(function (r) {
        var a = ACT[r.action] ? H.tx(ACT[r.action]) : esc(r.action);
        return '<article class="card glass row lo-aud"><span class="ic ' + (/reject|suspend|archive/.test(r.action) ? 'k-rose' : 'k-green') + '">' + ic(r.target_type === 'course' ? 'layers' : 'teacher') + '</span><span class="grow stack"><b class="small">' + a + ' · ' + (r.target_type === 'course' ? L('كورس', 'Course') : L('أستاذ', 'Instructor')) + '</b><span class="xs muted">' + esc(r.reason || '') + '</span></span><span class="xs muted">' + date(r.created_at) + '</span></article>';
      }).join('') || empty(L('لا قرارات بعد', 'No decisions yet'), L('كل قرار إداري يُسجّل هنا مع سببه.', 'Every admin decision is recorded here with its reason.')) : loading()) + '</section>';
    }

    /* ---------- 4.5 code policy ---------- */
    var pf = null, cat = { ar: '', en: '', slug: '', why: '' }, ren = {}, ptab = 'users';
    function pol() { return items(LO.pol)[0] || null; }
    function pfInit() { var c = pol(); if (!c) return null; if (!pf || pf.v !== c.issuance_version + c.version) pf = { v: c.issuance_version + c.version, course_enabled: !!c.course_enabled, instructor_enabled: !!c.instructor_enabled, course_lifetime: !!c.course_lifetime, unused: String(c.unused_course_code_cap), daily: String(c.daily_course_code_cap), valid: String(c.unused_code_valid_days), max: String(c.max_custom_duration_days), why: '' }; return pf; }
    function sw(k, title, sub, on, locked) {
      return '<label class="sw-row' + (locked ? ' lo-lock' : '') + '"><span class="grow"><b>' + title + '</b><span class="xs muted d-block">' + sub + '</span></span><span class="sw"><input type="checkbox" data-lopf="' + k + '"' + (on ? ' checked' : '') + (locked ? ' disabled' : '') + '><span class="tr"></span></span></label>';
    }
    function numF(k, label, min, max, unit) { return '<div class="field"><label class="lab" for="lo-pf-' + k + '">' + label + '</label><div class="fld">' + ic('sliders') + '<input id="lo-pf-' + k + '" data-lopf="' + k + '" class="ltr num" dir="ltr" inputmode="numeric" maxlength="4" value="' + esc(pf[k]) + '"><span class="xs muted">' + unit + ' · ' + n(min) + '–' + n(max) + '</span></div></div>'; }
    function policyPage() {
      if (!LO.pol) return loading();
      if (LO.pol.error) return '<p class="small muted">' + esc(LO.error({ data: LO.pol }, S.lang)) + '</p>';
      var c = pol(); if (!c || !pfInit()) return empty(L('سياسة الأكواد غير مفعّلة', 'No code policy'));
      return '<section class="card glass lg stack" data-key="lo-pol"><h2>' + ic('key') + L('أكواد الطلاب (يصدرها الأستاذ)', 'Student codes (issued by instructors)') + '</h2>' +
        sw('course_enabled', L('السماح بإصدار أكواد الطلاب', 'Allow student codes'), L('عند الإيقاف لا يستطيع أي أستاذ إصدار أكواد جديدة.', 'When off, no instructor can issue new codes.'), pf.course_enabled) +
        sw('course_lifetime', L('خيار «بلا حدود»', '“Unlimited” option'), L('يسمح للأستاذ بإصدار كود وصول دائم للكورس.', 'Lets instructors issue permanent-access codes.'), pf.course_lifetime) +
        '<div class="grid g2">' + numF('max', L('أقصى «مدة محددة»', 'Longest set duration'), 1, 3650, L('يوم', 'days')) + numF('valid', L('مهلة تفعيل الكود', 'Time to redeem'), 1, 30, L('يوم', 'days')) + numF('unused', L('أكواد غير مستخدمة لكل أستاذ', 'Unused codes per instructor'), 0, 50, L('كود', 'codes')) + numF('daily', L('أكواد يومياً لكل أستاذ', 'Codes per day per instructor'), 0, 200, L('كود', 'codes')) + '</div></section>' +
        '<section class="card glass lg stack" data-key="lo-pol2"><h2>' + ic('teacher') + L('كود تفعيل الأستاذ', 'Instructor activation code') + '</h2>' +
        sw('instructor_enabled', L('السماح بإصدار أكواد الأساتذة', 'Allow instructor codes'), L('تُصدر من صفحة الطلبات بعد القبول.', 'Issued from Join requests after approval.'), pf.instructor_enabled) +
        sw('instructor_lifetime', L('مدة كود الأستاذ: سنوي', 'Instructor code term: annual'), L('ثابت — ٣٦٥ يوماً من التفعيل، ويُجدَّد بكود سنوي جديد.', 'Fixed — 365 days from redemption, renewed with a new annual code.'), true, true) +
        (c.pending_renewals ? '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><span class="t small">' + L('يوجد ' + n(c.pending_renewals) + ' كود تجديد غير مستخدم؛ تغيير السماح بالأكواد يُبطلها.', n(c.pending_renewals) + ' unused renewal codes; changing what’s allowed invalidates them.') + '</span></div>' : '') + '</section>' +
        '<section class="card glass stack" data-key="lo-pol3"><div class="field"><label class="lab" for="lo-pf-why">' + L('سبب التغيير (يُحفظ في السجل)', 'Reason (kept in the log)') + '</label><div class="fld">' + ic('text') + '<input id="lo-pf-why" data-lopf="why" maxlength="500" value="' + esc(pf.why) + '" placeholder="' + L('مثال: تفعيل الاشتراك الدائم لكورسات المراجعة', 'e.g. Enable permanent access for review courses') + '"></div></div>' + errP() +
        '<div class="row wrap"><button type="button" class="gbtn" data-act="lo-pol-save"' + (busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('احفظ السياسة', 'Save policy') + '</button><button type="button" class="btn" data-act="lo-pol-reset">' + L('تراجع', 'Reset') + '</button></div><p class="xs muted">' + L('الإصدار الحالي: ', 'Current version: ') + '<bdi dir="ltr">' + esc(String(c.issuance_version).slice(0, 8)) + '</bdi></p></section>';
    }
    function intIn(v, a, b) { var x = Number(v); return v !== '' && Number.isInteger(x) && x >= a && x <= b ? x : null; }

    /* ---------- 4.5 disciplines ---------- */
    function slugOf(en) { return String(en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); }
    function catalogPage() {
      var list = items(LO.disc);
      var add = '<section class="card glass lg stack" data-key="lo-cadd"><h2>' + ic('plus') + L('إضافة تخصص', 'Add a field') + '</h2><div class="grid g2">' +
        '<div class="field"><label class="lab" for="lo-c-ar">' + L('الاسم بالعربية', 'Arabic name') + '</label><div class="fld">' + ic('text') + '<input id="lo-c-ar" data-locat="ar" maxlength="100" value="' + esc(cat.ar) + '" placeholder="' + L('مثال: التمريض', 'e.g. التمريض') + '"></div></div>' +
        '<div class="field"><label class="lab" for="lo-c-en">' + L('الاسم بالإنجليزية', 'English name') + '</label><div class="fld">' + ic('globe') + '<input id="lo-c-en" data-locat="en" dir="ltr" class="ltr" maxlength="100" value="' + esc(cat.en) + '" placeholder="Nursing"></div></div></div>' +
        '<p class="xs muted">' + L('المعرّف في الروابط: ', 'Link id: ') + '<bdi dir="ltr" class="num">' + esc(slugOf(cat.en) || '—') + '</bdi></p>' + errP() +
        '<button type="button" class="gbtn" data-act="lo-cat-add"' + (busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('أضف التخصص', 'Add field') + '</button></section>';
      var rows = LO.disc ? list.map(function (d) {
        var e = ren[d.id];
        return '<article class="card glass stack lo-disc" data-key="ld-' + d.id + '"><div class="row"><span class="ic k-mint">' + ic('cap') + '</span><span class="t grow"><b>' + esc(d.name_ar) + '</b><span class="xs muted"><bdi dir="ltr">' + esc(d.name_en) + ' · ' + esc(d.slug) + '</bdi></span></span>' + (e ? '' : '<button type="button" class="btn sm" data-act="lo-ren" data-v="' + d.id + '">' + ic('edit', 's') + L('إعادة تسمية', 'Rename') + '</button>') + '</div>' +
          (e ? '<div class="stack rq-dec reveal"><div class="grid g2"><div class="fld">' + ic('text') + '<input id="lo-r-ar-' + d.id + '" data-loren="' + d.id + '|ar" maxlength="100" value="' + esc(e.ar) + '"></div><div class="fld">' + ic('globe') + '<input data-loren="' + d.id + '|en" dir="ltr" class="ltr" maxlength="100" value="' + esc(e.en) + '"></div></div>' + errP() + '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-ren-save" data-v="' + d.id + '"' + (busy ? ' disabled' : '') + '>' + L('حفظ', 'Save') + '</button><button type="button" class="btn sm" data-act="lo-ren-x" data-v="' + d.id + '">' + L('إلغاء', 'Cancel') + '</button></div></div>' : '') + '</article>';
      }).join('') || empty(L('لا تخصصات بعد', 'No fields yet')) : loading();
      return add + '<p class="xs muted">' + ic('info', 's') + L('الحذف غير متاح للحفاظ على الكورسات المرتبطة؛ يمكن إعادة التسمية فقط.', 'Fields can’t be deleted (courses depend on them); rename only.') + '</p><section class="stack" data-key="lo-dl">' + rows + '</section>';
    }

    /* ---------- 4.5 users & academies ---------- */
    var UACT = { active: [['suspend', 'hold', ['إيقاف الحساب', 'Suspend'], 1], ['revoke_sessions', 'logout', ['إنهاء كل الجلسات', 'End all sessions'], 0]], suspended: [['reactivate', 'unlock', ['إعادة تفعيل', 'Restore'], 0]] };
    var AACT = { draft: [['activate', 'checkc', ['تفعيل الأكاديمية', 'Activate'], 0], ['archive', 'archive', ['أرشفة', 'Archive'], 1]], active: [['suspend', 'hold', ['إيقاف', 'Suspend'], 1]], suspended: [['restore_draft', 'refresh', ['إرجاع لمسودة', 'Back to draft'], 0]] };
    var RN = { owner: ['المالك', 'Owner'], admin: ['مشرف', 'Admin'], support: ['دعم', 'Support'], instructor: ['أستاذ', 'Instructor'], student: ['طالب', 'Student'] };
    function manageUI(kind, id, acts) {
      var k = kind + ':' + id, md = mode[k];
      if (md) { var a = acts.filter(function (x) { return x[0] === md; })[0]; return '<div class="stack rq-dec reveal"><b class="small">' + H.tx(a[2]) + '</b><textarea id="lo-note-' + kind + id + '" data-lonote="' + k + '" rows="2" maxlength="500" placeholder="' + L('السبب (للسجل)', 'Reason (for the log)') + '">' + esc(note[k] || '') + '</textarea>' + errP() + '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-man" data-v="' + kind + '|' + id + '|' + md + '"' + (busy ? ' disabled' : '') + '>' + L('تأكيد', 'Confirm') + '</button><button type="button" class="btn sm" data-act="lo-cancel" data-v="' + k + '">' + L('إلغاء', 'Cancel') + '</button></div></div>'; }
      return acts.length ? '<div class="row wrap">' + acts.map(function (x) { return '<button type="button" class="btn sm' + (x[3] ? ' danger-t' : '') + '" data-act="lo-mode" data-v="' + k + '|' + x[0] + '">' + ic(x[1], 's') + H.tx(x[2]) + '</button>'; }).join('') + '</div>' : '';
    }
    function stP(s) { return s === 'active' ? pill('k-green', 'checkc', L('فعّال', 'Active')) : s === 'suspended' ? pill('k-rose', 'hold', L('موقوف', 'Suspended')) : s === 'draft' ? pill('k-slate', 'edit', L('مسودة', 'Draft')) : pill('k-slate', 'archive', esc(s)); }
    function peoplePage() {
      var tabs = [['users', L('المستخدمون', 'Users')], ['acad', L('الأكاديميات', 'Academies')]], body;
      if (ptab === 'users') body = LO.users ? (LO.users.error ? '<p class="small muted">' + esc(LO.error({ data: LO.users }, S.lang)) + '</p>' : items(LO.users).map(function (u) {
        var roles = String(u.roles || '').split(',').filter(Boolean), me = u.id === user.id, top = roles.indexOf('owner') >= 0;
        return '<article class="card glass stack lo-user" data-key="lu-' + u.id + '"><div class="row"><span class="av g2" aria-hidden="true">' + esc(ini(u.display_name)) + '</span><span class="t grow"><b>' + esc(u.display_name || '—') + (me ? ' <span class="xs muted">(' + L('أنت', 'you') + ')</span>' : '') + '</b><span class="xs muted">' + roles.map(function (r) { return RN[r] ? H.tx(RN[r]) : esc(r); }).join(' · ') + ' · ' + date(u.created_at) + '</span></span>' + stP(u.status) + '</div>' +
          (me || top ? '' : manageUI('user', u.id, UACT[u.status] || [])) + '</article>';
      }).join('') || empty(L('لا مستخدمين', 'No users'))) : loading();
      else body = LO.acad ? items(LO.acad).map(function (a) {
        return '<article class="card glass stack lo-acad" data-key="la-' + a.id + '"><div class="row"><span class="ic k-indigo">' + ic('building') + '</span><span class="t grow"><b>' + esc(a.name) + '</b><span class="xs muted">' + esc(a.instructor || '') + ' · ' + n(a.courses || 0) + ' ' + L('كورس', 'courses') + '</span></span>' + stP(a.status) + '</div>' + manageUI('academy', a.id, AACT[a.status] || []) + '</article>';
      }).join('') || empty(L('لا أكاديميات بعد', 'No academies yet')) : loading();
      return '<div class="tabs fixed" role="tablist" data-key="lo-ptabs">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="lo-ptab" data-v="' + t[0] + '" aria-selected="' + (ptab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        (ptab === 'acad' ? '<p class="xs muted">' + ic('info', 's') + L('الكورسات لا تظهر للطلاب إلا إذا كانت أكاديمية الأستاذ فعّالة.', 'Courses show to students only when the instructor’s academy is active.') + '</p>' : '') + '<section class="stack" data-key="lo-p-' + ptab + '">' + body + '</section>';
    }
    function svcCard() {
      var v = items(LO.svc)[0]; if (!v) return '';
      var f = [[L('تسجيل الدخول', 'Sign-in'), v.authentication], [L('التسجيل', 'Registration'), v.registration], [L('لوحة الإدارة', 'Control'), v.control], [L('المصادقة الثنائية', 'Two-step'), v.mfa], [L('الدفع الإلكتروني', 'Online payment'), false]];
      return '<section class="card glass stack" data-key="lo-svc"><div class="sec-h"><h2>' + ic('shield') + L('حالة الخدمة', 'Service status') + '</h2>' + pill(v.environment === 'production' ? 'k-green' : 'k-gold', 'globe', v.environment === 'production' ? L('الإنتاج', 'Production') : L('معاينة', 'Preview')) + '</div><div class="row wrap lo-svc">' + f.map(function (x) { return pill(x[1] ? 'k-green' : 'k-slate', x[1] ? 'checkc' : 'minusc', x[0]); }).join('') + '</div></section>';
    }

    function menu() {
      var navItem = H.navItem, grp = H.grp, pend = items(LO.apps).filter(function (a) { return aState(a) === 'new'; }).length, rev = items(LO.courses).filter(function (c) { return c.status === 'review'; }).length;
      return H.sideTop() +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + L('المالك', 'Owner') + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('admin', L('الإدارة', 'Management'), navItem('home', 'home', ['لوحة المالك', 'Dashboard']) + navItem('requests', 'review', ['طلبات الانضمام', 'Join requests'], pend, 'k-gold') + navItem('instructors', 'teacher', ['الأساتذة والتراخيص', 'Instructors & licences']) + navItem('moderation', 'layers', ['مراجعة الكورسات', 'Course review'], rev, 'k-gold') + navItem('audit', 'archive', ['سجل القرارات', 'Decision log']) + (LP ? navItem('reports', 'warn', ['بلاغات الكورسات', 'Course reports'], LP.counts().reports || 0, 'k-rose') : '')) +
        grp('cfg', L('إعدادات المنصة', 'Platform settings'), navItem('policy', 'key', ['سياسة الأكواد', 'Code policy']) + navItem('catalog', 'grid', ['التخصصات', 'Disciplines']) + navItem('people', 'users', ['المستخدمون والأكاديميات', 'Users & academies']) + (LP ? navItem('platform', 'sliders', ['التسجيل والتنبيه', 'Sign-ups & notice']) + navItem('announce', 'megaphone', ['الإعلانات', 'Announcements']) + navItem('unis', 'building', ['الجامعات المقترحة', 'Suggested universities'], LP.counts().universities || 0, 'k-sky') : '') + (LA ? navItem('ai', 'cpu', ['نماذج الذكاء الاصطناعي', 'AI models'], 0, 'k-violet') : '')) +
        (LQ ? grp('content', L('المحتوى', 'Content'), navItem('qbadmin', 'quiz', ['بنك الأسئلة', 'Question bank'], LQ.count(), 'k-rose')) : '') +
        grp('plat', L('المنصة', 'Platform'), navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform']) + navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet')) + H.menuTail();
    }

    function click(a, v) {
      var p, id, md, t;
      switch (a) {
        case 'lo-retry': LO.state = 'loading'; H.render(); LO.load().then(function () { H.render(); }); return true;
        case 'lo-refresh': LO.check().then(function () { H.render(); }); H.haptic(); return true;
        case 'lo-stepup':
          if (!/^\d{6}$/.test(otp)) { err = L('اكتب الرمز المكوّن من ٦ أرقام.', 'Enter the 6-digit code.'); H.haptic('err'); H.render('#lo-otp'); return true; }
          t = otp; otp = ''; run(LO.stepup(t), function () { H.say('k-green', 'shield', L('تم التأكيد. الجلسة الإدارية فعّالة ١٠ دقائق.', 'Verified. Admin session active for 10 minutes.')); }); return true;
        case 'dd': if (v && v.indexOf('lo-') === 0) { S.open = S.open === v ? null : v; err = ''; H.haptic(); H.render(); return true; } return false;
        case 'lo-tab': tab = v; S.open = null; H.haptic(); H.render(); return true;
        case 'lo-ctab': ctab = v; H.haptic(); H.render(); return true;
        case 'lo-mode': p = v.split('|'); mode[p[0]] = p[1]; err = ''; H.haptic(); H.render('#lo-note-' + p[0].replace(':', '')); return true;
        case 'lo-cancel': delete mode[v]; delete note[v]; err = ''; H.haptic(); H.render(); return true;
        case 'lo-hide': LO.issued = null; H.render(); return true;
        case 'lo-copy': try { navigator.clipboard.writeText(v); } catch (e) { /* clipboard unavailable */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخ الكود', 'Code copied')); return true;
        case 'lo-copen': open[v] = !open[v]; if (open[v] && !LO.review[v]) LO.loadReview(v).then(function () { H.render(); }); H.haptic(); H.render(); return true;
        case 'lo-decide':
          id = v; md = mode[id]; t = (note[id] || '').trim();
          var app = items(LO.apps).filter(function (x) { return x.user_id === id; })[0]; if (!app) return true;
          if (md !== 'approve' && t.length < 8) { err = L('اكتب رسالة واضحة للأستاذ (٨ أحرف على الأقل).', 'Write a clear message for the instructor (8+ characters).'); H.haptic('err'); H.render('#lo-note-' + id); return true; }
          var b = { target_type: 'instructor', target_id: id, action: md, reason: t.length >= 3 ? t : L('قبول طلب الانضمام', 'Join request approved'), expected_revision: app.revision };
          if (t) b.applicant_message = t;
          run(LO.decide(b).then(function (r) {
            if (!r.ok || md !== 'approve') return r;
            return LO.issueLicence(id, L('كود تفعيل سنوي بعد قبول الطلب', 'Annual activation code after approval')).then(function (c) { if (!c.ok) H.say('k-gold', 'warn', LO.error(c, S.lang)); return r; });
          }), function () {
            delete mode[id]; delete note[id];
            H.say(md === 'approve' ? 'k-green' : md === 'reject' ? 'k-rose' : 'k-gold', 'send', md === 'approve' ? L('تم القبول وصدر كود التفعيل السنوي.', 'Approved — annual activation code issued.') : md === 'reject' ? L('أُبلغ الأستاذ بالرفض.', 'The instructor was told.') : L('أُرسلت الرسالة للأستاذ.', 'Message sent to the instructor.'));
            if (md === 'approve') tab = 'approved';
            refresh(['apps', 'ins', 'lic', 'ov', 'audit']);
          });
          return true;
        case 'lo-pol-reset': pf = null; err = ''; H.haptic(); H.render(); return true;
        case 'lo-pol-save':
          var c = pol(); if (!c || !pf) return true;
          var nums = { unused: intIn(pf.unused, 0, 50), daily: intIn(pf.daily, 0, 200), valid: intIn(pf.valid, 1, 30), max: intIn(pf.max, 1, 3650) };
          if (Object.keys(nums).some(function (k) { return nums[k] === null; })) { err = L('تحقق من الأرقام: كل قيمة ضمن حدودها المكتوبة.', 'Check the numbers: each must be within its range.'); H.haptic('err'); H.render(); return true; }
          if (pf.why.trim().length < 3) { err = L('اكتب سبب التغيير (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render('#lo-pf-why'); return true; }
          var flags = pf.course_enabled !== !!c.course_enabled || pf.instructor_enabled !== !!c.instructor_enabled;
          run(LO.savePolicy({ expected_issuance_version: c.issuance_version, expected_renewal_version: c.version, instructor_enabled: pf.instructor_enabled, course_enabled: pf.course_enabled, instructor_lifetime: false, course_lifetime: pf.course_lifetime,
            acknowledge_renewal_invalidation: flags, unused_course_cap: nums.unused, daily_course_cap: nums.daily, validity_days: nums.valid, max_duration_days: nums.max, reason: pf.why.trim() }), function () { pf = null; refresh(['pol'], ['k-green', 'checkc', L('حُفظت سياسة الأكواد.', 'Code policy saved.')]); });
          return true;
        case 'lo-cat-add':
          var sl = slugOf(cat.en);
          if (cat.ar.trim().length < 2 || cat.en.trim().length < 2 || sl.length < 2) { err = L('اكتب الاسمين بالعربية والإنجليزية (حرفان على الأقل).', 'Enter both names (2+ characters).'); H.haptic('err'); H.render(); return true; }
          if (items(LO.disc).some(function (d) { return d.slug === sl; })) { err = L('هذا التخصص موجود.', 'This field already exists.'); H.haptic('err'); H.render(); return true; }
          run(LO.catalog({ action: 'discipline_create', name_ar: cat.ar.trim(), name_en: cat.en.trim(), slug: sl, reason: L('إضافة تخصص: ', 'Add field: ') + cat.ar.trim() }), function () { cat = { ar: '', en: '', slug: '', why: '' }; refresh(['disc'], ['k-green', 'plus', L('أُضيف التخصص.', 'Field added.')]); });
          return true;
        case 'lo-ren': var dsc = items(LO.disc).filter(function (d) { return d.id === v; })[0]; if (dsc) ren[v] = { ar: dsc.name_ar, en: dsc.name_en }; err = ''; H.haptic(); H.render('#lo-r-ar-' + v); return true;
        case 'lo-ren-x': delete ren[v]; err = ''; H.render(); return true;
        case 'lo-ren-save':
          var d0 = items(LO.disc).filter(function (d) { return d.id === v; })[0], e0 = ren[v]; if (!d0 || !e0) return true;
          if (e0.ar.trim().length < 2 || e0.en.trim().length < 2) { err = L('الاسم قصير جداً.', 'The name is too short.'); H.haptic('err'); H.render(); return true; }
          run(LO.catalog({ action: 'discipline_rename', target_id: v, name_ar: e0.ar.trim(), name_en: e0.en.trim(), previous_ar: d0.name_ar, previous_en: d0.name_en, reason: L('إعادة تسمية تخصص', 'Rename field') }), function () { delete ren[v]; refresh(['disc'], ['k-green', 'edit', L('حُفظ الاسم الجديد.', 'Renamed.')]); });
          return true;
        case 'lo-ptab': ptab = v; err = ''; H.haptic(); H.render(); return true;
        case 'lo-man':
          p = v.split('|'); var mk = p[0] + ':' + p[1]; t = (note[mk] || '').trim();
          if (t.length < 3) { err = L('اكتب السبب (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render(); return true; }
          run(LO.manage({ target_type: p[0], target_id: p[1], action: p[2], reason: t }), function () { delete mode[mk]; delete note[mk]; refresh([p[0] === 'user' ? 'users' : 'acad'], ['k-green', 'checkc', L('سُجّل الإجراء.', 'Action recorded.')]); });
          return true;
        case 'lo-issue': run(LO.issueLicence(v, L('كود تفعيل/تجديد سنوي للأستاذ', 'Annual instructor activation/renewal code')), function () { refresh(['lic']); }); return true;
        case 'lo-sus':
          p = v.split('|'); t = (note['s:' + p[0]] || '').trim();
          if (t.length < 3) { err = L('اكتب السبب (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render(); return true; }
          run(LO.decide({ target_type: 'instructor', target_id: p[0], action: p[1], reason: t }), function () { delete mode['s:' + p[0]]; delete note['s:' + p[0]]; refresh(['ins', 'audit'], p[1] === 'suspend' ? ['k-rose', 'hold', L('أُوقف الأستاذ.', 'Instructor suspended.')] : ['k-green', 'unlock', L('أُعيد تفعيل الأستاذ.', 'Instructor restored.')]); });
          return true;
        case 'lo-cdec':
          p = v.split('|'); t = (note['c:' + p[0]] || '').trim();
          if (t.length < 3) { err = L('اكتب السبب (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render(); return true; }
          var rv = LO.review[p[0]], cb = { target_type: 'course', target_id: p[0], action: p[1], reason: t };
          if (p[1] !== 'archive') { if (!rv || !rv.course || !rv.course.review_reference) { err = LO.error({ data: { error: 'invalid_review_reference' } }, S.lang); H.render(); return true; } cb.expected_submission_id = rv.course.review_reference; }
          run(LO.decide(cb), function () { delete mode['c:' + p[0]]; delete note['c:' + p[0]]; delete LO.review[p[0]]; open[p[0]] = false; refresh(['courses', 'audit', 'ov'], ['k-gold', 'send', L('سُجّل القرار وأُبلغ الأستاذ.', 'Decision recorded.')]); });
          return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.lo === 'otp') { var d = t.value.replace(/\D/g, '').slice(0, 6); if (d !== t.value) t.value = d; otp = d; return true; }
      if (t.dataset.lopf) { var k = t.dataset.lopf; if (!pf) return true; if (t.type === 'checkbox') { pf[k] = t.checked; H.haptic(); return true; } if (k !== 'why') { var dg = t.value.replace(/\D/g, '').slice(0, 4); if (dg !== t.value) t.value = dg; pf[k] = dg; } else pf.why = t.value; return true; }
      if (t.dataset.locat) { cat[t.dataset.locat] = t.value; if (t.dataset.locat === 'en') { var sp = document.querySelector('[data-key=lo-cadd] bdi'); if (sp) sp.textContent = slugOf(t.value) || '—'; } return true; }
      if (t.dataset.loren) { var q = t.dataset.loren.split('|'); if (ren[q[0]]) ren[q[0]][q[1]] = t.value; return true; }
      if (t.dataset.lonote) { note[t.dataset.lonote] = t.value; return true; }
      return false;
    }
    function keydown(e) { if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.lo === 'otp') { click('lo-stepup'); return true; } return false; }

    return {
      nav: [['home', 'home', ['لوحتي', 'Dashboard']], ['requests', 'review', ['الطلبات', 'Requests']], ['moderation', 'layers', ['الكورسات', 'Courses']], ['explore', 'compass', ['المنصة', 'Platform']], ['account', 'user', ['حسابي', 'Account']]],
      titles: { qbadmin: ['بنك الأسئلة', 'Question bank'], ai: ['نماذج الذكاء الاصطناعي', 'AI models'], platform: ['التسجيل والتنبيه', 'Sign-ups & notice'], announce: ['الإعلانات', 'Announcements'], unis: ['الجامعات المقترحة', 'Suggested universities'], reports: ['بلاغات الكورسات', 'Course reports'], home: ['لوحة المالك', 'Owner dashboard'], requests: ['طلبات الانضمام', 'Join requests'], instructors: ['الأساتذة والتراخيص', 'Instructors & licences'], moderation: ['مراجعة الكورسات', 'Course review'], audit: ['سجل القرارات', 'Decision log'], policy: ['سياسة الأكواد', 'Code policy'], catalog: ['التخصصات', 'Disciplines'], people: ['المستخدمون والأكاديميات', 'Users & academies'] },
      subs: { qbadmin: ['أسئلة عامة، بنمط الوزاري وحالات سريرية — الكتابة للمالك فقط', 'General, ministerial-style and case questions — owner-only authoring'], ai: ['أضف نماذج مجانية أو مدفوعة، اختبرها ورتّب تشغيلها', 'Add free or paid models, test them and set the order'], platform: ['افتح أو أوقف التسجيل، وأظهر شريط تنبيه للجميع', 'Open or pause sign-ups and show a notice to everyone'], announce: ['أرسل إعلاناً يصل كإشعار للطلاب أو الأساتذة', 'Send an announcement as an in-app notification'], unis: ['أضف الجامعات التي يقترحها المستخدمون', 'Add the universities users suggest'], reports: ['راجع بلاغات الطلاب ورد عليها', 'Review and answer student reports'], requests: ['اقبل الأستاذ وسلّمه كود تفعيل سنوي، أو اطلب تعديلاً', 'Approve and hand over an annual code, or ask for changes'], instructors: ['جدّد التراخيص السنوية أو أوقف المخالف', 'Renew annual licences or suspend violations'], moderation: ['راجع الكورسات المرسلة قبل نشرها', 'Review submitted courses before publishing'], audit: ['كل قرار مع سببه ووقته', 'Every decision with its reason and time'], policy: ['حدود الأكواد ومددها وخيار «بلا حدود»', 'Code limits, durations and “unlimited”'], catalog: ['التخصصات التي تظهر للطلاب والأساتذة', 'Fields shown to students and instructors'], people: ['أوقف حساباً أو أنهِ جلساته، وفعّل الأكاديميات', 'Suspend accounts, end sessions, activate academies'] },
      order: { qbadmin: 1, ai: 1, platform: 1, announce: 1, unis: 1, reports: 1, home: 0, requests: 1, instructors: 1, moderation: 1, audit: 1, policy: 1, catalog: 1, people: 1, explore: 3, account: 4 },
      pages: { qbadmin: gated(function () { return LQ.page(); }, ['qb']), ai: gated(function () { return LA.page(); }, ['ai']), platform: gated(function () { return LP.platform(); }, ['plat', 'dels']), announce: gated(function () { return LP.announce(); }, ['ann']), unis: gated(function () { return LP.unis(); }, ['unis']), reports: gated(function () { return LP.reports(); }, ['reps']), home: gated(home, ['ov', 'apps', 'svc', 'plat']), requests: gated(requests, ['apps', 'lic']), instructors: gated(instructorsPage, ['ins', 'lic']), moderation: gated(coursesPage, ['courses']), audit: gated(auditPage, ['audit']), policy: gated(policyPage, ['pol']), catalog: gated(catalogPage, ['disc']), people: gated(peoplePage, ['users', 'acad']) }, noHead: ['home'], newestFirst: true, noStudy: true,
      roleLabel: function () { return L('المالك', 'Owner'); },
      menu: menu, click: function (a, v, b) { if (LQ && /^qa-/.test(a)) return LQ.click(a, v, b); if (LA && /^la-/.test(a)) return LA.click(a, v, b); if (LP && /^lp-/.test(a)) return LP.click(a, v, b); return click(a, v, b); }, input: function (t) { return (LQ && LQ.input(t)) || (LA && LA.input(t)) || (LP && LP.input(t)) || input(t); }, change: function (t) { if (LQ && LQ.change(t)) return true; if (LA && LA.change(t)) return true; if (LP && LP.change(t)) return true; return t && t.dataset && t.dataset.lopf ? input(t) : false; }, keydown: keydown,
      refresh: function () { H.S.read = H.S.read || []; }
    };
  };
  window.PH_LOWNER = LO;
})();
