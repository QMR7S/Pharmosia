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
    ready: false, state: 'loading', mfa: null, access: null, ov: null, apps: null, ins: null, lic: null, courses: null, audit: null, review: {}, issued: null,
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
    list: function (path, key) { var self = this; return get(path).then(function (r) { self.guard(r); self[key] = r.ok ? r.data : { items: [], error: (r.data && r.data.error) || 'http_' + r.status }; return self[key]; }); },
    refreshAll: function () {
      var self = this;
      return Promise.all([
        get('/api/control/overview').then(function (r) { self.guard(r); self.ov = r.ok ? r.data.counts : null; }),
        this.list('/api/control/applications', 'apps'), this.list('/api/control/instructors', 'ins'),
        this.list('/api/control/codes/licenses', 'lic'), this.list('/api/control/courses', 'courses'), this.list('/api/control/audit', 'audit')
      ]);
    },
    decide: function (b) { var self = this; return post('/api/control/decision', b).then(function (r) { self.guard(r); return r; }); },
    issueLicence: function (uid, reason) {
      var self = this;
      return post('/api/control/codes/issue', { recipient_id: uid, duration_days: YEAR, reason: reason }).then(function (r) { self.guard(r); if (r.ok) self.issued = { uid: uid, code: r.data.code, expires_at: r.data.expires_at }; return r; });
    },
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
        decision_denied: ['تغيّر الطلب أو لا يسمح الخادم بهذا القرار (لا يمكنك اعتماد طلبك أنت).', 'The request changed or this decision isn’t allowed (you can’t approve your own).'],
        transition_unavailable: ['هذا الإجراء غير متاح لهذه الحالة.', 'This action isn’t available for this state.'],
        review_changed: ['تغيّرت نسخة المراجعة. حدّث الصفحة.', 'The review changed. Refresh the page.'],
        invalid_review_reference: ['افتح تفاصيل المراجعة أولاً.', 'Open the review details first.'],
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
    function refresh(msg) { return LO.refreshAll().then(function () { if (msg) H.say(msg[0], msg[1], msg[2]); H.render(); }); }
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
    function gated(fn) { return function () { return LO.state === 'ok' ? sessionChip() + fn() : gate(); }; }
    function sessionChip() { var m = mins(); return '<div class="lo-sess xs muted" data-key="lo-sess">' + ic('shield', 's') + L('جلسة إدارية مؤكدة', 'Verified admin session') + (m ? ' · ' + L('تنتهي خلال ' + n(m) + ' د', m + ' min left') : '') + '<button type="button" class="linkbtn xs" data-act="lo-refresh">' + ic('refresh', 's') + L('تحديث', 'Refresh') + '</button></div>'; }

    /* ---------- dashboard ---------- */
    function home() {
      var c = LO.ov || {};
      var stats = [['bell', 'k-sky', c.pending_applications, L('طلبات بانتظار القرار', 'Pending requests'), '#requests'], ['teacher', 'k-mint', c.approved_instructors, L('أساتذة معتمدون', 'Approved instructors'), '#instructors'], ['review', 'k-gold', c.courses_in_review, L('كورسات للمراجعة', 'Courses in review'), '#moderation'],
        ['layers', 'k-indigo', c.published_courses, L('كورسات منشورة', 'Published courses'), '#moderation'], ['users', 'k-violet', c.users, L('المستخدمون', 'Users'), '#audit'], ['ticket', 'k-green', c.active_enrollments, L('اشتراكات فعّالة', 'Active enrolments'), '#audit']];
      return '<section class="hello glass fixed ohello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('لوحة المالك', 'Owner dashboard') + '</h1><div class="chips-l"><span>' + ic('shield', 's') + L('متصل بالخادم الحقيقي', 'Connected to the real server') + '</span></div></div></section>' +
        '<section class="stats fixed ostats" data-key="ostats">' + stats.map(function (s) { return '<a class="stat glass" href="' + s[4] + '"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2] || 0) + '</b><span class="xs muted">' + s[3] + '</span></a>'; }).join('') + '</section>' +
        '<section class="stack" data-key="lo-recent"><div class="sec-h"><h2>' + L('أحدث طلبات الانضمام', 'Latest join requests') + '</h2><a class="small" href="#requests">' + L('الكل', 'All') + '</a></div>' + (items(LO.apps).slice(0, 3).map(appCard).join('') || empty(L('لا توجد طلبات بعد', 'No requests yet'))) + '</section>' +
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
          '<div class="alert k-slate"><span class="ic">' + ic('lock') + '</span><span class="t small">' + L('النشر يتطلب التحقق من الحقوق ومن جاهزية البث؛ زر النشر يُفعّل في الخادم عند اكتمالهما. يمكنك الآن الإرجاع للأستاذ أو الرفض.', 'Publishing needs verified rights and delivery; it unlocks on the server once both are ready. For now you can return or reject.') + '</span></div>';
        var acts = co.status === 'review' ? [['return', 'refresh', L('إرجاع للتعديل', 'Return for edits')], ['reject', 'xc', L('رفض', 'Reject')]] : co.status === 'published' ? [['archive', 'archive', L('أرشفة (إخفاء)', 'Archive (hide)')]] : [];
        if (md) body += '<div class="stack rq-dec reveal"><textarea id="lo-note-c' + c.id + '" data-lonote="c:' + c.id + '" rows="2" maxlength="500" placeholder="' + L('السبب (يظهر في السجل)', 'Reason (kept in the audit)') + '">' + esc(note['c:' + c.id] || '') + '</textarea>' + errP() + '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lo-cdec" data-v="' + c.id + '|' + md + '"' + (busy ? ' disabled' : '') + '>' + L('تأكيد', 'Confirm') + '</button><button type="button" class="btn sm" data-act="lo-cancel" data-v="c:' + c.id + '">' + L('إلغاء', 'Cancel') + '</button></div></div>';
        else if (acts.length) body += '<div class="row wrap rq-acts">' + acts.map(function (x) { return '<button type="button" class="btn sm' + (x[0] === 'return' ? '' : ' danger-t') + '" data-act="lo-mode" data-v="c:' + c.id + '|' + x[0] + '">' + ic(x[1], 's') + x[2] + '</button>'; }).join('') + '</div>';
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

    function menu() {
      var navItem = H.navItem, grp = H.grp, pend = items(LO.apps).filter(function (a) { return aState(a) === 'new'; }).length, rev = items(LO.courses).filter(function (c) { return c.status === 'review'; }).length;
      return H.sideTop() +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + L('المالك', 'Owner') + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('admin', L('الإدارة', 'Management'), navItem('home', 'home', ['لوحة المالك', 'Dashboard']) + navItem('requests', 'review', ['طلبات الانضمام', 'Join requests'], pend, 'k-gold') + navItem('instructors', 'teacher', ['الأساتذة والتراخيص', 'Instructors & licences']) + navItem('moderation', 'layers', ['مراجعة الكورسات', 'Course review'], rev, 'k-gold') + navItem('audit', 'archive', ['سجل القرارات', 'Decision log'])) +
        grp('plat', L('المنصة', 'Platform'), navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform'])) + H.menuTail();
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
            refresh();
          });
          return true;
        case 'lo-issue': run(LO.issueLicence(v, L('كود تفعيل/تجديد سنوي للأستاذ', 'Annual instructor activation/renewal code')), function () { refresh(); }); return true;
        case 'lo-sus':
          p = v.split('|'); t = (note['s:' + p[0]] || '').trim();
          if (t.length < 3) { err = L('اكتب السبب (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render(); return true; }
          run(LO.decide({ target_type: 'instructor', target_id: p[0], action: p[1], reason: t }), function () { delete mode['s:' + p[0]]; delete note['s:' + p[0]]; refresh(p[1] === 'suspend' ? ['k-rose', 'hold', L('أُوقف الأستاذ.', 'Instructor suspended.')] : ['k-green', 'unlock', L('أُعيد تفعيل الأستاذ.', 'Instructor restored.')]); });
          return true;
        case 'lo-cdec':
          p = v.split('|'); t = (note['c:' + p[0]] || '').trim();
          if (t.length < 3) { err = L('اكتب السبب (٣ أحرف على الأقل).', 'Write the reason (3+ characters).'); H.haptic('err'); H.render(); return true; }
          var rv = LO.review[p[0]], cb = { target_type: 'course', target_id: p[0], action: p[1], reason: t };
          if (p[1] !== 'archive') { if (!rv || !rv.course || !rv.course.review_reference) { err = LO.error({ data: { error: 'invalid_review_reference' } }, S.lang); H.render(); return true; } cb.expected_submission_id = rv.course.review_reference; }
          run(LO.decide(cb), function () { delete mode['c:' + p[0]]; delete note['c:' + p[0]]; delete LO.review[p[0]]; open[p[0]] = false; refresh(['k-gold', 'send', L('سُجّل القرار وأُبلغ الأستاذ.', 'Decision recorded.')]); });
          return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.lo === 'otp') { var d = t.value.replace(/\D/g, '').slice(0, 6); if (d !== t.value) t.value = d; otp = d; return true; }
      if (t.dataset.lonote) { note[t.dataset.lonote] = t.value; return true; }
      return false;
    }
    function keydown(e) { if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.lo === 'otp') { click('lo-stepup'); return true; } return false; }

    return {
      nav: [['home', 'home', ['لوحتي', 'Dashboard']], ['requests', 'review', ['الطلبات', 'Requests']], ['moderation', 'layers', ['الكورسات', 'Courses']], ['explore', 'compass', ['المنصة', 'Platform']], ['account', 'user', ['حسابي', 'Account']]],
      titles: { home: ['لوحة المالك', 'Owner dashboard'], requests: ['طلبات الانضمام', 'Join requests'], instructors: ['الأساتذة والتراخيص', 'Instructors & licences'], moderation: ['مراجعة الكورسات', 'Course review'], audit: ['سجل القرارات', 'Decision log'] },
      subs: { requests: ['اقبل الأستاذ وسلّمه كود تفعيل سنوي، أو اطلب تعديلاً', 'Approve and hand over an annual code, or ask for changes'], instructors: ['جدّد التراخيص السنوية أو أوقف المخالف', 'Renew annual licences or suspend violations'], moderation: ['راجع الكورسات المرسلة قبل نشرها', 'Review submitted courses before publishing'], audit: ['كل قرار مع سببه ووقته', 'Every decision with its reason and time'] },
      order: { home: 0, requests: 1, instructors: 1, moderation: 1, audit: 1, explore: 3, account: 4 },
      pages: { home: gated(home), requests: gated(requests), instructors: gated(instructorsPage), moderation: gated(coursesPage), audit: gated(auditPage) }, noHead: ['home'], newestFirst: true, noStudy: true,
      roleLabel: function () { return L('المالك', 'Owner'); },
      menu: menu, click: click, input: input, change: function () { return false; }, keydown: keydown,
      refresh: function () { H.S.read = H.S.read || []; }
    };
  };
  window.PH_LOWNER = LO;
})();
