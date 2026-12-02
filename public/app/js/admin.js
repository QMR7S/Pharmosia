/* Pharmosia — owner control centre (Stage 10, preview).
   Adds to the owner panel: an attention list + 14-day activity on the dashboard, users
   (search, filter, suspend/restore), announcements to students/instructors, an audit
   timeline, and platform controls (sign-ups, maintenance notice, assistant limit,
   university requests). Everything is built from the preview's real records — no
   invented numbers. Storage shapes are in js/platform.js and docs/DATA_MODEL.md. */
window.PH_ADMIN = function (H, O) {
  'use strict';
  var S = H.S, user = H.user, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill, IB = window.PH_INBOX, PF = window.PH_PLATFORM;
  var st = { q: '', role: 'all', open: null, act: {}, txt: {}, bc: { t: '', x: '', aud: 'all', disc: '', k: 'info' }, bcDel: null, bcSure: false, aTab: 'all', uOpen: null, maint: null };
  function key(c) { return String(c || '').trim().toLowerCase(); }
  function day(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function paintSoon() { (window.requestAnimationFrame || setTimeout)(function () { document.querySelectorAll('.adm [data-h]').forEach(function (e) { e.style.setProperty('--h', e.dataset.h + '%'); }); }); }

  /* ---------- people seen in the preview's records ---------- */
  function people() {
    var m = {};
    function add(c, o) {
      var k = key(c); if (!k || IB.isOwner(k)) return null;
      var p = m[k] || (m[k] = { key: k, contact: c, name: '', role: 'student', disc: '', uni: '', last: 0, subs: 0, ans: 0, posts: 0, reports: 0, inst: null });
      Object.keys(o).forEach(function (x) { if (o[x] !== undefined && o[x] !== null && o[x] !== '') { if (x === 'last') p.last = Math.max(p.last, o.last); else p[x] = o[x]; } });
      return p;
    }
    IB.all().forEach(function (r) { add(r.by && r.by.contact, { name: r.f.display, role: 'doctor', disc: r.f.disc, uni: r.f.uni, last: r.at, inst: r.status }); });
    IB.subs().forEach(function (s) { var p = add(s.student && s.student.contact, { name: s.student && s.student.name, uni: s.student && s.student.uni, last: s.at }); if (p) p.subs++; });
    if (window.PH_DISC) {
      PH_DISC.all().forEach(function (t) { var p = add(t.by, { name: t.name, last: t.at }); if (p) p.posts++; });
      PH_DISC.answers().forEach(function (a) { var p = add(a.by, { last: a.at }); if (p) p.ans++; });
    }
    IB.reports().forEach(function (r) { var p = add(r.by && r.by.contact, { name: r.by && r.by.name, last: r.at }); if (p) p.reports++; });
    var me = H.lget('user', null);
    if (me && me.role !== 'owner') add(me.contact, { name: me.name, role: me.role, disc: me.disc, uni: me.uni });
    return Object.keys(m).map(function (k) { var p = m[k]; p.name = p.name || p.contact; p.status = PF.status(k); return p; }).sort(function (a, b) { return b.last - a.last; });
  }

  /* ---------- dashboard extras ---------- */
  function attention() {
    var ins = IB.all().filter(function (r) { return r.status === 'active'; }), soon = ins.filter(function (r) { var e = IB.licenceEnd(r); return e && (e - Date.now()) / 864e5 <= 30; }).length;
    var items = [
      [IB.all().filter(function (r) { return r.status === 'new'; }).length, 'review', 'k-gold', L('طلبات انضمام بانتظار قرارك', 'Join requests awaiting you'), '#requests'],
      [IB.reports().filter(function (r) { return r.status === 'open'; }).length, 'warn', 'k-rose', L('بلاغات مفتوحة', 'Open reports'), '#reports'],
      [soon, 'clock', 'k-gold', L('تراخيص تنتهي خلال 30 يوماً', 'Licences ending within 30 days'), '#instructors'],
      [PF.uniReqs().filter(function (r) { return r.status === 'open'; }).length, 'building', 'k-sky', L('جامعات مقترحة للإضافة', 'Universities suggested'), '#platform'],
      [Object.keys(PF.users()).length, 'ban', 'k-slate', L('حسابات موقوفة', 'Suspended accounts'), '#users']
    ].filter(function (x) { return x[0] > 0; });
    return '<section class="card glass stack adm adm-att" data-key="adm-att"><div class="sec-h"><h2>' + ic('pulse') + L('يحتاج انتباهك', 'Needs your attention') + '</h2></div>' +
      (items.length ? '<div class="list">' + items.map(function (x) { return '<a class="li link-row" href="' + x[4] + '"><span class="ic ' + x[2] + '">' + ic(x[1]) + '</span><span class="t"><b>' + x[3] + '</b></span><b class="num adm-cnt">' + n(x[0]) + '</b>' + ic('chev', 'dir-chev') + '</a>'; }).join('') + '</div>' :
        '<div class="adm-ok"><span class="ic k-green">' + ic('checkc') + '</span><span class="t"><b>' + L('كل شيء تحت السيطرة', 'All under control') + '</b><span class="xs muted">' + L('لا طلبات أو بلاغات تنتظرك الآن.', 'Nothing is waiting for you right now.') + '</span></span></div>') + '</section>';
  }
  var KINDS = [['req', 'k-gold', ['طلبات الأساتذة', 'Instructor requests']], ['sub', 'k-mint', ['الاشتراكات', 'Subscriptions']], ['learn', 'k-indigo', ['تفاعل الطلاب', 'Student activity']], ['rep', 'k-rose', ['البلاغات', 'Reports']]];
  function activity() {
    var days = [], t0 = day(Date.now()) - 13 * 864e5;
    for (var i = 0; i < 14; i++) days.push({ t: t0 + i * 864e5, req: 0, sub: 0, learn: 0, rep: 0 });
    function hit(t, k) { var i = Math.floor((day(t) - t0) / 864e5); if (i >= 0 && i < 14) days[i][k]++; }
    IB.log().forEach(function (e) { if (e.k === 'submitted' || e.k === 'resubmitted') hit(e.at, 'req'); });
    IB.slog().forEach(function (e) { hit(e.at, 'sub'); });
    IB.reports().forEach(function (r) { hit(r.at, 'rep'); });
    if (window.PH_DISC) { PH_DISC.answers().forEach(function (a) { hit(a.at, 'learn'); }); PH_DISC.all().forEach(function (t) { hit(t.at, 'learn'); }); }
    var max = Math.max(1, Math.max.apply(null, days.map(function (d) { return d.req + d.sub + d.learn + d.rep; }))), tot = days.reduce(function (a, d) { return a + d.req + d.sub + d.learn + d.rep; }, 0);
    paintSoon();
    var wd = S.lang === 'ar' ? 'ar-IQ' : 'en-GB';
    return '<section class="card glass stack adm adm-act" data-key="adm-act"><div class="sec-h"><h2>' + ic('chart') + L('نشاط آخر 14 يوماً', 'Last 14 days') + '</h2><span class="xs muted num">' + n(tot) + ' ' + L('حدث', 'events') + '</span></div>' +
      (tot ? '<div class="adm-bars" role="img" aria-label="' + L('مخطط النشاط اليومي', 'Daily activity chart') + '">' + days.map(function (d, i) {
        var s = d.req + d.sub + d.learn + d.rep;
        return '<div class="adm-day" title="' + new Date(d.t).toLocaleDateString(wd, { day: 'numeric', month: 'short' }) + ' · ' + s + '"><div class="adm-col" data-h="' + Math.round(s / max * 100) + '">' + KINDS.map(function (k) { return d[k[0]] ? '<i class="' + k[1] + '" data-h="' + Math.round(d[k[0]] / s * 100) + '"></i>' : ''; }).join('') + '</div><span class="xs muted num">' + (i % 2 ? '' : new Date(d.t).getDate()) + '</span></div>';
      }).join('') + '</div><div class="row wrap adm-leg">' + KINDS.map(function (k) { return '<span class="xs"><i class="' + k[1] + '"></i>' + tx(k[2]) + '</span>'; }).join('') + '</div>' :
        '<p class="small muted">' + L('لا نشاط مسجّل بعد. يظهر هنا كل طلب واشتراك وتفاعل وبلاغ يومياً.', 'No activity yet. Requests, subscriptions, activity and reports show here by day.') + '</p>') + '</section>';
  }
  function status() {
    var P = PF.get(), on = function (b, t1, t2) { return b ? pill('k-green', 'checkc', t1) : pill('k-rose', 'lock', t2); };
    return '<section class="card glass stack adm" data-key="adm-stat"><div class="sec-h"><h2>' + ic('sliders') + L('حالة المنصة', 'Platform status') + '</h2><a class="small" href="#platform">' + L('التحكم', 'Controls') + '</a></div><div class="adm-stat">' +
      '<div><span class="xs muted">' + L('تسجيل الطلاب', 'Student sign-up') + '</span>' + on(P.regStudent, L('مفتوح', 'Open'), L('متوقف', 'Paused')) + '</div>' +
      '<div><span class="xs muted">' + L('تسجيل الأساتذة', 'Instructor sign-up') + '</span>' + on(P.regDoctor, L('مفتوح', 'Open'), L('متوقف', 'Paused')) + '</div>' +
      '<div><span class="xs muted">' + L('تنبيه الصيانة', 'Maintenance notice') + '</span>' + (P.maint.on ? pill('k-gold', 'megaphone', L('ظاهر للجميع', 'Showing')) : pill('k-slate', 'eyeoff', L('مخفي', 'Off'))) + '</div>' +
      '<div><span class="xs muted">' + L('حد المساعد اليومي', 'Assistant daily limit') + '</span>' + pill('k-indigo', 'sparkle', n(P.aiLimit) + ' ' + L('رسالة', 'msgs')) + '</div>' +
      '<div><span class="xs muted">' + L('الدفع', 'Payments') + '</span>' + pill('k-slate', 'info', L('خارج المنصة — غير مفعّل', 'Off-platform — not enabled')) + '</div></div></section>';
  }
  function homeExtras() { return attention() + activity() + status(); }

  /* ---------- users ---------- */
  function usersPage() {
    var all = people(), q = key(st.q);
    var list = all.filter(function (p) { return (st.role === 'all' || (st.role === 'suspended' ? p.status === 'suspended' : p.role === st.role)) && (!q || key(p.name).indexOf(q) >= 0 || p.key.indexOf(q) >= 0); });
    var cnt = { all: all.length, student: all.filter(function (p) { return p.role === 'student'; }).length, doctor: all.filter(function (p) { return p.role === 'doctor'; }).length, suspended: all.filter(function (p) { return p.status === 'suspended'; }).length };
    var tabs = [['all', L('الكل', 'All')], ['student', L('طلاب', 'Students')], ['doctor', L('أساتذة', 'Instructors')], ['suspended', L('موقوفون', 'Suspended')]];
    return '<div class="adm stack"><div class="fld adm-search fixed" data-key="au-s">' + ic('search') + '<input id="au-q" type="search" value="' + esc(st.q) + '" placeholder="' + L('ابحث بالاسم أو البريد أو الهاتف…', 'Search name, email or phone…') + '" autocomplete="off"></div>' +
      '<div class="row wrap" role="tablist">' + tabs.map(function (t) { return '<button type="button" class="chip sm" role="tab" data-act="au-role" data-v="' + t[0] + '" aria-selected="' + (st.role === t[0]) + '" aria-pressed="' + (st.role === t[0]) + '">' + t[1] + ' <span class="num">' + n(cnt[t[0]]) + '</span></button>'; }).join('') + '</div>' +
      '<p class="xs muted">' + ic('info', 's') + ' ' + L('القائمة مبنية من سجلات المعاينة على هذا المتصفح (الطلبات والاشتراكات والتفاعل). في النسخة الحية تأتي من قاعدة البيانات.', 'Built from the preview records in this browser (requests, subscriptions, activity). The live app reads the database.') + '</p>' +
      '<section class="stack" data-key="au-l-' + st.role + '">' + (list.length ? list.map(userCard).join('') : O.empty(all.length ? L('لا نتائج', 'No matches') : L('لا مستخدمين بعد', 'No users yet'), all.length ? L('جرّب كلمة بحث أخرى.', 'Try another search.') : L('يظهر هنا كل من يرسل طلباً أو يشترك أو يتفاعل مع المحاضرات.', 'Anyone who sends a request, subscribes or takes part shows up here.'))) + '</section></div>';
  }
  function userCard(p) {
    var open = st.uOpen === p.key, d = O.discOf(p.disc), sus = p.status === 'suspended', a = st.act['u-' + p.key], u = PF.users()[p.key] || {};
    var body = '';
    if (open) {
      body = '<div class="rq-body stack"><div class="grid g2 rq-facts">' +
        O.fact('mail', L('الحساب', 'Account'), '<bdi dir="ltr">' + esc(p.contact) + '</bdi>') + O.fact(d ? d.icon : 'cap', L('التخصص', 'Field'), d ? tx(d.name) : '—') +
        O.fact('building', L('الجامعة', 'University'), p.uni ? esc(O.uniLabel(p.uni) || p.uni) : '—') + O.fact('clock', L('آخر نشاط', 'Last active'), p.last ? O.ago(p.last, S.lang) : '—') +
        O.fact('key', L('طلبات اشتراك', 'Subscription requests'), n(p.subs)) + O.fact('quiz', L('إجابات وأسئلة', 'Answers & posts'), n(p.ans) + ' · ' + n(p.posts)) + '</div>' +
        (sus && u.note ? '<div class="alert k-rose"><span class="ic">' + ic('ban') + '</span><div class="small"><b>' + L('سبب الإيقاف', 'Reason') + '</b><br>' + esc(u.note) + '</div></div>' : '') +
        (a === 'suspend' ? noteBox('u-' + p.key, L('سبب الإيقاف — يظهر لصاحب الحساب', 'Reason — the user sees it'), L('مثال: مشاركة كود الاشتراك مع آخرين.', 'e.g. Sharing a subscription code.'), ic('ban', 's') + L('تأكيد الإيقاف', 'Confirm suspension')) :
          '<div class="rq-acts">' + (sus ? '<button type="button" class="gbtn" data-act="au-restore" data-v="' + esc(p.key) + '">' + ic('unlock', 's') + L('رفع الإيقاف', 'Lift suspension') + '</button>' : '<button type="button" class="btn danger" data-act="au-mode" data-v="' + esc(p.key) + '">' + ic('ban', 's') + L('إيقاف الحساب', 'Suspend account') + '</button>') +
          (p.role === 'doctor' ? '<a class="btn" href="#instructors">' + ic('teacher', 's') + L('الترخيص والكورسات', 'Licence & courses') + '</a>' : '') + '</div>') + '</div>';
    }
    var tag = p.role === 'doctor' ? pill('k-gold', 'teacher', L('أستاذ', 'Instructor')) : pill('k-mint', 'user', L('طالب', 'Student'));
    return '<article class="rq card glass' + (open ? ' open' : '') + (sus ? ' adm-sus' : '') + '" data-key="u-' + esc(p.key) + '"><button type="button" class="rq-head" data-act="au-open" data-v="' + esc(p.key) + '" aria-expanded="' + open + '"><span class="av g2" aria-hidden="true">' + esc(O.ini(p.name)) + '</span><span class="t"><b>' + esc(p.name) + '</b><span class="xs muted"><bdi dir="ltr">' + esc(p.contact) + '</bdi></span></span>' + (sus ? pill('k-rose', 'ban', L('موقوف', 'Suspended')) : tag) + ic('chev', 'rq-chev') + '</button>' + body + '</article>';
  }
  function noteBox(k, title, ph, ok) { return '<div class="decide stack reveal"><b class="small">' + title + '</b><div class="fld">' + ic('text') + '<textarea data-admtxt="' + esc(k) + '" rows="2" maxlength="300" placeholder="' + ph + '">' + esc(st.txt[k] || '') + '</textarea></div><div class="row"><button type="button" class="btn" data-act="au-cancel" data-v="' + esc(k) + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="btn danger" data-act="au-do" data-v="' + esc(k) + '">' + ok + '</button></div></div>'; }

  /* ---------- announcements ---------- */
  function reach(aud, disc) { return people().filter(function (p) { return (aud === 'all' || p.role === aud) && (!disc || p.disc === disc) && p.status !== 'suspended'; }).length; }
  var AUD = { all: ['الجميع', 'Everyone'], student: ['الطلاب', 'Students'], doctor: ['الأساتذة', 'Instructors'] };
  function bcastPage() {
    var b = st.bc, imp = b.k === 'important', ok = b.t.trim().length >= 4 && b.x.trim().length >= 10, r = reach(b.aud, b.disc), list = PF.bcasts().slice().reverse();
    var discs = [['', L('كل التخصصات', 'All fields')]].concat(REF.disciplines.map(function (d) { return [d.id, tx(d.name)]; }));
    return '<div class="adm stack"><section class="card glass stack" data-key="bc-new"><h2>' + ic('megaphone') + L('إعلان جديد', 'New announcement') + '</h2>' +
      '<div class="field"><label class="lab" for="bc-t">' + L('العنوان', 'Title') + '</label><div class="fld">' + ic('text') + '<input id="bc-t" data-bc="t" value="' + esc(b.t) + '" maxlength="80" placeholder="' + L('مثال: جدول امتحانات منتصف الفصل', 'e.g. Mid-term exam schedule') + '"></div></div>' +
      '<div class="field"><label class="lab" for="bc-x">' + L('النص', 'Message') + ' <span class="optl num" id="bc-n">' + n(b.x.length) + '/400</span></label><div class="fld ta">' + '<textarea id="bc-x" data-bc="x" rows="3" maxlength="400" placeholder="' + L('اكتب رسالة واضحة وقصيرة…', 'Write a short, clear message…') + '">' + esc(b.x) + '</textarea></div></div>' +
      '<div class="set-row ac-row"><span class="grow"><b>' + L('يصل إلى', 'Send to') + '</b></span><div class="row wrap">' + Object.keys(AUD).map(function (k) { return '<button type="button" class="chip sm" data-act="bc-set" data-k="aud" data-v="' + k + '" aria-pressed="' + (b.aud === k) + '">' + tx(AUD[k]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="set-row ac-row"><span class="grow"><b>' + L('التخصص', 'Field') + '</b></span><div class="row wrap">' + discs.map(function (d) { return '<button type="button" class="chip sm" data-act="bc-set" data-k="disc" data-v="' + d[0] + '" aria-pressed="' + (b.disc === d[0]) + '">' + d[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="set-row ac-row"><span class="grow"><b>' + L('الأهمية', 'Priority') + '</b><span class="xs muted d-block">' + L('«مهم» يظهر كتنبيه منبثق عند فتح التطبيق', '“Important” also pops up when the app opens') + '</span></span><div class="row wrap"><button type="button" class="chip sm" data-act="bc-set" data-k="k" data-v="info" aria-pressed="' + !imp + '">' + ic('info', 's') + L('عادي', 'Normal') + '</button><button type="button" class="chip sm" data-act="bc-set" data-k="k" data-v="important" aria-pressed="' + imp + '">' + ic('warn', 's') + L('مهم', 'Important') + '</button></div></div>' +
      '<div class="adm-prev"><span class="xs muted">' + L('معاينة كما تصلهم', 'Preview as they see it') + '</span><div class="li nrow unread glass"><span class="ic ' + (imp ? 'k-gold' : 'k-sky') + '">' + ic('megaphone') + '</span><span class="t"><b>' + (esc(b.t) || L('العنوان', 'Title')) + '</b><span>' + (esc(b.x) || L('نص الإعلان…', 'Announcement text…')) + '</span></span><span class="xs muted nowrap">' + L('الآن', 'now') + '</span></div></div>' +
      (st.bcSure ? '<div class="alert k-gold ac-confirm"><span class="ic">' + ic('send') + '</span><div class="grow small"><b>' + L('سيُرسل إلى ' + tx(AUD[b.aud]) + (b.disc ? ' · ' + tx(O.discOf(b.disc).name) : ''), 'Sending to ' + tx(AUD[b.aud]) + (b.disc ? ' · ' + tx(O.discOf(b.disc).name) : '')) + '</b> — ' + L('يصل لـ ' + n(r) + ' حساب ظاهر في المعاينة، ولكل من يطابق لاحقاً.', n(r) + ' accounts in the preview, plus anyone who matches later.') + '</div><div class="row"><button type="button" class="btn sm" data-act="bc-back">' + L('تعديل', 'Edit') + '</button><button type="button" class="gbtn sm" data-act="bc-send">' + ic('send', 's') + L('أرسل الآن', 'Send now') + '</button></div></div>' :
        '<button type="button" class="gbtn" data-act="bc-sure"' + (ok ? '' : ' disabled') + '>' + ic('send', 's') + L('مراجعة وإرسال', 'Review & send') + '</button>') + '</section>' +
      '<section class="stack" data-key="bc-list"><div class="sec-h"><h2>' + ic('history') + L('الإعلانات المرسلة', 'Sent announcements') + '</h2><span class="xs muted num">' + n(list.length) + '</span></div>' +
      (list.length ? list.map(function (x) {
        var seen = PF.seen().indexOf(x.id) >= 0;
        return '<article class="card glass stack adm-bc" data-key="bc-' + x.id + '"><div class="row between"><span class="row">' + (x.k === 'important' ? pill('k-gold', 'warn', L('مهم', 'Important')) : pill('k-sky', 'info', L('عادي', 'Normal'))) + '<span class="tag">' + ic('users', 's') + tx(AUD[x.aud]) + (x.disc && O.discOf(x.disc) ? ' · ' + tx(O.discOf(x.disc).name) : '') + '</span></span><span class="xs muted">' + O.ago(x.at, S.lang) + '</span></div><b>' + esc(x.t) + '</b><p class="small muted">' + esc(x.x) + '</p>' +
          (st.bcDel === x.id ? '<div class="alert k-red ac-confirm"><span class="ic">' + ic('warn') + '</span><div class="grow small">' + L('سيختفي من إشعارات الجميع.', 'It disappears from everyone’s notifications.') + '</div><div class="row"><button type="button" class="btn sm" data-act="bc-delno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="dbtn sm" data-act="bc-delyes" data-v="' + x.id + '">' + L('سحب الإعلان', 'Withdraw') + '</button></div></div>' :
            '<div class="row between"><span class="xs muted">' + (seen ? ic('checkc', 's') + L('قُرئ على هذا الجهاز', 'Read on this device') : L('بانتظار القراءة', 'Not read yet')) + '</span><button type="button" class="btn sm" data-act="bc-del" data-v="' + x.id + '">' + ic('trash', 's') + L('سحب', 'Withdraw') + '</button></div>') + '</article>';
      }).join('') : O.empty(L('لم ترسل إعلانات بعد', 'No announcements yet'), L('الإعلان يصل كإشعار داخل التطبيق للفئة التي تختارها.', 'Announcements arrive as in-app notifications for the audience you pick.'))) + '</section></div>';
  }

  /* ---------- audit timeline ---------- */
  var EV = {
    submitted: ['k-gold', 'send', ['طلب انضمام جديد', 'New join request']], resubmitted: ['k-gold', 'refresh', ['أُعيد إرسال طلب', 'Request resubmitted']], active: ['k-green', 'key', ['فعّل أستاذ ترخيصه', 'Instructor activated licence']],
    report: ['k-rose', 'warn', ['بلاغ من طالب', 'Student report']], req: ['k-mint', 'send', ['طلب اشتراك', 'Subscription request']], accepted: ['k-mint', 'checkc', ['قبل الأستاذ طلب اشتراك', 'Instructor accepted a request']],
    paid: ['k-mint', 'card', ['تأكيد دفع', 'Payment confirmed']], issued: ['k-mint', 'key', ['أُصدر كود اشتراك', 'Subscription code issued']], redeemed: ['k-green', 'checkc', ['فعّل طالب كوده', 'Student redeemed a code']],
    declined: ['k-rose', 'xc', ['رُفض طلب اشتراك', 'Subscription declined']], cancelled: ['k-slate', 'xc', ['أُلغي طلب اشتراك', 'Subscription cancelled']],
    approve: ['k-green', 'checkc', ['قبلتَ أستاذاً', 'You approved an instructor']], changes: ['k-gold', 'edit', ['طلبتَ تعديلاً', 'You asked for changes']], reject: ['k-rose', 'xc', ['رفضتَ طلباً', 'You declined a request']],
    isusp: ['k-rose', 'lock', ['أوقفتَ أستاذاً', 'You suspended an instructor']], irestore: ['k-green', 'unlock', ['أعدتَ تفعيل أستاذ', 'You restored an instructor']], irenew: ['k-green', 'refresh', ['جدّدتَ ترخيصاً', 'You renewed a licence']],
    chide: ['k-rose', 'eyeoff', ['أوقفتَ كورساً', 'You hid a course']], cshow: ['k-green', 'eye', ['أعدتَ إظهار كورس', 'You showed a course']], rresolve: ['k-green', 'checkc', ['أغلقتَ بلاغاً', 'You closed a report']],
    ususp: ['k-rose', 'ban', ['أوقفتَ حساباً', 'You suspended an account']], urestore: ['k-green', 'unlock', ['رفعتَ إيقاف حساب', 'You lifted a suspension']],
    bcast: ['k-sky', 'megaphone', ['أرسلتَ إعلاناً', 'You sent an announcement']], bcdel: ['k-slate', 'trash', ['سحبتَ إعلاناً', 'You withdrew an announcement']],
    plat: ['k-indigo', 'sliders', ['غيّرتَ إعداد المنصة', 'You changed a platform setting']], uniadd: ['k-green', 'building', ['أضفتَ جامعة', 'You added a university']], unidecl: ['k-slate', 'building', ['رفضتَ جامعة مقترحة', 'You declined a university']]
  };
  function auditRows() {
    var rows = [];
    IB.log().forEach(function (e) { if (!EV[e.k] || ['approved', 'rejected', 'changes', 'suspended', 'restored', 'renewed', 'cshown', 'chidden'].indexOf(e.k) >= 0) return; var r = IB.find(e.rid); rows.push({ at: e.at, k: e.k, x: e.k === 'report' ? '' : r ? r.f.display : '', g: e.k === 'report' ? 'rep' : 'req' }); });
    IB.slog().forEach(function (e) { if (!EV[e.k]) return; var s = IB.sub(e.rid); rows.push({ at: e.at, k: e.k, x: s && s.student ? s.student.name + ' · ' + O.courseTitle(s.cid) : '', g: 'sub' }); });
    PF.audit().forEach(function (e) { rows.push({ at: e.at, k: e.k, x: e.x, g: 'own' }); });
    return rows.filter(function (r) { return EV[r.k]; }).sort(function (a, b) { return b.at - a.at; });
  }
  function auditPage() {
    var tabs = [['all', L('الكل', 'All')], ['own', L('إجراءاتي', 'My actions')], ['req', L('الأساتذة', 'Instructors')], ['sub', L('الاشتراكات', 'Subscriptions')], ['rep', L('البلاغات', 'Reports')]];
    var rows = auditRows().filter(function (r) { return st.aTab === 'all' || r.g === st.aTab; }).slice(0, 150), last = '';
    var wd = S.lang === 'ar' ? 'ar-IQ' : 'en-GB';
    return '<div class="adm stack"><div class="row wrap" role="tablist">' + tabs.map(function (t) { return '<button type="button" class="chip sm" role="tab" data-act="aud-tab" data-v="' + t[0] + '" aria-selected="' + (st.aTab === t[0]) + '" aria-pressed="' + (st.aTab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (rows.length ? '<section class="card glass adm-tl" data-key="aud-' + st.aTab + '">' + rows.map(function (r) {
        var d = new Date(r.at).toLocaleDateString(wd, { weekday: 'long', day: 'numeric', month: 'long' }), hd = d !== last ? '<h3 class="xs eyebrow adm-dh">' + d + '</h3>' : ''; last = d; var m = EV[r.k];
        return hd + '<div class="adm-ev"><span class="ic ' + m[0] + '">' + ic(m[1], 's') + '</span><span class="t"><b class="small">' + tx(m[2]) + '</b>' + (r.x ? '<span class="xs muted">' + esc(r.x) + '</span>' : '') + '</span><span class="xs muted num nowrap" dir="ltr">' + new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '</span></div>';
      }).join('') + '</section>' : O.empty(L('لا أحداث بعد', 'No events yet'), L('يُسجّل هنا كل قرار تتخذه وكل حدث مهم على المنصة، ولا يمكن تعديله.', 'Every decision you make and every key platform event is recorded here and can’t be edited.'))) +
      '<p class="xs muted">' + ic('shield', 's') + ' ' + L('السجل للقراءة فقط. في النسخة الحية يُحفظ على الخادم مع هوية الجلسة المحمية بالتحقق الثنائي.', 'Read-only. In the live app it is stored server-side with the MFA-protected session identity.') + '</p></div>';
  }

  /* ---------- platform controls ---------- */
  function platformPage() {
    var P = PF.get(), m = st.maint === null ? P.maint.msg : st.maint, reqs = PF.uniReqs().slice().reverse(), open = reqs.filter(function (r) { return r.status === 'open'; });
    function sw(k, t, s, on) { return '<label class="sw-row"><span class="grow"><b>' + t + '</b>' + (s ? '<span class="xs muted d-block">' + s + '</span>' : '') + '</span><span class="sw"><input type="checkbox" data-pf="' + k + '"' + (on ? ' checked' : '') + '><span class="tr"></span></span></label>'; }
    return '<div class="adm stack">' +
      '<section class="card glass stack" data-key="pf-reg"><h2>' + ic('users') + L('التسجيل', 'Sign-ups') + '</h2>' +
      sw('regStudent', L('السماح بتسجيل طلاب جدد', 'Allow new students'), L('عند الإيقاف تظهر بطاقة الطالب مقفلة في صفحة التسجيل', 'When off, the student option is locked on sign-up'), P.regStudent) +
      sw('regDoctor', L('السماح بطلبات أساتذة جديدة', 'Allow new instructor sign-ups'), L('الأساتذة الحاليون لا يتأثرون', 'Existing instructors aren’t affected'), P.regDoctor) + '</section>' +
      '<section class="card glass stack" data-key="pf-maint"><h2>' + ic('megaphone') + L('تنبيه الصيانة', 'Maintenance notice') + '</h2>' +
      sw('maint', L('إظهار شريط تنبيه للجميع', 'Show a banner to everyone'), L('يظهر أعلى كل الصفحات للطلاب والأساتذة', 'Shown at the top of every page for students and instructors'), P.maint.on) +
      '<div class="field"><label class="lab" for="pf-msg">' + L('نص التنبيه', 'Banner text') + '</label><div class="fld ta"><textarea id="pf-msg" rows="2" maxlength="200" placeholder="' + L('مثال: صيانة الليلة 12–1 بعد منتصف الليل، قد تتوقف المحاضرات مؤقتاً.', 'e.g. Maintenance tonight 12–1 AM; lectures may pause.') + '">' + esc(m) + '</textarea></div></div>' +
      (m !== P.maint.msg ? '<button type="button" class="gbtn sm" data-act="pf-msg">' + ic('check', 's') + L('حفظ النص', 'Save text') + '</button>' : '') + '</section>' +
      '<section class="card glass stack" data-key="pf-ai"><h2>' + ic('sparkle') + L('المساعد الذكي', 'AI assistant') + '</h2>' +
      '<div class="set-row ac-row"><span class="grow"><b>' + L('الحد اليومي لكل مستخدم', 'Daily limit per user') + '</b><span class="xs muted d-block">' + L('يُطبّق فوراً على كل الحسابات', 'Applies to every account immediately') + '</span></span><div class="row wrap">' + [10, 20, 30, 50].map(function (v) { return '<button type="button" class="chip sm" data-act="pf-ai" data-v="' + v + '" aria-pressed="' + (P.aiLimit === v) + '"><span class="num">' + n(v) + '</span></button>'; }).join('') + '</div></div></section>' +
      '<section class="card glass stack" data-key="pf-uni"><div class="sec-h"><h2>' + ic('building') + L('جامعات مقترحة', 'Suggested universities') + '</h2>' + (open.length ? '<span class="cnt num">' + n(open.length) + '</span>' : '') + '</div>' +
      '<p class="xs muted">' + L('عندما لا يجد المستخدم جامعته يقترحها أثناء التسجيل، فتصل هنا. الإضافة تجعلها متاحة للجميع فوراً.', 'When users can’t find their university they suggest it at sign-up. Adding makes it available to everyone at once.') + '</p>' +
      (reqs.length ? reqs.map(function (r) {
        var a = st.act['uni-' + r.id];
        return '<div class="adm-uni' + (r.status !== 'open' ? ' done' : '') + '" data-key="uni-' + r.id + '"><div class="li"><span class="ic k-sky">' + ic('building') + '</span><span class="t"><b>' + esc(r.name) + '</b><span>' + esc(r.gov) + ' · ' + (r.type === 'priv' ? L('أهلية', 'Private') : L('حكومية', 'Public')) + (r.by && r.by.name ? ' · ' + L('اقترحها ', 'by ') + esc(r.by.name) : '') + '</span></span>' +
          (r.status === 'added' ? pill('k-green', 'checkc', L('أُضيفت', 'Added')) : r.status === 'declined' ? pill('k-slate', 'xc', L('مرفوضة', 'Declined')) : '') + '</div>' +
          (r.site ? '<a class="xs ltr" href="' + esc(/^https?:/i.test(r.site) ? r.site : 'https://' + r.site) + '" target="_blank" rel="noopener noreferrer">' + esc(r.site) + '</a>' : '') +
          (r.status === 'open' ? (a === 'decline' ? '<div class="decide stack reveal"><div class="fld">' + ic('text') + '<textarea data-admtxt="uni-' + r.id + '" rows="2" maxlength="200" placeholder="' + L('سبب مختصر (اختياري)', 'Short reason (optional)') + '">' + esc(st.txt['uni-' + r.id] || '') + '</textarea></div><div class="row"><button type="button" class="btn sm" data-act="uni-back" data-v="' + r.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="btn sm danger" data-act="uni-decl" data-v="' + r.id + '">' + L('تأكيد الرفض', 'Confirm') + '</button></div></div>' :
            '<div class="rq-acts"><button type="button" class="gbtn sm" data-act="uni-add" data-v="' + r.id + '">' + ic('plus', 's') + L('أضف للقائمة', 'Add to list') + '</button><button type="button" class="btn sm" data-act="uni-mode" data-v="' + r.id + '">' + L('رفض', 'Decline') + '</button></div>') : '') + '</div>';
      }).join('') : '<p class="small muted">' + L('لا اقتراحات حالياً.', 'No suggestions right now.') + '</p>') + '</section></div>';
  }

  /* ---------- actions ---------- */
  function lg(k, x) { PF.log(k, x); }
  function click(a, v, b) {
    switch (a) {
      case 'au-role': st.role = v; st.uOpen = null; break;
      case 'au-open': st.uOpen = st.uOpen === v ? null : v; break;
      case 'au-mode': st.act['u-' + v] = 'suspend'; st.txt['u-' + v] = ''; H.haptic(); H.render('[data-admtxt="u-' + v + '"]'); return true;
      case 'au-cancel': delete st.act[v]; break;
      case 'au-do':
        var note = (st.txt[v] || '').trim(), ck = v.slice(2);
        if (note.length < 6) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب سبباً واضحاً — سيظهر لصاحب الحساب.', 'Write a clear reason — the user will see it.')); return true; }
        PF.setStatus(ck, 'suspended', note); lg('ususp', ck); delete st.act[v]; H.haptic('ok'); H.say('k-rose', 'ban', L('أُوقف الحساب. سيرى صاحبه رسالة الإيقاف عند فتح التطبيق.', 'Account suspended. The user sees the notice on opening the app.')); H.render(); return true;
      case 'au-restore': PF.setStatus(v, 'ok'); lg('urestore', v); H.haptic('ok'); H.say('k-green', 'unlock', L('رُفع الإيقاف.', 'Suspension lifted.')); H.render(); return true;
      case 'bc-set': st.bc[b.dataset.k] = v; st.bcSure = false; break;
      case 'bc-sure': st.bcSure = true; break;
      case 'bc-back': st.bcSure = false; break;
      case 'bc-send':
        var bc = st.bc; if (bc.t.trim().length < 4 || bc.x.trim().length < 10) return true;
        PF.addBcast({ t: bc.t.trim(), x: bc.x.trim(), aud: bc.aud, disc: bc.disc, k: bc.k, by: user.contact }); lg('bcast', bc.t.trim());
        st.bc = { t: '', x: '', aud: 'all', disc: '', k: 'info' }; st.bcSure = false; H.haptic('ok'); H.say('k-green', 'send', L('أُرسل الإعلان — يظهر في إشعاراتهم الآن.', 'Sent — it’s in their notifications now.')); H.render(); return true;
      case 'bc-del': st.bcDel = v; break;
      case 'bc-delno': st.bcDel = null; break;
      case 'bc-delyes': var old = PF.bcasts().find(function (x) { return x.id === v; }); PF.delBcast(v); lg('bcdel', old ? old.t : ''); st.bcDel = null; H.haptic('ok'); H.say('k-sky', 'trash', L('سُحب الإعلان.', 'Announcement withdrawn.')); H.render(); return true;
      case 'aud-tab': st.aTab = v; break;
      case 'pf-msg': PF.set({ maint: Object.assign(PF.get().maint, { msg: (st.maint || '').trim() }) }); st.maint = null; lg('plat', L('نص تنبيه الصيانة', 'Maintenance text')); H.haptic('ok'); H.say('k-green', 'check', L('حُفظ نص التنبيه.', 'Banner text saved.')); H.render(); return true;
      case 'pf-ai': PF.set({ aiLimit: +v }); lg('plat', L('حد المساعد: ', 'Assistant limit: ') + v); H.haptic('ok'); H.say('k-indigo', 'sparkle', L('الحد اليومي للمساعد الآن ' + n(+v) + ' رسالة.', 'Assistant limit is now ' + v + ' a day.')); H.render(); return true;
      case 'uni-mode': st.act['uni-' + v] = 'decline'; break;
      case 'uni-back': delete st.act['uni-' + v]; break;
      case 'uni-add':
        var r = PF.uniReqs().find(function (x) { return x.id === v; }); if (!r) return true;
        var groups = (REF.universities[0] && REF.universities[0].groups) || [];
        PF.addUni({ id: 'x' + r.id, name: [r.name, r.name], city: [r.gov, r.gov], type: r.type, groups: groups }); PF.updUniReq(v, { status: 'added', decidedAt: Date.now() }); lg('uniadd', r.name);
        H.haptic('ok'); H.say('k-green', 'building', L('أُضيفت «' + esc(r.name) + '» لقائمة الجامعات.', '“' + esc(r.name) + '” added to the list.')); H.render(); return true;
      case 'uni-decl': var r2 = PF.uniReqs().find(function (x) { return x.id === v; }); PF.updUniReq(v, { status: 'declined', note: (st.txt['uni-' + v] || '').trim(), decidedAt: Date.now() }); lg('unidecl', r2 ? r2.name : ''); delete st.act['uni-' + v]; H.haptic(); H.render(); return true;
      default: return false;
    }
    H.haptic(); H.render(); return true;
  }
  function input(t) {
    if (t.id === 'au-q') { st.q = t.value; clearTimeout(t._q); t._q = setTimeout(function () { H.render('#au-q'); }, 180); return true; }
    if (t.dataset.bc) { st.bc[t.dataset.bc] = t.value; st.bcSure = false; var c = document.getElementById('bc-n'); if (c && t.dataset.bc === 'x') c.textContent = n(t.value.length) + '/400'; var ok = st.bc.t.trim().length >= 4 && st.bc.x.trim().length >= 10, sb = document.querySelector('[data-act=bc-sure]'); if (sb) sb.disabled = !ok; var pv = document.querySelector('.adm-prev .t'); if (pv) pv.innerHTML = '<b>' + (esc(st.bc.t) || L('العنوان', 'Title')) + '</b><span>' + (esc(st.bc.x) || L('نص الإعلان…', 'Announcement text…')) + '</span>'; return true; }
    if (t.dataset.admtxt) { st.txt[t.dataset.admtxt] = t.value; return true; }
    if (t.id === 'pf-msg') { var had = st.maint !== null && st.maint !== PF.get().maint.msg; st.maint = t.value; var has = st.maint !== PF.get().maint.msg; if (had !== has) H.render('#pf-msg'); return true; }
    return false;
  }
  function change(t) {
    var k = t.dataset.pf; if (!k) return false;
    if (k === 'maint') PF.set({ maint: Object.assign(PF.get().maint, { on: t.checked }) }); else { var o = {}; o[k] = t.checked; PF.set(o); }
    lg('plat', ({ regStudent: L('تسجيل الطلاب', 'Student sign-up'), regDoctor: L('تسجيل الأساتذة', 'Instructor sign-up'), maint: L('تنبيه الصيانة', 'Maintenance notice') })[k] + ': ' + (t.checked ? L('تشغيل', 'on') : L('إيقاف', 'off')));
    H.haptic('ok'); H.render(); return true;
  }
  return { home: homeExtras, users: usersPage, bcast: bcastPage, audit: auditPage, platform: platformPage, click: click, input: input, change: change, log: lg, people: people };
};
