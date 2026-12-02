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

    var ST = IB.studio(), tab = 'info', addU = null, nl = null, confirmDel = false, err = {}, qed = null, qd = null, qerr = {}, qprev = false, qtab = 'qs', chd = null, cherr = '';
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
    function stPill(c) { return c.blocked ? pill('k-rose', 'eyeoff', L('موقوف من الإدارة', 'Hidden by the team')) : c.status === 'published' ? pill('k-green', 'globe', L('منشور', 'Published')) : pill('k-slate', 'edit', L('مسودة', 'Draft')); }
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
      var pub = ST.courses.filter(function (c) { return c.status === 'published' && !c.blocked; }), all = ST.courses.slice().sort(function (a, b) { return b.updated - a.updated; });
      var k = [['globe', 'k-green', pub.length, L('منشورة', 'Published')], ['edit', 'k-slate', ST.courses.length - pub.length, L('مسودات', 'Drafts')], ['play', 'k-indigo', ST.courses.reduce(function (a, c) { return a + lessons(c); }, 0), L('دروس', 'Lessons')], ['eye', 'k-gold', ST.courses.reduce(function (a, c) { return a + previews(c); }, 0), L('دروس مجانية', 'Free previews')]];
      var left = X.daysLeft();
      return subnav('studio') + '<section class="lic-strip glass fixed" data-key="licstrip"><span class="ic k-mint">' + ic('key') + '</span><span class="grow"><b class="small d-block">' + L('ترخيص الاستوديو فعّال', 'Studio licence active') + '</b><span class="xs muted">' + L('ينتهي ', 'Expires ') + X.date(X.exp()) + '</span></span><span class="pill plain ' + (left <= 30 ? 'k-rose' : 'k-green') + '"><span class="num">' + n(left) + '</span> ' + L('يوماً', 'days') + '</span><a class="btn sm" href="#join">' + L('التفاصيل', 'Details') + '</a></section>' +
        '<section class="stats fixed ostats" data-key="skpi">' + k.map(function (s) { return '<div class="stat glass"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2]) + '</b><span class="xs muted">' + s[3] + '</span></div>'; }).join('') + '</section>' +
        '<section class="stack" data-key="scl"><div class="sec-h"><h2>' + L('كورساتي', 'My courses') + '</h2><button type="button" class="gbtn sm" data-act="st-new">' + ic('plus', 's') + L('كورس جديد', 'New course') + '</button></div>' +
        (all.length ? '<div class="scards">' + all.map(card).join('') + '</div>' :
          '<div class="empty glass card" data-key="sempty"><span class="ti">' + ic('layers', 'xl') + '</span><h3>' + L('ابدأ أول كورس لك', 'Create your first course') + '</h3><p class="muted small">' + L('أضف المعلومات، ثم الوحدات والدروس، ثم انشره ليظهر للطلاب فوراً.', 'Add the details, then units and lessons, then publish — students see it right away.') + '</p><button type="button" class="gbtn" data-act="st-new">' + ic('plus', 's') + L('كورس جديد', 'New course') + '</button></div>') + '</section>' +
        '<section class="stack" data-key="snext"><div class="sec-h"><h2>' + L('إدارة الاشتراكات', 'Manage subscriptions') + '</h2></div><div class="tiles fixed dtools">' +
        [['subs', 'users', 'k-sky', ['المشتركون والطلبات', 'Subscribers & requests'], IB.subs().filter(function (r) { return mine(r) && (r.status === 'sent' || r.status === 'paid'); }).length], ['codes', 'key', 'k-gold', ['أكواد الطلاب', 'Student codes'], 0], ['channel', 'msg', 'k-indigo', ['قناة التواصل', 'Contact channel'], 0], ['stats', 'chart', 'k-violet', ['التحليلات', 'Analytics'], 0]].map(function (t) { return '<a class="tile glass ' + t[2] + '" href="#' + t[0] + '"><span class="tile-ic">' + ic(t[1], 'l') + '</span><b>' + tx(t[3]) + '</b>' + (t[4] ? '<span class="lockb hot num">' + n(t[4]) + '</span>' : '') + '</a>'; }).join('') + '</div></section>';
    }
    function card(c) {
      var d = discOf(c.disc);
      return '<article class="scard glass" data-key="sc-' + c.id + '"><a class="scover ' + c.cover + '" href="#scourse-' + c.id + '"><span class="pat" aria-hidden="true"></span><b>' + esc(c.title || L('كورس بدون عنوان', 'Untitled course')) + '</b>' + stPill(c) + '</a>' +
        '<div class="sbody"><div class="row wrap xs muted sc-meta"><span>' + ic(d ? d.icon : 'cap', 's') + (d ? tx(d.name) : '—') + '</span><span>' + ic('layers', 's') + n(c.units.length) + ' ' + L('وحدة', 'units') + ' · ' + n(lessons(c)) + ' ' + L('درس', 'lessons') + '</span><span>' + ic(c.price === 'free' ? 'gift' : 'card', 's') + priceT(c) + '</span></div>' +
        '<div class="row sc-acts"><a class="btn sm" href="#scourse-' + c.id + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</a>' + (c.status === 'published' && !c.blocked ? '<button type="button" class="btn sm" data-act="pv-go" data-v="student" data-h="course-' + c.id + '">' + ic('eye', 's') + L('معاينة كطالب', 'Preview as student') + '</button>' : '<span class="xs muted">' + (c.blocked ? L('افتحه لقراءة سبب الإيقاف', 'Open it to read why') : ready(c) ? L('جاهز للنشر', 'Ready to publish') : L('أكمل الخطوات للنشر', 'Finish the steps to publish')) + '</span>') + '</div></div></article>';
    }

    /* ---------- editor ---------- */
    function editor(id) {
      var c = byId(id);
      if (!c) return '<div class="empty glass card"><span class="ti">' + ic('layers', 'xl') + '</span><h3>' + L('الكورس غير موجود', 'Course not found') + '</h3><a class="gbtn" href="#studio">' + L('العودة للاستوديو', 'Back to studio') + '</a></div>';
      if (qed && c.units[qed.ui] && c.units[qed.ui].l[qed.li]) return qEditor(c);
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
        coverUpload(c) + linksBlock(c) + toolsBlock(c) +
        '<div class="sendbar fixed"><span class="xs muted grow">' + ic('checkc', 's') + ' ' + L('يُحفظ تلقائياً', 'Saved automatically') + '</span><button type="button" class="gbtn" data-act="st-tab" data-v="content">' + L('التالي: المحتوى', 'Next: content') + ic('arrow', 'dir s') + '</button></div>';
    }
    /* lesson tools students see under each lesson — the instructor decides */
    var TOOL_ROWS = [['files', 'folder', L('ملفات المحاضرة', 'Lecture files'), L('عرض داخلي فقط، بدون تنزيل أو مشاركة', 'In-app view only, no download or sharing')], ['notes', 'edit', L('الملاحظات', 'Notes'), L('ملاحظات خاصة بالطالب مع وقت الفيديو', 'Private student notes with video time')], ['qa', 'msg', L('التعليقات والأسئلة', 'Comments & questions'), L('يسأل الطلاب ويعلّقون وتردّ عليهم', 'Students ask and comment; you reply')], ['quiz', 'quiz', L('أسئلة المحاضرة', 'Lecture questions'), L('أسئلة قصيرة بعد كل درس', 'Short questions after each lesson')], ['download', 'download', L('المشاهدة دون إنترنت', 'Offline viewing'), L('تنزيل مشفّر داخل التطبيق فقط', 'Encrypted download inside the app only')]];
    function toolsOf(c) { if (!c.tools) c.tools = { files: true, notes: true, qa: true, quiz: true, download: true, qtypes: ['mcq', 'multi', 'sa'] }; var mp = { tf: 'mcq', 'case': 'mcq', 'short': 'sa' }; c.tools.qtypes = (c.tools.qtypes || []).map(function (k) { return mp[k] || k; }).filter(function (k, i, a) { return ['mcq', 'multi', 'sa'].indexOf(k) >= 0 && a.indexOf(k) === i; }); if (!c.tools.qtypes.length) c.tools.qtypes = ['mcq', 'multi', 'sa']; return c.tools; }
    function toolsBlock(c) {
      var t = toolsOf(c), TY = window.PH_LECTURE ? PH_LECTURE.TYPES : [];
      return '<div class="field"><span class="lab">' + L('أدوات الدرس للطلاب', 'Lesson tools for students') + '</span><div class="card glass tools-set">' + TOOL_ROWS.map(function (r) { return '<label class="sw-row"><span class="ic k-mint">' + ic(r[1], 's') + '</span><span class="grow"><b>' + r[2] + '</b><span class="xs muted d-block">' + r[3] + '</span></span><span class="sw"><input type="checkbox" data-stool="' + r[0] + '"' + (t[r[0]] ? ' checked' : '') + '><span class="tr"></span></span></label>'; }).join('') +
        (t.quiz ? '<div class="qtypes reveal"><span class="xs muted">' + L('أنواع الأسئلة المسموحة', 'Allowed question types') + '</span><div class="chips fixed">' + TY.map(function (x) { var on = t.qtypes.indexOf(x[0]) >= 0; return '<button type="button" class="chip sm" data-act="st-qtype" data-v="' + x[0] + '" aria-pressed="' + on + '">' + ic(x[2], 's') + tx(x[1]) + '</button>'; }).join('') + '</div></div>' : '') + '</div></div>';
    }
    /* ---------- cover image (preset colours, or the instructor's own picture) ---------- */
    function coverUpload(c) {
      return '<div class="field"><span class="lab">' + L('صورة الغلاف', 'Cover image') + ' <span class="optl">' + L('(اختياري — بدلاً من اللون)', '(optional — instead of the colour)') + '</span></span>' +
        (c.img ? '<div class="cov-prev"><img src="' + esc(c.img) + '" alt=""><div class="cov-acts"><label class="btn sm">' + ic('image', 's') + L('تغيير', 'Change') + '<input type="file" accept="image/png,image/jpeg,image/webp" data-scover hidden></label><button type="button" class="btn sm" data-act="st-imgdel">' + ic('trash', 's') + L('إزالة', 'Remove') + '</button></div></div>'
          : '<label class="cov-drop">' + ic('image', 'l') + '<b>' + L('ارفع صورة غلاف', 'Upload a cover image') + '</b><span class="xs muted">' + L('JPG أو PNG · يُقصّ تلقائياً بنسبة 16:9 · حتى 8 MB', 'JPG or PNG · auto-cropped to 16:9 · up to 8 MB') + '</span><input type="file" accept="image/png,image/jpeg,image/webp" data-scover hidden></label>') + '</div>';
    }
    function readCover(f, done) {
      if (!f || !/^image\/(png|jpeg|webp)$/.test(f.type)) { H.haptic('err'); H.say('k-red', 'image', L('اختر صورة JPG أو PNG.', 'Choose a JPG or PNG image.')); return; }
      if (f.size > 8 * 1048576) { H.haptic('err'); H.say('k-red', 'image', L('الصورة أكبر من 8 MB.', 'The image is over 8 MB.')); return; }
      /* read as a data: URL (the page's security policy allows data: images, not blob:) */
      var fr = new FileReader(), img = new Image(), url = '';
      fr.onload = function () { img.src = fr.result; };
      fr.onerror = function () { H.say('k-red', 'image', L('تعذّر قراءة الصورة.', 'Couldn’t read the image.')); };
      img.onload = function () {
        var W = 1280, Hh = 720, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
        var r = Math.max(W / img.width, Hh / img.height), w = img.width * r, h = img.height * r, ctx = cv.getContext('2d');
        ctx.drawImage(img, (W - w) / 2, (Hh - h) / 2, w, h);
        done(cv.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = function () { H.say('k-red', 'image', L('تعذّر قراءة الصورة.', 'Couldn’t read the image.')); };
      fr.readAsDataURL(f);
    }
    /* ---------- channels & accounts shown on the course page ---------- */
    var LINKS = [['tg', 'tg', L('تيليجرام', 'Telegram'), '@channel'], ['wa', 'wa', L('واتساب', 'WhatsApp'), '+964 7xx xxx xxxx'], ['ig', 'ig', L('إنستغرام', 'Instagram'), '@account'], ['yt', 'yt', L('يوتيوب', 'YouTube'), '@channel']];
    function linksBlock(c) {
      var lk = c.links || {};
      return '<div class="field"><span class="lab">' + L('القنوات والحسابات', 'Channels & accounts') + ' <span class="optl">' + L('(تظهر في صفحة الكورس)', '(shown on the course page)') + '</span></span><div class="grid g2 links-g">' + LINKS.map(function (x) { return '<div class="fld">' + ic(x[1]) + '<input data-slink="' + x[0] + '" class="ltr" dir="ltr" value="' + esc(lk[x[0]] || '') + '" placeholder="' + x[3] + '" maxlength="80" spellcheck="false" autocapitalize="none" aria-label="' + x[2] + '"></div>'; }).join('') + '</div></div>';
    }

    /* ---------- lecture-question editor ---------- */
    var QT = [['mcq', 'quiz', L('اختيار من متعدد', 'Multiple choice'), 'MCQ', 'k-indigo', L('إجابة صحيحة واحدة', 'One correct answer')], ['multi', 'cards', L('إجابات متعددة', 'Multiple answers'), 'MA', 'k-gold', L('أكثر من إجابة صحيحة', 'More than one correct answer')], ['sa', 'edit', L('إجابة قصيرة', 'Short answer'), 'S.A', 'k-mint', L('يكتب الطالب ويقارن بإجابتك النموذجية', 'Students write, then compare with your model answer')]];
    function qtOf(k) { return QT.find(function (x) { return x[0] === k; }) || QT[0]; }
    function blankQ(k) { return { k: k || 'mcq', q: '', desc: '', o: ['', '', '', ''], a: [], why: '', model: '' }; }
    function qLesson(c) { return c.units[qed.ui].l[qed.li]; }
    function qEditor(c) {
      var l = qLesson(c), qs = l.qs || [], ty = qtOf(qd.k), editing = qd.idx !== undefined;
      var lecNo = 0; c.units.forEach(function (u, i) { u.l.forEach(function (x, j) { if (i < qed.ui || (i === qed.ui && j <= qed.li)) lecNo++; }); });
      var head = '<section class="qe-head glass" data-key="qe-h"><button type="button" class="ibtn" data-act="st-qback" aria-label="' + L('رجوع إلى المحتوى', 'Back to content') + '">' + ic(H.S.lang === 'ar' ? 'arrow' : 'back', 'dir') + '</button><div class="grow"><span class="xs muted">' + L('أسئلة المحاضرة ' + n(lecNo), 'Lecture ' + lecNo + ' questions') + ' · ' + esc(c.units[qed.ui].t) + '</span><h1>' + esc(l.t) + '</h1></div><span class="pill k-indigo plain">' + ic('quiz', 's') + n(qs.length) + ' ' + L('سؤال', 'questions') + '</span></section>';
      var tabsQ = '<div class="lt-tabs qe-tabs fixed" role="tablist">' + [['qs', 'quiz', L('الأسئلة', 'Questions'), qs.length], ['ch', 'list', L('الفصول', 'Chapters'), (l.ch || []).length], ['rep', 'chart', L('التقرير', 'Report'), 0]].map(function (t) { var on = qtab === t[0]; return '<button type="button" role="tab" class="lt-t' + (on ? ' on' : '') + '" data-act="st-qtab" data-v="' + t[0] + '" aria-selected="' + on + '">' + ic(t[1], 's') + '<span>' + t[2] + '</span>' + (t[3] ? '<i class="num">' + n(t[3]) + '</i>' : '') + '</button>'; }).join('') + '</div>';
      if (qtab === 'ch') return head + tabsQ + chEditor(l);
      if (qtab === 'rep') return head + tabsQ + qReport(c, l);
      var list = qs.length ? '<section class="qe-list stack" data-key="qe-l">' + qs.map(function (q, i) { var t = qtOf(q.k); return '<article class="qe-card glass' + (qd.idx === i ? ' editing' : '') + '"><div class="qe-ct"><span class="tl-chip ' + t[4] + '">' + ic(t[1], 's') + t[3] + '</span><span class="xs muted num">' + L('سؤال ' + n(i + 1), 'Q' + (i + 1)) + '</span><span class="grow"></span>' +
          '<button type="button" class="ibtn xs" data-act="st-qmove" data-v="' + i + '|-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + L('للأعلى', 'Up') + '">' + ic('chev', 'up s') + '</button><button type="button" class="ibtn xs" data-act="st-qmove" data-v="' + i + '|1"' + (i === qs.length - 1 ? ' disabled' : '') + ' aria-label="' + L('للأسفل', 'Down') + '">' + ic('chev', 's') + '</button><button type="button" class="ibtn xs" data-act="st-qedit" data-v="' + i + '" aria-label="' + L('تعديل', 'Edit') + '">' + ic('edit', 's') + '</button><button type="button" class="ibtn xs" data-act="st-qdel" data-v="' + i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>' +
          (q.desc ? '<p class="xs muted qe-desc">' + esc(q.desc) + '</p>' : '') + '<b class="qe-q">' + esc(q.q) + '</b>' + (q.k === 'sa' ? '<p class="xs qe-ans">' + ic('checkc', 's') + esc(q.model) + '</p>' : '<ul class="qe-opts">' + q.o.map(function (o, j) { return '<li class="' + (q.a.indexOf(j) >= 0 ? 'ok' : '') + '">' + (q.a.indexOf(j) >= 0 ? ic('checkc', 's') : '<i></i>') + esc(o) + '</li>'; }).join('') + '</ul>') + '</article>'; }).join('') + '</section>'
        : '<div class="qe-empty">' + ic('quiz', 'l') + '<b>' + L('لا أسئلة بعد', 'No questions yet') + '</b><span class="xs muted">' + L('اكتب سؤالك الأول بالأسفل. يظهر للطلاب تحت هذه المحاضرة.', 'Write your first question below. Students see it under this lecture.') + '</span></div>';
      var types = '<div class="qe-types fixed" role="radiogroup" aria-label="' + L('نوع السؤال', 'Question type') + '">' + QT.map(function (t) { var on = qd.k === t[0]; return '<button type="button" class="qe-type ' + t[4] + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-act="st-qk" data-v="' + t[0] + '"><span class="qt-ic">' + ic(t[1]) + '</span><b>' + t[2] + '</b><span class="xs">' + t[5] + '</span></button>'; }).join('') + '</div>';
      var opts = qd.k === 'sa' ? '<div class="field">' + lab('qd-model', L('الإجابة النموذجية', 'Model answer')) + '<div class="fld">' + ic('checkc') + '<textarea id="qd-model" data-qd="model" rows="2" maxlength="400" placeholder="' + L('الإجابة التي يقارن بها الطالب إجابته…', 'The answer students compare theirs with…') + '">' + esc(qd.model) + '</textarea></div>' + qErr('model') + '</div>'
        : '<div class="field"><span class="lab">' + L('الخيارات', 'Options') + ' <span class="optl">' + (qd.k === 'mcq' ? L('حدّد الإجابة الصحيحة', 'mark the correct answer') : L('حدّد كل الإجابات الصحيحة', 'mark every correct answer')) + '</span></span><div class="qe-o-list">' + qd.o.map(function (o, j) { var ok = qd.a.indexOf(j) >= 0; return '<div class="qe-o' + (ok ? ' ok' : '') + '"><button type="button" class="qe-mark ' + (qd.k === 'mcq' ? 'radio' : 'box') + '" data-act="st-qcorrect" data-v="' + j + '" role="' + (qd.k === 'mcq' ? 'radio' : 'checkbox') + '" aria-checked="' + ok + '" aria-label="' + L('إجابة صحيحة', 'Correct answer') + '">' + (ok ? ic('check', 's') : '') + '</button><span class="qe-l">' + L('أبجدهو', 'ABCDEF').charAt(j) + '</span><input data-qo="' + j + '" value="' + esc(o) + '" maxlength="160" placeholder="' + L('الخيار ', 'Option ') + L('أبجدهو', 'ABCDEF').charAt(j) + '">' + (qd.o.length > 2 ? '<button type="button" class="ibtn xs" data-act="st-qodel" data-v="' + j + '" aria-label="' + L('حذف الخيار', 'Remove option') + '">' + ic('x', 's') + '</button>' : '') + '</div>'; }).join('') + '</div>' +
          (qd.o.length < 6 ? '<button type="button" class="btn sm qe-add" data-act="st-qoadd">' + ic('plus', 's') + L('إضافة خيار', 'Add option') + '</button>' : '') + qErr('o') + qErr('a') + '</div>';
      var form = '<section class="qe-form card glass lg stack" data-key="qe-f"><div class="row between"><h2>' + ic(editing ? 'edit' : 'plus') + (editing ? L('تعديل السؤال ' + n(qd.idx + 1), 'Edit question ' + (qd.idx + 1)) : L('سؤال جديد', 'New question')) + '</h2>' + H.seg('st-qprev', qprev ? 'p' : 'e', [['e', ic('edit', 's') + L('كتابة', 'Write')], ['p', ic('eye', 's') + L('معاينة', 'Preview')]]) + '</div>' +
        (qprev ? qPreview() : types +
          '<div class="field">' + lab('qd-desc', L('الوصف', 'Description')) + ' <span class="optl">' + L('(اختياري — حالة أو سياق يظهر قبل السؤال)', '(optional — a case or context shown before the question)') + '</span><div class="fld">' + ic('info') + '<textarea id="qd-desc" data-qd="desc" rows="2" maxlength="700" placeholder="' + L('مثال: مريض عمره 60 سنة…', 'e.g. A 60-year-old patient…') + '">' + esc(qd.desc) + '</textarea></div></div>' +
          '<div class="field">' + lab('qd-q', L('نص السؤال', 'Question')) + '<div class="fld">' + ic('help') + '<textarea id="qd-q" data-qd="q" rows="2" maxlength="400" placeholder="' + L('اكتب السؤال بوضوح…', 'Write the question clearly…') + '">' + esc(qd.q) + '</textarea></div>' + qErr('q') + '</div>' + opts +
          '<div class="field">' + lab('qd-why', L('التوضيح', 'Explanation')) + ' <span class="optl">' + L('(يظهر للطالب بعد الإجابة فقط)', '(shown to students only after they answer)') + '</span><div class="fld">' + ic('sparkle') + '<textarea id="qd-why" data-qd="why" rows="3" maxlength="700" placeholder="' + L('لماذا هذه الإجابة صحيحة؟', 'Why is this the right answer?') + '">' + esc(qd.why) + '</textarea></div></div>') +
        '<div class="sendbar fixed">' + (editing ? '<button type="button" class="btn" data-act="st-qcancel">' + L('إلغاء', 'Cancel') + '</button>' : '<span class="xs muted grow">' + ic('lock', 's') + ' ' + L('الإجابة والتوضيح والنسب لا تظهر للطالب إلا بعد أن يجيب.', 'Answers, explanations and percentages appear only after the student answers.') + '</span>') + '<button type="button" class="gbtn" data-act="st-qsave">' + ic('checkc', 's') + (editing ? L('حفظ التعديل', 'Save changes') : L('إضافة السؤال', 'Add question')) + '</button></div></section>';
      return head + tabsQ + list + form;
    }
    /* ---------- chapters editor ---------- */
    function mmss(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
    function parseT(v) { var m = String(v).trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/); if (!m) return null; var a = +m[1], b = m[2] === undefined ? 0 : +m[2]; if (b > 59) return null; return a * 60 + b; }
    function chEditor(l) {
      if (!chd) chd = (l.ch || []).map(function (x) { return { s: mmss(x.s), t: typeof x.t === 'string' ? x.t : tx(x.t) }; });
      var lenMin = +String(l.d || '').replace(/\D/g, '') || 0;
      return '<section class="card glass lg stack qe-ch" data-key="qe-ch"><div class="row between"><h2>' + ic('list') + L('فصول المحاضرة', 'Lecture chapters') + '</h2><span class="xs muted">' + (lenMin ? L('مدة المحاضرة ' + n(lenMin) + ' دقيقة', 'Lecture length ' + lenMin + ' min') : '') + '</span></div>' +
        '<p class="small muted">' + L('تظهر الفصول كعلامات على شريط الفيديو وكقائمة تحته، فيقفز الطالب للجزء الذي يريده.', 'Chapters appear as marks on the video timeline and as a list under it, so students can jump straight to a part.') + '</p>' +
        (chd.length ? '<div class="ch-rows">' + chd.map(function (x, i) { return '<div class="ch-row"><span class="ch-no num">' + n(i + 1) + '</span><div class="fld ch-time">' + ic('clock', 's') + '<input data-chs="' + i + '" class="ltr" dir="ltr" inputmode="numeric" value="' + esc(x.s) + '" placeholder="0:00" maxlength="6" aria-label="' + L('وقت البداية', 'Start time') + '"></div><div class="fld grow"><input data-cht="' + i + '" value="' + esc(x.t) + '" maxlength="70" placeholder="' + L('عنوان الفصل', 'Chapter title') + '"></div><button type="button" class="ibtn sm" data-act="st-chdel" data-v="' + i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>'; }).join('') + '</div>'
          : '<div class="qe-empty">' + ic('list', 'l') + '<b>' + L('لا فصول بعد', 'No chapters yet') + '</b><span class="xs muted">' + L('ابدأ بفصل «مقدمة» عند 0:00.', 'Start with an “Introduction” at 0:00.') + '</span></div>') +
        (cherr ? '<p class="err" role="alert">' + ic('warn', 's') + cherr + '</p>' : '') +
        '<div class="sendbar fixed"><button type="button" class="btn" data-act="st-chadd">' + ic('plus', 's') + L('إضافة فصل', 'Add chapter') + '</button><span class="grow"></span><button type="button" class="gbtn" data-act="st-chsave">' + ic('checkc', 's') + L('حفظ الفصول', 'Save chapters') + '</button></div></section>';
    }
    /* ---------- question report for the instructor ---------- */
    function qReport(c, l) {
      var qs = l.qs || [], logs = window.PH_DISC ? PH_DISC.answers().filter(function (x) { return x.cid === c.id; }) : [];
      if (!qs.length) return '<div class="qe-empty">' + ic('chart', 'l') + '<b>' + L('لا أسئلة لهذه المحاضرة', 'No questions for this lecture') + '</b><span class="xs muted">' + L('أضف أسئلة أولاً، ثم يظهر هنا أداء الطلاب.', 'Add questions first; student results appear here.') + '</span></div>';
      var rows = qs.map(function (q, i) {
        var lg = logs.filter(function (x) { return x.qid === q.id; }), right = lg.filter(function (x) { return x.ok === true; }).length, tot = lg.length, pc = tot ? Math.round(right / tot * 100) : null, t = qtOf(q.k);
        var body;
        if (q.k === 'sa') body = '<div class="rp-sa"><span class="ls ok">' + ic('checkc', 's') + '<b class="num">' + n(right) + '</b>' + L('صحيحة', 'right') + '</span><span class="ls bad">' + ic('xc', 's') + '<b class="num">' + n(tot - right) + '</b>' + L('خاطئة', 'wrong') + '</span></div><p class="xs muted">' + L('الإجابة القصيرة يقيّمها الطالب بنفسه بعد رؤية إجابتك النموذجية.', 'Short answers are self-checked against your model answer.') + '</p>';
        else {
          var st = PH_DISC.stats(q, c.id, null), sum = st.reduce(function (a, b) { return a + b; }, 0), wrongs = st.map(function (v, j) { return [v, j]; }).filter(function (x) { return q.a.indexOf(x[1]) < 0; }).sort(function (a, b) { return b[0] - a[0]; }), top = wrongs[0] && wrongs[0][0] ? wrongs[0][1] : -1;
          body = '<div class="rp-opts">' + q.o.map(function (o, j) { var p2 = sum ? Math.round(st[j] / sum * 100) : 0, ok = q.a.indexOf(j) >= 0; return '<div class="rp-o' + (ok ? ' ok' : '') + (j === top ? ' trap' : '') + '"><span class="qe-l">' + L('أبجدهو', 'ABCDEF').charAt(j) + '</span><span class="grow"><span class="rp-t">' + esc(o) + (ok ? ' ' + ic('checkc', 's') : '') + (j === top ? ' <span class="pill k-rose plain xs">' + L('الخطأ الأشيع', 'Most common mistake') + '</span>' : '') + '</span><span class="bar"><i class="' + H.w5(p2) + '"></i></span></span><span class="num rp-p">' + p2 + '%</span></div>'; }).join('') + '</div>';
        }
        return '<article class="qe-card glass rp"><div class="qe-ct"><span class="tl-chip ' + t[4] + '">' + ic(t[1], 's') + t[3] + '</span><span class="xs muted">' + L('سؤال ' + n(i + 1), 'Q' + (i + 1)) + '</span><span class="grow"></span>' + (pc === null ? '<span class="xs muted">' + L('لا إجابات بعد', 'No answers yet') + '</span>' : '<span class="pill ' + (pc >= 70 ? 'k-green' : pc >= 40 ? 'k-gold' : 'k-rose') + ' plain xs num">' + pc + '% ' + L('صحيحة', 'right') + ' · ' + n(tot) + '</span>') + '</div><b class="qe-q">' + esc(q.q) + '</b>' + body + '</article>';
      }).join('');
      var all = logs.filter(function (x) { return qs.some(function (q) { return q.id === x.qid; }); }), r2 = all.filter(function (x) { return x.ok === true; }).length;
      var hard = qs.map(function (q, i) { var lg = all.filter(function (x) { return x.qid === q.id; }); return [lg.length ? lg.filter(function (x) { return x.ok === true; }).length / lg.length : 2, i]; }).sort(function (a, b) { return a[0] - b[0]; })[0];
      return '<div class="fact-strip glass fixed rp-sum"><span class="fs-i">' + ic('users', 's') + '<b class="num">' + n(all.length) + '</b><span class="xs muted">' + L('إجابة', 'answers') + '</span></span><span class="fs-i">' + ic('trend', 's') + '<b class="num">' + (all.length ? n(Math.round(r2 / all.length * 100)) + '%' : '—') + '</b><span class="xs muted">' + L('متوسط الصحة', 'avg correct') + '</span></span><span class="fs-i">' + ic('warn', 's') + '<b class="num">' + (hard && hard[0] <= 1 ? L('س', 'Q') + n(hard[1] + 1) : '—') + '</b><span class="xs muted">' + L('الأصعب', 'hardest') + '</span></span></div><section class="stack" data-key="rp">' + rows + '</section>';
    }
    function qErr(k) { return qerr[k] ? '<p class="err" role="alert">' + ic('warn', 's') + qerr[k] + '</p>' : ''; }
    function qPreview() {
      var t = qtOf(qd.k);
      return '<div class="qe-prev"><div class="lq-type tst-like ' + t[4] + '"><span class="tl-ic">' + ic(t[1], 's') + '</span><span class="grow"><span class="tl-k">' + t[3] + '</span><b>' + t[2] + '</b></span><span class="tl-n num">1 / 1</span></div>' +
        (qd.desc ? '<div class="lq-desc"><span class="ld-k">' + ic('info', 's') + L('وصف', 'Description') + '</span><p>' + esc(qd.desc) + '</p></div>' : '') + '<p class="lq-q">' + esc(qd.q || L('نص السؤال يظهر هنا', 'Your question appears here')) + '</p>' +
        (qd.k === 'sa' ? '<div class="fld area">' + ic('edit') + '<textarea rows="2" disabled placeholder="' + L('يكتب الطالب إجابته هنا…', 'Students write here…') + '"></textarea></div>' : '<div class="lq-opts">' + qd.o.filter(function (o) { return o.trim(); }).map(function (o, j) { return '<span class="lq-o"><span class="lq-l">' + (qd.k === 'multi' ? '' : L('أبجدهو', 'ABCDEF').charAt(j)) + '</span><span class="grow">' + esc(o) + '</span></span>'; }).join('') + '</div>') +
        '<p class="xs muted center">' + ic('lock', 's') + ' ' + L('هكذا يراه الطالب قبل الإجابة.', 'This is what students see before answering.') + '</p></div>';
    }
    function qValidate() {
      qerr = {};
      if (!qd.q.trim()) qerr.q = L('اكتب نص السؤال.', 'Write the question.');
      if (qd.k === 'sa') { if (!qd.model.trim()) qerr.model = L('اكتب الإجابة النموذجية.', 'Write the model answer.'); }
      else {
        var filled = qd.o.map(function (o, j) { return [o.trim(), j]; }).filter(function (x) { return x[0]; });
        if (filled.length < 2) qerr.o = L('أضف خيارين على الأقل.', 'Add at least two options.');
        var okA = qd.a.filter(function (j) { return qd.o[j] && qd.o[j].trim(); });
        if (!okA.length) qerr.a = L('حدّد الإجابة الصحيحة.', 'Mark the correct answer.');
        else if (qd.k === 'multi' && okA.length < 2) qerr.a = L('في «إجابات متعددة» حدّد إجابتين صحيحتين على الأقل.', 'For multiple answers, mark at least two correct options.');
      }
      return !Object.keys(qerr).length;
    }
    function qClean() {
      var out = { id: qd.id || ('q' + Date.now().toString(36)), k: qd.k, q: qd.q.trim() };
      if (qd.desc.trim()) out.desc = qd.desc.trim();
      if (qd.why.trim()) out.why = qd.why.trim();
      if (qd.k === 'sa') out.model = qd.model.trim();
      else { var map = [], o2 = []; qd.o.forEach(function (o, j) { if (o.trim()) { map[j] = o2.length; o2.push(o.trim()); } }); out.o = o2; out.a = qd.a.filter(function (j) { return map[j] !== undefined; }).map(function (j) { return map[j]; }).sort(); }
      return out;
    }
    function lessonRow(c, ui, li, x) {
      var k = kindOf(x.k), last = li === c.units[ui].l.length - 1;
      return '<div class="lrow" data-key="lr-' + x.id + '"><span class="ic k-' + ({ video: 'indigo', file: 'sky', quiz: 'gold', text: 'mint' })[x.k] + '">' + ic(k[1], 's') + '</span>' +
        '<span class="grow lr-t"><input class="lr-in" data-sl="' + ui + '|' + li + '" value="' + esc(x.t) + '" maxlength="90" aria-label="' + L('عنوان الدرس', 'Lesson title') + '"><span class="xs muted">' + tx(k[2]) + ' · ' + lessonMeta(x) + (x.src && x.src.kind === 'yt' ? ' · ' + L('يوتيوب', 'YouTube') : x.src && x.src.name ? ' · <bdi>' + esc(x.src.name) + '</bdi>' : '') + '</span></span>' +
        (x.k === 'video' ? '<button type="button" class="qbtn' + (x.qs && x.qs.length ? ' has' : '') + '" data-act="st-qopen" data-v="' + ui + '|' + li + '" title="' + L('أسئلة المحاضرة', 'Lecture questions') + '">' + ic('quiz', 's') + '<span class="num">' + n((x.qs || []).length) + '</span></button>' : '') +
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
      if (c.blocked) return '<div class="alert k-rose"><span class="ic">' + ic('eyeoff') + '</span><div class="small"><b>' + L('أوقفت الإدارة هذا الكورس', 'The team hid this course') + '</b><br>' + esc(c.blocked.note || '') + '</div></div><p class="small muted">' + L('عدّل ما ذُكر في الملاحظة، ثم راسل الإدارة على SupportPharmosia@gmail.com لإعادة إظهاره. المشتركون الحاليون يحتفظون بوصولهم.', 'Fix what the note says, then email SupportPharmosia@gmail.com to restore it. Current subscribers keep access.') + '</p>';
      var ck = checks(c), ok = ready(c), pub = c.status === 'published';
      return '<div><h2>' + (pub ? L('الكورس منشور', 'The course is live') : L('جاهزية النشر', 'Ready to publish?')) + '</h2><p class="muted small">' + (pub ? L('يراه الطلاب الآن في صفحتك وفي الاستكشاف. أي تعديل يظهر لهم فوراً.', 'Students see it now on your page and in Explore. Edits show up immediately.') : L('أكمل العناصر المطلوبة، ثم انشر ليظهر الكورس للطلاب فوراً.', 'Complete the required items, then publish — students see it right away.')) + '</p></div>' +
        '<ul class="cklist">' + ck.map(function (x) { return '<li class="' + (x[0] ? 'ok' : x[3] ? 'need' : 'opt') + '"><span class="ic">' + ic(x[0] ? 'checkc' : x[3] ? 'warn' : 'info', 's') + '</span><span class="grow">' + x[1] + (x[3] || x[0] ? '' : ' <span class="optl">' + L('(مستحسن)', '(recommended)') + '</span>') + '</span>' + (x[0] ? '' : x[2] === 'channel' ? '<a class="linkbtn xs" href="#channel">' + L('أضفها', 'Add it') + '</a>' : '<button type="button" class="linkbtn xs" data-act="st-tab" data-v="' + x[2] + '">' + L('أكمل', 'Fix') + '</button>') + '</li>'; }).join('') + '</ul>' +
        (pub ? '<div class="row wrap"><button type="button" class="gbtn" data-act="pv-go" data-v="student" data-h="course-' + c.id + '">' + ic('eye', 's') + L('شاهده كطالب', 'View as a student') + '</button><button type="button" class="btn" data-act="st-unpub">' + ic('eyeoff', 's') + L('إخفاء عن الطلاب', 'Unpublish') + '</button></div>' :
          '<button type="button" class="' + (ok ? 'gbtn' : 'btn') + ' full lg" data-act="st-pub"' + (ok ? '' : ' aria-disabled="true"') + '>' + ic('globe', 's') + L('انشر الكورس', 'Publish the course') + '</button>') +
        '<div class="danger-zone">' + (confirmDel ? '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small grow">' + L('سيُحذف الكورس ومحتواه نهائياً.', 'The course and its content will be deleted for good.') + '</div></div><div class="row"><button type="button" class="btn" data-act="st-delno">' + L('تراجع', 'Keep it') + '</button><span class="grow"></span><button type="button" class="btn danger" data-act="st-delyes">' + ic('trash', 's') + L('احذف نهائياً', 'Delete for good') + '</button></div>' : '<button type="button" class="linkbtn xs danger-t" data-act="st-del">' + ic('trash', 's') + L('حذف الكورس', 'Delete course') + '</button>') + '</div>';
    }


    /* ---------- 3.2b: studio navigation ---------- */
    var SUBNAV = [['studio', 'layers', ['الكورسات', 'Courses']], ['subs', 'users', ['المشتركون', 'Subscribers']], ['codes', 'key', ['الأكواد', 'Codes']], ['channel', 'msg', ['التواصل', 'Contact']], ['stats', 'chart', ['التحليلات', 'Analytics']]];
    function subnav(cur) {
      var pend = IB.subs().filter(function (r) { return mine(r) && (r.status === 'sent' || r.status === 'paid'); }).length;
      return '<nav class="snav fixed" aria-label="' + L('أقسام الاستوديو', 'Studio sections') + '" data-key="snav">' + SUBNAV.map(function (x) { return '<a href="#' + x[0] + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + ic(x[1], 's') + '<span>' + tx(x[2]) + '</span>' + (x[0] === 'subs' && pend ? '<i class="cnt hot num">' + n(pend) + '</i>' : '') + '</a>'; }).join('') + '</nav>';
    }
    function mine(r) { return !!byId(r.cid); }
    function cName(id) { var c = byId(id); return c ? (c.title || L('كورس بدون عنوان', 'Untitled course')) : L('كورس محذوف', 'Deleted course'); }
    function ago(t) {
      var m = Math.max(0, Math.round((Date.now() - t) / 6e4));
      if (m < 1) return L('الآن', 'Just now'); if (m < 60) return L('قبل ' + n(m) + ' د', m + ' min ago');
      var h = Math.round(m / 60); if (h < 24) return L('قبل ' + n(h) + ' س', h + ' h ago'); return X.date(t);
    }
    function ini(s) { return String(s || '؟').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join(''); }
    var subTab = 'req', subOpen = null, notes = {}, decl = {}, codeTab = 'all', issued = null, ic2 = { cid: null, name: '', qty: 1 };
    var RS = { sent: ['k-sky', 'bell', ['طلب جديد', 'New request']], awaiting: ['k-gold', 'card', ['بانتظار الدفع', 'Awaiting payment']], paid: ['k-indigo', 'review', ['وصل للتحقق', 'Receipt to check']], issued: ['k-green', 'key', ['صدر الكود', 'Code issued']], declined: ['k-rose', 'xc', ['مرفوض', 'Declined']], cancelled: ['k-slate', 'x', ['ألغاه الطالب', 'Cancelled by student']] };
    function rPill(st) { var m = RS[st] || RS.sent; return pill(m[0], m[1], tx(m[2])); }
    function payDefault() { var pr = ST.profile || {}; return pr.pay || L('حوّل المبلغ عبر زين كاش أو ماستر كارد حسب ما أرسله لك في المحادثة، ثم ارفع صورة الوصل هنا.', 'Pay via Zain Cash or card as I send you in our chat, then upload the receipt here.'); }

    /* ---------- subscribers & requests ---------- */
    function subsPage() {
      var all = IB.subs().filter(mine).sort(function (a, b) { return b.at - a.at; });
      var groups = { req: all.filter(function (r) { return ['sent', 'awaiting', 'paid'].indexOf(r.status) >= 0; }), done: all.filter(function (r) { return r.status === 'issued'; }), closed: all.filter(function (r) { return r.status === 'declined' || r.status === 'cancelled'; }) };
      var actives = IB.codes().filter(function (x) { return mine(x) && x.used && !x.revoked; });
      var tabs = [['req', L('الطلبات', 'Requests'), groups.req.length], ['active', L('المشتركون', 'Subscribers'), actives.length], ['closed', L('المغلقة', 'Closed'), groups.closed.length]];
      var body;
      if (subTab === 'active') body = actives.length ? '<div class="list card glass">' + actives.sort(function (a, b) { return b.usedAt - a.usedAt; }).map(function (x) { var c = byId(x.cid), end = x.usedAt + (c ? c.access : 240) * 864e5, left = Math.max(0, Math.ceil((end - Date.now()) / 864e5)); return '<div class="li"><span class="av g2 sm" aria-hidden="true">' + esc(ini(x.usedBy || x.forName)) + '</span><span class="t"><b>' + esc(x.usedBy || x.forName || L('طالب', 'Student')) + '</b><span>' + esc(cName(x.cid)) + ' · ' + L('منذ ', 'since ') + X.date(x.usedAt) + '</span></span><span class="pill plain ' + (left < 15 ? 'k-rose' : 'k-green') + '"><span class="num">' + n(left) + '</span> ' + L('يوماً', 'days') + '</span><button type="button" class="ibtn sm" data-act="sc-revoke" data-v="' + x.code + '" aria-label="' + L('إيقاف الوصول', 'Revoke access') + '" title="' + L('إيقاف الوصول', 'Revoke access') + '">' + ic('lock', 's') + '</button></div>'; }).join('') + '</div>'
        : empty('users', L('لا مشتركين بعد', 'No subscribers yet'), L('عندما يفعّل طالب كوداً أصدرته يظهر هنا مع مدة وصوله.', 'When a student activates a code you issued, they appear here with their access period.'));
      else { var list = subTab === 'req' ? groups.req.concat(groups.done.slice(0, 12)) : groups.closed; body = list.length ? list.map(reqCard).join('') : empty('send', L('لا طلبات هنا', 'Nothing here'), subTab === 'req' ? L('عندما يرسل طالب طلب اشتراك من صفحة كورسك يصلك إشعار ويظهر هنا.', 'When a student requests one of your courses you’re notified and it shows here.') : L('الطلبات المرفوضة والملغاة تظهر هنا.', 'Declined and cancelled requests show here.')); }
      return subnav('subs') + '<div class="tabs fixed" role="tablist" data-key="subt">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="ss-tab" data-v="' + t[0] + '" aria-selected="' + (subTab === t[0]) + '">' + t[1] + (t[2] ? ' <span class="cnt num">' + n(t[2]) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<section class="stack" data-key="subl-' + subTab + '">' + body + '</section>' +
        '<p class="xs muted">' + ic('shield', 's') + ' ' + L('الدفع يتم بينك وبين الطالب خارج المنصة. لا تُصدر الكود إلا بعد التأكد من وصول المبلغ.', 'Payment happens between you and the student outside the platform. Issue the code only after you’ve received the money.') + '</p>';
    }
    function empty(icon, t, s2) { return '<div class="empty glass card"><span class="ti">' + ic(icon, 'xl') + '</span><h3>' + t + '</h3><p class="muted small">' + s2 + '</p></div>'; }
    function reqCard(r) {
      var open = subOpen === r.id, st = r.student || {}, c = byId(r.cid);
      var meta = [st.uni ? esc(H.uniName(st.uni)) : '', st.stage != null && REF.stages[st.stage] ? tx(REF.stages[st.stage]) : ''].filter(Boolean).join(' · ');
      var act = '';
      if (open) {
        if (r.status === 'sent') act = decl[r.id] ? '<div class="decide stack reveal"><b class="small">' + L('سبب الرفض — يصل للطالب', 'Reason — the student sees it') + '</b><div class="fld">' + ic('text') + '<textarea data-snote="' + r.id + '" rows="2" maxlength="300" placeholder="' + L('مثال: اكتمل العدد لهذا الفصل.', 'e.g. This term is full.') + '">' + esc(notes[r.id] || '') + '</textarea></div><div class="row"><button type="button" class="btn" data-act="ss-declno" data-v="' + r.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="btn danger" data-act="ss-declyes" data-v="' + r.id + '">' + ic('xc', 's') + L('تأكيد الرفض', 'Confirm decline') + '</button></div></div>'
          : '<div class="field"><label class="lab" for="pay-' + r.id + '">' + L('تعليمات الدفع للطالب', 'Payment instructions for the student') + '</label><div class="fld">' + ic('card') + '<textarea id="pay-' + r.id + '" data-spay="' + r.id + '" rows="2" maxlength="300">' + esc(notes['p' + r.id] != null ? notes['p' + r.id] : payDefault()) + '</textarea></div></div><div class="rq-acts"><button type="button" class="gbtn" data-act="ss-accept" data-v="' + r.id + '">' + ic('checkc', 's') + L('قبول وإرسال التعليمات', 'Accept & send instructions') + '</button><button type="button" class="btn danger-t" data-act="ss-decl" data-v="' + r.id + '">' + ic('xc', 's') + L('رفض', 'Decline') + '</button></div>';
        else if (r.status === 'awaiting') act = '<div class="alert k-gold"><span class="ic">' + ic('clock') + '</span><div class="small">' + L('بانتظار أن يدفع الطالب ويرفع الوصل. أرسلت له: ', 'Waiting for payment and receipt. You sent: ') + '<i>' + esc(r.pay || '') + '</i></div></div><button type="button" class="btn sm" data-act="ss-paid" data-v="' + r.id + '">' + ic('checkc', 's') + L('استلمت المبلغ عبر المحادثة', 'I received it in our chat') + '</button>';
        else if (r.status === 'paid') act = (r.receipt ? '<img class="receipt" src="' + esc(r.receipt) + '" alt="' + L('وصل الدفع', 'Payment receipt') + '">' : '<p class="small muted">' + L('أكّدت استلام المبلغ عبر المحادثة.', 'You confirmed payment in your chat.') + '</p>') + '<div class="rq-acts"><button type="button" class="gbtn" data-act="ss-issue" data-v="' + r.id + '">' + ic('key', 's') + L('إصدار كود التفعيل', 'Issue the activation code') + '</button><button type="button" class="btn danger-t" data-act="ss-decl" data-v="' + r.id + '">' + ic('xc', 's') + L('الوصل غير صحيح', 'Receipt not valid') + '</button></div>';
        else if (r.status === 'issued') { var cd = IB.findCode(r.code); act = '<div class="ticket"><div class="row between wrap"><span class="xs muted">' + L('كود الطالب', 'Student code') + '</span><span class="xs muted">' + (cd && cd.used ? L('فعّله الطالب ', 'Activated ') + ago(cd.usedAt) : L('أُرسل للطالب بإشعار — لم يُفعّل بعد', 'Sent as a notification — not activated yet')) + '</span></div><div class="code">' + esc(r.code) + '</div></div>'; }
        else act = '<div class="alert k-slate"><span class="ic">' + ic('info') + '</span><div class="small">' + (r.note ? esc(r.note) : L('ألغى الطالب الطلب.', 'The student cancelled.')) + '</div></div>';
      }
      return '<article class="rq card glass' + (open ? ' open' : '') + (r.status === 'sent' || r.status === 'paid' ? ' unseen' : '') + '" data-key="sr-' + r.id + '"><button type="button" class="rq-head" data-act="ss-open" data-v="' + r.id + '" aria-expanded="' + open + '"><span class="av g2" aria-hidden="true">' + esc(ini(st.name)) + '</span><span class="t"><b>' + esc(st.name || L('طالب', 'Student')) + '</b><span class="xs muted">' + esc(cName(r.cid)) + (c && c.price === 'paid' ? ' · ' + priceT(c) : '') + '</span><span class="xs muted">' + (meta ? meta + ' · ' : '') + ago(r.at) + '</span></span>' + rPill(r.status) + '<span class="dd-chev">' + ic('chev') + '</span></button>' +
        '<div class="rq-panel">' + (open ? '<div class="rq-body stack">' + act + '</div>' : '') + '</div></article>';
    }

    /* ---------- codes ---------- */
    function codesPage() {
      var pub = ST.courses.filter(function (c) { return c.status === 'published'; });
      if (!ic2.cid && pub[0]) ic2.cid = pub[0].id;
      var all = IB.codes().filter(mine).sort(function (a, b) { return b.at - a.at; });
      var f = { all: all, free: all.filter(function (x) { return !x.used && !x.revoked; }), used: all.filter(function (x) { return x.used && !x.revoked; }), off: all.filter(function (x) { return x.revoked; }) };
      var cdd = dd({ id: 'cd-course', icon: 'layers', label: L('الكورس', 'Course'), value: ic2.cid ? esc(cName(ic2.cid)) : '', ph: L('اختر كورساً منشوراً', 'Choose a published course'), panel: function () { return '<div class="dd-list">' + pub.map(function (c) { var on = ic2.cid === c.id; return '<button type="button" class="opt" data-act="pick" data-dd="cd-course" data-v="' + c.id + '" aria-selected="' + on + '"><span class="uic ' + c.cover + ' swi"></span><span class="grow"><b>' + esc(c.title) + '</b><span>' + priceT(c) + ' · ' + n(c.access) + ' ' + L('يوماً', 'days') + '</span></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
      var form = pub.length ? '<section class="card glass stack" data-key="cdform"><h2>' + ic('key') + L('إصدار كود يدوي', 'Issue a code manually') + '</h2><p class="small muted">' + L('لطالب دفع لك مباشرة عبر المحادثة. كل كود يُستخدم مرة واحدة ويرتبط بحساب أول من يفعّله.', 'For a student who paid you directly in chat. Each code works once and binds to the first account that activates it.') + '</p>' + cdd +
        '<div class="grid g2"><div class="field"><label class="lab" for="cd-name">' + L('اسم الطالب', 'Student name') + ' <span class="optl">' + L('(للتذكير)', '(for your reference)') + '</span></label><div class="fld">' + ic('user') + '<input id="cd-name" data-cd="name" value="' + esc(ic2.name) + '" maxlength="50"></div></div>' +
        '<div class="field"><span class="lab">' + L('العدد', 'How many') + '</span><div class="chips fixed">' + [1, 3, 5, 10].map(function (q) { return '<button type="button" class="chip" data-act="cd-qty" data-v="' + q + '" aria-pressed="' + (ic2.qty === q) + '">' + n(q) + '</button>'; }).join('') + '</div></div></div>' +
        '<button type="button" class="gbtn" data-act="cd-issue">' + ic('plus', 's') + L('أصدر', 'Issue') + ' ' + (ic2.qty > 1 ? n(ic2.qty) + ' ' + L('أكواد', 'codes') : L('الكود', 'the code')) + '</button>' +
        (issued ? '<div class="ticket stack reveal" data-key="iss"><span class="xs muted">' + L('صدرت الآن — انسخها وأرسلها للطالب عبر قناتك', 'Just issued — copy and send them on your channel') + '</span>' + issued.map(function (c) { return '<div class="row between wrap"><span class="code">' + esc(c) + '</span></div>'; }).join('') + '<div class="cut"></div><div class="row wrap"><button type="button" class="btn sm" data-act="cd-copy" data-v="' + esc(issued.join('\n')) + '">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button><button type="button" class="btn sm" data-act="cd-copy" data-v="' + esc(L('كود تفعيل كورس «' + cName(ic2.cid) + '» على فارموسيا:\n', 'Activation code for “' + cName(ic2.cid) + '” on Pharmosia:\n') + issued.join('\n') + L('\nافتح الكورس واضغط «لديك كود؟» ثم الصقه.', '\nOpen the course, tap “Have a code?” and paste it.')) + '">' + ic('msg', 's') + L('نسخ مع رسالة جاهزة', 'Copy with a ready message') + '</button></div></div>' : '') + '</section>'
        : empty('key', L('انشر كورساً أولاً', 'Publish a course first'), L('الأكواد تُصدر لكورسات منشورة فقط.', 'Codes are issued for published courses only.'));
      var tabs = [['all', L('الكل', 'All'), f.all.length], ['free', L('غير مستخدمة', 'Unused'), f.free.length], ['used', L('مفعّلة', 'Activated'), f.used.length], ['off', L('موقوفة', 'Revoked'), f.off.length]];
      var rows = f[codeTab].map(function (x) {
        var stt = x.revoked ? pill('k-rose', 'lock', L('موقوف', 'Revoked')) : x.used ? pill('k-green', 'checkc', L('مفعّل', 'Activated')) : pill('k-sky', 'key', L('جاهز', 'Unused'));
        return '<div class="li cdrow"><span class="code sm">' + esc(x.code) + '</span><span class="t"><b class="small">' + esc(cName(x.cid)) + '</b><span>' + (x.used ? esc(x.usedBy || '') + ' · ' + X.date(x.usedAt) : (x.forName ? esc(x.forName) + ' · ' : '') + L('صدر ', 'Issued ') + ago(x.at)) + (x.rid ? ' · ' + L('من طلب', 'from a request') : '') + '</span></span>' + stt +
          '<button type="button" class="ibtn sm" data-act="cd-copy" data-v="' + x.code + '" aria-label="' + L('نسخ', 'Copy') + '">' + ic('copy', 's') + '</button>' + (x.revoked ? '<button type="button" class="ibtn sm" data-act="sc-restore" data-v="' + x.code + '" aria-label="' + L('إعادة التفعيل', 'Restore') + '">' + ic('unlock', 's') + '</button>' : '<button type="button" class="ibtn sm" data-act="sc-revoke" data-v="' + x.code + '" aria-label="' + L('إيقاف', 'Revoke') + '">' + ic('lock', 's') + '</button>') + '</div>';
      }).join('');
      return subnav('codes') + form + '<section class="stack" data-key="cdl"><div class="tabs fixed" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="cd-tab" data-v="' + t[0] + '" aria-selected="' + (codeTab === t[0]) + '">' + t[1] + (t[2] ? ' <span class="cnt num">' + n(t[2]) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        (rows ? '<div class="list card glass">' + rows + '</div>' : empty('key', L('لا أكواد هنا', 'No codes here'), L('الأكواد التي تصدرها تظهر هنا مع حالتها.', 'Codes you issue appear here with their status.'))) + '</section>';
    }

    /* ---------- contact channel ---------- */
    var RESP = [['خلال ساعة', 'within 1 hour'], ['خلال ٣ ساعات', 'within 3 hours'], ['خلال ٦ ساعات', 'within 6 hours'], ['خلال يوم', 'within a day']];
    function channelPage() {
      var f = X.f(), pr = ST.profile || (ST.profile = {}), tg = f.channel === 'telegram', ok = X.handleOk();
      var preview = '<div class="contact glass"><div class="ch fixed"><span class="ic ' + (tg ? 'tg' : 'wa') + '">' + ic(tg ? 'tg' : 'wa', 'l') + '</span><div class="grow"><b>' + (f.channel === 'none' ? L('لا قناة بعد', 'No channel yet') : tg ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</b><span class="ltr d-block small">' + esc(f.channel === 'none' ? '—' : tg ? '@' + f.handle.replace(/^@/, '') : '+964 ' + digits(f.handle).replace(/^(964|0)/, '')) + '</span></div>' + pill('k-green', 'check', L('موثّق', 'Verified')) + '</div><dl class="kv"><dt>' + L('وقت الرد', 'Replies') + '</dt><dd>' + (pr.resp ? tx(pr.resp) : '—') + '</dd><dt>' + L('ساعات التواصل', 'Hours') + '</dt><dd>' + esc(pr.hours || L('حسب جدولي', 'Per my schedule')) + '</dd></dl></div>';
      return subnav('channel') + '<div class="cols wide-side fixed"><section class="card glass lg stack" data-key="chf"><h2>' + L('قناة التواصل مع الطلاب', 'Your channel with students') + '</h2><p class="small muted">' + L('هذه القناة تظهر في صفحتك وصفحة كل كورس. يراسلك عليها الطلاب للاشتراك والدفع.', 'Shown on your page and every course page. Students use it to subscribe and pay.') + '</p>' +
        H.seg('ch-type', f.channel === 'none' ? '' : f.channel, [['telegram', ic('tg', 's') + L('تيليجرام', 'Telegram')], ['whatsapp', ic('wa', 's') + L('واتساب', 'WhatsApp')]]) +
        (f.channel === 'none' ? '' : '<div class="field reveal"><label class="lab" for="ch-h">' + (tg ? L('معرّف تيليجرام', 'Telegram username') : L('رقم واتساب', 'WhatsApp number')) + '</label><div class="fld">' + (tg ? '<span class="pre">@</span>' : '<span class="pre">+964</span>') + '<input id="ch-h" data-ch="handle" class="ltr" dir="ltr" value="' + esc(f.handle) + '" maxlength="32" ' + (tg ? 'placeholder="dr_name" autocapitalize="none" spellcheck="false"' : 'placeholder="770 123 4567" inputmode="tel"') + '></div><p class="xs ' + (ok ? 'muted' : 'err-t') + '" id="ch-ok">' + (ok ? ic('checkc', 's') + ' ' + L('صيغة صحيحة', 'Looks good') : L('اكتب معرّفاً أو رقماً صحيحاً', 'Enter a valid username or number')) + '</p></div>') +
        '<div class="field"><span class="lab">' + L('وقت الرد المعتاد', 'Usual reply time') + '</span><div class="chips fixed">' + RESP.map(function (r, i) { return '<button type="button" class="chip" data-act="ch-resp" data-v="' + i + '" aria-pressed="' + (pr.resp && pr.resp[0] === r[0]) + '">' + tx(r) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label class="lab" for="ch-hours">' + L('ساعات التواصل', 'Contact hours') + '</label><div class="fld">' + ic('clock') + '<input id="ch-hours" data-pr="hours" value="' + esc(pr.hours || '') + '" maxlength="60" placeholder="' + L('مثال: السبت–الخميس · ٤–٩ مساءً', 'e.g. Sat–Thu · 4–9 pm') + '"></div></div>' +
        '<div class="field"><label class="lab" for="ch-pay">' + L('تعليمات الدفع الافتراضية', 'Default payment instructions') + '</label><div class="fld">' + ic('card') + '<textarea id="ch-pay" data-pr="pay" rows="3" maxlength="300" placeholder="' + esc(payDefault()) + '">' + esc(pr.pay || '') + '</textarea></div><p class="xs muted">' + L('تُرسل للطالب عند قبول طلبه، ويمكنك تعديلها لكل طلب.', 'Sent when you accept a request; editable per request.') + '</p></div>' +
        '<div class="field"><span class="lab">' + L('شروط الاشتراك عندك', 'Your subscription terms') + ' <span class="optl">' + L('(حتى ٦)', '(up to 6)') + '</span></span><div class="fld">' + ic('review') + '<input id="ch-term" maxlength="120" placeholder="' + L('مثال: لا استرداد بعد مشاهدة محاضرتين.', 'e.g. No refund after two lectures.') + '"' + ((pr.terms || []).length >= 6 ? ' disabled' : '') + '><button type="button" class="btn sm" data-act="ch-tadd">' + ic('plus', 's') + L('إضافة', 'Add') + '</button></div>' +
        ((pr.terms || []).length ? '<ul class="outl">' + pr.terms.map(function (t, i) { return '<li>' + ic('check', 's') + '<span class="grow">' + esc(t) + '</span><button type="button" class="ibtn xs" data-act="ch-tdel" data-v="' + i + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('x', 's') + '</button></li>'; }).join('') + '</ul>' : '') + '</div>' +
        '<p class="xs muted">' + ic('checkc', 's') + ' ' + L('يُحفظ تلقائياً ويظهر للطلاب فوراً.', 'Saves automatically and shows to students immediately.') + '</p></section>' +
        '<aside class="stack sticky"><h3 class="small muted">' + L('كما يراه الطالب', 'As students see it') + '</h3>' + preview + '<button type="button" class="btn" data-act="pv-go" data-v="student" data-h="doctor-dS">' + ic('eye', 's') + L('صفحتي كطالب', 'My page as a student') + '</button></aside></div>';
    }

    /* ---------- analytics ---------- */
    function statsPage() {
      var subs = IB.subs().filter(mine), codes = IB.codes().filter(mine), act = codes.filter(function (x) { return x.used && !x.revoked; });
      var rev = act.reduce(function (a, x) { var c = byId(x.cid); return a + (c && c.price === 'paid' ? +digits(c.amount) || 0 : 0); }, 0);
      var acc = subs.filter(function (r) { return ['awaiting', 'paid', 'issued'].indexOf(r.status) >= 0; }).length, paid = subs.filter(function (r) { return ['paid', 'issued'].indexOf(r.status) >= 0; }).length, iss = subs.filter(function (r) { return r.status === 'issued'; }).length;
      var funnel = [[L('طلبات', 'Requests'), subs.length], [L('مقبولة', 'Accepted'), acc], [L('مدفوعة', 'Paid'), paid], [L('كود صادر', 'Code issued'), iss], [L('مفعّلة', 'Activated'), subs.filter(function (r) { var c = r.code && IB.findCode(r.code); return c && c.used; }).length]];
      var max = Math.max(1, subs.length);
      var days = []; for (var i = 6; i >= 0; i--) { var d0 = new Date(); d0.setHours(0, 0, 0, 0); d0 = d0.getTime() - i * 864e5; days.push({ t: d0, c: subs.filter(function (r) { return r.at >= d0 && r.at < d0 + 864e5; }).length }); }
      var dmax = Math.max(1, Math.max.apply(null, days.map(function (x) { return x.c; })));
      var k = [['users', 'k-mint', n(act.length), L('مشتركون فعّالون', 'Active subscribers')], ['bell', 'k-sky', n(subs.filter(function (r) { return r.status === 'sent' || r.status === 'paid'; }).length), L('بانتظارك', 'Waiting on you')], ['key', 'k-gold', n(codes.length), L('أكواد صادرة', 'Codes issued')], ['card', 'k-violet', n(rev) + ' ' + L('د.ع', 'IQD'), L('إيراد تقديري', 'Estimated revenue')]];
      var rows = ST.courses.map(function (c) { var cs = codes.filter(function (x) { return x.cid === c.id && x.used && !x.revoked; }).length, rq = subs.filter(function (r) { return r.cid === c.id; }).length; return '<tr><td><b class="small">' + esc(c.title || L('بدون عنوان', 'Untitled')) + '</b><span class="xs muted d-block">' + (c.status === 'published' ? L('منشور', 'Published') : L('مسودة', 'Draft')) + '</span></td><td class="num">' + n(rq) + '</td><td class="num">' + n(cs) + '</td><td class="num">' + n(lessons(c)) + '</td><td class="num">' + (c.price === 'paid' ? n(cs * (+digits(c.amount) || 0)) : '—') + '</td></tr>'; }).join('');
      return subnav('stats') + '<section class="stats fixed ostats" data-key="stk">' + k.map(function (s2) { return '<div class="stat glass"><span class="ic ' + s2[1] + '">' + ic(s2[0]) + '</span><b class="num">' + s2[2] + '</b><span class="xs muted">' + s2[3] + '</span></div>'; }).join('') + '</section>' +
        '<div class="grid g2" data-key="stg"><section class="card glass stack"><h2>' + ic('trend') + L('مسار الاشتراك', 'Subscription funnel') + '</h2><div class="funnel">' + funnel.map(function (f2) { return '<div class="fn"><span class="small">' + f2[0] + '</span><span class="bar"><i class="' + H.w5(f2[1] / max * 100) + '"></i></span><b class="num small">' + n(f2[1]) + '</b></div>'; }).join('') + '</div></section>' +
        '<section class="card glass stack"><h2>' + ic('chart') + L('الطلبات آخر ٧ أيام', 'Requests, last 7 days') + '</h2><div class="wbars fixed sbars" role="img" aria-label="' + L('عدد الطلبات يومياً', 'Requests per day') + '">' + days.map(function (x) { var h = Math.round(x.c / dmax * 20) * 5; return '<div class="wb"><span class="num xs">' + (x.c ? n(x.c) : '') + '</span><i class="h' + h + (x.c ? ' on' : '') + '"></i><span class="xs muted">' + new Date(x.t).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB', { weekday: 'short' }) + '</span></div>'; }).join('') + '</div></section></div>' +
        '<section class="card glass stack" data-key="stt"><h2>' + ic('layers') + L('حسب الكورس', 'By course') + '</h2>' + (rows ? '<div class="tscroll"><table class="stable"><thead><tr><th>' + L('الكورس', 'Course') + '</th><th>' + L('طلبات', 'Requests') + '</th><th>' + L('مشتركون', 'Subscribers') + '</th><th>' + L('دروس', 'Lessons') + '</th><th>' + L('إيراد تقديري', 'Est. revenue') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="small muted">' + L('لا كورسات بعد.', 'No courses yet.') + '</p>') + '</section>' +
        '<p class="xs muted">' + ic('info', 's') + ' ' + L('الإيراد تقديري من الأكواد المفعّلة وسعر الكورس — المنصة لا تستلم أموالاً. إحصاءات المشاهدة والإكمال تُضاف عند ربط الخادم.', 'Revenue is estimated from activated codes and course price — the platform doesn’t handle money. Watch and completion stats arrive with the server.') + '</p>';
    }

    function copy(v) { try { navigator.clipboard.writeText(v); } catch (e) { /* clipboard unavailable */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخ', 'Copied')); }
    function click2(a, v, b) {
      var r;
      switch (a) {
        case 'ss-tab': subTab = v; subOpen = null; break;
        case 'ss-open': subOpen = subOpen === v ? null : v; break;
        case 'ss-accept': IB.updSub(v, { status: 'awaiting', pay: (notes['p' + v] != null ? notes['p' + v] : payDefault()).trim() }, 'accepted'); H.haptic('ok'); H.say('k-green', 'send', L('قُبل الطلب وأُرسلت تعليمات الدفع للطالب.', 'Accepted — payment instructions sent.')); H.render(); return true;
        case 'ss-decl': decl[v] = 1; H.haptic(); H.render(); return true;
        case 'ss-declno': delete decl[v]; break;
        case 'ss-declyes': var nt = (notes[v] || '').trim(); if (nt.length < 4) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب سبباً قصيراً للطالب.', 'Write a short reason for the student.')); return true; } IB.updSub(v, { status: 'declined', note: nt }, 'declined'); delete decl[v]; H.haptic('ok'); H.say('k-rose', 'send', L('أُبلغ الطالب بالرفض.', 'The student was told.')); H.render(); return true;
        case 'ss-paid': IB.updSub(v, { status: 'paid' }, 'paid'); break;
        case 'ss-issue': r = IB.sub(v); if (!r) return true; var cd = IB.issueCode(r.cid, r.student && r.student.name, r.id); IB.updSub(v, { status: 'issued', code: cd.code }, 'issued'); H.haptic('ok'); H.say('k-green', 'key', L('صدر الكود ووصل للطالب: ', 'Code issued and sent: ') + '<b class="ltr">' + cd.code + '</b>'); H.render(); return true;
        case 'sc-revoke': IB.updCode(v, { revoked: true }); H.haptic('err'); H.say('k-rose', 'lock', L('أُوقف الكود — يفقد الطالب الوصول.', 'Code revoked — the student loses access.')); H.render(); return true;
        case 'sc-restore': IB.updCode(v, { revoked: false }); break;
        case 'cd-tab': codeTab = v; break;
        case 'cd-qty': ic2.qty = +v; break;
        case 'cd-issue': if (!ic2.cid) { H.haptic('err'); return true; } issued = []; for (var i = 0; i < ic2.qty; i++) issued.push(IB.issueCode(ic2.cid, ic2.name.trim()).code); ic2.name = ''; H.haptic('ok'); H.render(); return true;
        case 'cd-copy': copy(v); return true;
        case 'ch-type': var f = X.f(); if (f.channel !== v) { f.channel = v; f.handle = ''; X.saveF(); } H.haptic(); H.render('#ch-h'); return true;
        case 'ch-resp': ST.profile = ST.profile || {}; ST.profile.resp = RESP[+v]; save(); break;
        case 'ch-tadd': var ti = document.getElementById('ch-term'), tv = ti && ti.value.trim(); ST.profile = ST.profile || {}; ST.profile.terms = ST.profile.terms || []; if (!tv || ST.profile.terms.length >= 6) { H.haptic('err'); return true; } ST.profile.terms.push(tv); save(); H.haptic('ok'); H.render('#ch-term'); return true;
        case 'ch-tdel': ST.profile.terms.splice(+v, 1); save(); break;
        case 'pick': if (b.dataset.dd === 'cd-course') { ic2.cid = v; issued = null; S.open = null; break; } return false;
        default: return false;
      }
      H.haptic(); H.render(); return true;
    }
    function input2(t) {
      if (t.dataset.snote) { notes[t.dataset.snote] = t.value; return true; }
      if (t.dataset.spay) { notes['p' + t.dataset.spay] = t.value; return true; }
      if (t.dataset.cd) { ic2[t.dataset.cd] = t.value; return true; }
      if (t.dataset.pr) { ST.profile = ST.profile || {}; ST.profile[t.dataset.pr] = t.value; save(); return true; }
      if (t.dataset.ch) { X.f().handle = t.value; X.saveF(); var ok = X.handleOk(), p = document.getElementById('ch-ok'); if (p) { p.className = 'xs ' + (ok ? 'muted' : 'err-t'); p.innerHTML = ok ? ic('checkc', 's') + ' ' + L('صيغة صحيحة', 'Looks good') : L('اكتب معرّفاً أو رقماً صحيحاً', 'Enter a valid username or number'); } return true; }
      return false;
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
      if (click2(a, v, b)) return true;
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
        case 'st-qtype': var tq = toolsOf(c), qi = tq.qtypes.indexOf(v); if (qi >= 0) { if (tq.qtypes.length === 1) { H.haptic('err'); H.say('k-gold', 'quiz', L('اترك نوعاً واحداً على الأقل.', 'Keep at least one type.'), 2600); return true; } tq.qtypes.splice(qi, 1); } else tq.qtypes.push(v); break;
        case 'st-cover': c.cover = v; break;
        case 'st-imgdel': delete c.img; touch(c); H.haptic(); H.say('k-sky', 'image', L('أُزيلت صورة الغلاف، وعاد لون الغلاف.', 'Cover image removed; the colour is back.'), 2600); H.render(); return true;
        case 'st-qopen': p = v.split('|').map(Number); qed = { ui: p[0], li: p[1] }; qd = blankQ(); qerr = {}; qprev = false; qtab = 'qs'; chd = null; cherr = ''; H.haptic(); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true;
        case 'st-qback': qed = null; qd = null; qerr = {}; qtab = 'qs'; chd = null; cherr = ''; H.haptic(); H.render(); return true;
        case 'st-qtab': qtab = v; chd = null; cherr = ''; H.haptic(); H.render(); return true;
        case 'st-chadd': if (!chd) return true; var lastS = chd.length ? parseT(chd[chd.length - 1].s) : null; chd.push({ s: chd.length ? mmss((lastS || 0) + 120) : '0:00', t: chd.length ? '' : L('مقدمة', 'Introduction') }); cherr = ''; H.haptic(); H.render(); var ti = document.querySelectorAll('[data-cht]'); if (ti.length) ti[ti.length - 1].focus(); return true;
        case 'st-chdel': chd.splice(+v, 1); cherr = ''; H.haptic(); H.render(); return true;
        case 'st-chsave':
          var lc = qLesson(c), lenS = (+String(lc.d || '').replace(/\D/g, '') || 0) * 60, out = [], bad = '';
          chd.forEach(function (x, i) { var sec = parseT(x.s); if (sec === null) bad = bad || L('وقت الفصل ' + n(i + 1) + ' غير صحيح (اكتبه مثل 4:30).', 'Chapter ' + (i + 1) + ' time isn’t valid (write it like 4:30).'); else if (lenS && sec >= lenS) bad = bad || L('الفصل ' + n(i + 1) + ' بعد نهاية المحاضرة.', 'Chapter ' + (i + 1) + ' is after the lecture ends.'); if (!x.t.trim()) bad = bad || L('اكتب عنوان الفصل ' + n(i + 1) + '.', 'Write a title for chapter ' + (i + 1) + '.'); out.push({ s: sec, t: x.t.trim() }); });
          if (!bad) { out.sort(function (a, b) { return a.s - b.s; }); for (var k = 1; k < out.length; k++) if (out[k].s === out[k - 1].s) bad = L('يوجد فصلان بنفس الوقت.', 'Two chapters share the same time.'); }
          if (bad) { cherr = bad; H.haptic('err'); H.say('k-red', 'list', bad, 4000); H.render(); return true; }
          lc.ch = out; chd = null; cherr = ''; touch(c); H.haptic('ok'); H.say('k-green', 'list', '<b>' + L('حُفظت ' + n(out.length) + ' فصول.', out.length + ' chapters saved.') + '</b> ' + L('تظهر للطلاب بعد نشر التحديث.', 'Students see them after you publish the update.'), 3500); H.render(); return true;
        case 'st-qk': if (qd.k === v) return true; qd.k = v; if (v === 'mcq' && qd.a.length > 1) qd.a = qd.a.slice(0, 1); qerr = {}; H.haptic(); H.render(); return true;
        case 'st-qprev': qprev = v === 'p'; H.haptic(); H.render(); return true;
        case 'st-qcorrect': var j = +v; if (qd.k === 'mcq') qd.a = [j]; else { var at = qd.a.indexOf(j); if (at >= 0) qd.a.splice(at, 1); else qd.a.push(j); } delete qerr.a; H.haptic(); H.render(); return true;
        case 'st-qoadd': if (qd.o.length < 6) qd.o.push(''); H.haptic(); H.render(); var oi = document.querySelectorAll('[data-qo]'); if (oi.length) oi[oi.length - 1].focus(); return true;
        case 'st-qodel': var dj = +v; qd.o.splice(dj, 1); qd.a = qd.a.filter(function (x) { return x !== dj; }).map(function (x) { return x > dj ? x - 1 : x; }); H.haptic(); H.render(); return true;
        case 'st-qcancel': qd = blankQ(qd.k); qerr = {}; H.haptic(); H.render(); return true;
        case 'st-qedit': var qe = qLesson(c).qs[+v]; qd = { idx: +v, id: qe.id, k: qe.k, q: qe.q, desc: qe.desc || '', o: (qe.o || ['', '']).slice(), a: (qe.a || []).slice(), why: qe.why || '', model: qe.model || '' }; while (qd.k !== 'sa' && qd.o.length < 2) qd.o.push(''); qerr = {}; qprev = false; H.haptic(); H.render(); var qf = document.querySelector('.qe-form'); if (qf) qf.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true;
        case 'st-qdel': var ql = qLesson(c); ql.qs.splice(+v, 1); if (qd.idx === +v) qd = blankQ(qd.k); touch(c); H.haptic(); H.say('k-sky', 'trash', L('حُذف السؤال.', 'Question deleted.'), 2500); H.render(); return true;
        case 'st-qmove': var mv = v.split('|').map(Number), arr = qLesson(c).qs, to = mv[0] + mv[1]; if (to < 0 || to >= arr.length) return true; var tmp = arr[mv[0]]; arr[mv[0]] = arr[to]; arr[to] = tmp; touch(c); H.haptic(); H.render(); return true;
        case 'st-qsave':
          if (!qValidate()) { H.haptic('err'); H.say('k-red', 'warn', '<b>' + L('السؤال غير مكتمل.', 'The question isn’t complete.') + '</b> ' + Object.keys(qerr).map(function (k) { return qerr[k]; }).join(' '), 4500); H.render(); return true; }
          var lq = qLesson(c); lq.qs = lq.qs || []; var clean = qClean(), wasEdit = qd.idx !== undefined;
          if (wasEdit) lq.qs[qd.idx] = clean; else lq.qs.push(clean);
          touch(c); H.haptic('ok'); H.say('k-green', 'quiz', '<b>' + (wasEdit ? L('حُفظ التعديل.', 'Changes saved.') : L('أُضيف السؤال ' + n(lq.qs.length) + '.', 'Question ' + lq.qs.length + ' added.')) + '</b> ' + L('يظهر للطلاب بعد نشر التحديث.', 'Students see it after you publish the update.'), 3500, tx([qtOf(clean.k)[3], qtOf(clean.k)[3]]));
          qd = blankQ(clean.k); qerr = {}; qprev = false; H.render(); return true;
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
      if (input2(t)) return true;
      var c = cur(); if (!c) return false;
      if (t.dataset.sf) { var k = t.dataset.sf; if (k === 'amount') { var dg = digits(t.value).slice(0, 7); if (dg !== t.value) t.value = dg; } c[k] = t.value; if (k === 'title') { var h1 = document.querySelector('.sed-head h1'); if (h1) h1.textContent = t.value || L('كورس بدون عنوان', 'Untitled course'); } touch(c); return true; }
      if (t.dataset.su) { c.units[+t.dataset.su].t = t.value; touch(c); return true; }
      if (t.dataset.chs !== undefined && chd) { chd[+t.dataset.chs].s = t.value; return true; }
      if (t.dataset.cht !== undefined && chd) { chd[+t.dataset.cht].t = t.value; return true; }
      if (t.dataset.qd && qd) { qd[t.dataset.qd] = t.value; if (qerr[t.dataset.qd]) { delete qerr[t.dataset.qd]; } return true; }
      if (t.dataset.qo !== undefined && qd) { qd.o[+t.dataset.qo] = t.value; return true; }
      if (t.dataset.slink) { c.links = c.links || {}; var lv = t.value.trim(); if (lv) c.links[t.dataset.slink] = lv; else delete c.links[t.dataset.slink]; touch(c); return true; }
      if (t.dataset.sl) { var p = t.dataset.sl.split('|').map(Number); c.units[p[0]].l[p[1]].t = t.value; touch(c); return true; }
      if (t.dataset.nl && nl) { nl[t.dataset.nl] = t.dataset.nl === 'd' ? (t.value = digits(t.value).slice(0, 3)) : t.value; return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.stool) { var c0 = byId(S.route.id); if (!c0) return true; toolsOf(c0)[t.dataset.stool] = t.checked; c0.updated = Date.now(); save(); H.haptic(); H.say(t.checked ? 'k-green' : 'k-sky', 'settings', (t.checked ? L('فُعّلت: ', 'Enabled: ') : L('أُخفيت: ', 'Hidden: ')) + '<b>' + (TOOL_ROWS.find(function (r) { return r[0] === t.dataset.stool; }) || [])[2] + '</b>', 2600); H.render(); return true; }
      if (t.dataset.scover !== undefined) { var c1 = byId(S.route.id); if (!c1) return true; readCover(t.files && t.files[0], function (data) { c1.img = data; c1.updated = Date.now(); try { save(); } catch (e) { /* storage full */ } H.haptic('ok'); H.say('k-green', 'image', L('أُضيفت صورة الغلاف.', 'Cover image added.'), 2600); H.render(); }); t.value = ''; return true; }
      if (t.dataset.nlp && nl) { nl.p = t.checked; H.haptic(); return true; }
      if (t.dataset.nlf && nl) { var f = t.files && t.files[0]; if (!f) return true; if (f.size > (nl.k === 'video' ? 500 : 50) * 1048576) { H.haptic('err'); H.say('k-red', 'warn', L('الملف كبير جداً.', 'The file is too large.')); t.value = ''; return true; } nl.file = { name: f.name.slice(0, 70), size: f.size }; delete err.ns; H.haptic('ok'); H.render(); return true; }
      return false;
    }
    function keydown(e) {
      if (e.key !== 'Enter') return false;
      if (e.target.id === 'st-out') { e.preventDefault(); click('st-outadd'); return true; }
      if (e.target.id === 'ch-term') { e.preventDefault(); click('ch-tadd'); return true; }
      if (e.target.id === 'st-nt' && addU !== null) { e.preventDefault(); click('st-ladd', String(addU)); return true; }
      return false;
    }
    function onRoute() { if (S.route.name !== 'scourse') { tab = 'info'; addU = null; confirmDel = false; qed = null; qd = null; } }

    return { overview: overview, subs: subsPage, codes: codesPage, channel: channelPage, stats: statsPage, editor: editor, click: click, input: input, change: change, keydown: keydown, onRoute: onRoute, title: function (id) { var c = byId(id); return c ? c.title : ''; } };
  };
})();
