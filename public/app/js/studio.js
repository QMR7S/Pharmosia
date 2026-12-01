/* Pharmosia — instructor studio, Stage 3.2a: courses, units & lessons, publishing.
   Courses live in ph.studio (preview, this device). Published courses of an active instructor are
   injected into the platform catalogue (PH_INBOX.injectStudio) so students see them exactly as listed.
   Subscribers, student codes, contact channel and analytics follow in 3.2b. */
(function () {
  'use strict';
  window.PH_STUDIO = function (H, X) {
    var S = H.S, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, dd = H.dd, pill = H.pill, IB = window.PH_INBOX;
    var COVERS = ['cv-mint', 'cv-indigo', 'cv-sky', 'cv-gold', 'cv-rose', 'cv-green', 'cv-slate'];
    var LEVELS = [['مبتدئ', 'Beginner'], ['متوسط', 'Intermediate'], ['متقدم', 'Advanced'], ['مراجعة', 'Review']];
    var ACCESS = [90, 180, 240, 365];
    var KINDS = [['video', 'video', ['فيديو', 'Video'], ['المدة بالدقائق', 'Length in minutes']], ['file', 'file', ['ملف', 'File'], ['عدد الصفحات', 'Number of pages']], ['quiz', 'quiz', ['اختبار', 'Quiz'], ['عدد الأسئلة', 'Number of questions']], ['text', 'text', ['ملاحظة مكتوبة', 'Written note'], ['دقائق القراءة', 'Reading minutes']]];
    var YT_RX = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{6,}/i;

    var ST = IB.studio(), tab = 'info', addU = null, nl = null, confirmDel = false, err = {};
    function save() { IB.saveStudio(ST); }
    function byId(id) { return ST.courses.find(function (c) { return c.id === id; }); }
    function kindOf(k) { return KINDS.find(function (x) { return x[0] === k; }) || KINDS[0]; }
    function discOf(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
    function lessons(c) { return c.units.reduce(function (a, u) { return a + u.l.length; }, 0); }
    function previews(c) { return c.units.reduce(function (a, u) { return a + u.l.filter(function (x) { return x.p; }).length; }, 0); }
    function digits(s) { return String(s || '').replace(/\D/g, ''); }
    function priceT(c) { return c.price === 'free' ? L('مجاني', 'Free') : digits(c.amount) ? n(+digits(c.amount)) + ' ' + L('د.ع', 'IQD') : L('مدفوع', 'Paid'); }
    function errP(k) { return err[k] ? '<p class="err" role="alert">' + ic('warn') + esc(err[k]) + '</p>' : ''; }
    function lab(id, t, opt) { return '<label class="lab" for="' + id + '">' + t + (opt ? ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>' : '') + '</label>'; }
    function stPill(c) { return c.status === 'published' ? pill('k-green', 'globe', L('منشور', 'Published')) : pill('k-slate', 'edit', L('مسودة', 'Draft')); }
    function lessonMeta(x) { var v = +x.d || 0; return { video: L(n(v) + ' د', v + ' min'), file: L(n(v) + ' ص', v + ' pages'), quiz: L(n(v) + ' سؤال', v + ' questions'), text: L(n(v) + ' د قراءة', v + ' min read') }[x.k]; }
    function checks(c) {
      var ch = X.channel();
      return [
        [c.title.trim().length >= 8, L('عنوان واضح (٨ أحرف على الأقل)', 'A clear title (8+ characters)'), 'info', 1],
        [!!c.disc && c.stage !== null, L('التخصص والمرحلة', 'Field and year'), 'info', 1],
        [c.desc.trim().length >= 40, L('وصف الكورس (٤٠ حرفاً على الأقل)', 'Course description (40+ characters)'), 'info', 1],
        [c.price === 'free' || +digits(c.amount) >= 1000, L('السعر', 'Price'), 'info', 1],
        [lessons(c) > 0, L('وحدة ودرس واحد على الأقل', 'At least one unit and one lesson'), 'content', 1],
        [previews(c) > 0, L('درس مجاني للمعاينة — يزيد الاشتراكات', 'A free preview lesson — boosts sign-ups'), 'content', 0],
        [c.price === 'free' || ch !== 'none', L('قناة تواصل للطلاب (تيليجرام أو واتساب)', 'A contact channel for students'), 'channel', c.price === 'free' ? 0 : 1]
      ];
    }
    function ready(c) { return checks(c).every(function (x) { return x[0] || !x[3]; }); }

    /* ---------- overview ---------- */
    function overview() {
      var pub = ST.courses.filter(function (c) { return c.status === 'published'; }), all = ST.courses.slice().sort(function (a, b) { return b.updated - a.updated; });
      var k = [['globe', 'k-green', pub.length, L('منشورة', 'Published')], ['edit', 'k-slate', ST.courses.length - pub.length, L('مسودات', 'Drafts')], ['play', 'k-indigo', ST.courses.reduce(function (a, c) { return a + lessons(c); }, 0), L('دروس', 'Lessons')], ['eye', 'k-gold', ST.courses.reduce(function (a, c) { return a + previews(c); }, 0), L('دروس مجانية', 'Free previews')]];
      var left = X.daysLeft();
      return '<section class="lic-strip glass fixed" data-key="licstrip"><span class="ic k-mint">' + ic('key') + '</span><span class="grow"><b class="small d-block">' + L('ترخيص الاستوديو فعّال', 'Studio licence active') + '</b><span class="xs muted">' + L('ينتهي ', 'Expires ') + X.date(X.exp()) + '</span></span><span class="pill plain ' + (left <= 30 ? 'k-rose' : 'k-green') + '"><span class="num">' + n(left) + '</span> ' + L('يوماً', 'days') + '</span><a class="btn sm" href="#join">' + L('التفاصيل', 'Details') + '</a></section>' +
        '<section class="stats fixed ostats" data-key="skpi">' + k.map(function (s) { return '<div class="stat glass"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2]) + '</b><span class="xs muted">' + s[3] + '</span></div>'; }).join('') + '</section>' +
        '<section class="stack" data-key="scl"><div class="sec-h"><h2>' + L('كورساتي', 'My courses') + '</h2><button type="button" class="gbtn sm" data-act="st-new">' + ic('plus', 's') + L('كورس جديد', 'New course') + '</button></div>' +
        (all.length ? '<div class="scards">' + all.map(card).join('') + '</div>' :
          '<div class="empty glass card" data-key="sempty"><span class="ti">' + ic('layers', 'xl') + '</span><h3>' + L('ابدأ أول كورس لك', 'Create your first course') + '</h3><p class="muted small">' + L('أضف المعلومات، ثم الوحدات والدروس، ثم انشره ليظهر للطلاب فوراً.', 'Add the details, then units and lessons, then publish — students see it right away.') + '</p><button type="button" class="gbtn" data-act="st-new">' + ic('plus', 's') + L('كورس جديد', 'New course') + '</button></div>') + '</section>' +
        '<section class="stack" data-key="snext"><div class="sec-h"><h2>' + L('قريباً في الاستوديو', 'Coming to the studio') + '</h2><span class="pill k-gold plain">' + L('الجزء التالي ٣.٢ب', 'Next: 3.2b') + '</span></div><div class="tiles fixed dtools locked">' +
        [['users', 'k-sky', ['المشتركون والطلبات', 'Subscribers & requests']], ['key', 'k-gold', ['أكواد الطلاب', 'Student codes']], ['msg', 'k-indigo', ['قناة التواصل', 'Contact channel']], ['chart', 'k-violet', ['التحليلات', 'Analytics']]].map(function (t) { return '<div class="tile glass ' + t[1] + '"><span class="tile-ic">' + ic(t[0], 'l') + '</span><b>' + tx(t[2]) + '</b><span class="lockb">' + ic('clock', 's') + '</span></div>'; }).join('') + '</div></section>';
    }
    function card(c) {
      var d = discOf(c.disc);
      return '<article class="scard glass" data-key="sc-' + c.id + '"><a class="scover ' + c.cover + '" href="#scourse-' + c.id + '"><span class="pat" aria-hidden="true"></span><b>' + esc(c.title || L('كورس بدون عنوان', 'Untitled course')) + '</b>' + stPill(c) + '</a>' +
        '<div class="sbody"><div class="row wrap xs muted sc-meta"><span>' + ic(d ? d.icon : 'cap', 's') + (d ? tx(d.name) : '—') + '</span><span>' + ic('layers', 's') + n(c.units.length) + ' ' + L('وحدة', 'units') + ' · ' + n(lessons(c)) + ' ' + L('درس', 'lessons') + '</span><span>' + ic(c.price === 'free' ? 'gift' : 'card', 's') + priceT(c) + '</span></div>' +
        '<div class="row sc-acts"><a class="btn sm" href="#scourse-' + c.id + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</a>' + (c.status === 'published' ? '<button type="button" class="btn sm" data-act="pv-go" data-v="student" data-h="course-' + c.id + '">' + ic('eye', 's') + L('معاينة كطالب', 'Preview as student') + '</button>' : '<span class="xs muted">' + (ready(c) ? L('جاهز للنشر', 'Ready to publish') : L('أكمل الخطوات للنشر', 'Finish the steps to publish')) + '</span>') + '</div></div></article>';
    }

    /* ---------- editor ---------- */
    function editor(id) {
      var c = byId(id);
      if (!c) return '<div class="empty glass card"><span class="ti">' + ic('layers', 'xl') + '</span><h3>' + L('الكورس غير موجود', 'Course not found') + '</h3><a class="gbtn" href="#studio">' + L('العودة للاستوديو', 'Back to studio') + '</a></div>';
      var ck = checks(c), done = ck.filter(function (x) { return x[0]; }).length;
      var head = '<section class="sed-head ' + c.cover + '" data-key="sed-h"><span class="pat" aria-hidden="true"></span><div class="grow"><span class="xs">' + L('الاستوديو · تحرير كورس', 'Studio · Edit course') + '</span><h1>' + esc(c.title || L('كورس بدون عنوان', 'Untitled course')) + '</h1><div class="row wrap">' + stPill(c) + '<span class="xs">' + n(lessons(c)) + ' ' + L('درس', 'lessons') + ' · ' + L('الجاهزية', 'Ready') + ' ' + n(done) + '/' + n(ck.length) + '</span></div></div></section>';
      var tabs = '<div class="tabs fixed sed-tabs" role="tablist" data-key="sedt">' + [['info', 'review', L('المعلومات', 'Details')], ['content', 'layers', L('المحتوى', 'Content')], ['publish', 'globe', L('النشر', 'Publish')]].map(function (t) { return '<button type="button" role="tab" data-act="st-tab" data-v="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + ic(t[1], 's') + t[2] + '</button>'; }).join('') + '</div>';
      var body = tab === 'info' ? info(c) : tab === 'content' ? content(c) : publish(c);
      return head + tabs + '<section class="card glass lg stack sed-body slide-in" data-key="sedb-' + tab + '">' + body + '</section>';
    }
    function info(c) {
      var d = discOf(c.disc);
      var discDd = dd({ id: 'st-disc', icon: d ? d.icon : 'cap', k: d ? d.k : '', label: L('التخصص', 'Field'), value: d ? tx(d.name) : '', ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list">' + REF.disciplines.map(function (x) { var on = c.disc === x.id; return '<button type="button" class="opt" data-act="pick" data-dd="st-disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon, 's') + '</span><span class="grow"><b>' + tx(x.name) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
      var stageDd = dd({ id: 'st-stage', icon: 'cap', label: L('المرحلة', 'Year'), value: c.stage !== null ? tx(REF.stages[c.stage]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return H.opts('st-stage', REF.stages, c.stage === null ? null : String(c.stage)); } });
      return '<div class="field">' + lab('st-title', L('عنوان الكورس', 'Course title')) + '<div class="fld">' + ic('book') + '<input id="st-title" data-sf="title" value="' + esc(c.title) + '" maxlength="90" placeholder="' + L('مثال: علم الأدوية ١ — الشامل للمرحلة الثالثة', 'e.g. Pharmacology I — complete, 3rd year') + '"></div>' + errP('title') + '</div>' +
        '<div class="grid g2"><div>' + discDd + '</div><div>' + stageDd + '</div></div>' +
        '<div class="field"><span class="lab">' + L('نوع الكورس', 'Course type') + '</span><div class="chips fixed">' + X.MODES.map(function (m) { return '<button type="button" class="chip" data-act="st-mode" data-v="' + m[0] + '" aria-pressed="' + (c.mode === m[0]) + '">' + ic(m[2], 's') + tx(m[1]) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><span class="lab">' + L('المستوى', 'Level') + '</span><div class="chips fixed">' + LEVELS.map(function (m, i) { return '<button type="button" class="chip" data-act="st-level" data-v="' + i + '" aria-pressed="' + (c.level === i) + '">' + tx(m) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field">' + lab('st-desc', L('وصف الكورس', 'Description')) + '<div class="fld">' + ic('text') + '<textarea id="st-desc" data-sf="desc" rows="4" maxlength="700" placeholder="' + L('ماذا سيتعلم الطالب، ولمن هذا الكورس، وكيف يُدرَّس…', 'What students learn, who it’s for and how it’s taught…') + '">' + esc(c.desc) + '</textarea></div></div>' +
        '<div class="field"><span class="lab">' + L('ماذا سيتعلم الطالب', 'What students will learn') + ' <span class="optl">' + L('(حتى ٦)', '(up to 6)') + '</span></span><div class="fld">' + ic('checkc') + '<input id="st-out" maxlength="90" placeholder="' + L('اكتب نقطة واضغط إضافة', 'Type a point and press Add') + '"' + (c.outcomes.length >= 6 ? ' disabled' : '') + '><button type="button" class="btn sm" data-act="st-outadd">' + ic('plus', 's') + L('إضافة', 'Add') + '</button></div>' +
        (c.outcomes.length ? '<ul class="outl">' + c.outcomes.map(function (o, i) { return '<li>' + ic('checkc', 's') + '<span class="grow">' + esc(o) + '</span><button type="button" class="ibtn xs" data-act="st-outdel" data-v="' + i + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('x', 's') + '</button></li>'; }).join('') + '</ul>' : '') + '</div>' +
        '<div class="field"><span class="lab">' + L('السعر', 'Price') + '</span>' + H.seg('st-price', c.price, [['free', ic('gift', 's') + L('مجاني', 'Free')], ['paid', ic('card', 's') + L('مدفوع', 'Paid')]]) + '</div>' +
        (c.price === 'paid' ? '<div class="field reveal">' + lab('st-amount', L('السعر بالدينار العراقي', 'Price in IQD')) + '<div class="fld">' + ic('card') + '<input id="st-amount" data-sf="amount" class="ltr" dir="ltr" inputmode="numeric" value="' + esc(c.amount) + '" maxlength="7" placeholder="25000"><span class="pre">' + L('د.ع', 'IQD') + '</span></div></div>' : '') +
        '<div class="field"><span class="lab">' + L('مدة الوصول بعد التفعيل', 'Access after activation') + '</span><div class="chips fixed">' + ACCESS.map(function (a) { return '<button type="button" class="chip" data-act="st-access" data-v="' + a + '" aria-pressed="' + (c.access === a) + '">' + n(a) + ' ' + L('يوماً', 'days') + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><span class="lab">' + L('لون الغلاف', 'Cover colour') + '</span><div class="swatches fixed">' + COVERS.map(function (cv) { return '<button type="button" class="sw ' + cv + '" data-act="st-cover" data-v="' + cv + '" aria-pressed="' + (c.cover === cv) + '" aria-label="' + cv.slice(3) + '">' + (c.cover === cv ? ic('check', 's') : '') + '</button>'; }).join('') + '</div></div>' +
        '<div class="sendbar fixed"><span class="xs muted grow">' + ic('checkc', 's') + ' ' + L('يُحفظ تلقائياً', 'Saved automatically') + '</span><button type="button" class="gbtn" data-act="st-tab" data-v="content">' + L('التالي: المحتوى', 'Next: content') + ic('arrow', 'dir s') + '</button></div>';
    }
    function lessonRow(c, ui, li, x) {
      var k = kindOf(x.k), last = li === c.units[ui].l.length - 1;
      return '<div class="lrow" data-key="lr-' + x.id + '"><span class="ic k-' + ({ video: 'indigo', file: 'sky', quiz: 'gold', text: 'mint' })[x.k] + '">' + ic(k[1], 's') + '</span>' +
        '<span class="grow lr-t"><input class="lr-in" data-sl="' + ui + '|' + li + '" value="' + esc(x.t) + '" maxlength="90" aria-label="' + L('عنوان الدرس', 'Lesson title') + '"><span class="xs muted">' + tx(k[2]) + ' · ' + lessonMeta(x) + (x.src && x.src.kind === 'yt' ? ' · ' + L('يوتيوب', 'YouTube') : x.src && x.src.name ? ' · <bdi>' + esc(x.src.name) + '</bdi>' : '') + '</span></span>' +
        '<button type="button" class="ibtn sm' + (x.p ? ' on' : '') + '" data-act="st-lprev" data-v="' + ui + '|' + li + '" aria-pressed="' + !!x.p + '" title="' + L('معاينة مجانية', 'Free preview') + '" aria-label="' + L('معاينة مجانية', 'Free preview') + '">' + ic(x.p ? 'eye' : 'eyeoff', 's') + '</button>' +
        '<span class="lr-move"><button type="button" class="ibtn xs" data-act="st-lmove" data-v="' + ui + '|' + li + '|-1"' + (li === 0 ? ' disabled' : '') + ' aria-label="' + L('للأعلى', 'Up') + '">' + ic('chev', 'up s') + '</button><button type="button" class="ibtn xs" data-act="st-lmove" data-v="' + ui + '|' + li + '|1"' + (last ? ' disabled' : '') + ' aria-label="' + L('للأسفل', 'Down') + '">' + ic('chev', 's') + '</button></span>' +
        '<button type="button" class="ibtn sm" data-act="st-ldel" data-v="' + ui + '|' + li + '" aria-label="' + L('حذف الدرس', 'Delete lesson') + '">' + ic('trash', 's') + '</button></div>';
    }
    function addForm(ui) {
      var k = kindOf(nl.k);
      return '<div class="addl stack reveal" data-key="addl-' + ui + '">' + H.seg('st-nk', nl.k, KINDS.map(function (x) { return [x[0], ic(x[1], 's') + tx(x[2])]; })) +
        '<div class="field">' + lab('st-nt', L('عنوان الدرس', 'Lesson title')) + '<div class="fld">' + ic(k[1]) + '<input id="st-nt" data-nl="t" value="' + esc(nl.t) + '" maxlength="90"></div>' + errP('nt') + '</div>' +
        (nl.k === 'video' ? H.seg('st-ns', nl.sk, [['yt', ic('play', 's') + L('رابط يوتيوب', 'YouTube link')], ['up', ic('upload', 's') + L('رفع فيديو', 'Upload video')]]) +
          (nl.sk === 'yt' ? '<div class="field"><div class="fld">' + ic('link') + '<input id="st-ny" data-nl="yt" class="ltr" dir="ltr" type="url" value="' + esc(nl.yt) + '" placeholder="https://youtu.be/…" spellcheck="false" autocapitalize="none"></div></div>' : fileIn()) : nl.k === 'file' ? fileIn() : '') + errP('ns') +
        '<div class="grid g2"><div class="field">' + lab('st-nd', tx(k[3])) + '<div class="fld">' + ic('clock') + '<input id="st-nd" data-nl="d" class="ltr" dir="ltr" inputmode="numeric" maxlength="3" value="' + esc(nl.d) + '"></div></div>' +
        '<label class="chk np"><input type="checkbox" data-nlp="1"' + (nl.p ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small"><b>' + L('معاينة مجانية', 'Free preview') + '</b><br><span class="xs muted">' + L('يشاهده الطالب قبل الاشتراك', 'Students can watch before subscribing') + '</span></span></label></div>' +
        '<div class="row"><button type="button" class="btn" data-act="st-lcancel">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="gbtn" data-act="st-ladd" data-v="' + ui + '">' + ic('plus', 's') + L('أضف الدرس', 'Add lesson') + '</button></div></div>';
    }
    function fileIn() { return nl.file ? '<div class="fchip glass"><span class="ic k-mint">' + ic('file') + '</span><span class="t"><bdi>' + esc(nl.file.name) + '</bdi></span><button type="button" class="ibtn sm" data-act="st-nfdel" aria-label="' + L('حذف', 'Remove') + '">' + ic('trash', 's') + '</button></div>' : '<label class="drop glass sm">' + ic('upload') + '<b>' + L('اختر ملفاً', 'Choose a file') + '</b><input type="file" class="sr" data-nlf="1" accept="' + (nl.k === 'video' ? 'video/*' : 'application/pdf,image/*,.ppt,.pptx,.doc,.docx') + '"></label>'; }
    function content(c) {
      var units = c.units.map(function (u, ui) {
        return '<div class="unit glass" data-key="un-' + ui + '-' + c.units.length + '"><div class="unit-h"><span class="unum num">' + n(ui + 1) + '</span><input class="un-in" data-su="' + ui + '" value="' + esc(u.t) + '" maxlength="80" aria-label="' + L('عنوان الوحدة', 'Unit title') + '"><span class="xs muted nowrap">' + n(u.l.length) + ' ' + L('درس', 'lessons') + '</span>' +
          '<button type="button" class="ibtn xs" data-act="st-umove" data-v="' + ui + '|-1"' + (ui === 0 ? ' disabled' : '') + ' aria-label="' + L('للأعلى', 'Up') + '">' + ic('chev', 'up s') + '</button><button type="button" class="ibtn xs" data-act="st-umove" data-v="' + ui + '|1"' + (ui === c.units.length - 1 ? ' disabled' : '') + ' aria-label="' + L('للأسفل', 'Down') + '">' + ic('chev', 's') + '</button>' +
          '<button type="button" class="ibtn xs" data-act="st-udel" data-v="' + ui + '" aria-label="' + L('حذف الوحدة', 'Delete unit') + '">' + ic('trash', 's') + '</button></div>' +
          '<div class="lrows">' + (u.l.length ? u.l.map(function (x, li) { return lessonRow(c, ui, li, x); }).join('') : '<p class="xs muted lr-empty">' + L('لا دروس بعد في هذه الوحدة.', 'No lessons in this unit yet.') + '</p>') + '</div>' +
          (addU === ui ? addForm(ui) : '<button type="button" class="btn sm addbtn" data-act="st-lopen" data-v="' + ui + '">' + ic('plus', 's') + L('أضف درساً', 'Add a lesson') + '</button>') + '</div>';
      }).join('');
      return '<div class="row between"><div><h2>' + L('الوحدات والدروس', 'Units & lessons') + '</h2><p class="muted small">' + L('رتّب المحتوى كما سيظهر للطالب. اضغط ' , 'Order content as students will see it. Tap ') + ic('eye', 's') + L(' لجعل الدرس معاينة مجانية.', ' to make a lesson a free preview.') + '</p></div></div>' +
        (units || '<div class="empty card"><span class="ti">' + ic('layers', 'xl') + '</span><p class="muted small">' + L('ابدأ بإضافة وحدة، ثم أضف دروسها.', 'Start with a unit, then add its lessons.') + '</p></div>') +
        '<button type="button" class="btn full addunit" data-act="st-uadd">' + ic('plus', 's') + L('أضف وحدة', 'Add a unit') + '</button>' +
        '<p class="xs muted">' + L('في المعاينة تُحفظ أسماء الملفات فقط؛ رفع الفيديو والملفات الفعلي يعمل عند ربط الخادم.', 'In the preview only file names are kept; real uploads work once the server is connected.') + '</p>' +
        '<div class="sendbar fixed"><button type="button" class="btn" data-act="st-tab" data-v="info">' + ic('back', 'dir s') + L('المعلومات', 'Details') + '</button><span class="grow"></span><button type="button" class="gbtn" data-act="st-tab" data-v="publish">' + L('التالي: النشر', 'Next: publish') + ic('arrow', 'dir s') + '</button></div>';
    }
    function publish(c) {
      var ck = checks(c), ok = ready(c), pub = c.status === 'published';
      return '<div><h2>' + (pub ? L('الكورس منشور', 'The course is live') : L('جاهزية النشر', 'Ready to publish?')) + '</h2><p class="muted small">' + (pub ? L('يراه الطلاب الآن في صفحتك وفي الاستكشاف. أي تعديل يظهر لهم فوراً.', 'Students see it now on your page and in Explore. Edits show up immediately.') : L('أكمل العناصر المطلوبة، ثم انشر ليظهر الكورس للطلاب فوراً.', 'Complete the required items, then publish — students see it right away.')) + '</p></div>' +
        '<ul class="cklist">' + ck.map(function (x) { return '<li class="' + (x[0] ? 'ok' : x[3] ? 'need' : 'opt') + '"><span class="ic">' + ic(x[0] ? 'checkc' : x[3] ? 'warn' : 'info', 's') + '</span><span class="grow">' + x[1] + (x[3] || x[0] ? '' : ' <span class="optl">' + L('(مستحسن)', '(recommended)') + '</span>') + '</span>' + (x[0] ? '' : x[2] === 'channel' ? '<span class="xs muted">' + L('في ٣.٢ب', 'in 3.2b') + '</span>' : '<button type="button" class="linkbtn xs" data-act="st-tab" data-v="' + x[2] + '">' + L('أكمل', 'Fix') + '</button>') + '</li>'; }).join('') + '</ul>' +
        (pub ? '<div class="row wrap"><button type="button" class="gbtn" data-act="pv-go" data-v="student" data-h="course-' + c.id + '">' + ic('eye', 's') + L('شاهده كطالب', 'View as a student') + '</button><button type="button" class="btn" data-act="st-unpub">' + ic('eyeoff', 's') + L('إخفاء عن الطلاب', 'Unpublish') + '</button></div>' :
          '<button type="button" class="' + (ok ? 'gbtn' : 'btn') + ' full lg" data-act="st-pub"' + (ok ? '' : ' aria-disabled="true"') + '>' + ic('globe', 's') + L('انشر الكورس', 'Publish the course') + '</button>') +
        '<div class="danger-zone">' + (confirmDel ? '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small grow">' + L('سيُحذف الكورس ومحتواه نهائياً.', 'The course and its content will be deleted for good.') + '</div></div><div class="row"><button type="button" class="btn" data-act="st-delno">' + L('تراجع', 'Keep it') + '</button><span class="grow"></span><button type="button" class="btn danger" data-act="st-delyes">' + ic('trash', 's') + L('احذف نهائياً', 'Delete for good') + '</button></div>' : '<button type="button" class="linkbtn xs danger-t" data-act="st-del">' + ic('trash', 's') + L('حذف الكورس', 'Delete course') + '</button>') + '</div>';
    }

    /* ---------- actions ---------- */
    function cur() { return S.route.name === 'scourse' ? byId(S.route.id) : null; }
    function touch(c) { c.updated = Date.now(); save(); }
    function newCourse() {
      var f = X.f(), id = 'sc' + Date.now().toString(36);
      ST.courses.push({ id: id, title: '', disc: f.disc || null, stage: null, mode: f.mode || 'rec', level: 1, price: f.price || 'paid', amount: f.amount || '', access: 240, cover: COVERS[ST.courses.length % COVERS.length], desc: '', outcomes: [], units: [{ t: L('الوحدة الأولى', 'Unit 1'), l: [] }], status: 'draft', created: Date.now(), updated: Date.now() });
      save(); tab = 'info'; addU = null; confirmDel = false; H.haptic('ok'); location.hash = '#scourse-' + id;
    }
    function freshNl() { return { k: 'video', t: '', sk: 'yt', yt: '', file: null, d: '', p: false }; }
    function click(a, v, b) {
      var c = cur(), p;
      switch (a) {
        case 'st-new': newCourse(); return true;
        case 'st-tab': tab = v; addU = null; confirmDel = false; err = {}; H.haptic(); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true;
      }
      if (!c) return false;
      switch (a) {
        case 'st-mode': c.mode = v; break;
        case 'st-level': c.level = +v; break;
        case 'st-price': c.price = v; break;
        case 'st-access': c.access = +v; break;
        case 'st-cover': c.cover = v; break;
        case 'st-outadd': var o = document.getElementById('st-out'), ov = o && o.value.trim(); if (!ov || c.outcomes.length >= 6) { H.haptic('err'); return true; } c.outcomes.push(ov); touch(c); H.haptic('ok'); H.render('#st-out'); return true;
        case 'st-outdel': c.outcomes.splice(+v, 1); break;
        case 'st-uadd': c.units.push({ t: L('الوحدة ', 'Unit ') + n(c.units.length + 1), l: [] }); touch(c); H.haptic('ok'); H.render(); var ins = document.querySelectorAll('.un-in'); if (ins.length) { ins[ins.length - 1].focus(); ins[ins.length - 1].select(); } return true;
        case 'st-udel': if (c.units[+v].l.length && !b.dataset.sure) { b.dataset.sure = '1'; b.classList.add('arm'); H.haptic('err'); H.say('k-gold', 'warn', L('الوحدة فيها دروس — اضغط الحذف مرة أخرى للتأكيد.', 'This unit has lessons — tap delete again to confirm.')); return true; } c.units.splice(+v, 1); addU = null; break;
        case 'st-umove': p = v.split('|').map(Number); var j = p[0] + p[1]; if (j < 0 || j >= c.units.length) return true; var tmp = c.units[p[0]]; c.units[p[0]] = c.units[j]; c.units[j] = tmp; break;
        case 'st-lopen': addU = +v; nl = freshNl(); err = {}; H.haptic(); H.render('#st-nt'); return true;
        case 'st-lcancel': addU = null; err = {}; H.haptic(); H.render(); return true;
        case 'st-nk': nl.k = v; nl.file = null; break;
        case 'st-ns': nl.sk = v; break;
        case 'st-nfdel': nl.file = null; break;
        case 'st-ladd':
          err = {};
          if (nl.t.trim().length < 3) err.nt = L('اكتب عنواناً للدرس', 'Give the lesson a title');
          if (nl.k === 'video' && nl.sk === 'yt' && !YT_RX.test(nl.yt.trim())) err.ns = L('ألصق رابط يوتيوب صحيحاً', 'Paste a valid YouTube link');
          if (((nl.k === 'video' && nl.sk === 'up') || nl.k === 'file') && !nl.file) err.ns = L('اختر الملف', 'Choose the file');
          if (Object.keys(err).length) { H.haptic('err'); H.render(); return true; }
          c.units[+v].l.push({ id: 'l' + Date.now().toString(36), k: nl.k, t: nl.t.trim(), d: +digits(nl.d) || (nl.k === 'quiz' ? 10 : nl.k === 'file' ? 5 : 15), p: nl.p, src: nl.k === 'video' && nl.sk === 'yt' ? { kind: 'yt', url: nl.yt.trim() } : nl.file ? { kind: 'file', name: nl.file.name, size: nl.file.size } : null });
          touch(c); nl = freshNl(); H.haptic('ok'); H.say('k-green', 'checkc', L('أُضيف الدرس.', 'Lesson added.')); H.render('#st-nt'); return true;
        case 'st-lprev': p = v.split('|').map(Number); var x = c.units[p[0]].l[p[1]]; x.p = !x.p; break;
        case 'st-lmove': p = v.split('|').map(Number); var arr = c.units[p[0]].l, k2 = p[1] + p[2]; if (k2 < 0 || k2 >= arr.length) return true; var t2 = arr[p[1]]; arr[p[1]] = arr[k2]; arr[k2] = t2; break;
        case 'st-ldel': p = v.split('|').map(Number); c.units[p[0]].l.splice(p[1], 1); break;
        case 'st-pub': if (!ready(c)) { H.haptic('err'); H.say('k-gold', 'warn', L('أكمل العناصر المطلوبة أولاً.', 'Complete the required items first.')); return true; } c.status = 'published'; c.published = Date.now(); touch(c); H.haptic('ok'); H.say('k-green', 'globe', L('نُشر الكورس — يراه الطلاب الآن.', 'Published — students can see it now.')); H.render(); return true;
        case 'st-unpub': c.status = 'draft'; touch(c); H.haptic(); H.say('k-slate', 'eyeoff', L('أُخفي الكورس عن الطلاب.', 'The course is hidden from students.')); H.render(); return true;
        case 'st-del': confirmDel = true; H.haptic('err'); H.render(); return true;
        case 'st-delno': confirmDel = false; H.haptic(); H.render(); return true;
        case 'st-delyes': ST.courses = ST.courses.filter(function (x) { return x.id !== c.id; }); save(); confirmDel = false; H.haptic('ok'); H.say('k-slate', 'trash', L('حُذف الكورس.', 'Course deleted.')); location.hash = '#studio'; return true;
        case 'pick':
          var id = b.dataset.dd;
          if (id === 'st-disc') c.disc = v; else if (id === 'st-stage') c.stage = v === '' ? null : +v; else return false;
          S.open = null; break;
        default: return false;
      }
      touch(c); H.haptic(); H.render(); return true;
    }
    function input(t) {
      var c = cur(); if (!c) return false;
      if (t.dataset.sf) { var k = t.dataset.sf; if (k === 'amount') { var dg = digits(t.value).slice(0, 7); if (dg !== t.value) t.value = dg; } c[k] = t.value; if (k === 'title') { var h1 = document.querySelector('.sed-head h1'); if (h1) h1.textContent = t.value || L('كورس بدون عنوان', 'Untitled course'); } touch(c); return true; }
      if (t.dataset.su) { c.units[+t.dataset.su].t = t.value; touch(c); return true; }
      if (t.dataset.sl) { var p = t.dataset.sl.split('|').map(Number); c.units[p[0]].l[p[1]].t = t.value; touch(c); return true; }
      if (t.dataset.nl && nl) { nl[t.dataset.nl] = t.dataset.nl === 'd' ? (t.value = digits(t.value).slice(0, 3)) : t.value; return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.nlp && nl) { nl.p = t.checked; H.haptic(); return true; }
      if (t.dataset.nlf && nl) { var f = t.files && t.files[0]; if (!f) return true; if (f.size > (nl.k === 'video' ? 500 : 50) * 1048576) { H.haptic('err'); H.say('k-red', 'warn', L('الملف كبير جداً.', 'The file is too large.')); t.value = ''; return true; } nl.file = { name: f.name.slice(0, 70), size: f.size }; delete err.ns; H.haptic('ok'); H.render(); return true; }
      return false;
    }
    function keydown(e) {
      if (e.key !== 'Enter') return false;
      if (e.target.id === 'st-out') { e.preventDefault(); click('st-outadd'); return true; }
      if (e.target.id === 'st-nt' && addU !== null) { e.preventDefault(); click('st-ladd', String(addU)); return true; }
      return false;
    }
    function onRoute() { if (S.route.name !== 'scourse') { tab = 'info'; addU = null; confirmDel = false; } }

    return { overview: overview, editor: editor, click: click, input: input, change: change, keydown: keydown, onRoute: onRoute, title: function (id) { var c = byId(id); return c ? c.title : ''; } };
  };
})();
