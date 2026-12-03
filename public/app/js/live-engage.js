/* Pharmosia — engagement in live mode (I3b): /api/engage/* and /api/lecture/course.
   Student: subscription requests (send, follow, cancel, one-tap activation), course reports, inbox.
   Instructor: requests (accept with a payment note, decline with a reason, issue a code bound to the student
   and link it), learning insights with reminders, and a "student questions" overview per course.
   No payment happens in the app: the instructor confirms payment off-platform. */
'use strict';
(function () {
  window.PH_LENG = function (H) {
    var S = H.S, user = H.user, L = H.L, esc = H.esc, ic = H.ic, n = H.n, tx = H.tx;
    function A() { return window.PH_API; }
    function get(p) { return A().call(p); }
    function post(p, b) { return A().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
    var st = { inbox: [], ireqs: null, act: {}, txt: {}, dur: {}, ins: {}, cid: null, sel: {}, nmsg: '', disc: null, busy: false, loaded: false };
    var MAP = { sent: 'sent', accepted: 'awaiting', issued: 'issued', declined: 'declined', cancelled: 'cancelled' };
    function ts(x) { return x ? (x < 1e12 ? x * 1000 : x) : Date.now(); }
    function two(s) { var p = String(s || '').split(' · '); return [p[0], p[1] || p[0]]; }

    /* ---------- load (at sign-in, on focus, every 60 s while visible) ---------- */
    function refresh() {
      var role = user.role, calls = [get('/api/engage/inbox'), get('/api/platform/state')];
      if (role === 'student') calls.push(get('/api/engage/requests'));
      if (role === 'doctor') calls.push(get('/api/engage/requests?as=instructor'));
      return Promise.all(calls).then(function (rs) {
        var pl = rs[1], rq = rs[2], snap = JSON.stringify([rs[0].data, pl && pl.data, rq && rq.data]);
        if (rs[0].ok && rs[0].data) st.inbox = rs[0].data.items || [];
        if (pl && pl.ok && pl.data) { st.plat = pl.data; mergeUnis(pl.data.universities || []); importantToast(); }
        if (role === 'student' && rq && rq.ok) mapReqs((rq.data && rq.data.items) || []);
        if (role === 'doctor' && rq && rq.ok) st.ireqs = (rq.data && rq.data.items) || [];
        st.loaded = true;
        if (snap !== st.snap) { st.snap = snap; H.render(); }   /* re-render only when something changed */
      }, function () { /* offline: keep what we have */ });
    }
    function mapReqs(items) {
      var out = {};
      items.slice().sort(function (a, b) { return a.created_at - b.created_at; }).forEach(function (x) {
        if (x.status === 'activated') { delete out[x.course_id]; return; }
        out[x.course_id] = { rid: x.id, live: true, status: MAP[x.status] || x.status, at: ts(x.created_at), note: x.note || '' };
      });
      S.req = out;
    }
    /* universities the owner added on the server join the built-in list */
    function mergeUnis(list) {
      var R = window.REF; if (!R || !R.universities) return;
      var groups = (R.universities[0] && R.universities[0].groups) || [];
      list.forEach(function (u) { if (!R.universities.some(function (x) { return x.id === u.id; })) R.universities.push({ id: u.id, name: [u.name_ar, u.name_en], city: [u.governorate || '', u.governorate || ''], type: u.kind, groups: groups, srv: true }); });
    }
    /* an important announcement pops up once (until read) */
    var toasted = {};
    function importantToast() {
      var read = []; try { read = JSON.parse(localStorage.getItem('ph.nread.' + user.id) || '[]'); } catch (e) { /* */ }
      var a = ((st.plat && st.plat.announcements) || []).filter(function (x) { return x.priority === 'important' && read.indexOf('a:' + x.id) < 0 && !toasted[x.id]; })[0];
      if (a) { toasted[a.id] = 1; setTimeout(function () { H.say('k-gold', 'megaphone', '<b>' + esc(a.title) + '</b> ' + esc(String(a.body).slice(0, 110)), 6500); }, 800); }
    }
    function suggestUni(b) { return post('/api/platform/university-request', b).then(function (r) { if (!r.ok) throw r; return refresh(); }); }
    var timer = null;
    function start() {
      if (timer) return; refresh();
      timer = setInterval(function () { if (document.visibilityState === 'visible') refresh(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refresh(); });
    }
    /* inbox → the notification shape used by live-notes */
    function notes() {
      var K = { nudge: ['k-indigo', 'bell'], request: ['k-mint', 'send'], report: ['k-rose', 'warn'], system: ['k-sky', 'info'] };
      var ann = ((st.plat && st.plat.announcements) || []).map(function (a) { var imp = a.priority === 'important'; return { id: 'a:' + a.id, k: imp ? 'k-gold' : 'k-sky', icon: 'megaphone', t: [a.title, a.title], s: [a.body, a.body], at: ts(a.created_at), link: '#notifications' }; });
      return ann.concat(st.inbox.map(function (x) { var k = K[x.kind] || K.system; return { id: 'n:' + x.id, k: k[0], icon: k[1], t: two(x.title), s: [x.body || '', x.body || ''], at: ts(x.created_at), link: x.link || '#notifications', actor: x.actor || '' }; }));
    }

    /* ---------- student ---------- */
    function errMsg(r) {
      var e = r && r.data && r.data.error;
      return ({ already_enrolled: L('أنت مشترك في هذا الكورس بالفعل.', 'You’re already subscribed to this course.'), request_open: L('لديك طلب مفتوح بالفعل.', 'You already have an open request.'), daily_limit: L('وصلت للحد اليومي للطلبات.', 'You’ve reached today’s request limit.'), report_open: L('بلاغك السابق على هذا الكورس قيد المراجعة.', 'Your earlier report on this course is still under review.'), code_mismatch: L('الكود لا يطابق هذا الطالب أو الكورس.', 'The code doesn’t match this student or course.'), code_unavailable: L('الكود لم يعد صالحاً. اطلب من الأستاذ إصدار كود جديد.', 'The code is no longer valid. Ask the instructor for a new one.'), codes_disabled: L('التفعيل متوقف مؤقتاً.', 'Activation is paused for now.'), reason_required: L('اكتب سبباً واضحاً.', 'Write a clear reason.') })[e] || L('تعذّر إتمام العملية. حاول مرة أخرى.', 'That didn’t work. Please try again.');
    }
    function send(cid, msg) { return post('/api/engage/request', msg ? { course_id: cid, message: msg } : { course_id: cid }).then(function (r) { if (!r.ok) throw r; return refresh(); }); }
    function cancel(rid) { return post('/api/engage/request/cancel', { id: rid }).then(function (r) { if (!r.ok) throw r; return refresh(); }); }
    function activate(rid) { return post('/api/engage/request/activate', { id: rid }).then(function (r) { if (!r.ok) throw r; return r; }); }
    function report(cid, reason, note) { return post('/api/engage/report', note ? { course_id: cid, reason: reason, note: note } : { course_id: cid, reason: reason }).then(function (r) { if (!r.ok) throw r; return r; }); }

    /* ---------- instructor: requests ---------- */
    var STEP = { sent: ['k-sky', 'send', ['جديد', 'New']], accepted: ['k-gold', 'card', ['بانتظار الدفع', 'Awaiting payment']], issued: ['k-indigo', 'key', ['الكود جاهز', 'Code ready']], activated: ['k-green', 'checkc', ['مُفعّل', 'Activated']], declined: ['k-rose', 'xc', ['مرفوض', 'Declined']], cancelled: ['k-slate', 'xc', ['ألغاه الطالب', 'Cancelled']] };
    var DUR = [[30, ['شهر', '1 month']], [90, ['٣ أشهر', '3 months']], [120, ['فصل', 'Term']], [365, ['سنة', '1 year']]];
    function openCount() { return (st.ireqs || []).filter(function (r) { return r.status === 'sent'; }).length; }
    function subsPage() {
      if (!st.ireqs) { if (!st.loaded) refresh(); return '<div class="empty glass card"><span class="ti">' + ic('clock', 'xl') + '</span><h3>' + L('جارٍ التحميل…', 'Loading…') + '</h3></div>'; }
      var open = st.ireqs.filter(function (r) { return ['sent', 'accepted', 'issued'].indexOf(r.status) >= 0; }), done = st.ireqs.filter(function (r) { return open.indexOf(r) < 0; });
      return '<div class="stack le">' +
        '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><div class="small">' + L('اقبل الطلب واكتب للطالب طريقة الدفع، وبعد تأكدك من الدفع أصدر الكود. يصل الكود لحساب الطالب ويفعّله بضغطة واحدة، فلا داعي لإرساله برسالة. لا يتم أي دفع داخل التطبيق.', 'Accept, tell the student how to pay, and once you’ve confirmed payment issue the code. It reaches the student’s account and they activate it with one tap — no need to message it. No payment happens in the app.') + '</div></div>' +
        (open.length ? open.map(card).join('') : '<div class="empty glass card" data-key="le-none"><span class="ti">' + ic('send', 'xl') + '</span><h3>' + L('لا طلبات مفتوحة', 'No open requests') + '</h3><p class="muted small">' + L('تصلك هنا طلبات الاشتراك من صفحات كورساتك.', 'Subscription requests from your course pages arrive here.') + '</p></div>') +
        (done.length ? '<h2 class="eyebrow">' + L('السابقة', 'Earlier') + '</h2>' + done.slice(0, 30).map(card).join('') : '') + '</div>';
    }
    function card(r) {
      var m = STEP[r.status] || STEP.sent, a = st.act[r.id], who = [r.study_year != null ? L('المرحلة ' + n(+r.study_year), 'Year ' + r.study_year) : '', r.university || ''].filter(Boolean).join(' · ');
      var body = '';
      if (r.status === 'sent' || r.status === 'accepted') {
        if (a === 'accept' || a === 'decline') {
          body = '<div class="stack reveal"><div class="fld ta"><textarea dir="auto" data-le-txt="' + r.id + '" rows="2" maxlength="500" placeholder="' + (a === 'accept' ? L('طريقة الدفع والمبلغ، مثال: حوّل ٢٥٬٠٠٠ د.ع عبر زين كاش للرقم… وأرسل الوصل على تيليجرام', 'How to pay, e.g. transfer 25,000 IQD via Zain Cash to … and send the receipt on Telegram') : L('سبب الرفض — يظهر للطالب', 'Reason — the student sees it')) + '">' + esc(st.txt[r.id] || '') + '</textarea></div><div class="row"><button type="button" class="btn sm" data-act="le-back" data-v="' + r.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="' + (a === 'accept' ? 'gbtn' : 'btn danger') + ' sm" data-act="le-' + a + '" data-v="' + r.id + '"' + (st.busy ? ' disabled' : '') + '>' + (a === 'accept' ? ic('checkc', 's') + L('قبول وإرسال التعليمات', 'Accept & send instructions') : ic('xc', 's') + L('تأكيد الرفض', 'Confirm decline')) + '</button></div></div>';
        } else if (a === 'issue') {
          var d = st.dur[r.id] || 120;
          body = '<div class="stack reveal"><b class="small">' + L('مدة الاشتراك', 'Subscription length') + '</b><div class="row wrap">' + DUR.map(function (x) { return '<button type="button" class="chip sm" data-act="le-dur" data-v="' + r.id + ':' + x[0] + '" aria-pressed="' + (d === x[0]) + '">' + tx(x[1]) + '</button>'; }).join('') + '</div><p class="xs muted">' + L('تأكد من استلام الدفع قبل الإصدار. الكود خاص بهذا الطالب وهذا الكورس فقط.', 'Make sure you’ve received payment first. The code works only for this student and this course.') + '</p><div class="row"><button type="button" class="btn sm" data-act="le-back" data-v="' + r.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="gbtn sm" data-act="le-issue" data-v="' + r.id + '"' + (st.busy ? ' disabled' : '') + '>' + ic('key', 's') + L('أصدر الكود للطالب', 'Issue the code') + '</button></div></div>';
        } else {
          body = '<div class="row wrap le-acts">' + (r.status === 'sent' ? '<button type="button" class="gbtn sm" data-act="le-mode" data-v="' + r.id + ':accept">' + ic('checkc', 's') + L('قبول', 'Accept') + '</button>' : '') + '<button type="button" class="' + (r.status === 'accepted' ? 'gbtn' : 'btn') + ' sm" data-act="le-mode" data-v="' + r.id + ':issue">' + ic('key', 's') + L('تأكدت من الدفع — أصدر الكود', 'Payment confirmed — issue code') + '</button><button type="button" class="btn sm" data-act="le-mode" data-v="' + r.id + ':decline">' + ic('xc', 's') + L('رفض', 'Decline') + '</button></div>';
        }
      }
      if (r.status === 'issued') body = '<p class="xs muted">' + ic('clock', 's') + ' ' + L('الكود في حساب الطالب، بانتظار تفعيله بضغطة.', 'The code is in the student’s account, waiting for their one-tap activation.') + '</p>';
      return '<article class="card glass stack le-card" data-key="le-' + r.id + '"><div class="row between"><span class="row"><span class="av s32">' + esc(String(r.student || '؟').charAt(0)) + '</span><span><b>' + esc(r.student) + '</b>' + (who ? '<span class="xs muted d-block">' + esc(who) + '</span>' : '') + '</span></span>' + H.pill(m[0], m[1], tx(m[2])) + '</div>' +
        '<div class="xs muted">' + ic('book', 's') + ' ' + esc(r.course) + ' · ' + new Date(ts(r.created_at)).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB') + '</div>' +
        (r.message ? '<p class="small le-msg" dir="auto">' + ic('msg', 's') + ' ' + esc(r.message) + '</p>' : '') + (r.note ? '<p class="xs muted le-note" dir="auto">' + L('ملاحظتك: ', 'Your note: ') + esc(r.note) + '</p>' : '') + body + '</article>';
    }

    /* ---------- instructor: insights + reminders ---------- */
    function courses() { var o = window.PH_LSTUDIO && PH_LSTUDIO.overview; return (o && o.courses) || []; }
    function insightsPage() {
      var cs = courses().filter(function (c) { return c.status === 'published'; });
      if (!cs.length) return '<div class="empty glass card"><span class="ti">' + ic('chart', 'xl') + '</span><h3>' + L('لا كورسات منشورة بعد', 'No published courses yet') + '</h3><p class="muted small">' + L('تظهر التحليلات بعد نشر كورس واشتراك الطلاب فيه.', 'Insights appear once a course is published and students join.') + '</p></div>';
      if (!st.cid || !cs.some(function (c) { return c.id === st.cid; })) st.cid = cs[0].id;
      var d = st.ins[st.cid];
      if (!d) { st.ins[st.cid] = 'loading'; get('/api/engage/insights?course_id=' + encodeURIComponent(st.cid)).then(function (r) { st.ins[st.cid] = r.ok ? r.data : { error: true }; H.render(); }); }
      var pick = cs.length > 1 ? '<div class="row wrap fixed">' + cs.map(function (c) { return '<button type="button" class="chip" data-act="le-cid" data-v="' + c.id + '" aria-pressed="' + (st.cid === c.id) + '">' + esc(c.title) + '</button>'; }).join('') + '</div>' : '';
      if (!d || d === 'loading') return pick + '<div class="empty glass card"><span class="ti">' + ic('clock', 'xl') + '</span><h3>' + L('جارٍ التحميل…', 'Loading…') + '</h3></div>';
      if (d.error) return pick + '<p class="err">' + ic('warn') + L('تعذّر تحميل التحليلات.', 'Couldn’t load insights.') + '</p>';
      var ss = d.students || [], total = (d.lessons || []).length || 1, behind = ss.filter(function (s) { return s.watched < Math.ceil(total / 2); });
      var studentsT = ss.length ? '<div class="le-tbl" role="table">' + ss.map(function (s) {
        var pc = Math.round(s.watched / total * 100), acc = s.answers ? Math.round(s.correct / s.answers * 100) : null, on = !!st.sel[s.id];
        return '<label class="le-row" role="row"><input type="checkbox" data-le-sel="' + s.id + '"' + (on ? ' checked' : '') + '><span class="grow"><b class="small">' + esc(s.name) + '</b><span class="xs muted d-block">' + (s.last_active ? L('آخر نشاط ', 'Last active ') + esc(String(s.last_active).slice(0, 10)) : L('لا نشاط بعد', 'No activity yet')) + '</span></span><span class="le-bar" aria-label="' + pc + '%"><i data-w="' + pc + '"></i></span><span class="num xs le-n">' + n(s.watched) + '/' + n(total) + '</span><span class="num xs le-n">' + (acc === null ? '—' : n(acc) + '%') + '</span></label>';
      }).join('') + '</div>' : '<p class="small muted">' + L('لا مشتركين بعد.', 'No subscribers yet.') + '</p>';
      paint();
      return pick + '<div class="grid g3 le-kpi"><div class="card glass"><span class="xs muted">' + L('المشتركون', 'Subscribers') + '</span><b class="num">' + n(ss.length) + '</b></div><div class="card glass"><span class="xs muted">' + L('متأخرون عن نصف المحاضرات', 'Behind half the lectures') + '</span><b class="num">' + n(behind.length) + '</b></div><div class="card glass"><span class="xs muted">' + L('دقة الإجابات', 'Answer accuracy') + '</span><b class="num">' + (function () { var a = 0, c = 0; ss.forEach(function (s) { a += s.answers; c += s.correct; }); return a ? n(Math.round(c / a * 100)) + '%' : '—'; })() + '</b></div></div>' +
        '<section class="card glass stack" data-key="le-st"><div class="row between"><h2>' + ic('users') + L('الطلاب', 'Students') + '</h2><span class="xs muted">' + L('المشاهدة ≥٨٠٪ · دقة الإجابات', 'Watched ≥80% · accuracy') + '</span></div>' + studentsT +
        (ss.length ? '<div class="row wrap le-acts"><button type="button" class="btn sm" data-act="le-selbehind">' + ic('users', 's') + L('حدّد المتأخرين', 'Select those behind') + ' (' + n(behind.length) + ')</button></div><div class="fld ta"><textarea dir="auto" id="le-nmsg" rows="2" maxlength="300" placeholder="' + L('رسالة التذكير، مثال: لا تنسَ أسئلة المحاضرة الثانية قبل الخميس.', 'Reminder, e.g. Don’t forget lecture 2 questions before Thursday.') + '">' + esc(st.nmsg) + '</textarea></div><button type="button" class="gbtn" data-act="le-nudge"' + (st.busy ? ' disabled' : '') + '>' + ic('bell', 's') + L('أرسل تذكيراً للمحدّدين', 'Remind selected') + ' (' + n(Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).length) + ')</button><p class="xs muted">' + L('يصل كإشعار داخل التطبيق، مرة واحدة في اليوم لكل طالب في هذا الكورس.', 'Arrives as an in-app notification, at most once a day per student for this course.') + '</p>' : '') + '</section>' +
        '<section class="card glass stack" data-key="le-ls"><h2>' + ic('play') + L('المحاضرات', 'Lectures') + '</h2>' + (d.lessons || []).map(function (l) { var acc = l.answers ? Math.round(l.correct / l.answers * 100) : null; return '<div class="le-row"><span class="grow"><b class="small">' + esc(l.title) + '</b><span class="xs muted d-block">' + L(n(l.viewers) + ' مشاهد · ' + n(l.answers) + ' إجابة', l.viewers + ' viewers · ' + l.answers + ' answers') + '</span></span><span class="le-bar"><i data-w="' + (l.completion || 0) + '"></i></span><span class="num xs le-n">' + n(l.completion || 0) + '%</span><span class="num xs le-n">' + (acc === null ? '—' : n(acc) + '%') + '</span></div>'; }).join('') + '</section>' +
        '<section class="card glass stack" data-key="le-hq"><h2>' + ic('quiz') + L('أصعب الأسئلة', 'Hardest questions') + '</h2>' + ((d.hardest || []).length ? d.hardest.map(function (h2) { return '<div class="le-row"><span class="grow"><b class="small" dir="auto">' + esc(h2.prompt) + '</b><span class="xs muted d-block">' + esc(h2.lesson) + '</span></span><span class="num xs le-n">' + n(Math.round(h2.correct / h2.answers * 100)) + '%</span><span class="num xs le-n">' + n(h2.answers) + '</span></div>'; }).join('') + '<p class="xs muted">' + L('نسبة الإجابات الصحيحة · عدد الإجابات. فكّر بشرح إضافي للأسئلة ذات النسبة المنخفضة.', 'Correct rate · answers. Consider extra explanation for the low ones.') + '</p>' : '<p class="small muted">' + L('لا إجابات بعد.', 'No answers yet.') + '</p>') + '</section>';
    }
    function paint() { (window.requestAnimationFrame || setTimeout)(function () { document.querySelectorAll('.le-bar i[data-w]').forEach(function (i) { i.style.setProperty('--w', i.dataset.w + '%'); }); }); }

    /* ---------- instructor: student questions overview ---------- */
    function discussPage() {
      var cs = courses();
      if (!st.disc) { st.disc = 'loading'; Promise.all(cs.map(function (c) { return get('/api/lecture/course?id=' + encodeURIComponent(c.id)).then(function (r) { return r.ok ? { c: c, d: r.data } : null; }); })).then(function (rs) { st.disc = rs.filter(Boolean); H.render(); }); }
      if (st.disc === 'loading') return '<div class="empty glass card"><span class="ti">' + ic('clock', 'xl') + '</span><h3>' + L('جارٍ التحميل…', 'Loading…') + '</h3></div>';
      var rows = st.disc.map(function (x) { var w = x.d.lessons.reduce(function (a, l) { return a + (l.waiting || 0); }, 0); return '<a class="mrow glass card fixed" href="#scourse-' + esc(x.c.id) + '" data-key="ld-' + esc(x.c.id) + '"><span class="ic ' + (w ? 'k-gold' : 'k-green') + '">' + ic(w ? 'msg' : 'checkc') + '</span><span class="grow"><b>' + esc(x.c.title) + '</b><span class="xs muted d-block">' + (w ? L(n(w) + ' سؤال بانتظار ردك', w + ' question(s) waiting for you') : L('لا أسئلة بانتظارك', 'Nothing waiting')) + '</span></span>' + ic('chev', 'dir-chev') + '</a>'; }).join('');
      return '<div class="stack"><p class="small muted">' + L('افتح الكورس ثم الدرس للرد على الأسئلة أو إخفاء المخالف منها.', 'Open a course, then a lesson, to reply or hide posts.') + '</p>' + (rows || '<p class="small muted">' + L('لا كورسات بعد.', 'No courses yet.') + '</p>') + '</div>';
    }

    /* ---------- actions ---------- */
    function busy(on) { st.busy = on; H.render(); }
    function fail(r) { st.busy = false; H.haptic('err'); H.say('k-red', 'warn', esc(errMsg(r)), 3500); H.render(); }
    function reqById(id) { return (st.ireqs || []).find(function (r) { return r.id === id; }); }
    function click(a, v) {
      var p, r;
      switch (a) {
        case 'le-mode': p = v.split(':'); st.act[p[0]] = p[1]; st.txt[p[0]] = ''; H.haptic(); H.render(p[1] === 'issue' ? null : '[data-le-txt="' + p[0] + '"]'); return true;
        case 'le-back': delete st.act[v]; H.haptic(); H.render(); return true;
        case 'le-dur': p = v.split(':'); st.dur[p[0]] = +p[1]; H.haptic(); H.render(); return true;
        case 'le-accept': case 'le-decline':
          var note = String(st.txt[v] || '').trim(), acc = a === 'le-accept';
          if (!acc && note.length < 3) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب سبب الرفض.', 'Write the reason.'), 2500); return true; }
          busy(true); post('/api/engage/request/decide', note ? { id: v, action: acc ? 'accept' : 'decline', note: note } : { id: v, action: acc ? 'accept' : 'decline' }).then(function (res) { if (!res.ok) return fail(res); delete st.act[v]; st.busy = false; H.haptic('ok'); H.say('k-green', acc ? 'checkc' : 'xc', acc ? L('قُبل الطلب ووصلت التعليمات للطالب.', 'Accepted — the student has your instructions.') : L('رُفض الطلب وأُبلغ الطالب بالسبب.', 'Declined — the student sees the reason.'), 3000); refresh(); });
          return true;
        case 'le-issue':
          r = reqById(v); if (!r) return true; busy(true);
          post('/api/codes/issue', { recipient_id: r.student_id, course_id: r.course_id, duration_days: st.dur[v] || 120, reason: 'Subscription request ' + v.slice(0, 8) })
            .then(function (res) { if (!res.ok || !res.data || !res.data.id) throw res; return post('/api/engage/request/link', { id: v, code_id: res.data.id }); })
            .then(function (res) { if (!res.ok) throw res; delete st.act[v]; st.busy = false; H.haptic('ok'); H.say('k-green', 'key', L('أُصدر الكود ووصل لحساب الطالب. يفعّله بضغطة واحدة.', 'Code issued to the student’s account — they activate it with one tap.'), 4000); refresh(); }, fail);
          return true;
        case 'le-cid': st.cid = v; st.sel = {}; H.haptic(); H.render(); return true;
        case 'le-selbehind': var d = st.ins[st.cid], total = ((d && d.lessons) || []).length || 1; st.sel = {}; ((d && d.students) || []).forEach(function (s) { if (s.watched < Math.ceil(total / 2)) st.sel[s.id] = true; }); H.haptic(); H.render(); return true;
        case 'le-nudge':
          var ids = Object.keys(st.sel).filter(function (k) { return st.sel[k]; }), msg = st.nmsg.trim();
          if (!ids.length || msg.length < 3) { H.haptic('err'); H.say('k-gold', 'warn', L('حدّد طلاباً واكتب رسالة التذكير.', 'Select students and write the reminder.'), 2500); return true; }
          busy(true); post('/api/engage/nudge', { course_id: st.cid, user_ids: ids.slice(0, 50), message: msg }).then(function (res) { if (!res.ok) return fail(res); st.busy = false; st.sel = {}; st.nmsg = ''; var ta = document.getElementById('le-nmsg'); if (ta) ta.value = ''; H.haptic('ok'); H.say('k-green', 'bell', L('أُرسل التذكير لـ ' + n(res.data.sent) + ' طالب' + (res.data.skipped ? ' (تخطّينا ' + n(res.data.skipped) + ' ذُكّروا اليوم)' : '') + '.', 'Reminder sent to ' + res.data.sent + (res.data.skipped ? ' (skipped ' + res.data.skipped + ' already reminded today)' : '') + '.'), 3500); H.render(); });
          return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.leTxt) { st.txt[t.dataset.leTxt] = t.value; return true; }
      if (t.id === 'le-nmsg') { st.nmsg = t.value; return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.leSel) { st.sel[t.dataset.leSel] = t.checked; H.render(); return true; }
      return false;
    }
    window.PH_LENG_STATE = st;
    return { suggestUni: suggestUni, start: start, refresh: refresh, notes: notes, send: send, cancel: cancel, activate: activate, report: report, errMsg: errMsg, subsPage: subsPage, insightsPage: insightsPage, discussPage: discussPage, openCount: openCount, click: click, input: input, change: change, state: st };
  };
})();
