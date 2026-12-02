/* Pharmosia — owner platform pages in live mode (I4b), served by Control (/api/control/platform/*).
   Every call here goes through the owner's verified admin session (MFA); a 403 mfa_required sends the owner
   back to the step-up screen. Lists load lazily per page because Control is rate-limited. */
'use strict';
(function () {
  window.PH_LPLAT = function (H, LO) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n, tx = H.tx, pill = H.pill;
    function post(p, b) { return window.PH_API.call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { LO.guard(r); return r; }); }
    var st = { busy: false, err: '', f: null, bc: { title: '', body: '', audience: 'student', field: '', priority: 'info' }, sure: false, wd: null, act: {}, txt: {}, uni: {} };
    function items(x) { return x && x.items ? x.items : []; }
    function date(t) { return t ? new Date(t * 1000).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'; }
    function err(r) {
      var e = r && r.data && r.data.error;
      return ({ settings_changed: L('غيّر شخص آخر الإعدادات للتو. حدّثنا الصفحة بالقيم الجديدة.', 'Someone just changed the settings. The page now shows the new values.'), notice_text_required: L('اكتب نص التنبيه قبل إظهاره.', 'Write the notice text before showing it.'), invalid_input: L('تحقق من الحقول وأطوالها.', 'Check the fields and their lengths.'), mfa_required: L('انتهت الجلسة الإدارية. أدخل رمز المصادقة من جديد.', 'The admin session ended. Enter your code again.'), rate_limited: L('طلبات كثيرة. انتظر دقيقة.', 'Too many requests. Wait a minute.') })[e] || L('تعذّر الحفظ. حاول مرة أخرى.', 'Couldn’t save. Try again.');
    }
    function after(r, keys, msg) {
      st.busy = false;
      if (!r.ok) { st.err = err(r); if (r.status === 409 && r.data && r.data.settings && LO.plat) { LO.plat.settings = r.data.settings; st.f = null; } H.haptic('err'); H.render(); return false; }
      st.err = ''; LO.drop(keys); H.haptic('ok'); if (msg) H.say('k-green', 'checkc', msg, 2800); H.render(); return true;
    }
    var AUD = { all: ['الجميع', 'Everyone'], student: ['الطلاب', 'Students'], instructor: ['الأساتذة', 'Instructors'] };
    var RPR = [['محتوى منسوخ أو بدون حقوق', 'Copied or unlicensed content'], ['أسئلة امتحان مسرّبة', 'Leaked exam questions'], ['ادعاء اعتماد أو شراكة غير صحيح', 'False accreditation or partnership'], ['محتوى مسيء أو غير لائق', 'Abusive or inappropriate'], ['معلومات طبية/علمية خاطئة', 'Wrong medical/scientific info'], ['مشكلة أخرى', 'Other problem']];
    function errP() { return st.err ? '<p class="err" role="alert">' + ic('warn') + esc(st.err) + '</p>' : ''; }

    /* ---------- dashboard card ---------- */
    function homeCard() {
      var o = LO.plat && LO.plat.open; if (!o) return '';
      var rows = [[o.reports, 'warn', 'k-rose', L('بلاغات كورسات مفتوحة', 'Open course reports'), '#reports'], [o.universities, 'building', 'k-sky', L('جامعات مقترحة', 'Suggested universities'), '#unis'], [o.announcements, 'megaphone', 'k-indigo', L('إعلانات فعّالة', 'Live announcements'), '#announce']];
      var s = LO.plat.settings || {};
      return '<section class="card glass stack" data-key="lp-home"><div class="sec-h"><h2>' + ic('pulse') + L('يحتاج انتباهك', 'Needs your attention') + '</h2><a class="small" href="#platform">' + L('إعدادات المنصة', 'Platform settings') + '</a></div>' +
        rows.map(function (x) { return '<a class="li link-row" href="' + x[4] + '"><span class="ic ' + x[2] + '">' + ic(x[1]) + '</span><span class="t"><b>' + x[3] + '</b></span><b class="num">' + n(x[0] || 0) + '</b>' + ic('chev', 'dir-chev') + '</a>'; }).join('') +
        '<div class="row wrap">' + (s.student_signup === false ? pill('k-rose', 'lock', L('تسجيل الطلاب متوقف', 'Student sign-up paused')) : '') + (s.instructor_applications === false ? pill('k-rose', 'lock', L('طلبات الأساتذة متوقفة', 'Instructor applications paused')) : '') + (s.notice_on ? pill('k-gold', 'megaphone', L('شريط التنبيه ظاهر', 'Notice showing')) : '') + '</div></section>';
    }

    /* ---------- settings ---------- */
    function platformPage() {
      var d = LO.plat; if (!d || !d.settings) return loading();
      var s = d.settings; if (!st.f || st.f.version !== s.version) st.f = { version: s.version, ai: s.ai_daily_limit, text: s.notice_text || '' };
      function sw(k, t, sub, on) { return '<label class="sw-row"><span class="grow"><b>' + t + '</b><span class="xs muted d-block">' + sub + '</span></span><span class="sw"><input type="checkbox" data-lp-sw="' + k + '"' + (on ? ' checked' : '') + (st.busy ? ' disabled' : '') + '><span class="tr"></span></span></label>'; }
      var dirty = (st.f.text || '') !== (s.notice_text || '');
      return '<div class="stack lp">' + errP() +
        '<section class="card glass stack" data-key="lp-reg"><h2>' + ic('users') + L('التسجيل', 'Sign-ups') + '</h2>' +
        sw('student_signup', L('السماح بحسابات طلاب جديدة', 'Allow new student accounts'), L('عند الإيقاف يرفض الخادم إنشاء أي حساب جديد عبر Google. الحسابات الحالية لا تتأثر.', 'When off, the server refuses new Google accounts. Existing accounts are unaffected.'), s.student_signup) +
        sw('instructor_applications', L('السماح بطلبات انضمام أساتذة جدد', 'Allow new instructor applications'), L('الطلبات المرسلة سابقاً والأساتذة الحاليون لا يتأثرون.', 'Earlier applications and current instructors are unaffected.'), s.instructor_applications) + '</section>' +
        '<section class="card glass stack" data-key="lp-notice"><h2>' + ic('megaphone') + L('شريط التنبيه', 'Notice banner') + '</h2>' +
        '<div class="field"><label class="lab" for="lp-text">' + L('النص (حتى ٢٠٠ حرف)', 'Text (up to 200 characters)') + ' <span class="optl num" id="lp-n">' + n((st.f.text || '').length) + '/200</span></label><div class="fld ta"><textarea dir="auto" id="lp-text" rows="2" maxlength="200" placeholder="' + L('مثال: صيانة الليلة من ١٢ إلى ١ بعد منتصف الليل.', 'e.g. Maintenance tonight from 12 to 1 AM.') + '">' + esc(st.f.text) + '</textarea></div></div>' +
        (dirty ? '<button type="button" class="btn sm" data-act="lp-text"' + (st.busy ? ' disabled' : '') + '>' + ic('check', 's') + L('حفظ النص', 'Save text') + '</button>' : '') +
        sw('notice_on', L('إظهار الشريط للطلاب والأساتذة', 'Show it to students and instructors'), L('يظهر أعلى كل الصفحات حتى تطفئه.', 'Shown at the top of every page until you turn it off.'), s.notice_on) + '</section>' +
        '<section class="card glass stack" data-key="lp-ai"><h2>' + ic('sparkle') + L('المساعد الذكي', 'AI assistant') + '</h2><div class="set-row ac-row"><span class="grow"><b>' + L('الحد اليومي لكل مستخدم', 'Daily limit per user') + '</b><span class="xs muted d-block">' + L('يطبَّق عند تشغيل المساعد على الخادم.', 'Applies when the assistant runs on the server.') + '</span></span><div class="row wrap">' + [10, 20, 30, 50].map(function (v) { return '<button type="button" class="chip sm" data-act="lp-ai" data-v="' + v + '" aria-pressed="' + (s.ai_daily_limit === v) + '"' + (st.busy ? ' disabled' : '') + '><span class="num">' + n(v) + '</span></button>'; }).join('') + '</div></div></section>' +
        delsCard() +
        '<p class="xs muted">' + ic('shield', 's') + ' ' + L('كل تعديل يُسجَّل مع القيم قبل وبعد ورقم جلسة التحقق الثنائي. آخر تحديث: ', 'Every change is logged with before/after values and the MFA session. Last updated: ') + date(s.updated_at) + ' · v' + n(s.version) + '</p></div>';
    }
    /* scheduled account deletions (I5): 14-day grace; due ones run by the scheduled job or from here */
    function delsCard() {
      var d = LO.dels; if (!d) return '';
      var now = Date.now() / 1000, pend = items(d).filter(function (x) { return !x.cancelled_at && !x.completed_at; }), due = pend.filter(function (x) { return x.scheduled_for <= now; }).length;
      return '<section class="card glass stack" data-key="lp-dels"><div class="sec-h"><h2>' + ic('trash') + L('حذف الحسابات', 'Account deletions') + '</h2><span class="xs muted">' + (d.scheduled_job ? L('المهمة المجدولة مفعّلة', 'Scheduled job on') : L('المهمة المجدولة غير مفعّلة بعد', 'Scheduled job not enabled yet')) + '</span></div>' +
        (pend.length ? pend.map(function (x) { return '<div class="li"><span class="ic ' + (x.scheduled_for <= now ? 'k-rose' : 'k-gold') + '">' + ic('clock') + '</span><span class="t"><b>' + esc(x.display_name) + '</b><span>' + L('موعد الحذف ', 'Due ') + date(x.scheduled_for) + '</span></span></div>'; }).join('') : '<p class="small muted">' + L('لا طلبات حذف معلّقة.', 'No pending deletions.') + '</p>') +
        (due ? '<button type="button" class="btn danger sm" data-act="lp-delrun"' + (st.busy ? ' disabled' : '') + '>' + ic('trash', 's') + L('نفّذ الطلبات المستحقة (' + n(due) + ')', 'Run due deletions (' + due + ')') + '</button>' : '') +
        '<p class="xs muted">' + L('يمكن للمستخدم الإلغاء خلال ١٤ يوماً. بعدها يُغلق الحساب وتُحذف بياناته الشخصية، وتبقى الإحصاءات بدون اسم.', 'Users can cancel within 14 days. Then the account is closed and personal data deleted; statistics stay anonymous.') + '</p></section>';
    }
    function saveSettings(patch, msg) {
      var s = LO.plat && LO.plat.settings; if (!s || st.busy) return;
      st.busy = true; st.err = ''; H.render();
      var b = { expected_version: s.version }; Object.keys(patch).forEach(function (k) { b[k] = patch[k]; });
      post('/api/control/platform/settings', b).then(function (r) { if (r.ok && r.data && r.data.settings) { LO.plat.settings = r.data.settings; st.f = null; st.busy = false; st.err = ''; H.haptic('ok'); H.say('k-green', 'checkc', msg, 2600); LO.drop(['ov']); H.render(); return; } after(r, []); });
    }

    /* ---------- announcements ---------- */
    function announcePage() {
      var d = LO.ann; if (!d) return loading();
      var b = st.bc, ok = b.title.trim().length >= 4 && b.body.trim().length >= 10, imp = b.priority === 'important';
      var discs = [['', L('كل التخصصات', 'All fields')]].concat(((window.REF && REF.disciplines) || []).map(function (x) { return [x.id, tx(x.name)]; }));
      return '<div class="stack lp">' + errP() + '<section class="card glass stack" data-key="lp-new"><h2>' + ic('megaphone') + L('إعلان جديد', 'New announcement') + '</h2>' +
        '<div class="field"><label class="lab" for="lp-bt">' + L('العنوان', 'Title') + '</label><div class="fld">' + ic('text') + '<input dir="auto" id="lp-bt" data-lp-bc="title" value="' + esc(b.title) + '" maxlength="80"></div></div>' +
        '<div class="field"><label class="lab" for="lp-bx">' + L('النص', 'Message') + ' <span class="optl num" id="lp-bn">' + n(b.body.length) + '/400</span></label><div class="fld ta"><textarea dir="auto" id="lp-bx" data-lp-bc="body" rows="3" maxlength="400">' + esc(b.body) + '</textarea></div></div>' +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('يصل إلى', 'Send to') + '</b></span><div class="row wrap">' + Object.keys(AUD).map(function (k) { return '<button type="button" class="chip sm" data-act="lp-bset" data-k="audience" data-v="' + k + '" aria-pressed="' + (b.audience === k) + '">' + tx(AUD[k]) + '</button>'; }).join('') + '</div></div>' +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('التخصص', 'Field') + '</b></span><div class="row wrap">' + discs.map(function (x) { return '<button type="button" class="chip sm" data-act="lp-bset" data-k="field" data-v="' + x[0] + '" aria-pressed="' + (b.field === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('الأهمية', 'Priority') + '</b><span class="xs muted d-block">' + L('«مهم» يظهر أيضاً كتنبيه منبثق عند فتح التطبيق', '“Important” also pops up when the app opens') + '</span></span><div class="row wrap"><button type="button" class="chip sm" data-act="lp-bset" data-k="priority" data-v="info" aria-pressed="' + !imp + '">' + L('عادي', 'Normal') + '</button><button type="button" class="chip sm" data-act="lp-bset" data-k="priority" data-v="important" aria-pressed="' + imp + '">' + L('مهم', 'Important') + '</button></div></div>' +
        (st.sure ? '<div class="alert k-gold ac-confirm"><span class="ic">' + ic('send') + '</span><div class="grow small">' + L('سيصل إلى ' + tx(AUD[b.audience]) + (b.field ? ' · ' + esc(discs.find(function (x) { return x[0] === b.field; })[1]) : '') + ' خلال دقيقة.', 'Reaches ' + tx(AUD[b.audience]) + (b.field ? ' · ' + esc(discs.find(function (x) { return x[0] === b.field; })[1]) : '') + ' within a minute.') + '</div><div class="row"><button type="button" class="btn sm" data-act="lp-bback">' + L('تعديل', 'Edit') + '</button><button type="button" class="gbtn sm" data-act="lp-bsend"' + (st.busy ? ' disabled' : '') + '>' + ic('send', 's') + L('أرسل', 'Send') + '</button></div></div>'
          : '<button type="button" class="gbtn" data-act="lp-bsure"' + (ok ? '' : ' disabled') + '>' + ic('send', 's') + L('مراجعة وإرسال', 'Review & send') + '</button>') + '</section>' +
        '<section class="stack" data-key="lp-list"><h2 class="eyebrow">' + L('المرسلة', 'Sent') + '</h2>' + (items(d).length ? items(d).map(function (x) {
          var gone = !!x.withdrawn_at;
          return '<article class="card glass stack lp-bc' + (gone ? ' lp-gone' : '') + '" data-key="lp-a-' + x.id + '"><div class="row between"><span class="row wrap">' + (x.priority === 'important' ? pill('k-gold', 'warn', L('مهم', 'Important')) : pill('k-sky', 'info', L('عادي', 'Normal'))) + '<span class="tag">' + tx(AUD[x.audience] || AUD.all) + (x.field ? ' · ' + esc(x.field) : '') + '</span>' + (gone ? pill('k-slate', 'xc', L('مسحوب', 'Withdrawn')) : '') + '</span><span class="xs muted">' + date(x.created_at) + '</span></div><b dir="auto">' + esc(x.title) + '</b><p class="small muted" dir="auto">' + esc(x.body) + '</p>' +
            (gone ? '' : st.wd === x.id ? '<div class="alert k-red ac-confirm"><span class="ic">' + ic('warn') + '</span><div class="grow small">' + L('سيختفي من إشعارات الجميع.', 'It disappears from everyone’s notifications.') + '</div><div class="row"><button type="button" class="btn sm" data-act="lp-wdno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="dbtn sm" data-act="lp-wdyes" data-v="' + x.id + '">' + L('سحب', 'Withdraw') + '</button></div></div>' : '<div class="row"><span class="grow"></span><button type="button" class="btn sm" data-act="lp-wd" data-v="' + x.id + '">' + ic('trash', 's') + L('سحب', 'Withdraw') + '</button></div>') + '</article>';
        }).join('') : '<p class="small muted">' + L('لم ترسل إعلانات بعد.', 'No announcements yet.') + '</p>') + '</section></div>';
    }

    /* ---------- university suggestions ---------- */
    function unisPage() {
      var d = LO.unis; if (!d) return loading();
      var open = items(d).filter(function (x) { return x.status === 'open'; }), done = items(d).filter(function (x) { return x.status !== 'open'; });
      function row(x) {
        var a = st.act['u' + x.id], u = st.uni[x.id] || (st.uni[x.id] = { ar: x.name, en: x.name });
        var body = x.status !== 'open' ? '' : a === 'add' ? '<div class="stack reveal"><div class="grid g2"><div class="fld"><input dir="rtl" data-lp-uni="' + x.id + ':ar" value="' + esc(u.ar) + '" maxlength="120" placeholder="' + L('الاسم بالعربية', 'Arabic name') + '"></div><div class="fld"><input dir="ltr" data-lp-uni="' + x.id + ':en" value="' + esc(u.en) + '" maxlength="120" placeholder="' + L('الاسم بالإنجليزية', 'English name') + '"></div></div><div class="row"><button type="button" class="btn sm" data-act="lp-uback" data-v="' + x.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="gbtn sm" data-act="lp-uadd" data-v="' + x.id + '"' + (st.busy ? ' disabled' : '') + '>' + ic('plus', 's') + L('أضف للقائمة', 'Add to list') + '</button></div></div>'
          : a === 'decline' ? '<div class="stack reveal"><div class="fld ta"><textarea dir="auto" data-lp-txt="u' + x.id + '" rows="2" maxlength="200" placeholder="' + L('ملاحظة للمقترِح (اختياري)، مثال: الجامعة موجودة باسم آخر.', 'Note for the user (optional), e.g. it exists under another name.') + '">' + esc(st.txt['u' + x.id] || '') + '</textarea></div><div class="row"><button type="button" class="btn sm" data-act="lp-uback" data-v="' + x.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="btn sm danger" data-act="lp-udecl" data-v="' + x.id + '"' + (st.busy ? ' disabled' : '') + '>' + L('تأكيد الرفض', 'Confirm') + '</button></div></div>'
          : '<div class="row wrap"><button type="button" class="gbtn sm" data-act="lp-umode" data-v="' + x.id + ':add">' + ic('plus', 's') + L('إضافة', 'Add') + '</button><button type="button" class="btn sm" data-act="lp-umode" data-v="' + x.id + ':decline">' + L('رفض', 'Decline') + '</button></div>';
        return '<article class="card glass stack" data-key="lp-u-' + x.id + '"><div class="row between"><span class="row"><span class="ic k-sky">' + ic('building') + '</span><span><b dir="auto">' + esc(x.name) + '</b><span class="xs muted d-block">' + esc(x.governorate || '—') + ' · ' + (x.kind === 'priv' ? L('أهلية', 'Private') : L('حكومية', 'Public')) + ' · ' + L('اقترحها ', 'by ') + esc(x.suggested_by) + '</span></span></span>' + (x.status === 'added' ? pill('k-green', 'checkc', L('أُضيفت', 'Added')) : x.status === 'declined' ? pill('k-slate', 'xc', L('مرفوضة', 'Declined')) : pill('k-gold', 'clock', L('جديدة', 'New'))) + '</div>' +
          (x.site ? '<span class="xs ltr muted">' + esc(x.site) + '</span>' : '') + body + '</article>';
      }
      return '<div class="stack lp">' + errP() + '<p class="small muted">' + L('عندما لا يجد المستخدم جامعته يقترحها من صفحة حسابه. الإضافة تجعلها متاحة للجميع فوراً، ويصله إشعار بقرارك.', 'Users suggest a missing university from their account page. Adding makes it available to everyone at once; they’re notified either way.') + '</p>' +
        (open.length ? open.map(row).join('') : '<div class="empty glass card"><span class="ti">' + ic('building', 'xl') + '</span><h3>' + L('لا اقتراحات جديدة', 'No new suggestions') + '</h3></div>') +
        (done.length ? '<h2 class="eyebrow">' + L('السابقة', 'Earlier') + '</h2>' + done.slice(0, 20).map(row).join('') : '') +
        ((d.universities || []).length ? '<p class="xs muted">' + L('جامعات أضفتها: ', 'Universities you added: ') + d.universities.map(function (u) { return esc(S.lang === 'ar' ? u.name_ar : u.name_en); }).join('، ') + '</p>' : '') + '</div>';
    }

    /* ---------- course reports ---------- */
    function reportsPage() {
      var d = LO.reps; if (!d) return loading();
      var list = items(d), open = list.filter(function (x) { return x.status === 'open'; }), done = list.filter(function (x) { return x.status !== 'open'; });
      function row(x) {
        var a = st.act['r' + x.id];
        return '<article class="card glass stack" data-key="lp-r-' + x.id + '"><div class="row between"><span><b>' + esc(x.course) + '</b><span class="xs muted d-block">' + esc(x.instructor) + ' · ' + esc(x.academy) + '</span></span>' + (x.status === 'open' ? pill('k-rose', 'warn', L('مفتوح', 'Open')) : pill('k-green', 'checkc', L('مغلق', 'Closed'))) + '</div>' +
          '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + tx(RPR[x.reason] || RPR[5]) + '</b>' + (x.note ? '<br><span dir="auto">' + esc(x.note) + '</span>' : '') + '<span class="xs muted d-block">' + L('من ', 'From ') + esc(x.reporter) + ' · ' + date(x.created_at) + L(' · اسم المبلِّغ لا يظهر للأستاذ', ' · the instructor doesn’t see the reporter') + '</span></div></div>' +
          (x.reply ? '<p class="small"><b>' + L('ردّك: ', 'Your reply: ') + '</b><span dir="auto">' + esc(x.reply) + '</span></p>' : '') +
          (x.status !== 'open' ? '' : a ? '<div class="stack reveal"><div class="fld ta"><textarea dir="auto" data-lp-txt="r' + x.id + '" rows="2" maxlength="500" placeholder="' + L('ردّك للطالب — ماذا فعلت بخصوص البلاغ', 'Your reply to the student — what you did about it') + '">' + esc(st.txt['r' + x.id] || '') + '</textarea></div><div class="row"><button type="button" class="btn sm" data-act="lp-rback" data-v="' + x.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="gbtn sm" data-act="lp-rdo" data-v="' + x.id + '"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('إغلاق مع الرد', 'Close with reply') + '</button></div></div>'
            : '<div class="row wrap"><a class="btn sm" href="#moderation">' + ic('layers', 's') + L('مراجعة الكورس', 'Review the course') + '</a><span class="grow"></span><button type="button" class="gbtn sm" data-act="lp-rmode" data-v="' + x.id + '">' + ic('msg', 's') + L('الرد والإغلاق', 'Reply & close') + '</button></div>') + '</article>';
      }
      return '<div class="stack lp">' + errP() + (open.length ? open.map(row).join('') : '<div class="empty glass card"><span class="ti">' + ic('checkc', 'xl') + '</span><h3>' + L('لا بلاغات مفتوحة', 'No open reports') + '</h3><p class="muted small">' + L('يصل هنا ما يبلّغ عنه الطلاب من صفحات الكورسات.', 'Reports students send from course pages arrive here.') + '</p></div>') + (done.length ? '<h2 class="eyebrow">' + L('المغلقة', 'Closed') + '</h2>' + done.slice(0, 20).map(row).join('') : '') + '</div>';
    }
    function loading() { return '<div class="empty glass card"><span class="ti">' + ic('clock', 'xl') + '</span><h3>' + L('جارٍ التحميل…', 'Loading…') + '</h3></div>'; }

    function click(a, v, b) {
      var p;
      switch (a) {
        case 'lp-delrun': st.busy = true; H.render(); post('/api/control/platform/deletions/run', {}).then(function (r) { after(r, ['dels'], r.ok ? L('نُفّذ ' + n(r.data.completed) + ' طلب حذف.', r.data.completed + ' deletion(s) completed.') : ''); }); return true;
        case 'lp-ai': saveSettings({ ai_daily_limit: +v }, L('الحد اليومي الآن ' + n(+v) + ' رسالة.', 'Daily limit is now ' + v + '.')); return true;
        case 'lp-text': var tt = (st.f.text || '').trim(); saveSettings(tt ? { notice_text: tt } : { notice_text: null, notice_on: false }, L('حُفظ نص التنبيه.', 'Notice text saved.')); return true;
        case 'lp-bset': st.bc[b.dataset.k] = v; st.sure = false; H.haptic(); H.render(); return true;
        case 'lp-bsure': st.sure = true; H.haptic(); H.render(); return true;
        case 'lp-bback': st.sure = false; H.render(); return true;
        case 'lp-bsend': var bc = st.bc; st.busy = true; H.render();
          post('/api/control/platform/announce', { title: bc.title.trim(), body: bc.body.trim(), audience: bc.audience, priority: bc.priority, field: bc.field || null }).then(function (r) { if (after(r, ['ann', 'plat'], L('أُرسل الإعلان.', 'Announcement sent.'))) { st.bc = { title: '', body: '', audience: 'student', field: '', priority: 'info' }; st.sure = false; H.render(); } });
          return true;
        case 'lp-wd': st.wd = v; H.render(); return true;
        case 'lp-wdno': st.wd = null; H.render(); return true;
        case 'lp-wdyes': st.busy = true; H.render(); post('/api/control/platform/withdraw', { id: v }).then(function (r) { st.wd = null; after(r, ['ann', 'plat'], L('سُحب الإعلان.', 'Withdrawn.')); }); return true;
        case 'lp-umode': p = v.split(':'); st.act['u' + p[0]] = p[1]; H.haptic(); H.render(); return true;
        case 'lp-uback': delete st.act['u' + v]; H.render(); return true;
        case 'lp-uadd': var u = st.uni[v] || {}; st.busy = true; H.render(); post('/api/control/platform/university', { id: v, action: 'add', name_ar: (u.ar || '').trim(), name_en: (u.en || '').trim() }).then(function (r) { after(r, ['unis', 'plat'], L('أُضيفت الجامعة لقائمة الجميع.', 'University added for everyone.')); }); return true;
        case 'lp-udecl': var nt = (st.txt['u' + v] || '').trim(); st.busy = true; H.render(); post('/api/control/platform/university', nt ? { id: v, action: 'decline', note: nt } : { id: v, action: 'decline' }).then(function (r) { after(r, ['unis', 'plat'], L('رُفض الاقتراح وأُبلغ المستخدم.', 'Declined — the user was notified.')); }); return true;
        case 'lp-rmode': st.act['r' + v] = 1; H.haptic(); H.render('[data-lp-txt="r' + v + '"]'); return true;
        case 'lp-rback': delete st.act['r' + v]; H.render(); return true;
        case 'lp-rdo': var rp = (st.txt['r' + v] || '').trim(); if (rp.length < 3) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب رداً للطالب.', 'Write a reply for the student.'), 2500); return true; }
          st.busy = true; H.render(); post('/api/control/platform/report', { id: v, reply: rp }).then(function (r) { after(r, ['reps', 'plat'], L('أُغلق البلاغ ووصل ردّك للطالب.', 'Closed — your reply reached the student.')); }); return true;
      }
      return false;
    }
    function input(t) {
      if (t.id === 'lp-text' && st.f) { var was = (st.f.text || '') !== ((LO.plat.settings || {}).notice_text || ''); st.f.text = t.value; var c = document.getElementById('lp-n'); if (c) c.textContent = n(t.value.length) + '/200'; if (was !== ((st.f.text || '') !== ((LO.plat.settings || {}).notice_text || ''))) H.render('#lp-text'); return true; }
      if (t.dataset.lpBc) { st.bc[t.dataset.lpBc] = t.value; st.sure = false; var bn = document.getElementById('lp-bn'); if (bn && t.dataset.lpBc === 'body') bn.textContent = n(t.value.length) + '/400'; var sb = document.querySelector('[data-act=lp-bsure]'); if (sb) sb.disabled = !(st.bc.title.trim().length >= 4 && st.bc.body.trim().length >= 10); return true; }
      if (t.dataset.lpTxt) { st.txt[t.dataset.lpTxt] = t.value; return true; }
      if (t.dataset.lpUni) { var q2 = t.dataset.lpUni.split(':'); (st.uni[q2[0]] = st.uni[q2[0]] || {})[q2[1]] = t.value; return true; }
      return false;
    }
    function change(t) {
      if (!t.dataset.lpSw) return false;
      var k = t.dataset.lpSw, o = {}; o[k] = t.checked;
      if (k === 'notice_on' && t.checked && !((st.f && st.f.text) || '').trim()) { t.checked = false; H.haptic('err'); H.say('k-gold', 'warn', L('اكتب نص التنبيه أولاً.', 'Write the notice text first.'), 2500); return true; }
      if (k === 'notice_on' && t.checked && st.f && (st.f.text || '').trim() !== ((LO.plat.settings || {}).notice_text || '')) o.notice_text = st.f.text.trim();
      saveSettings(o, ({ student_signup: t.checked ? L('فُتح تسجيل الطلاب.', 'Student sign-up opened.') : L('أُوقف تسجيل الطلاب الجدد.', 'New student sign-ups paused.'), instructor_applications: t.checked ? L('فُتحت طلبات الأساتذة.', 'Instructor applications opened.') : L('أُوقفت طلبات الأساتذة الجديدة.', 'New instructor applications paused.'), notice_on: t.checked ? L('الشريط ظاهر للجميع الآن.', 'The banner is showing now.') : L('أُخفي الشريط.', 'Banner hidden.') })[k]);
      return true;
    }
    function counts() { var o = LO.plat && LO.plat.open; return o || {}; }
    return { home: homeCard, platform: platformPage, announce: announcePage, unis: unisPage, reports: reportsPage, click: click, input: input, change: change, counts: counts };
  };
})();
