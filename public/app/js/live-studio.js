/* Pharmosia — instructor side on the real backend (Stage 4.3).
   Join application and revisions (/api/studio/application[/respond]), instructor licence activation
   (/api/codes/status, /api/codes/redeem), academy → course → sections → lessons and submission for review
   (/api/studio/*), and account-bound course codes (/api/codes/issue|list|cancel). The server enforces every
   rule (approved profile, active licence, drafts only, owner review, quotas); this file only presents it. */
'use strict';
(function () {
  function A() { return window.PH_API; }
  function get(p) { return A().call(p); }
  function post(p, b) { return A().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  var LS = {
    ready: false, app: null, support: 'supportpharmosia@gmail.com', codes: null, overview: null, course: {}, issued: null,
    load: function (roles) {
      var self = this, inst = (roles || []).indexOf('instructor') >= 0;
      return get('/api/studio/application').then(function (r) {
        if (r.status === 401) throw new Error('unauthenticated');
        self.app = r.ok && r.data ? r.data.application : null; if (r.ok && r.data && r.data.support_email) self.support = r.data.support_email;
        if (!inst) return null;
        return get('/api/codes/status').then(function (c) { self.codes = c.ok ? c.data : null; });
      }).then(function () {
        if (!self.licensed()) { self.ready = true; return; }
        return self.refreshOverview().then(function () { self.ready = true; });
      });
    },
    refreshOverview: function () { var self = this; return get('/api/studio/overview').then(function (r) { self.overview = r.ok ? r.data : { academies: [], courses: [], disciplines: [], error: (r.data && r.data.error) || 'http_' + r.status }; return self.overview; }); },
    licensed: function () { return !!(this.app && this.app.license_state === 'licensed') || !!(this.codes && this.codes.active); },
    /* map the server state onto the instructor screens */
    state: function () {
      var a = this.app; if (!a) return null;
      var ls = a.license_state;
      if (ls === 'licensed' || (this.codes && this.codes.active)) return 'active';
      if (ls === 'approved_unlicensed') return 'approved';
      if (ls === 'suspended') return 'suspended';
      if (ls === 'expired' || ls === 'revoked') return 'expired';
      if (a.action_required === 'info') return 'changes';
      if (a.action_required === 'reapply') return 'changes';
      if (a.status === 'rejected') return 'rejected';
      return 'review';
    },
    licence: function () { var l = this.codes && this.codes.license; return l ? { start: l.starts_at * 1000, end: l.ends_at ? l.ends_at * 1000 : null } : null; },
    submit: function (fields) {
      var me = window.PH_API && PH_API.user, roles = (me && me.roles) || [];
      if (roles.indexOf('owner') >= 0 || roles.indexOf('admin') >= 0) return Promise.resolve({ ok: false, status: 409, data: { error: 'owner_preview' } });   // the owner only looks at this screen
      var self = this, a = this.app, path = a ? '/api/studio/application/respond' : '/api/studio/application';
      var body = { specialization: fields.specialization, institution: fields.institution, bio: fields.bio };
      if (a) body.expected_revision = a.revision;
      return post(path, body).then(function (r) { if (!r.ok) return r; return get('/api/studio/application').then(function (g) { if (g.ok) self.app = g.data.application; return r; }); });
    },
    redeemLicence: function (code) { var self = this; return post('/api/codes/redeem', { code: String(code).trim() }).then(function (r) { if (!r.ok) return r; return Promise.all([get('/api/studio/application'), get('/api/codes/status')]).then(function (x) { if (x[0].ok) self.app = x[0].data.application; if (x[1].ok) self.codes = x[1].data; return self.licensed() ? self.refreshOverview().then(function () { return r; }) : r; }); }); },
    createAcademy: function (name) { var self = this; return post('/api/studio/academy', { name: name }).then(function (r) { return r.ok ? self.refreshOverview().then(function () { return r; }) : r; }); },
    createCourse: function (b) { var self = this; return post('/api/studio/course', b).then(function (r) { return r.ok ? self.refreshOverview().then(function () { return r; }) : r; }); },
    updateCourse: function (b) { var self = this; return post('/api/studio/course/update', b).then(function (r) { return r.ok ? Promise.all([self.refreshOverview(), self.loadCourse(b.course_id)]).then(function () { return r; }) : r; }); },
    loadCourse: function (id) { var self = this; return get('/api/studio/course?id=' + encodeURIComponent(id)).then(function (r) { self.course[id] = r.ok ? r.data : { error: (r.data && r.data.error) || 'http_' + r.status }; return self.course[id]; }); },
    addSection: function (cid, title) { var self = this; return post('/api/studio/section', { course_id: cid, title: title }).then(function (r) { return r.ok ? self.loadCourse(cid).then(function () { return r; }) : r; }); },
    addLesson: function (cid, b) { var self = this; return post('/api/studio/lesson', b).then(function (r) { return r.ok ? self.loadCourse(cid).then(function () { return r; }) : r; }); },
    submitCourse: function (cid) { var self = this; return post('/api/studio/course/submit', { course_id: cid, rights_confirmed: true }).then(function (r) { return r.ok ? Promise.all([self.refreshOverview(), self.loadCourse(cid)]).then(function () { return r; }) : r; }); },
    listCodes: function (status) { return get('/api/codes/list' + (status ? '?status=' + status : '')); },
    issueCode: function (b) { return post('/api/codes/issue', b); },
    cancelCode: function (id, reason) { return post('/api/codes/cancel', { code_id: id, reason: reason }); },
    error: function (r, lang) {
      var ar = lang !== 'en', e = r && r.data && r.data.error;
      var M = {
        rate_limited: ['محاولات كثيرة. انتظر دقيقة.', 'Too many attempts. Wait a minute.'],
        owner_preview: ['هذه معاينة لواجهة الأستاذ من حساب المالك؛ لا يُرسل منها طلب انضمام.', 'This is the owner previewing the instructor screen; no application is sent from here.'],
        application_exists_or_ineligible: ['لديك طلب سابق أو أن حسابك غير مؤهل لطلب جديد.', 'You already have an application or your account isn’t eligible.'],
        application_revision_denied: ['تغيّرت حالة طلبك. حدّث الصفحة ثم أعد المحاولة.', 'Your application changed. Refresh and try again.'],
        invalid_input: ['تحقق من الحقول: بعضها قصير أو طويل جداً.', 'Check the fields: some are too short or too long.'],
        not_found_or_not_editable: ['لا يمكن تعديل هذا العنصر الآن (قد يكون قيد المراجعة أو منشوراً).', 'This can’t be edited now (it may be in review or published).'],
        instructor_license_required: ['ترخيص الأستاذ غير فعّال.', 'Your instructor licence isn’t active.'],
        rights_confirmation_required: ['أكّد حقوق المحتوى أولاً.', 'Confirm the content rights first.'],
        code_policy_limit_reached: ['وصلت الحد المسموح من الأكواد غير المستخدمة أو اليومية.', 'You reached the unused or daily code limit.'],
        policy_conflict_or_denied: ['لا يسمح الإعداد الحالي بهذا الإصدار (قد يملك الطالب وصولاً فعّالاً).', 'The current policy doesn’t allow this (the student may already have access).'],
        code_unavailable: ['الكود غير متاح: مستخدم أو منتهٍ أو لحساب آخر.', 'Code unavailable: used, expired or for another account.'],
        codes_disabled: ['الأكواد متوقفة مؤقتاً.', 'Codes are paused for now.'],
        course_changed: ['تغيّر الكورس أثناء التحميل. أعد المحاولة.', 'The course changed while loading. Try again.']
      };
      var m = M[e] || (r && r.status === 401 ? ['انتهت الجلسة. سجّل الدخول من جديد.', 'Session ended. Sign in again.'] : ['تعذّر إتمام العملية. حاول مرة أخرى.', 'That didn’t work. Please try again.']);
      return m[ar ? 0 : 1];
    }
  };
  window.PH_LSTUDIO = LS;

  /* ---------- screens (instructor licensed) ---------- */
  LS.ui = function (H) {
    var S = H.S, user = H.user, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, dd = H.dd, pill = H.pill;
    var DMAP = { pharmacy: 'pharm', medicine: 'med', dentistry: 'dent', nursing: 'nurs', engineering: 'eng', computing: 'cs', law: 'law', business: 'biz', science: 'sci' };
    var COVERS = ['cv-mint', 'cv-indigo', 'cv-sky', 'cv-gold', 'cv-rose', 'cv-green', 'cv-slate'];
    var KINDS = [['video', 'video', ['فيديو', 'Video']], ['file', 'file', ['ملف', 'File']], ['quiz', 'quiz', ['اختبار', 'Quiz']], ['text', 'text', ['ملاحظة مكتوبة', 'Written note']]];
    var AU = window.PH_LAUTH ? window.PH_LAUTH(H) : null;
    var OG = window.PH_LORG ? window.PH_LORG(H, LS) : null;
    var f = { academy: '', title: '', desc: '', price: '', disc: null, aId: null, sec: '', les: '', lk: 'video', lp: false, lsec: null, rights: false, code: { course: null, rid: '', mode: 'year', cdays: '', reason: '' } }, busy = false, err = '', open = { newc: false }, codes = { tab: '', list: null, counts: null };
    function hash(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
    function ov() { return LS.overview || { academies: [], courses: [], disciplines: [] }; }
    function discName(id) { var d = ov().disciplines.find(function (x) { return x.id === id; }); return d ? (S.lang === 'en' ? d.name_en : d.name_ar) : id; }
    function stPill(s) { var m = { draft: ['k-slate', 'edit', L('مسودة', 'Draft')], review: ['k-indigo', 'clock', L('قيد المراجعة', 'In review')], published: ['k-green', 'globe', L('منشور', 'Published')], rejected: ['k-rose', 'xc', L('مرفوض', 'Rejected')], archived: ['k-slate', 'archive', L('مؤرشف', 'Archived')] }[s] || ['k-slate', 'info', s]; return pill(m[0], m[1], m[2]); }
    function digits(v) { return String(v || '').replace(/\D/g, ''); }
    function money(v) { return +v ? n(+v) + ' ' + L('د.ع', 'IQD') : L('مجاني', 'Free'); }
    function date(t) { return new Date(t).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }); }
    function errP() { return err ? '<p class="err" role="alert">' + ic('warn') + esc(err) + '</p>' : ''; }
    function run(p, ok, focus) { if (busy) return; busy = true; err = ''; H.render(); p.then(function (r) { busy = false; if (r && r.ok === false) { err = LS.error(r, S.lang); H.haptic('err'); } else { H.haptic('ok'); if (ok) ok(r); } H.render(focus); }, function () { busy = false; err = LS.error(null, S.lang); H.render(); }); }
    function subnav(cur) { return '<nav class="snav fixed" aria-label="' + L('أقسام الاستوديو', 'Studio sections') + '">' + [['studio', 'layers', ['الكورسات', 'Courses']], ['codes', 'key', ['أكواد الطلاب', 'Student codes']], ['channel', 'user', ['ملفي العام', 'My public page']]].map(function (x) { return '<a href="#' + x[0] + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + ic(x[1], 's') + '<span>' + tx(x[2]) + '</span></a>'; }).join('') + '</nav>'; }
    function licStrip() {
      var l = LS.licence(), left = l && l.end ? Math.max(0, Math.ceil((l.end - Date.now()) / 864e5)) : null;
      return '<section class="lic-strip glass fixed" data-key="llic"><span class="ic k-mint">' + ic('key') + '</span><span class="grow"><b class="small d-block">' + L('ترخيص الأستاذ فعّال', 'Instructor licence active') + '</b><span class="xs muted">' + (l ? (l.end ? L('حتى ', 'Until ') + date(l.end) : L('دائم', 'No expiry')) : '') + '</span></span>' + (left !== null ? '<span class="pill plain ' + (left <= 30 ? 'k-rose' : 'k-green') + '"><span class="num">' + n(left) + '</span> ' + L('يوماً', 'days') + '</span>' : '') + '</section>';
    }
    function discDd(id, cur) {
      return dd({ id: id, icon: 'cap', label: L('التخصص', 'Field'), value: cur ? esc(discName(cur)) : '', ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list">' + ov().disciplines.map(function (d) { var on = cur === d.id; return '<button type="button" class="opt" data-act="pick" data-dd="' + id + '" data-v="' + d.id + '" aria-selected="' + on + '"><span class="grow"><b>' + esc(S.lang === 'en' ? d.name_en : d.name_ar) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
    }

    function studioPage() {
      var o = ov(), acs = o.academies || [], cs = (o.courses || []);
      if (o.error) return subnav('studio') + licStrip() + '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small">' + esc(LS.error({ data: { error: o.error } }, S.lang)) + '</div></div>';
      var acad = acs.length ? '' : '<section class="card glass lg stack" data-key="lacad"><h2>' + ic('building') + L('أنشئ أكاديميتك أولاً', 'Create your academy first') + '</h2><p class="small muted">' + L('الأكاديمية هي الاسم الذي تظهر تحته كورساتك للطلاب (مثل: أكاديمية د. سارة للصيدلة).', 'Your academy is the name your courses appear under (e.g. Dr. Sara’s Pharmacy Academy).') + '</p>' +
        '<div class="fld">' + ic('building') + '<input id="ls-acad" data-ls="academy" value="' + esc(f.academy) + '" maxlength="150" placeholder="' + L('اسم الأكاديمية', 'Academy name') + '"></div>' + errP() + '<button type="button" class="gbtn" data-act="ls-acad"' + (busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('إنشاء الأكاديمية', 'Create academy') + '</button></section>';
      var newc = !acs.length ? '' : open.newc ? '<section class="card glass lg stack reveal" data-key="lnew"><h2>' + L('كورس جديد', 'New course') + '</h2>' +
        (acs.length > 1 ? dd({ id: 'ls-a', icon: 'building', label: L('الأكاديمية', 'Academy'), value: esc((acs.find(function (a) { return a.id === f.aId; }) || {}).name || ''), ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list">' + acs.map(function (a) { return '<button type="button" class="opt" data-act="pick" data-dd="ls-a" data-v="' + a.id + '" aria-selected="' + (f.aId === a.id) + '"><span class="grow"><b>' + esc(a.name) + '</b></span></button>'; }).join('') + '</div>'; } }) : '') +
        '<div class="field"><label class="lab" for="ls-t">' + L('عنوان الكورس', 'Course title') + '</label><div class="fld">' + ic('book') + '<input id="ls-t" data-ls="title" value="' + esc(f.title) + '" maxlength="200"></div></div>' + discDd('ls-d', f.disc) +
        '<div class="field"><label class="lab" for="ls-desc">' + L('الوصف', 'Description') + '</label><div class="fld">' + ic('text') + '<textarea id="ls-desc" data-ls="desc" rows="3" maxlength="5000">' + esc(f.desc) + '</textarea></div></div>' +
        '<div class="field"><label class="lab" for="ls-p">' + L('السعر بالدينار (٠ = مجاني)', 'Price in IQD (0 = free)') + '</label><div class="fld">' + ic('card') + '<input id="ls-p" data-ls="price" class="ltr" dir="ltr" inputmode="numeric" value="' + esc(f.price) + '" maxlength="9" placeholder="0"></div></div>' + errP() +
        '<div class="row"><button type="button" class="btn" data-act="ls-newc-x">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="gbtn" data-act="ls-newc"' + (busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('أنشئ المسودة', 'Create draft') + '</button></div></section>' : '';
      var list = cs.length ? '<div class="scards">' + cs.map(function (c) { var cv = COVERS[hash(c.id) % COVERS.length]; return '<article class="scard glass" data-key="lc-' + c.id + '"><a class="scover ' + cv + '" href="#scourse-' + c.id + '"><span class="pat" aria-hidden="true"></span><b>' + esc(c.title) + '</b>' + stPill(c.status) + '</a><div class="sbody"><div class="row wrap xs muted sc-meta"><span>' + ic('cap', 's') + esc(discName(c.discipline_id)) + '</span><span>' + ic(+c.price_iqd ? 'card' : 'gift', 's') + money(c.price_iqd) + '</span></div><div class="row sc-acts"><a class="btn sm" href="#scourse-' + c.id + '">' + ic(c.status === 'draft' ? 'edit' : 'eye', 's') + (c.status === 'draft' ? L('تعديل', 'Edit') : L('عرض', 'View')) + '</a></div></div></article>'; }).join('') + '</div>'
        : acs.length ? '<div class="empty glass card"><span class="ti">' + ic('layers', 'xl') + '</span><h3>' + L('لا كورسات بعد', 'No courses yet') + '</h3><p class="muted small">' + L('أنشئ مسودة، أضف الوحدات والدروس، ثم أرسلها لمراجعة الإدارة. النشر يتم بعد قبول المراجعة.', 'Create a draft, add units and lessons, then send it for review. Publishing happens after approval.') + '</p></div>' : '';
      return subnav('studio') + licStrip() + acad +
        (acs.length ? '<section class="stack" data-key="lcl"><div class="sec-h"><h2>' + L('كورساتي', 'My courses') + '</h2>' + (open.newc ? '' : '<button type="button" class="gbtn sm" data-act="ls-newc-o">' + ic('plus', 's') + L('كورس جديد', 'New course') + '</button>') + '</div>' + newc + list + '</section>' : '') +
        '<p class="xs muted">' + ic('info', 's') + ' ' + L('مسار النشر على الخادم: مسودة ← مراجعة الإدارة ← منشور. رفع الفيديو والملفات يُفعَّل لاحقاً مع خدمة البث الآمن.', 'Server publishing path: draft → team review → published. Video and file upload turn on later with secure streaming.') + '</p>';
    }
    function editor(id) {
      var c = LS.course[id];
      if (!c) { LS.loadCourse(id).then(function () { H.render(); }); return PH_SKEL(3, L('جارٍ التحميل…', 'Loading…')); }
      if (c.error) return '<div class="empty glass card"><span class="ti">' + ic('warn', 'xl') + '</span><h3>' + esc(LS.error({ data: c }, S.lang)) + '</h3><a class="gbtn" href="#studio">' + L('العودة للاستوديو', 'Back to studio') + '</a></div>';
      var co = c.course, rv = c.review || {}, ed = !!rv.editable, cv = COVERS[hash(co.id) % COVERS.length];
      if (f.cid !== co.id) { f.cid = co.id; f.title = co.title; f.desc = co.description; f.price = String(co.price_iqd || ''); f.disc = co.discipline_id; f.lsec = c.sections[0] ? c.sections[0].id : null; f.rights = false; err = ''; }
      var head = '<section class="sed-head ' + cv + '" data-key="lsh"><span class="pat" aria-hidden="true"></span><div class="grow"><span class="xs">' + L('الاستوديو · كورس على الخادم', 'Studio · Server course') + '</span><h1>' + esc(co.title) + '</h1><div class="row wrap">' + stPill(co.status) + '<span class="xs">' + n(rv.lesson_count || 0) + ' ' + L('درس', 'lessons') + '</span></div></div></section>';
      var banner = co.status === 'review' ? '<div class="alert k-indigo"><span class="ic">' + ic('clock') + '</span><div class="small">' + L('الكورس عند الإدارة للمراجعة. لا يمكن تعديله حتى يصدر القرار.', 'The course is with the team for review. It can’t be edited until they decide.') + (rv.reference ? ' · <bdi dir="ltr">' + esc(String(rv.reference).slice(0, 8)) + '</bdi>' : '') + '</div></div>' :
        co.status === 'published' ? '<div class="alert k-green"><span class="ic">' + ic('globe') + '</span><div class="small">' + L('الكورس منشور ويظهر للطلاب.', 'The course is live for students.') + '</div></div>' :
        co.status === 'rejected' ? '<div class="alert k-rose"><span class="ic">' + ic('xc') + '</span><div class="small">' + L('لم تقبل الإدارة هذا الكورس. راسل الدعم لمعرفة التفاصيل.', 'The team didn’t accept this course. Contact support for details.') + '</div></div>' : '';
      var details = ed ? '<section class="card glass lg stack" data-key="lsd"><h2>' + L('المعلومات', 'Details') + '</h2><div class="field"><label class="lab" for="ls-et">' + L('العنوان', 'Title') + '</label><div class="fld">' + ic('book') + '<input id="ls-et" data-ls="title" value="' + esc(f.title) + '" maxlength="200"></div></div>' + discDd('ls-ed', f.disc) +
        '<div class="field"><label class="lab" for="ls-edesc">' + L('الوصف', 'Description') + '</label><div class="fld">' + ic('text') + '<textarea id="ls-edesc" data-ls="desc" rows="4" maxlength="5000">' + esc(f.desc) + '</textarea></div></div>' +
        '<div class="field"><label class="lab" for="ls-ep">' + L('السعر بالدينار (٠ = مجاني)', 'Price in IQD (0 = free)') + '</label><div class="fld">' + ic('card') + '<input id="ls-ep" data-ls="price" class="ltr" dir="ltr" inputmode="numeric" value="' + esc(f.price) + '" maxlength="9"></div></div>' +
        '<button type="button" class="gbtn" data-act="ls-save"' + (busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ المعلومات', 'Save details') + '</button></section>'
        : '<section class="card glass stack" data-key="lsd"><h2>' + L('المعلومات', 'Details') + '</h2><p class="small">' + esc(co.description || '—') + '</p><div class="row wrap xs muted"><span>' + esc(discName(co.discipline_id)) + '</span><span>' + money(co.price_iqd) + '</span></div></section>';
      var secs = c.sections.map(function (s, i) {
        var ls = c.lessons.filter(function (l) { return l.section_id === s.id; });
        return '<div class="unit glass" data-key="ls-' + s.id + '"><div class="unit-h"><span class="unum num">' + n(i + 1) + '</span><b class="grow">' + esc(s.title) + '</b><span class="xs muted">' + n(ls.length) + ' ' + L('درس', 'lessons') + '</span></div><div class="lrows">' +
          (ls.length ? ls.map(function (l) { var k = KINDS.find(function (x) { return x[0] === l.kind; }) || KINDS[0], lo = AU && AU.state.open === l.id; return (AU ? '<button type="button" class="lrow la-row" data-act="la-open" data-v="' + l.id + '" aria-expanded="' + lo + '">' : '<div class="lrow">') + '<span class="ic k-indigo">' + ic(k[1], 's') + '</span><span class="grow lr-t"><b class="small">' + esc(l.title) + '</b><span class="xs muted">' + tx(k[2]) + (l.preview ? ' · ' + L('معاينة مجانية', 'Free preview') : '') + '</span></span>' + (AU ? AU.badges(co.id, l.id) + ic('chev', 'dd-chev s') + '</button>' + AU.panel(co.id, l) : '</div>'); }).join('') : '<p class="xs muted lr-empty">' + L('لا دروس بعد.', 'No lessons yet.') + '</p>') + '</div></div>';
      }).join('');
      var addS = ed ? '<div class="addl stack"><b class="small">' + L('أضف وحدة', 'Add a unit') + '</b><div class="fld">' + ic('layers') + '<input id="ls-sec" data-ls="sec" value="' + esc(f.sec) + '" maxlength="200" placeholder="' + L('عنوان الوحدة', 'Unit title') + '"><button type="button" class="btn sm" data-act="ls-sec">' + ic('plus', 's') + L('إضافة', 'Add') + '</button></div></div>' : '';
      var addL = ed && c.sections.length ? '<div class="addl stack"><b class="small">' + L('أضف درساً', 'Add a lesson') + '</b>' +
        (c.sections.length > 1 ? '<div class="chips fixed">' + c.sections.map(function (s) { return '<button type="button" class="chip" data-act="ls-lsec" data-v="' + s.id + '" aria-pressed="' + (f.lsec === s.id) + '">' + esc(s.title) + '</button>'; }).join('') + '</div>' : '') +
        H.seg('ls-lk', f.lk, KINDS.map(function (k) { return [k[0], ic(k[1], 's') + tx(k[2])]; })) +
        '<div class="fld">' + ic('book') + '<input id="ls-les" data-ls="les" value="' + esc(f.les) + '" maxlength="200" placeholder="' + L('عنوان الدرس', 'Lesson title') + '"></div>' +
        '<label class="chk np"><input type="checkbox" data-lsp="1"' + (f.lp ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('معاينة مجانية قبل الاشتراك', 'Free preview before subscribing') + '</span></label>' +
        '<button type="button" class="gbtn" data-act="ls-les">' + ic('plus', 's') + L('أضف الدرس', 'Add lesson') + '</button><p class="xs muted">' + L('للترتيب وإعادة التسمية والحذف: زر «تنظيم» أعلى القائمة. الفيديو والملفات من داخل كل درس.', 'To reorder, rename or delete: the “Organise” button above the list. Video and files are inside each lesson.') + '</p></div>' : '';
      var submit = ed ? '<section class="card glass lg stack" data-key="lsub"><h2>' + ic('send') + L('إرسال للمراجعة', 'Send for review') + '</h2><ul class="cklist"><li class="' + (rv.description_present ? 'ok' : 'need') + '"><span class="ic">' + ic(rv.description_present ? 'checkc' : 'warn', 's') + '</span><span class="grow">' + L('وصف الكورس', 'Course description') + '</span></li><li class="' + (rv.lesson_count ? 'ok' : 'need') + '"><span class="ic">' + ic(rv.lesson_count ? 'checkc' : 'warn', 's') + '</span><span class="grow">' + L('درس واحد على الأقل', 'At least one lesson') + '</span></li></ul>' +
        '<label class="chk"><input type="checkbox" data-lsr="1"' + (f.rights ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('أؤكد أن المحتوى من إعدادي أو أملك حق نشره، وسأقدّم ما يثبت ذلك قبل النشر عند الطلب.', 'I confirm the content is mine or I have the right to publish it, and I’ll provide evidence before publication if asked.') + '</span></label>' + errP() +
        '<button type="button" class="' + (rv.metadata_submission_ready && f.rights ? 'gbtn' : 'btn') + ' full lg" data-act="ls-submit"' + (rv.metadata_submission_ready && f.rights ? '' : ' aria-disabled="true"') + '>' + ic('send', 's') + L('أرسل للإدارة', 'Send to the team') + '</button></section>' : '';
      /* the course editor in tabs: content (units, lessons, videos) · the course page students see · details · lesson tools */
      var ET = [['content', 'layers', L('المحتوى', 'Content')], ['page', 'image', L('واجهة الكورس', 'Course page')], ['info', 'edit', L('المعلومات', 'Details')], ['tools', 'sliders', L('أدوات الطلاب', 'Student tools')]];
      if (!f.etab || !ET.some(function (x) { return x[0] === f.etab; })) f.etab = 'content';
      var etabs = '<nav class="tabs fixed ed-tabs" role="tablist" data-key="ledt">' + ET.map(function (x) { return '<button type="button" role="tab" data-act="ls-etab" data-v="' + x[0] + '" aria-selected="' + (f.etab === x[0]) + '">' + ic(x[1], 's') + x[2] + '</button>'; }).join('') + '</nav>';
      if (f.etab === 'page') return head + banner + etabs + '<div class="stack ed-pane" data-la-cid="' + esc(co.id) + '">' + (H.SOC && co.status !== 'archived' ? H.SOC.courseShowcase(co.id) : '<p class="small muted">' + L('غير متاح لهذا الكورس.', 'Not available for this course.') + '</p>') + '</div>';
      if (f.etab === 'info') return head + banner + etabs + '<div class="cols wide-side fixed ed-pane" data-la-cid="' + esc(co.id) + '"><div class="stack">' + details + '</div><aside class="stack sticky">' + submit + '</aside></div>';
      if (f.etab === 'tools') return head + banner + etabs + '<div class="stack ed-pane" data-la-cid="' + esc(co.id) + '">' + (AU ? AU.tools(co.id) : '') + '</div>';
      return head + banner + etabs + '<div class="cols wide-side fixed ed-pane" data-la-cid="' + esc(co.id) + '"><div class="stack">' + '<section class="card glass lg stack" data-key="lsc"><div class="sec-h"><h2>' + L('الوحدات والدروس', 'Units & lessons') + '</h2>' + (OG && !OG.active(co.id) && c.sections.length ? OG.block(c) : '') + '</div>' + (OG && OG.active(co.id) ? OG.block(c) : (secs || '<p class="small muted">' + L('ابدأ بإضافة وحدة.', 'Start by adding a unit.') + '</p>') + addS + addL) + '</section></div><aside class="stack sticky">' + (ed ? submit : '<section class="card glass stack" data-key="lshint"><h2>' + ic('info') + L('نصائح', 'Tips') + '</h2><p class="small muted">' + L('افتح أي درس لإضافة الفيديو والملفات والأسئلة والفصول. واجهة الكورس (الغلاف، القناة، ما سيتعلمه الطالب) في تبويب «واجهة الكورس» وتُحفظ مرة واحدة.', 'Open any lesson to add its video, files, questions and chapters. The course page (cover, channel, outcomes) lives in the “Course page” tab and is saved once.') + '</p></section>') + '</aside></div>';
    }
    /* student-code duration: a specific number of days, annual, or unlimited (server policy permitting) */
    function durField(lim) {
      var md = f.code.mode || 'year', max = lim.max_duration_days || 3650, lifeOk = !!lim.course_lifetime;
      var opts = [['custom', 'clock', L('مدة محددة', 'Set duration')], ['year', 'cal', L('سنوي', 'Annual')], ['life', 'unlock', L('بلا حدود', 'Unlimited')]];
      return '<div class="field" data-key="lcdur"><span class="lab">' + L('مدة اشتراك الطالب بعد التفعيل', 'Student access after activation') + '</span><div class="seg3 fixed" role="radiogroup">' + opts.map(function (o) {
        var off = o[0] === 'life' && !lifeOk;
        return '<button type="button" class="chip' + (off ? ' off' : '') + '" role="radio" data-act="ls-cmode" data-v="' + o[0] + '" aria-checked="' + (md === o[0]) + '"' + (off ? ' aria-disabled="true"' : '') + '>' + ic(o[1], 's') + o[2] + '</button>';
      }).join('') + '</div>' +
        (md === 'custom' ? '<div class="fld dur-in">' + ic('clock') + '<input id="ls-cdays" data-lc="cdays" class="ltr num" dir="ltr" inputmode="numeric" value="' + esc(f.code.cdays) + '" maxlength="4" placeholder="30"><span class="xs muted" dir="' + (S.lang === 'en' ? 'ltr' : 'rtl') + '">' + L('يوماً، من ١ إلى ', 'days, 1 to ') + n(max) + '</span></div>' : '') +
        '<p class="xs muted">' + (md === 'year' ? L('٣٦٥ يوماً تبدأ من لحظة تفعيل الطالب للكود.', '365 days starting when the student redeems the code.') : md === 'life' ? L('وصول دائم للكورس ما دام منشوراً.', 'Permanent access while the course stays published.') : L('اكتب عدد الأيام: شهر = ٣٠، فصل = ١٢٠.', 'Enter days: a month = 30, a term = 120.')) + '</p>' +
        (!lifeOk ? '<p class="xs muted">' + ic('lock', 's') + L('خيار «بلا حدود» يتطلب تفعيله من المالك في سياسة الأكواد.', '“Unlimited” must be enabled by the owner in the code policy.') + '</p>' : '') + '</div>';
    }
    function durDays(lim) {
      var md = f.code.mode || 'year';
      if (md === 'life') return lim.course_lifetime ? null : false;
      if (md === 'year') return 365;
      var d = +digits(f.code.cdays), max = lim.max_duration_days || 3650;
      return d >= 1 && d <= max ? d : false;
    }
    function codesPage() {
      var cs = (ov().courses || []).filter(function (c) { return c.status === 'published'; }), st = LS.codes || {}, lim = st.limits || {};
      if (!codes.list) { codes.list = 'loading'; LS.listCodes(codes.tab).then(function (r) { codes.list = r.ok ? r.data.items : []; codes.counts = r.ok ? r.data.counts : null; codes.err = r.ok ? '' : LS.error(r, S.lang); H.render(); }); }
      if (!f.code.course && cs[0]) f.code.course = cs[0].id;
      var form = cs.length ? '<section class="card glass lg stack" data-key="lcf"><h2>' + ic('key') + L('إصدار كود لطالب', 'Issue a code to a student') + '</h2><p class="small muted">' + L('الكود يعمل لحساب الطالب المحدد فقط. اطلب من الطالب «معرّف حسابه» من صفحة الكورس.', 'The code works only for that student’s account. Ask the student for the account ID shown on the course page.') + '</p>' +
        dd({ id: 'ls-cc', icon: 'layers', label: L('الكورس', 'Course'), value: esc((cs.find(function (c) { return c.id === f.code.course; }) || {}).title || ''), panel: function () { return '<div class="dd-list">' + cs.map(function (c) { return '<button type="button" class="opt" data-act="pick" data-dd="ls-cc" data-v="' + c.id + '" aria-selected="' + (f.code.course === c.id) + '"><span class="grow"><b>' + esc(c.title) + '</b></span></button>'; }).join('') + '</div>'; } }) +
        '<div class="field"><label class="lab" for="ls-rid">' + L('معرّف حساب الطالب', 'Student account ID') + '</label><div class="fld">' + ic('user') + '<input id="ls-rid" data-lc="rid" class="ltr" dir="ltr" value="' + esc(f.code.rid) + '" maxlength="128" spellcheck="false" autocapitalize="off" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"></div></div>' +
        durField(lim) +
        '<div class="field"><label class="lab" for="ls-why">' + L('ملاحظة للسجل', 'Note for the record') + '</label><div class="fld">' + ic('text') + '<input id="ls-why" data-lc="reason" value="' + esc(f.code.reason) + '" maxlength="500" placeholder="' + L('مثال: دفع عبر زين كاش — وصل ١٢٣', 'e.g. Paid via Zain Cash — receipt 123') + '"></div></div>' + errP() +
        '<button type="button" class="gbtn" data-act="ls-issue"' + (busy ? ' disabled' : '') + '>' + ic('key', 's') + L('أصدر الكود', 'Issue the code') + '</button>' +
        (LS.issued ? '<div class="ticket stack reveal" data-key="liss"><span class="xs muted">' + L('انسخه الآن — لن يظهر مرة أخرى', 'Copy it now — it won’t be shown again') + '</span><div class="code sm brk">' + esc(LS.issued.code) + '</div><div class="cut"></div><div class="row wrap"><button type="button" class="btn sm" data-act="cd-copy2" data-v="' + esc(LS.issued.code) + '">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button><span class="xs muted">' + L('صالح للتفعيل حتى ', 'Redeem before ') + date(LS.issued.expires_at * 1000) + '</span></div></div>' : '') +
        (lim.unused != null ? '<p class="xs muted">' + L('الحدود: ', 'Limits: ') + n(lim.unused) + ' ' + L('كود غير مستخدم', 'unused codes') + ' · ' + n(lim.daily) + ' ' + L('يومياً', 'per day') + ' · ' + L('صلاحية التفعيل ', 'redeem within ') + n(lim.validity_days) + ' ' + L('يوماً', 'days') + '</p>' : '') + '</section>'
        : '<div class="empty glass card"><span class="ti">' + ic('key', 'xl') + '</span><h3>' + L('لا كورسات منشورة بعد', 'No published courses yet') + '</h3><p class="muted small">' + L('تُصدر الأكواد لكورساتك المنشورة فقط، بعد قبول مراجعتها.', 'Codes are issued only for your published courses, after review.') + '</p></div>';
      var SL = { unused: ['k-sky', L('جاهز', 'Unused')], redeemed: ['k-green', L('مفعّل', 'Redeemed')], expired: ['k-slate', L('منتهي', 'Expired')], revoked: ['k-rose', L('ملغى', 'Cancelled')] };
      var list = codes.list === 'loading' ? '<p class="small muted">' + L('جارٍ التحميل…', 'Loading…') + '</p>' : codes.err ? '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small">' + esc(codes.err) + '</div></div>' : (codes.list || []).length ? '<div class="list card glass">' + codes.list.map(function (x) { var s2 = SL[x.status] || SL.unused; return '<div class="li cdrow"><span class="t"><b class="small">' + esc(x.course_title || '—') + '</b><span><bdi dir="ltr">' + esc(String(x.recipient_id).slice(0, 8)) + '…</bdi> · ' + date(x.created_at * 1000) + '</span></span>' + pill(s2[0], 'key', s2[1]) + (x.status === 'unused' ? '<button type="button" class="ibtn sm" data-act="ls-ccancel" data-v="' + x.id + '" aria-label="' + L('إلغاء الكود', 'Cancel code') + '">' + ic('xc', 's') + '</button>' : '') + '</div>'; }).join('') + '</div>' : '<p class="small muted">' + L('لا أكواد بعد.', 'No codes yet.') + '</p>';
      var tabs = [['', L('الكل', 'All')], ['unused', L('غير مستخدمة', 'Unused')], ['redeemed', L('مفعّلة', 'Redeemed')], ['revoked', L('ملغاة', 'Cancelled')]];
      return subnav('codes') + licStrip() + form + '<section class="stack" data-key="lcl2"><div class="tabs fixed" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="ls-ctab" data-v="' + t[0] + '" aria-selected="' + (codes.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' + list + '</section>';
    }
    function click(a, v, b) {
      if (AU && /^la-/.test(a)) return AU.click(a, v, b);
      if (OG && OG.click(a, v)) return true;
      if (/^fd-/.test(a) && H.FEED && H.FEED.click(a, v, b)) return true;
      switch (a) {
        case 'ls-acad': if (f.academy.trim().length < 2) { err = L('اكتب اسماً للأكاديمية', 'Enter an academy name'); H.render(); return true; } run(LS.createAcademy(f.academy.trim()), function () { f.academy = ''; H.say('k-green', 'building', L('أُنشئت الأكاديمية.', 'Academy created.')); }); return true;
        case 'ls-newc-o': open.newc = true; err = ''; f.title = ''; f.desc = ''; f.price = ''; f.disc = null; H.haptic(); H.render('#ls-t'); return true;
        case 'ls-newc-x': open.newc = false; err = ''; H.render(); return true;
        case 'ls-newc':
          var acs = ov().academies; var aid = f.aId || (acs[0] && acs[0].id);
          if (f.title.trim().length < 2 || !f.disc) { err = L('اكتب العنوان واختر التخصص', 'Enter a title and choose a field'); H.haptic('err'); H.render(); return true; }
          run(LS.createCourse({ academy_id: aid, discipline_id: f.disc, title: f.title.trim(), description: f.desc.trim(), price_iqd: +digits(f.price) || 0 }), function (r) { open.newc = false; location.hash = '#scourse-' + r.data.id; }); return true;
        case 'ls-save': run(LS.updateCourse({ course_id: f.cid, discipline_id: f.disc, title: f.title.trim(), description: f.desc.trim(), price_iqd: +digits(f.price) || 0 }), function () { H.say('k-green', 'checkc', L('حُفظت المعلومات.', 'Details saved.')); }); return true;
        case 'ls-sec': if (!f.sec.trim()) { H.haptic('err'); return true; } run(LS.addSection(f.cid, f.sec.trim()), function (r) { f.sec = ''; f.lsec = r.data.id; }, '#ls-sec'); return true;
        case 'ls-etab': f.etab = v; H.haptic(); H.render(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { /* */ } return true;
        case 'ls-lsec': f.lsec = v; H.render(); return true;
        case 'ls-lk': f.lk = v; H.render(); return true;
        case 'ls-les': if (!f.les.trim() || !f.lsec) { H.haptic('err'); return true; } run(LS.addLesson(f.cid, { section_id: f.lsec, title: f.les.trim(), kind: f.lk, preview: !!f.lp }), function () { f.les = ''; f.lp = false; }, '#ls-les'); return true;
        case 'ls-submit': if (!f.rights) { err = L('أكّد حقوق المحتوى أولاً.', 'Confirm the content rights first.'); H.haptic('err'); H.render(); return true; } run(LS.submitCourse(f.cid), function () { H.say('k-green', 'send', L('أُرسل الكورس لمراجعة الإدارة.', 'Sent to the team for review.')); }); return true;
        case 'ls-cmode': if (v === 'life' && !((LS.codes || {}).limits || {}).course_lifetime) { H.haptic('err'); H.say('k-gold', 'lock', L('«بلا حدود» غير مفعّل في سياسة الأكواد حالياً.', '“Unlimited” isn’t enabled in the code policy yet.')); return true; } f.code.mode = v; H.haptic(); H.render(v === 'custom' ? '#ls-cdays' : null); return true;
        case 'ls-issue':
          if (!/^[A-Za-z0-9_-]{1,128}$/.test(f.code.rid.trim())) { err = L('الصق معرّف حساب الطالب كما هو.', 'Paste the student’s account ID exactly.'); H.haptic('err'); H.render(); return true; }
          if (f.code.reason.trim().length < 3) { err = L('اكتب ملاحظة قصيرة للسجل (٣ أحرف على الأقل).', 'Add a short note for the record (3+ characters).'); H.haptic('err'); H.render(); return true; }
          var dur = durDays((LS.codes || {}).limits || {});
          if (dur === false) { err = f.code.mode === 'custom' ? L('اكتب مدة صحيحة بالأيام.', 'Enter a valid number of days.') : L('هذا الخيار غير متاح حالياً.', 'This option isn’t available right now.'); H.haptic('err'); H.render(); return true; }
          run(LS.issueCode({ recipient_id: f.code.rid.trim(), course_id: f.code.course, duration_days: dur, reason: f.code.reason.trim() }), function (r) { LS.issued = r.data; f.code.rid = ''; f.code.reason = ''; codes.list = null; }); return true;
        case 'cd-copy2': try { navigator.clipboard.writeText(v); } catch (e) { /* */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخ الكود.', 'Code copied.')); return true;
        case 'ls-ctab': codes.tab = v; codes.list = null; H.render(); return true;
        case 'ls-ccancel': run(LS.cancelCode(v, L('ألغاه الأستاذ من الاستوديو', 'Cancelled by the instructor in the studio')), function () { codes.list = null; H.say('k-slate', 'xc', L('أُلغي الكود.', 'Code cancelled.')); }); return true;
        case 'pick':
          var id = b.dataset.dd;
          if (id === 'ls-d' || id === 'ls-ed') f.disc = v; else if (id === 'ls-a') f.aId = v; else if (id === 'ls-cc') f.code.course = v; else return false;
          S.open = null; H.render(); return true;
      }
      return false;
    }
    function input(t) {
      if (AU && AU.input(t)) return true;
      if (OG && OG.input(t)) return true;
      if (H.FEED && H.FEED.input(t)) return true;
      if (t.dataset.ls) { var k = t.dataset.ls; if (k === 'price') { var d = digits(t.value).slice(0, 9); if (d !== t.value) t.value = d; } f[k] = t.value; return true; }
      if (t.dataset.lc) { if (t.dataset.lc === 'cdays') { var dd = digits(t.value).slice(0, 4); if (dd !== t.value) t.value = dd; f.code.cdays = dd; return true; } f.code[t.dataset.lc] = t.value; return true; }
      return false;
    }
    function change(t) {
      if (AU && AU.change(t)) return true;
      if (t.dataset.lsp) { f.lp = t.checked; return true; }
      if (t.dataset.lsr) { f.rights = t.checked; H.render(); return true; }
      return false;
    }
    function profilePage() { return subnav('channel') + (H.SOC ? H.SOC.profileEditor() : ''); }
    return { studio: studioPage, editor: editor, codes: codesPage, profile: profilePage, click: click, input: input, change: change };
  };
})();
