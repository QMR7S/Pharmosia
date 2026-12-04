/* Pharmosia — owner's question bank page in live mode (/api/control/qbank*), behind the admin MFA session.
   Subjects (by field and stage, each with its current curriculum label) → sets (general, ministerial-style,
   clinical cases) → questions (single answer or true/false) with explanation and reference. Sets written for an
   older curriculum stay, marked "previous curriculum"; answered questions are retired rather than erased. */
'use strict';
(function () {
  window.PH_LQBA = function (H, LO) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill;
    function call(p, opt) { return window.PH_API.call(p, opt || { timeout: 20000 }).then(function (r) { LO.guard(r); return r; }); }
    function post(p, b) { return call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), timeout: 20000 }); }
    var FIELD = 'pharm';
    var TYPES = [['general', ['عامة', 'General'], 'quiz', 'k-indigo'], ['ministerial', ['بنمط الوزاري', 'Ministerial-style'], 'review', 'k-gold'], ['cases', ['حالات سريرية', 'Clinical cases'], 'stethoscope', 'k-rose']];
    var LVL = [null, ['سهل', 'Easy'], ['متوسط', 'Medium'], ['متقدم', 'Hard']];
    var REASON = { wrong: ['الإجابة خاطئة', 'Wrong answer'], unclear: ['غير واضح', 'Unclear'], typo: ['خطأ إملائي', 'Typo'], other: ['خارج المنهج / أخرى', 'Off-syllabus / other'] };
    var SUGGEST = ['Pharmacology', 'Pharmaceutics', 'Pharmaceutical Chemistry', 'Pharmacognosy', 'Clinical Pharmacy', 'Microbiology', 'Biochemistry', 'Toxicology', 'Pharmacy Practice', 'Physiology', 'Pathology', 'Therapeutics'];
    var st = { view: null, set: null, busy: false, err: '', subj: null, sform: null, qform: null, cform: null, del: null };
    function D() { return LO.qb || null; }
    function T(p) { return H.tx(p); }
    function typeOf(k) { return TYPES.find(function (t) { return t[0] === k; }) || TYPES[0]; }
    function errText(r) {
      var e = r && r.data && r.data.error;
      return ({ invalid_input: L('تحقق من الحقول: النص مطلوب، الخيارات مختلفة (٢ إلى ٦) والإجابة الصحيحة محددة.', 'Check the fields: text is required, options must differ (2–6) and the right answer must be chosen.'), set_empty: L('أضف سؤالاً واحداً على الأقل قبل النشر.', 'Add at least one question before publishing.'), subject_has_sets: L('لا يمكن حذف مادة فيها مجموعات. أرشف المجموعات أو أوقف المادة.', 'A subject with sets can’t be deleted. Archive the sets or switch the subject off.'), last_question: L('هذا آخر سؤال في مجموعة منشورة. أخفِ المجموعة أولاً.', 'This is the last question of a published set. Unpublish the set first.'), invalid_case: L('الحالة غير موجودة في هذه المجموعة.', 'That case isn’t in this set.'), too_many: L('وصلت الحد الأعلى.', 'Limit reached.'), rate_limited: L('طلبات كثيرة. انتظر دقيقة.', 'Too many requests. Wait a minute.') })[e] || LO.error(r, S.lang);
    }
    function fail(r) { st.busy = false; st.err = errText(r); H.haptic('err'); H.render(); }
    function reload() { LO.drop(['qb']); LO.need(['qb'], function () { H.render(); }); }
    function loadSet(id) {
      st.view = id; st.set = null; st.err = '';
      return call('/api/control/qbank/set?id=' + encodeURIComponent(id)).then(function (r) { if (st.view !== id) return; st.set = r.ok ? r.data : { error: true }; H.render(); });
    }
    function field(id, lab, val, ph, attrs) { return '<label class="lab" for="' + id + '">' + lab + '</label><div class="fld"><input id="' + id + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '" dir="auto"' + (attrs || '') + '></div>'; }
    function area(id, lab, val, rows, max, ph, attrs) { return '<label class="lab" for="' + id + '">' + lab + '</label><div class="fld ta"><textarea id="' + id + '" rows="' + rows + '" maxlength="' + max + '" dir="auto" placeholder="' + esc(ph || '') + '"' + (attrs || '') + '>' + esc(val || '') + '</textarea></div>'; }
    function chips(act, cur, list) { return '<div class="chips fixed wrap">' + list.map(function (o) { return '<button type="button" class="chip" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    function errP() { return st.err ? '<p class="err" role="alert">' + ic('warn') + esc(st.err) + '</p>' : ''; }
    function loading() { return '<div class="empty glass card"><span class="ti">' + ic('clock', 'xl') + '</span><h3>' + L('جارٍ التحميل…', 'Loading…') + '</h3></div>'; }

    /* ---------------- home: access, reports, subjects and their sets ---------------- */
    function page() {
      if (st.view) return setPage();
      var d = D(); if (!d) return loading();
      if (d.error) return '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small">' + L('تعذّر تحميل بنك الأسئلة.', 'Couldn’t load the question bank.') + '</div></div>';
      var t = d.totals || {}, subs = (d.subjects || []).filter(function (s) { return s.field === FIELD; });
      var head = '<section class="card glass stack" data-key="qa-sum"><div class="row between wrap"><span class="row"><span class="ic k-indigo">' + ic('quiz') + '</span><b>' + L('بنك أسئلة الصيدلة', 'Pharmacy question bank') + '</b></span><a class="btn sm" href="#qbank">' + ic('eye', 's') + L('معاينة كطالب', 'Preview as a student') + '</a></div>' +
        '<div class="la-kpis"><span><b class="num">' + n(t.questions || 0) + '</b><span class="xs muted">' + L('سؤال منشور وفعّال', 'active questions') + '</span></span><span><b class="num">' + n(t.students || 0) + '</b><span class="xs muted">' + L('طالب حلّ', 'students') + '</span></span><span><b class="num">' + n(t.answers || 0) + '</b><span class="xs muted">' + L('إجابة', 'answers') + '</span></span></div>' +
        '</section>' + importCard() + accessCard();
      var reps = (d.reports || []).length ? '<section class="card glass stack" data-key="qa-reps"><h2 class="eyebrow">' + ic('warn', 's') + L('بلاغات الطلاب', 'Student reports') + ' <span class="num">(' + n(d.reports.length) + ')</span></h2>' + d.reports.map(function (r) {
        return '<div class="qa-rep stack" data-key="qr-' + r.id + '"><div class="row between wrap"><span class="pill k-rose plain">' + T(REASON[r.reason] || REASON.other) + '</span><span class="xs muted">' + esc(r.set_title) + '</span></div><p class="small" dir="auto">' + esc(r.stem.slice(0, 180)) + '</p>' + (r.note ? '<p class="xs muted" dir="auto">“' + esc(r.note) + '”</p>' : '') +
          '<div class="row wrap"><button type="button" class="gbtn sm" data-act="qa-openq" data-v="' + r.set_id + '|' + r.question_id + '">' + ic('edit', 's') + L('افتح السؤال', 'Open question') + '</button><button type="button" class="btn sm" data-act="qa-rep" data-v="' + r.id + '|fixed">' + ic('checkc', 's') + L('تم الإصلاح', 'Fixed') + '</button><button type="button" class="btn sm" data-act="qa-rep" data-v="' + r.id + '|dismissed">' + L('تجاهل', 'Dismiss') + '</button></div></div>';
      }).join('') + '</section>' : '';
      var stages = {}; subs.forEach(function (s) { (stages[s.stage] = stages[s.stage] || []).push(s); });
      var list = Object.keys(stages).sort().map(function (sg) {
        return '<section class="stack" data-key="qa-st' + sg + '"><h2 class="eyebrow">' + L('المرحلة ' + n(+sg), 'Stage ' + sg) + '</h2>' + stages[sg].map(subjectCard).join('') + '</section>';
      }).join('');
      var add = st.sform && !st.sform.id ? subjectForm() : '<button type="button" class="gbtn la-add" data-act="qa-snew">' + ic('plus', 's') + L('إضافة مادة', 'Add a subject') + '</button>';
      return '<div class="stack lp qa">' + errP() + head + reps + (subs.length ? list : '<div class="empty glass card"><span class="ti">' + ic('book', 'xl') + '</span><h3>' + L('ابدأ بإضافة مادة', 'Start by adding a subject') + '</h3><p class="muted small">' + L('كل مادة تتبع مرحلة دراسية ولها «نسخة منهج». عند تغيّر المنهج الوزاري غيّر النسخة، فتُعلَّم المجموعات القديمة «منهج سابق» دون حذفها.', 'Each subject belongs to a stage and has a “curriculum version”. When the ministry curriculum changes, update the version: older sets are marked “previous curriculum”, never deleted.') + '</p></div>') + add +
        '<p class="xs muted">' + ic('shield', 's') + ' ' + L('الكتابة في بنك الأسئلة للمالك فقط. الأسئلة بنمط الوزاري تحاكي الأسلوب وليست أوراقاً رسمية. كل تعديل يُسجَّل في سجل التدقيق.', 'Only the owner writes to the bank. Ministerial-style papers imitate the style; they are not official papers. Every change is audited.') + '</p></div>';
    }
    function importCard() {
      var b = (D() || {}).bundle; if (!b) return '';
      var done = b.imported >= b.questions, run = st.imp;
      return '<section class="card glass stack" data-key="qa-imp"><div class="row between wrap"><b>' + ic('download', 's') + L('الأسئلة والحالات الجاهزة', 'Prepared questions & cases') + '</b>' + (done ? pill('k-green', 'checkc', L('مستوردة', 'Imported')) : '') + '</div>' +
        '<p class="small muted">' + L(n(b.mcq) + ' سؤال اختيار من متعدد في ' + n(b.sets - b.cases) + ' فصلاً، و' + n(b.cases) + ' حالة سريرية على دفعات، مع ' + n(b.figures) + ' صور (تخطيط قلب، منحنيات، وصفة). تُنشر مجانية وتقدر تقفل ما تريد.', b.mcq + ' MCQs in ' + (b.sets - b.cases) + ' chapters and ' + b.cases + ' staged clinical cases with ' + b.figures + ' figures. Published as free; lock whatever you like.') + '</p>' +
        '<p class="xs muted">' + ic('info', 's') + ' ' + L('كُتبت من المراجع المعتمدة (Katzung، Rang & Dale، Lippincott، Goodman & Gilman، DiPiro، BNF) ويُنصح بمراجعة أستاذ مختص، خصوصاً الجرعات.', 'Written from standard references (Katzung, Rang & Dale, Lippincott, Goodman & Gilman, DiPiro, BNF); a specialist review is advised, especially doses.') + '</p>' +
        (run ? '<div class="bar"><i class="' + H.w5(Math.round(run.part / run.parts * 100)) + '"></i></div><p class="xs muted">' + L('جارٍ الاستيراد… ' + n(run.part) + ' من ' + n(run.parts), 'Importing… ' + run.part + ' of ' + run.parts) + '</p>'
          : '<div class="row wrap"><button type="button" class="gbtn sm" data-act="qa-import" data-v="0">' + ic('download', 's') + (done ? L('استيراد الجديد فقط', 'Import new items only') : L('استيراد الآن', 'Import now')) + '</button>' + (done ? '<button type="button" class="btn sm" data-act="qa-import" data-v="1">' + ic('refresh', 's') + L('تحديث النصوص من المصدر', 'Refresh texts from the source') + '</button>' : '') + '</div>' + (done ? '<p class="xs muted">' + L('«تحديث النصوص» يستبدل نص الأسئلة المستوردة بنسخة المصدر (تعديلاتك عليها تُستبدل). الإعدادات والأقفال لا تتغير.', '“Refresh texts” replaces imported question texts with the source version (your edits to them are replaced). Settings and locks stay.') + '</p>' : '')) + '</section>';
    }
    function accessCard() {
      var d = D(), f = st.pform || (st.pform = { price_text: d.price_text || '', pay_note: d.pay_note || '' }), c = d.codes || {}, sets = d.sets || [], locked = sets.filter(function (x) { return !x.free && x.status === 'published'; }).length;
      return '<section class="card glass stack" data-key="qa-acc"><div class="row between wrap"><b>' + ic('key', 's') + L('الاشتراك والأقفال', 'Subscription & locks') + '</b>' + pill(locked ? 'k-gold' : 'k-green', locked ? 'lock' : 'gift', locked ? L(n(locked) + ' مقفلة', locked + ' locked') : L('كل البنك مجاني الآن', 'Whole bank free now')) + '</div>' +
        '<p class="xs muted">' + L('اقفل أي مجموعة أو حالة من القائمة أدناه (زر القفل بجانبها)، أو كل البنك مرة واحدة. المقفل يفتح للطالب بكود اشتراك واحد بلا مدة؛ الدفع خارج المنصة.', 'Lock any set or case below (the lock next to it), or the whole bank at once. Locked items open for a student with one subscription code, no time limit; payment happens outside the platform.') + '</p>' +
        '<div class="row wrap"><button type="button" class="btn sm" data-act="qa-lockall" data-v="0">' + ic('lock', 's') + L('اقفل كل البنك', 'Lock the whole bank') + '</button><button type="button" class="btn sm" data-act="qa-lockall" data-v="1">' + ic('gift', 's') + L('افتح كل البنك مجاناً', 'Open the whole bank free') + '</button></div>' +
        (st.lockAsk != null ? '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><div class="grow small">' + (st.lockAsk === 0 ? L('قفل كل المجموعات والحالات؟ لن يراها إلا المشتركون.', 'Lock every set and case? Only subscribers will open them.') : L('فتح كل البنك مجاناً للجميع؟', 'Open the whole bank free for everyone?')) + '</div><div class="row"><button type="button" class="btn sm" data-act="qa-delno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="gbtn sm" data-act="qa-lockyes">' + L('تأكيد', 'Confirm') + '</button></div></div>' : '') +
        field('qa-price', L('سعر الاشتراك (يظهر للطلاب)', 'Subscription price (shown to students)'), f.price_text, L('مثال: 15,000 دينار — اشتراك دائم', 'e.g. 15,000 IQD — lifetime'), ' maxlength="120" data-qa-p="price_text"') +
        area('qa-pay', L('طريقة الدفع والحصول على الكود', 'How to pay and get the code'), f.pay_note, 2, 600, L('مثال: ادفع عبر زين كاش للرقم … ثم راسلنا على تيليجرام @… لتستلم الكود.', 'e.g. Pay by Zain Cash to … then message us on Telegram @… to receive your code.'), ' data-qa-p="pay_note"') +
        '<div class="row wrap"><button type="button" class="btn sm" data-act="qa-psave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ السعر والطريقة', 'Save price & method') + '</button></div>' +
        '<hr class="qa-hr"><div class="row between wrap"><b class="small">' + L('أكواد الاشتراك', 'Subscription codes') + '</b><span class="xs muted">' + L('صادرة ' + n(c.issued || 0) + ' · مستخدمة ' + n(c.redeemed || 0) + ' · ملغاة ' + n(c.revoked || 0), (c.issued || 0) + ' issued · ' + (c.redeemed || 0) + ' used · ' + (c.revoked || 0) + ' revoked') + '</span></div>' +
        '<div class="row wrap qa-issue"><span class="small">' + L('العدد', 'How many') + '</span>' + chips('qa-ccount', st.ccount || 1, [[1, '1'], [3, '3'], [5, '5'], [10, '10']]) + '</div>' +
        field('qa-cnote', L('ملاحظة لك (اختياري)', 'Note for you (optional)'), st.cnote || '', L('مثال: اسم الطالب أو رقم الدفعة', 'e.g. the student’s name or payment ref'), ' maxlength="120" data-qa-cn="1"') +
        '<div class="row wrap"><button type="button" class="gbtn sm" data-act="qa-issue"' + (st.busy ? ' disabled' : '') + '>' + ic('key', 's') + L('إصدار الأكواد', 'Issue codes') + '</button><button type="button" class="btn sm" data-act="qa-codes">' + ic('list', 's') + (st.codes ? L('إخفاء السجل', 'Hide list') : L('سجل الأكواد', 'Codes list')) + '</button></div>' +
        (st.issued ? '<div class="alert k-green qa-codes"><span class="ic">' + ic('key') + '</span><div class="grow stack"><b class="small">' + L('انسخ الأكواد الآن — لن تظهر مرة أخرى', 'Copy the codes now — they will not be shown again') + '</b>' + st.issued.map(function (x) { return '<code class="qa-code" dir="ltr">' + esc(x.code) + '</code>'; }).join('') + '<div class="row"><button type="button" class="btn sm" data-act="qa-copy">' + ic('copy', 's') + L('نسخ الكل', 'Copy all') + '</button><button type="button" class="linkbtn sm" data-act="qa-hidecodes">' + L('تم، أخفِها', 'Done, hide') + '</button></div></div></div>' : '') +
        (st.codes ? (st.codes.length ? '<div class="stack qa-clist">' + st.codes.map(function (x) { return '<div class="row between wrap qa-crow"><span class="small">' + (x.note ? esc(x.note) : L('بدون ملاحظة', 'No note')) + '<span class="xs muted d-block">' + (x.revoked_at ? L('ملغى', 'Revoked') : x.redeemed_at ? L('استخدمه: ', 'Used by: ') + esc(x.student || '—') : L('لم يُستخدم بعد', 'Not used yet')) + '</span></span>' + (x.revoked_at ? '' : '<button type="button" class="linkbtn xs" data-act="qa-crevoke" data-v="' + x.id + '">' + L('إلغاء الكود', 'Revoke') + '</button>') + '</div>'; }).join('') + '</div>' : '<p class="xs muted">' + L('لا أكواد بعد.', 'No codes yet.') + '</p>') : '') + '</section>';
    }
    function subjectCard(s) {
      var d = D(), sets = (d.sets || []).filter(function (x) { return x.subject_id === s.id && x.status !== 'archived'; }), arch = (d.sets || []).filter(function (x) { return x.subject_id === s.id && x.status === 'archived'; }).length;
      if (st.sform && st.sform.id === s.id) return subjectForm();
      return '<article class="card glass stack qa-sub' + (s.active ? '' : ' off') + '" data-key="qs-' + s.id + '"><div class="row between wrap"><span><b dir="auto">' + esc(s.name) + '</b><span class="xs muted d-block">' + L('المنهج: ', 'Curriculum: ') + '<bdi>' + esc(s.curriculum) + '</bdi>' + (s.ministerial ? ' · ' + L('مادة وزارية', 'Ministerial subject') : '') + '</span></span><span class="row">' + (s.active ? '' : pill('k-slate', 'pause', L('موقوفة', 'Off'))) +
        '<button type="button" class="ibtn sm" data-act="qa-sedit" data-v="' + s.id + '" aria-label="' + L('تعديل', 'Edit') + '">' + ic('edit', 's') + '</button>' + (sets.length || arch ? '' : '<button type="button" class="ibtn sm" data-act="qa-sdel" data-v="' + s.id + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button>') + '</span></div>' +
        (st.del === 's' + s.id ? confirmBox(L('حذف المادة «' + esc(s.name) + '»؟', 'Delete the subject “' + esc(s.name) + '”?'), 'qa-sdelyes', s.id) : '') +
        (sets.length ? '<div class="stack qa-sets">' + TYPES.map(function (t) { var g = sets.filter(function (x) { return x.type === t[0]; }); return g.length ? '<b class="xs muted">' + T(t[1]) + ' · ' + n(g.length) + '</b>' + g.map(setRow).join('') : ''; }).join('') + '</div>' : '') + (arch ? '<p class="xs muted">' + L(n(arch) + ' مجموعة مؤرشفة', arch + ' archived') + '</p>' : '') +
        (st.newSet === s.id ? newSetForm(s) : '<button type="button" class="btn sm" data-act="qa-setnew" data-v="' + s.id + '">' + ic('plus', 's') + L('مجموعة أسئلة', 'Question set') + '</button>') + '</article>';
    }
    function setRow(x) {
      var t = typeOf(x.type);
      return '<div class="qa-setw fixed"><button type="button" class="ibtn sm qa-lock' + (x.free ? '' : ' on') + '" data-act="qa-lock" data-v="' + x.id + '" aria-pressed="' + !x.free + '" aria-label="' + (x.free ? L('مجانية — اضغط للقفل', 'Free — tap to lock') : L('مقفلة — اضغط للفتح', 'Locked — tap to open')) + '" title="' + (x.free ? L('مجانية', 'Free') : L('مقفلة', 'Locked')) + '">' + ic(x.free ? 'gift' : 'lock', 's') + '</button><button type="button" class="qa-set glass fixed" data-act="qa-open" data-v="' + x.id + '"><span class="tile-ic ' + t[3] + '">' + ic(t[2], 's') + '</span><span class="grow"><b dir="auto">' + esc(x.title) + '</b><span class="xs muted d-block">' + T(t[1]) + ' · ' + T(LVL[x.level]) + ' · ' + L(n(x.count) + ' سؤال', x.count + ' questions') + (x.attempts ? ' · ' + L(n(x.attempts) + ' محاولة', x.attempts + ' attempts') : '') + '</span></span>' +
        (x.reports ? pill('k-rose', 'warn', n(x.reports)) : '') + (x.outdated ? pill('k-slate', 'clock', L('منهج سابق', 'Prev. curriculum')) : '') + (x.status === 'published' ? pill('k-green', 'checkc', L('منشورة', 'Live')) : pill('k-gold', 'edit', L('مسودة', 'Draft'))) + ic('chev', 'dir-chev s') + '</button></div>';
    }
    function confirmBox(msg, act, v) { return '<div class="alert k-red ac-confirm"><span class="ic">' + ic('trash') + '</span><div class="grow small">' + msg + '</div><div class="row"><button type="button" class="btn sm" data-act="qa-delno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="dbtn sm" data-act="' + act + '" data-v="' + v + '">' + L('تأكيد', 'Confirm') + '</button></div></div>'; }
    function subjectForm() {
      var f = st.sform, cur = f.id ? (D().subjects || []).find(function (s) { return s.id === f.id; }) : null;
      return '<section class="card glass stack qa-form" data-key="qa-sf"><h3>' + (f.id ? L('تعديل المادة', 'Edit subject') : L('مادة جديدة — الصيدلة', 'New subject — Pharmacy')) + '</h3>' +
        '<b class="small">' + L('المرحلة', 'Stage') + '</b>' + chips('qa-sstage', f.stage, [1, 2, 3, 4, 5].map(function (k) { return [k, L('المرحلة ' + n(k), 'Stage ' + k)]; })) +
        field('qa-sname', L('اسم المادة', 'Subject name'), f.name, L('مثال: Pharmacology I', 'e.g. Pharmacology I'), ' maxlength="80" data-qa-s="name"') +
        (f.id ? '' : '<div class="chips fixed wrap qa-sug">' + SUGGEST.map(function (x) { return '<button type="button" class="chip sm" data-act="qa-sug" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>') +
        field('qa-scur', L('نسخة المنهج الحالية', 'Current curriculum version'), f.curriculum, '2025-2026', ' maxlength="24" data-qa-s="curriculum"') +
        (cur && f.curriculum.trim() !== cur.curriculum ? '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><span class="t small">' + L('بعد الحفظ ستُعلَّم مجموعات هذه المادة المكتوبة لنسخة «' + esc(cur.curriculum) + '» بأنها «منهج سابق»: تبقى للتدريب وتُستبعد من امتحانات النمط الوزاري المؤقتة.', 'After saving, this subject’s sets written for “' + esc(cur.curriculum) + '” become “previous curriculum”: still practisable, excluded from timed ministerial-style exams.') + '</span></div>' : '') +
        '<label class="chk"><input type="checkbox" data-qa-sc="ministerial"' + (f.ministerial ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="small">' + L('مادة يشملها الامتحان الوزاري', 'Covered by the ministerial exam') + '</span></label>' +
        (f.id ? '<label class="chk"><input type="checkbox" data-qa-sc="active"' + (f.active ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="small">' + L('ظاهرة للطلاب', 'Visible to students') + '</span></label>' : '') +
        errP() + '<div class="row"><button type="button" class="gbtn" data-act="qa-ssave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ', 'Save') + '</button><button type="button" class="btn" data-act="qa-scancel">' + L('إلغاء', 'Cancel') + '</button></div></section>';
    }
    function newSetForm(s) {
      var f = st.nform;
      return '<div class="stack qa-form" data-key="qa-nf">' + field('qa-ntitle', L('عنوان المجموعة', 'Set title'), f.title, L('مثال: أدوية الجهاز العصبي الذاتي', 'e.g. Autonomic drugs'), ' maxlength="120" data-qa-n="title"') +
        '<b class="small">' + L('النوع', 'Type') + '</b>' + chips('qa-ntype', f.type, TYPES.map(function (t) { return [t[0], ic(t[2], 's') + T(t[1])]; })) +
        '<b class="small">' + L('المستوى', 'Level') + '</b>' + chips('qa-nlvl', f.level, [[1, T(LVL[1])], [2, T(LVL[2])], [3, T(LVL[3])]]) +
        errP() + '<div class="row"><button type="button" class="gbtn sm" data-act="qa-nsave" data-v="' + s.id + '"' + (st.busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('إنشاء كمسودة', 'Create as draft') + '</button><button type="button" class="btn sm" data-act="qa-ncancel">' + L('إلغاء', 'Cancel') + '</button></div></div>';
    }

    /* ---------------- one set: settings, cases, questions ---------------- */
    function setPage() {
      var d = st.set; if (!d) return loading();
      if (d.error) return '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small">' + L('تعذّر تحميل المجموعة.', 'Couldn’t load the set.') + '</div><button type="button" class="btn sm" data-act="qa-back">' + L('رجوع', 'Back') + '</button></div>';
      var s = d.set, t = typeOf(s.type), f = st.eform || (st.eform = { title: s.title, type: s.type, level: s.level, free: !!s.free, minutes: s.minutes || '' });
      var settings = '<section class="card glass stack" data-key="qa-set"><div class="row between wrap"><button type="button" class="linkbtn small" data-act="qa-back">' + ic('back', 'dir s') + L('كل المواد', 'All subjects') + '</button><span class="row">' + (s.status === 'published' ? pill('k-green', 'checkc', L('منشورة للطلاب', 'Live for students')) : s.status === 'archived' ? pill('k-slate', 'archive', L('مؤرشفة', 'Archived')) : pill('k-gold', 'edit', L('مسودة — لا يراها الطلاب', 'Draft — hidden from students'))) + '</span></div>' +
        '<span class="xs muted">' + esc(s.subject) + ' · ' + L('منهج ', 'Curriculum ') + '<bdi>' + esc(s.curriculum) + '</bdi>' + (s.outdated ? ' — ' + L('المنهج الحالي للمادة ', 'subject now on ') + '<bdi>' + esc(s.subject_curriculum) + '</bdi>' : '') + '</span>' +
        (s.outdated ? '<div class="alert k-gold"><span class="ic">' + ic('clock') + '</span><span class="t small grow">' + L('هذه المجموعة لمنهج سابق. راجع أسئلتها، ثم انقلها للمنهج الحالي إذا بقيت صحيحة.', 'This set is for a previous curriculum. Review it, then move it to the current one if it still holds.') + '</span><button type="button" class="btn sm" data-act="qa-curnow">' + L('اعتمدها للمنهج الحالي', 'Mark as current') + '</button></div>' : '') +
        field('qa-etitle', L('العنوان', 'Title'), f.title, '', ' maxlength="120" data-qa-e="title"') +
        '<b class="small">' + L('النوع', 'Type') + '</b>' + chips('qa-etype', f.type, TYPES.map(function (x) { return [x[0], ic(x[2], 's') + T(x[1])]; })) +
        '<b class="small">' + L('المستوى', 'Level') + '</b>' + chips('qa-elvl', f.level, [[1, T(LVL[1])], [2, T(LVL[2])], [3, T(LVL[3])]]) +
        field('qa-emin', L('مدة الامتحان بالدقائق (فارغ = دقيقة لكل سؤال)', 'Exam minutes (empty = one per question)'), f.minutes, '', ' inputmode="numeric" maxlength="3" data-qa-e="minutes"') +
        '<label class="chk"><input type="checkbox" data-qa-ec="free"' + (f.free ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="small">' + L('مجانية (تبقى مفتوحة حتى لو صار الوصول «عيّنة + مشتركين»)', 'Free (stays open even in “sample + subscribers” mode)') + '</span></label>' +
        errP() + '<div class="row wrap"><button type="button" class="btn sm" data-act="qa-esave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ الإعدادات', 'Save settings') + '</button>' +
        (s.status === 'published' ? '<button type="button" class="btn sm" data-act="qa-status" data-v="draft">' + ic('eyeoff', 's') + L('إخفاء (مسودة)', 'Unpublish') + '</button>' : '<button type="button" class="gbtn sm" data-act="qa-status" data-v="published"' + (d.questions.length ? '' : ' disabled') + '>' + ic('send', 's') + L('نشر للطلاب', 'Publish') + '</button>') +
        '<span class="grow"></span><button type="button" class="ibtn sm" data-act="qa-setdel" aria-label="' + L('حذف أو أرشفة', 'Delete or archive') + '">' + ic('trash', 's') + '</button></div>' +
        (st.del === 'set' ? confirmBox(s.status === 'published' || d.questions.some(function (q) { return q.answered; }) ? L('هذه المجموعة لها إجابات طلاب، ستُؤرشف (تختفي) ولن تُحذف.', 'This set has student answers; it will be archived (hidden), not deleted.') : L('حذف المجموعة وكل أسئلتها نهائياً؟', 'Delete the set and all its questions?'), 'qa-setdelyes', s.id) : '') + '</section>';
      var cases = (s.type === 'cases' || d.cases.length) ? '<section class="card glass stack" data-key="qa-cases"><h2 class="eyebrow">' + ic('stethoscope', 's') + L('الحالات', 'Cases') + '</h2><p class="xs muted">' + L('اكتب الحالة مرة واحدة ثم اربط بها أسئلتها.', 'Write a case once, then link its questions to it.') + '</p>' + d.cases.map(function (c, i) {
        if (st.cform && st.cform.id === c.id) return caseForm();
        return '<div class="qa-case stack" data-key="qc-' + c.id + '"><div class="row between"><b>' + (c.title ? esc(c.title) : L('الحالة ', 'Case ') + n(i + 1)) + '</b><span class="row"><button type="button" class="ibtn sm" data-act="qa-cedit" data-v="' + c.id + '" aria-label="' + L('تعديل', 'Edit') + '">' + ic('edit', 's') + '</button><button type="button" class="ibtn sm" data-act="qa-cdel" data-v="' + c.id + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></span></div><p class="small" dir="auto">' + esc(c.body).replace(/\n/g, '<br>') + '</p>' + (st.del === 'c' + c.id ? confirmBox(L('حذف الحالة؟ أسئلتها تبقى بدون حالة.', 'Delete the case? Its questions stay, without a case.'), 'qa-cdelyes', c.id) : '') + '</div>';
      }).join('') + (st.cform && !st.cform.id ? caseForm() : '<button type="button" class="btn sm" data-act="qa-cnew">' + ic('plus', 's') + L('حالة جديدة', 'New case') + '</button>') + '</section>' : '';
      var qs = '<section class="stack" data-key="qa-qs"><h2 class="eyebrow">' + L('الأسئلة', 'Questions') + ' <span class="num">(' + n(d.questions.length) + ')</span></h2>' + d.questions.map(qCard).join('') +
        (st.qform && !st.qform.id ? qForm() : '<button type="button" class="gbtn la-add" data-act="qa-qnew">' + ic('plus', 's') + L('إضافة سؤال', 'Add a question') + '</button>') + '</section>';
      return '<div class="stack lp qa">' + settings + cases + qs + '</div>';
    }
    function letter(k) { return (S.lang === 'ar' ? 'أبجدهو' : 'ABCDEF').charAt(k); }
    function qCard(q, i) {
      if (st.qform && st.qform.id === q.id) return qForm();
      var c = q.case_id ? st.set.cases.find(function (x) { return x.id === q.case_id; }) : null, last = st.set.questions.length - 1;
      return '<article class="card glass stack qa-q' + (st.focus === q.id ? ' hl' : '') + '" data-key="qq-' + q.id + '"><div class="row between"><span class="row"><span class="la-rank num">' + n(i + 1) + '</span>' + (q.kind === 'tf' ? pill('k-sky', 'checkc', L('صح/خطأ', 'True/false')) : '') + (c ? pill('k-rose', 'stethoscope', c.title ? esc(c.title) : L('حالة', 'Case')) : '') + (q.reports ? pill('k-rose', 'warn', L(n(q.reports) + ' بلاغ', q.reports + ' report' + (q.reports > 1 ? 's' : ''))) : '') + '</span>' +
        '<span class="xs muted">' + (q.answered ? L(n(q.answered) + ' طالب · ', q.answered + ' students · ') + (q.rate != null ? n(q.rate) + '% ' + L('صحيح', 'right') : '') : L('لم يُحل بعد', 'Not answered yet')) + '</span></div>' +
        '<p dir="auto"><b>' + esc(q.stem) + '</b></p><ol class="qa-opts">' + q.options.map(function (o, k) { var ok = q.answer.indexOf(k) >= 0; return '<li class="' + (ok ? 'ok' : '') + '"><span class="ans-k">' + letter(k) + '</span><span dir="auto">' + esc(o) + '</span>' + (ok ? ic('checkc', 's') : '') + '</li>'; }).join('') + '</ol>' +
        (q.explanation ? '<p class="small muted" dir="auto">' + ic('info', 's') + ' ' + esc(q.explanation) + '</p>' : '') + (q.reference ? '<p class="xs muted" dir="auto">' + ic('book', 's') + ' ' + esc(q.reference) + '</p>' : '') +
        (st.del === 'q' + q.id ? confirmBox(q.answered ? L('لهذا السؤال إجابات طلاب: سيُسحب من البنك وتبقى إحصاءاتهم.', 'Students answered this: it will be retired; their history stays.') : L('حذف السؤال؟', 'Delete the question?'), 'qa-qdelyes', q.id) :
          '<div class="row wrap"><button type="button" class="btn sm" data-act="qa-qedit" data-v="' + q.id + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</button><span class="grow"></span><button type="button" class="ibtn sm" data-act="qa-qmove" data-v="' + q.id + '|-1" aria-label="' + L('للأعلى', 'Move up') + '"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevu', 's') + '</button><button type="button" class="ibtn sm" data-act="qa-qmove" data-v="' + q.id + '|1" aria-label="' + L('للأسفل', 'Move down') + '"' + (i === last ? ' disabled' : '') + '>' + ic('chev', 's') + '</button><button type="button" class="ibtn sm" data-act="qa-qdel" data-v="' + q.id + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>') + '</article>';
    }
    function blankQ(kind) { return { id: null, kind: kind || 'single', stem: '', options: kind === 'tf' ? [L('صح', 'True'), L('خطأ', 'False')] : ['', '', '', ''], answer: null, answers: [], explanation: '', pearl: '', reference: '', case_id: st.lastCase || '' }; }
    function fromQ(q, resolve) { return { id: q.id, kind: q.kind, stem: q.stem, options: q.options.slice(), answer: q.kind === 'multi' ? null : q.answer[0], answers: q.kind === 'multi' ? q.answer.slice() : [], explanation: q.explanation || '', pearl: q.pearl || '', reference: q.reference || '', case_id: q.case_id || '', resolve: resolve, hasRat: !!(q.rationale && q.rationale.length) }; }
    function qForm() {
      var f = st.qform, cases = st.set.cases, reps = f.id ? (st.set.questions.find(function (q) { return q.id === f.id; }) || {}).reports : 0;
      return '<section class="card glass stack qa-form" data-key="qa-qf"><h3>' + (f.id ? L('تعديل السؤال', 'Edit question') : L('سؤال جديد', 'New question')) + '</h3>' +
        chips('qa-qkind', f.kind, [['single', L('إجابة واحدة', 'One answer')], ['multi', L('اختر كل الصحيح', 'Select all')], ['tf', L('صح أو خطأ', 'True or false')]]) +
        (cases.length ? '<b class="small">' + L('الحالة', 'Case') + '</b>' + chips('qa-qcase', f.case_id || '', [['', L('بدون حالة', 'No case')]].concat(cases.map(function (c, i) { return [c.id, c.title ? esc(c.title) : L('الحالة ', 'Case ') + n(i + 1)]; }))) : '') +
        area('qa-qstem', L('نص السؤال', 'Question'), f.stem, 3, 2000, '', ' data-qa-q="stem"') +
        '<b class="small">' + L('الخيارات — اضغط الحرف لتحديد الإجابة الصحيحة', 'Options — tap the letter to mark the right answer') + '</b>' +
        f.options.map(function (o, k) {
          var ok = f.kind === 'multi' ? (f.answers || []).indexOf(k) >= 0 : f.answer === k;
          return '<div class="row fixed qa-opt"><button type="button" class="ans-k qa-pick' + (ok ? ' on' : '') + '" data-act="qa-qans" data-v="' + k + '" aria-pressed="' + ok + '" aria-label="' + L('الإجابة الصحيحة', 'Right answer') + ' ' + letter(k) + '">' + (ok ? ic('check', 's') : letter(k)) + '</button><div class="fld grow"><input id="qa-o' + k + '" value="' + esc(o) + '" maxlength="500" dir="auto" data-qa-o="' + k + '"' + (f.kind === 'tf' ? '' : ' placeholder="' + L('الخيار ', 'Option ') + letter(k) + '"') + '></div>' +
            (f.kind !== 'tf' && f.options.length > 2 ? '<button type="button" class="ibtn sm" data-act="qa-qrm" data-v="' + k + '" aria-label="' + L('حذف الخيار', 'Remove option') + '">' + ic('x', 's') + '</button>' : '') + '</div>';
        }).join('') +
        (f.kind !== 'tf' && f.options.length < 6 ? '<button type="button" class="linkbtn small" data-act="qa-qadd">' + ic('plus', 's') + L('خيار آخر', 'Another option') + '</button>' : '') +
        area('qa-qwhy', L('الشرح (يظهر بعد الإجابة)', 'Explanation (shown after answering)'), f.explanation, 3, 3000, '', ' data-qa-q="explanation"') +
        area('qa-qpearl', L('معلومة مهمة (اختياري)', 'Key point (optional)'), f.pearl, 2, 2000, '', ' data-qa-q="pearl"') +
        (f.hasRat ? '<p class="xs muted">' + ic('info', 's') + L('لهذا السؤال شرح لكل خيار من المصدر؛ يبقى ما دامت الخيارات نفسها.', 'This question has a per-option explanation from the source; it stays while the options are unchanged.') + '</p>' : '') +
        field('qa-qref', L('المصدر (اختياري)', 'Reference (optional)'), f.reference, L('مثال: Katzung، الفصل 6', 'e.g. Katzung, ch. 6'), ' maxlength="300" data-qa-q="reference"') +
        (reps ? '<label class="chk"><input type="checkbox" data-qa-qc="resolve"' + (f.resolve ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="small">' + L('أغلق بلاغات هذا السؤال كـ«تم الإصلاح»', 'Close this question’s reports as fixed') + '</span></label>' : '') +
        errP() + '<div class="row wrap"><button type="button" class="gbtn" data-act="qa-qsave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ', 'Save') + '</button>' + (f.id ? '' : '<button type="button" class="btn" data-act="qa-qsave" data-v="more"' + (st.busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('حفظ وأضف التالي', 'Save & add next') + '</button>') + '<button type="button" class="linkbtn" data-act="qa-qcancel">' + L('إلغاء', 'Cancel') + '</button></div></section>';
    }
    function caseForm() {
      var f = st.cform;
      return '<div class="stack qa-form" data-key="qa-cf">' + field('qa-ctitle', L('عنوان الحالة (اختياري)', 'Case title (optional)'), f.title, L('مثال: ارتفاع ضغط مع سكري', 'e.g. Hypertension with diabetes'), ' maxlength="120" data-qa-c="title"') +
        area('qa-cbody', L('نص الحالة', 'Case text'), f.body, 5, 4000, L('العمر، الشكوى، الفحوصات، الأدوية الحالية…', 'Age, complaint, findings, current medicines…'), ' data-qa-c="body"') +
        errP() + '<div class="row"><button type="button" class="gbtn sm" data-act="qa-csave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ الحالة', 'Save case') + '</button><button type="button" class="btn sm" data-act="qa-ccancel">' + L('إلغاء', 'Cancel') + '</button></div></div>';
    }

    /* ---------------- actions ---------------- */
    function saveSubject() {
      var f = st.sform; if (st.busy) return;
      var b = { field: FIELD, stage: f.stage, name: (f.name || '').trim(), curriculum: (f.curriculum || '').trim(), ministerial: !!f.ministerial, active: f.active !== false };
      if (!b.stage) { st.err = L('اختر المرحلة.', 'Choose the stage.'); H.haptic('err'); return H.render(); }
      if (!b.name || !b.curriculum) { st.err = L('اكتب اسم المادة ونسخة المنهج.', 'Enter the subject name and curriculum version.'); H.haptic('err'); return H.render(); }
      if (f.id) { b.id = f.id; b.position = f.position || 0; }
      st.busy = true; st.err = ''; H.render();
      post('/api/control/qbank/subject', b).then(function (r) { if (!r.ok) return fail(r); st.busy = false; st.sform = null; H.haptic('ok'); H.say('k-green', 'checkc', L('حُفظت المادة.', 'Subject saved.'), 2000); reload(); });
    }
    function setBody(over) {
      var s = st.set.set, f = st.eform, m = String(f.minutes || '').trim();
      return Object.assign({ id: s.id, subject_id: s.subject_id, title: (f.title || '').trim(), type: f.type, level: +f.level, free: !!f.free, minutes: m ? +m : null, status: s.status, position: s.position }, over || {});
    }
    function saveSet(over, msg) {
      if (st.busy) return; var b = setBody(over);
      if (!b.title) { st.err = L('اكتب عنوان المجموعة.', 'Enter the set title.'); H.haptic('err'); return H.render(); }
      if (b.minutes != null && !(b.minutes >= 1 && b.minutes <= 300)) { st.err = L('المدة بين ١ و٣٠٠ دقيقة.', 'Minutes must be 1–300.'); H.haptic('err'); return H.render(); }
      st.busy = true; st.err = ''; H.render();
      post('/api/control/qbank/set', b).then(function (r) { if (!r.ok) return fail(r); st.busy = false; H.haptic('ok'); H.say('k-green', 'checkc', msg || L('حُفظت الإعدادات.', 'Settings saved.'), 2000); st.eform = null; LO.drop(['qb']); loadSet(b.id); });
    }
    function saveQuestion(more) {
      var f = st.qform; if (st.busy) return;
      var opts = f.options.map(function (o) { return String(o || '').trim(); });
      if (!f.stem.trim()) { st.err = L('اكتب نص السؤال.', 'Write the question.'); H.haptic('err'); return H.render('#qa-qstem'); }
      if (opts.some(function (o) { return !o; })) { st.err = L('املأ كل الخيارات أو احذف الفارغ منها.', 'Fill every option or remove the empty ones.'); H.haptic('err'); return H.render(); }
      var answer = f.kind === 'multi' ? (f.answers || []).filter(function (k) { return k < opts.length; }) : f.answer == null || f.answer >= opts.length ? [] : [f.answer];
      if (!answer.length || (f.kind === 'multi' && answer.length < 2)) { st.err = f.kind === 'multi' ? L('حدّد إجابتين صحيحتين على الأقل بالضغط على حروفها.', 'Mark at least two right answers by tapping their letters.') : L('حدّد الإجابة الصحيحة بالضغط على حرفها.', 'Mark the right answer by tapping its letter.'); H.haptic('err'); return H.render(); }
      var b = { kind: f.kind, stem: f.stem.trim(), options: opts, answer: answer.sort(function (x, y) { return x - y; }), explanation: f.explanation.trim() || null, pearl: (f.pearl || '').trim() || null, reference: f.reference.trim() || null, case_id: f.case_id || null };
      if (f.id) { b.id = f.id; b.resolve_reports = !!f.resolve; } else b.set_id = st.view;
      st.busy = true; st.err = ''; H.render();
      post('/api/control/qbank/question', b).then(function (r) {
        if (!r.ok) return fail(r);
        st.busy = false; H.haptic('ok'); st.lastCase = b.case_id || '';
        var list = st.set.questions, row = { id: r.data.id, set_id: st.view, case_id: b.case_id, kind: b.kind, stem: b.stem, options: opts, answer: b.answer, explanation: b.explanation, pearl: b.pearl, reference: b.reference, rationale: null, answered: 0, rate: null, reports: 0 };
        if (f.id) { var i = list.findIndex(function (q) { return q.id === f.id; }); if (i >= 0) { row.answered = list[i].answered; row.rate = list[i].rate; row.reports = b.resolve_reports ? 0 : list[i].reports; row.rationale = JSON.stringify(list[i].options) === JSON.stringify(opts) ? list[i].rationale : null; row.topic = list[i].topic; row.extra = list[i].extra; list[i] = row; } }
        else list.push(row);
        st.qform = more ? blankQ(f.kind) : null; LO.drop(['qb']);
        H.say('k-green', 'checkc', L('حُفظ السؤال.', 'Question saved.'), 1600); H.render(more ? '#qa-qstem' : null);
      });
    }
    function simple(path, b, after) { if (st.busy) return; st.busy = true; st.err = ''; H.render(); post(path, b).then(function (r) { if (!r.ok) return fail(r); st.busy = false; H.haptic('ok'); after(r); }); }
    function click(a, v, btn) {
      var p;
      switch (a) {
        case 'qa-import':
          if (st.imp) return true; var refresh = v === '1', parts = (D().bundle || {}).parts || 0; if (!parts) return true;
          st.imp = { part: 0, parts: parts }; st.err = ''; H.render();
          (function step(i) {
            if (i >= parts) { st.imp = null; H.haptic('ok'); H.say('k-green', 'checkc', L('اكتمل الاستيراد ونُشرت المجموعات.', 'Import complete; sets published.'), 3000); reload(); return; }
            post('/api/control/qbank/import', { part: i, refresh: refresh }).then(function (r) { if (!r.ok) { st.imp = null; return fail(r); } st.imp.part = i + 1; H.render(); step(i + 1); });
          })(0);
          return true;
        case 'qa-lock': var sx = (D().sets || []).find(function (x) { return x.id === v; }); if (!sx) return true; var nf = sx.free ? 0 : 1; sx.free = nf; H.haptic(); H.render();
          post('/api/control/qbank/lock', { set_id: v, free: nf }).then(function (r) { if (!r.ok) { sx.free = nf ? 0 : 1; return fail(r); } H.say(nf ? 'k-green' : 'k-gold', nf ? 'gift' : 'lock', nf ? L('صارت مجانية.', 'Now free.') : L('قُفلت للمشتركين.', 'Locked for subscribers.'), 1600); }); return true;
        case 'qa-lockall': st.lockAsk = +v; H.render(); return true;
        case 'qa-lockyes': var lf = st.lockAsk; st.lockAsk = null; simple('/api/control/qbank/lock', { free: lf }, function (r) { H.say('k-green', 'checkc', L('تغيّرت ' + n(r.data.changed) + ' مجموعة.', r.data.changed + ' sets changed.'), 2000); reload(); }); return true;
        case 'qa-psave': simple('/api/control/qbank/settings', { price_text: (st.pform.price_text || '').trim() || null, pay_note: (st.pform.pay_note || '').trim() || null }, function () { H.say('k-green', 'checkc', L('حُفظ.', 'Saved.'), 1600); st.pform = null; reload(); }); return true;
        case 'qa-ccount': st.ccount = +v; H.haptic(); H.render(); return true;
        case 'qa-issue': simple('/api/control/qbank/codes/issue', { count: st.ccount || 1, note: (st.cnote || '').trim() || null }, function (r) { st.issued = r.data.codes; st.cnote = ''; st.codes = null; H.render(); reload(); }); return true;
        case 'qa-copy': try { navigator.clipboard.writeText(st.issued.map(function (x) { return x.code; }).join('\n')).then(function () { H.say('k-green', 'copy', L('نُسخت الأكواد.', 'Codes copied.'), 1600); }); } catch (e) { /* */ } return true;
        case 'qa-hidecodes': st.issued = null; H.render(); return true;
        case 'qa-codes': if (st.codes) { st.codes = null; H.render(); return true; } call('/api/control/qbank/codes').then(function (r) { st.codes = r.ok ? r.data.items : []; H.render(); }); return true;
        case 'qa-crevoke': simple('/api/control/qbank/codes/revoke', { id: v }, function () { call('/api/control/qbank/codes').then(function (r) { st.codes = r.ok ? r.data.items : []; H.render(); }); reload(); }); return true;
        case 'qa-access': if (D() && D().access !== v) simple('/api/control/qbank/settings', { access: v }, function () { H.say('k-green', 'checkc', L('حُدّث الوصول.', 'Access updated.'), 2000); reload(); }); return true;
        case 'qa-snew': st.sform = { id: null, stage: null, name: '', curriculum: '', ministerial: false, active: true }; st.err = ''; H.haptic(); H.render('#qa-sname'); return true;
        case 'qa-sedit': var s = (D().subjects || []).find(function (x) { return x.id === v; }); if (s) { st.sform = { id: s.id, stage: s.stage, name: s.name, curriculum: s.curriculum, ministerial: !!s.ministerial, active: !!s.active, position: s.position }; st.err = ''; H.render(); } return true;
        case 'qa-sstage': if (st.sform) { st.sform.stage = +v; H.haptic(); H.render(); } return true;
        case 'qa-sug': if (st.sform) { st.sform.name = v; H.haptic(); H.render('#qa-scur'); } return true;
        case 'qa-ssave': saveSubject(); return true;
        case 'qa-scancel': st.sform = null; st.err = ''; H.render(); return true;
        case 'qa-sdel': st.del = 's' + v; H.render(); return true;
        case 'qa-sdelyes': st.del = null; simple('/api/control/qbank/subject/delete', { id: v }, function () { H.say('k-sky', 'trash', L('حُذفت المادة.', 'Subject deleted.'), 2000); reload(); }); return true;
        case 'qa-delno': st.del = null; H.render(); return true;
        case 'qa-setnew': st.newSet = v; st.nform = { title: '', type: 'general', level: 2 }; st.err = ''; H.haptic(); H.render('#qa-ntitle'); return true;
        case 'qa-ntype': st.nform.type = v; H.haptic(); H.render(); return true;
        case 'qa-nlvl': st.nform.level = +v; H.haptic(); H.render(); return true;
        case 'qa-ncancel': st.newSet = null; st.err = ''; H.render(); return true;
        case 'qa-nsave':
          if (!st.nform.title.trim()) { st.err = L('اكتب عنوان المجموعة.', 'Enter the set title.'); H.haptic('err'); H.render(); return true; }
          simple('/api/control/qbank/set', { subject_id: v, title: st.nform.title.trim(), type: st.nform.type, level: st.nform.level }, function (r) { st.newSet = null; LO.drop(['qb']); st.eform = null; loadSet(r.data.id).then(function () { st.qform = blankQ(); H.render('#qa-qstem'); }); });
          return true;
        case 'qa-open': st.eform = null; st.qform = null; st.cform = null; st.del = null; st.focus = null; loadSet(v); H.render(); window.scrollTo({ top: 0 }); return true;
        case 'qa-openq': p = v.split('|'); st.eform = null; st.cform = null; st.del = null; st.focus = p[1]; loadSet(p[0]).then(function () { var q = st.set && st.set.questions && st.set.questions.find(function (x) { return x.id === p[1]; }); if (q) { st.qform = fromQ(q, true); H.render('#qa-qstem'); } }); H.render(); return true;
        case 'qa-back': st.view = null; st.set = null; st.qform = null; st.cform = null; st.eform = null; st.del = null; st.err = ''; LO.need(['qb'], function () { H.render(); }); H.render(); return true;
        case 'qa-etype': st.eform.type = v; H.haptic(); H.render(); return true;
        case 'qa-elvl': st.eform.level = +v; H.haptic(); H.render(); return true;
        case 'qa-esave': saveSet(); return true;
        case 'qa-status': saveSet({ status: v }, v === 'published' ? L('نُشرت المجموعة للطلاب.', 'Set published.') : L('أُخفيت المجموعة.', 'Set unpublished.')); return true;
        case 'qa-curnow': saveSet({ curriculum: st.set.set.subject_curriculum }, L('اعتُمدت للمنهج الحالي.', 'Now on the current curriculum.')); return true;
        case 'qa-setdel': st.del = 'set'; H.render(); return true;
        case 'qa-setdelyes': st.del = null; simple('/api/control/qbank/set/delete', { id: v }, function (r) { H.say('k-sky', 'trash', r.data.archived ? L('أُرشفت المجموعة.', 'Set archived.') : L('حُذفت المجموعة.', 'Set deleted.'), 2000); st.view = null; st.set = null; reload(); }); return true;
        case 'qa-cnew': st.cform = { id: null, title: '', body: '' }; st.err = ''; H.render('#qa-cbody'); return true;
        case 'qa-cedit': var c = st.set.cases.find(function (x) { return x.id === v; }); if (c) { st.cform = { id: c.id, title: c.title || '', body: c.body }; H.render('#qa-cbody'); } return true;
        case 'qa-ccancel': st.cform = null; st.err = ''; H.render(); return true;
        case 'qa-csave':
          if (!st.cform.body.trim()) { st.err = L('اكتب نص الحالة.', 'Write the case.'); H.haptic('err'); H.render(); return true; }
          simple('/api/control/qbank/case', st.cform.id ? { id: st.cform.id, title: st.cform.title.trim() || null, body: st.cform.body.trim() } : { set_id: st.view, title: st.cform.title.trim() || null, body: st.cform.body.trim() }, function (r) { st.cform = null; st.lastCase = r.data.id; loadSet(st.view); });
          return true;
        case 'qa-cdel': st.del = 'c' + v; H.render(); return true;
        case 'qa-cdelyes': st.del = null; simple('/api/control/qbank/case/delete', { id: v }, function () { if (st.lastCase === v) st.lastCase = ''; loadSet(st.view); }); return true;
        case 'qa-qnew': st.qform = blankQ(); st.err = ''; H.haptic(); H.render('#qa-qstem'); return true;
        case 'qa-qedit': var q = st.set.questions.find(function (x) { return x.id === v; }); if (q) { st.qform = fromQ(q, q.reports > 0); st.err = ''; H.render('#qa-qstem'); } return true;
        case 'qa-qkind': if (st.qform.kind !== v) { var keep = st.qform; st.qform = blankQ(v); st.qform.id = keep.id; st.qform.stem = keep.stem; st.qform.pearl = keep.pearl; st.qform.hasRat = keep.hasRat; if (v !== 'tf' && keep.kind !== 'tf') { st.qform.options = keep.options; } st.qform.explanation = keep.explanation; st.qform.reference = keep.reference; st.qform.case_id = keep.case_id; st.qform.resolve = keep.resolve; } H.haptic(); H.render(); return true;
        case 'qa-qcase': st.qform.case_id = v; H.haptic(); H.render(); return true;
        case 'qa-qans': if (st.qform.kind === 'multi') { var aa = st.qform.answers = st.qform.answers || [], ai = aa.indexOf(+v); if (ai >= 0) aa.splice(ai, 1); else aa.push(+v); } else st.qform.answer = +v; H.haptic(); H.render(); return true;
        case 'qa-qadd': if (st.qform.options.length < 6) { st.qform.options.push(''); H.render('#qa-o' + (st.qform.options.length - 1)); } return true;
        case 'qa-qrm': var k = +v, fo = st.qform; if (fo.options.length > 2) { fo.options.splice(k, 1); if (fo.answer === k) fo.answer = null; else if (fo.answer > k) fo.answer--; fo.answers = (fo.answers || []).filter(function (x) { return x !== k; }).map(function (x) { return x > k ? x - 1 : x; }); H.render(); } return true;
        case 'qa-qsave': saveQuestion(v === 'more'); return true;
        case 'qa-qcancel': st.qform = null; st.err = ''; H.render(); return true;
        case 'qa-qdel': st.del = 'q' + v; H.render(); return true;
        case 'qa-qdelyes': st.del = null; simple('/api/control/qbank/question/delete', { id: v }, function () { st.set.questions = st.set.questions.filter(function (x) { return x.id !== v; }); LO.drop(['qb']); H.say('k-sky', 'trash', L('حُذف السؤال.', 'Question removed.'), 1600); H.render(); }); return true;
        case 'qa-qmove': p = v.split('|'); simple('/api/control/qbank/question/move', { id: p[0], dir: +p[1] }, function () { var l = st.set.questions, i = l.findIndex(function (x) { return x.id === p[0]; }), j = i + (+p[1]); if (i >= 0 && j >= 0 && j < l.length) { var t = l[i]; l[i] = l[j]; l[j] = t; } H.render(); }); return true;
        case 'qa-rep': p = v.split('|'); simple('/api/control/qbank/report', { id: p[0], status: p[1] }, function () { reload(); }); return true;
      }
      return false;
    }
    function input(t) {
      var ds = t && t.dataset; if (!ds) return false;
      if (ds.qaS && st.sform) { st.sform[ds.qaS] = t.value; return true; }
      if (ds.qaN && st.nform) { st.nform[ds.qaN] = t.value; return true; }
      if (ds.qaE && st.eform) { st.eform[ds.qaE] = ds.qaE === 'minutes' ? t.value.replace(/\D/g, '').slice(0, 3) : t.value; if (ds.qaE === 'minutes' && t.value !== st.eform.minutes) t.value = st.eform.minutes; return true; }
      if (ds.qaQ && st.qform) { st.qform[ds.qaQ] = t.value; return true; }
      if (ds.qaO != null && st.qform) { st.qform.options[+ds.qaO] = t.value; return true; }
      if (ds.qaC && st.cform) { st.cform[ds.qaC] = t.value; return true; }
      if (ds.qaP && st.pform) { st.pform[ds.qaP] = t.value; return true; }
      if (ds.qaCn) { st.cnote = t.value; return true; }
      return false;
    }
    function change(t) {
      var ds = t && t.dataset; if (!ds) return false;
      if (ds.qaSc && st.sform) { st.sform[ds.qaSc] = t.checked; H.haptic(); if (ds.qaSc) H.render(); return true; }
      if (ds.qaEc && st.eform) { st.eform[ds.qaEc] = t.checked; H.haptic(); return true; }
      if (ds.qaQc && st.qform) { st.qform.resolve = t.checked; H.haptic(); return true; }
      return false;
    }
    function count() { var d = D(); return d && d.reports ? d.reports.length : 0; }
    return { page: page, click: click, input: input, change: change, count: count };
  };
})();
