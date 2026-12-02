/* Pharmosia — owner account (SupportPharmosia@gmail.com): join-request inbox and decisions.
   Every new or resubmitted instructor request arrives here as a notification. The owner approves
   (issues the annual code PHD-XXXX-XXXX-XXXX, delivered to the instructor's notifications),
   asks for a change, or declines with a reason. Full admin panel comes in 3.3. */
(function () {
  'use strict';
  window.PH_OWNER = function (H) {
    if (H.user.live && window.PH_LOWNER && window.PH_LOWNER.ready) return window.PH_LOWNER.ext(H);   // Stage 4.4: real Control
    var S = H.S, user = H.user, DB = H.DB, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill, IB = window.PH_INBOX;
    var MODES = { rec: [['مسجّل', 'Recorded'], 'video'], live: [['مباشر', 'Live'], 'live'], mix: [['مسجّل ومباشر', 'Recorded + live'], 'layers'], rev: [['مراجعة امتحانات', 'Exam review'], 'quiz'] };
    var CHANGES = [['أرسل رابط عيّنة أوضح أو أطول (٣–١٠ دقائق).', 'Send a clearer or longer sample (3–10 minutes).'], ['أكمل النبذة بخبرتك وجهة عملك.', 'Add your experience and workplace to the bio.'], ['وضّح المادة والمرحلة التي ستشرحها.', 'Clarify the subject and year you’ll teach.']];
    var REJECT = [['العيّنة لا تكفي لتقييم مستوى الشرح.', 'The sample isn’t enough to judge the teaching.'], ['المعلومات غير مكتملة أو غير دقيقة.', 'The details are incomplete or inaccurate.'], ['التخصص غير متاح على المنصة حالياً.', 'This field isn’t on the platform yet.']];
    var tab = 'new', mode = {}, notes = {}, AD = null;
    function lg(k, x) { if (window.PH_PLATFORM) PH_PLATFORM.log(k, x); }
    function nm(id) { var r = IB.find(id); return r && r.f ? r.f.display : ''; }

    function loc(lang) { return lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB'; }
    function date(t) { return new Date(t).toLocaleDateString(loc(S.lang), { year: 'numeric', month: 'short', day: 'numeric' }); }
    function ago(t, lang) {
      var m = Math.max(0, Math.round((Date.now() - t) / 6e4)), ar = lang === 'ar', num = function (x) { return ar && S.nums !== 'en' ? x.toLocaleString('ar-IQ') : String(x); };
      if (m < 1) return ar ? 'الآن' : 'Just now';
      if (m < 60) return ar ? 'قبل ' + num(m) + ' د' : m + ' min ago';
      var h = Math.round(m / 60); if (h < 24) return ar ? 'قبل ' + num(h) + ' س' : h + ' h ago';
      return new Date(t).toLocaleDateString(loc(lang), { month: 'short', day: 'numeric' });
    }
    function digits(s) { return String(s || '').replace(/\D/g, ''); }
    function discOf(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
    function uniLabel(id) { return id === 'other' ? L('جامعة أخرى (تُضاف بعد المراجعة)', 'Other university (to be added)') : id ? H.uniName(id) : '—'; }
    function ini(s) { return String(s || '؟').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join(''); }
    function all() { return IB.all().slice().sort(function (a, b) { return b.at - a.at; }); }
    function count(s) { return IB.all().filter(function (r) { return r.status === s; }).length; }
    function stPill(s) {
      var m = { 'new': ['k-sky', 'bell', L('جديد', 'New')], changes: ['k-gold', 'warn', L('بانتظار التعديل', 'Awaiting changes')], approved: ['k-green', 'checkc', L('مقبول', 'Approved')], rejected: ['k-rose', 'xc', L('مرفوض', 'Declined')], active: ['k-mint', 'key', L('مفعّل', 'Active')], suspended: ['k-rose', 'lock', L('موقوف', 'Suspended')] }[s] || ['k-slate', 'info', s];
      return pill(m[0], m[1], m[2]);
    }
    function safeUrl(u) { u = String(u || '').trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(u.replace(/^http:/i, 'https:')) ? u.replace(/^http:/i, 'https:') : ''; }

    /* ---------- notifications ---------- */
    var EVN = { submitted: ['k-sky', 'send', ['طلب انضمام جديد', 'New join request']], resubmitted: ['k-gold', 'refresh', ['أُعيد إرسال طلب', 'Request resubmitted']], active: ['k-mint', 'key', ['أستاذ فعّل الاستوديو', 'Instructor activated the studio']], report: ['k-rose', 'warn', ['بلاغ جديد عن كورس', 'New course report']] };
    var BASE = { k: 'k-mint', icon: 'shield', t: ['حساب المالك', 'Owner account'], s: ['تصلك هنا طلبات انضمام الأساتذة وقراراتها', 'Instructor join requests and decisions arrive here'], when: ['الآن', 'Now'], unread: false, link: '#requests' };
    function syncN() {
      DB.notifications = [BASE].concat(IB.log().filter(function (e) { return EVN[e.k]; }).map(function (e) {
        var m = EVN[e.k];
        if (e.k === 'report') { var rp = IB.reports().find(function (x) { return x.id === e.rid; }), rs = rp ? tx(RPR[rp.reason] || RPR[0]) + ' · ' + courseTitle(rp.cid) : ''; return { k: m[0], icon: m[1], t: m[2], s: [rs, rs], when: [ago(e.at, 'ar'), ago(e.at, 'en')], unread: true, link: '#reports' }; }
        var r = IB.find(e.rid), nm = r ? r.f.display : '';
        return { k: m[0], icon: m[1], t: m[2], s: [nm + (r && discOf(r.f.disc) ? ' · ' + discOf(r.f.disc).name[0] : ''), nm + (r && discOf(r.f.disc) ? ' · ' + discOf(r.f.disc).name[1] : '')], when: [ago(e.at, 'ar'), ago(e.at, 'en')], unread: true, link: '#requests' };
      }));
    }

    /* ---------- request card ---------- */
    function contactLink(f) {
      if (f.channel === 'telegram') { var h = f.handle.replace(/^@/, ''); return '<a class="btn sm" href="https://t.me/' + encodeURIComponent(h) + '" target="_blank" rel="noopener noreferrer">' + ic('tg', 's') + '<bdi dir="ltr">@' + esc(h) + '</bdi></a>'; }
      if (f.channel === 'whatsapp') { var p = digits(f.handle).replace(/^(964|0)/, ''); return '<a class="btn sm" href="https://wa.me/964' + p + '" target="_blank" rel="noopener noreferrer">' + ic('wa', 's') + '<bdi dir="ltr">+964 ' + esc(p) + '</bdi></a>'; }
      return '<span class="xs muted">' + L('لم يضف حساب تواصل بعد', 'No contact account yet') + '</span>';
    }
    function detail(r) {
      var f = r.f, d = discOf(f.disc), m = MODES[f.mode], yt = r.sample && r.sample.kind === 'yt' ? safeUrl(r.sample.url) : '';
      var sample = yt ? '<a class="btn sm" href="' + esc(yt) + '" target="_blank" rel="noopener noreferrer">' + ic('play', 's') + L('شاهد العيّنة على يوتيوب', 'Watch on YouTube') + '</a>' : r.sample && r.sample.name ? '<span class="fchip glass"><span class="ic k-violet">' + ic('video') + '</span><span class="t"><bdi>' + esc(r.sample.name) + '</bdi><span class="xs muted">' + L('فيديو مرفوع — يُشاهد من الخادم عند ربطه', 'Uploaded video — viewable once the server is connected') + '</span></span></span>' : '—';
      var file = r.file ? '<span class="fchip glass"><span class="ic k-slate">' + ic('file') + '</span><span class="t"><bdi>' + esc(r.file.name) + '</bdi></span></span>' : '<span class="xs muted">' + L('لا يوجد', 'None') + '</span>';
      return '<div class="rq-body stack">' +
        '<div class="grid g2 rq-facts">' +
        fact('pin', L('المحافظة', 'Governorate'), f.gov !== null ? tx(REF.govs[+f.gov]) : '—') + fact('building', L('الجامعة', 'University'), esc(uniLabel(f.uni))) +
        fact(d ? d.icon : 'cap', L('التخصص', 'Field'), d ? tx(d.name) : '—') + fact(m ? m[1] : 'layers', L('نوع الكورس', 'Course type'), m ? tx(m[0]) : '—') +
        fact(f.price === 'free' ? 'gift' : 'card', L('السعر', 'Price'), f.price === 'free' ? L('مجاني', 'Free') : L('مدفوع', 'Paid') + (digits(f.amount) ? ' · ' + n(+digits(f.amount)) + ' ' + L('د.ع', 'IQD') : '')) + fact('mail', L('حساب التسجيل', 'Signed up with'), '<bdi dir="ltr">' + esc(r.by.contact || '') + '</bdi>') + '</div>' +
        '<div class="rq-text"><span class="xs muted">' + L('الشرح', 'Teaching') + '</span><p class="small">' + esc(f.about) + '</p></div>' +
        '<div class="rq-text"><span class="xs muted">' + L('النبذة', 'Bio') + '</span><p class="small">' + esc(f.bio) + '</p></div>' +
        '<div class="row wrap rq-links">' + contactLink(f) + sample + '</div>' +
        '<div class="row wrap"><span class="xs muted">' + L('المرفق:', 'Attachment:') + '</span>' + file + '</div>' + actions(r) + '</div>';
    }
    function fact(icon, k, v) { return '<div class="fact"><span class="ic k-slate">' + ic(icon, 's') + '</span><span class="t"><span class="xs muted">' + k + '</span><b class="small">' + v + '</b></span></div>'; }
    function actions(r) {
      if (r.status === 'new') {
        var md = mode[r.id];
        if (md) {
          var presets = md === 'changes' ? CHANGES : REJECT;
          return '<div class="decide stack reveal"><b class="small">' + (md === 'changes' ? L('ما الذي يجب تعديله؟', 'What should change?') : L('سبب الرفض', 'Reason for declining')) + '</b>' +
            '<div class="chips fixed">' + presets.map(function (p, i) { return '<button type="button" class="chip" data-act="ow-preset" data-v="' + r.id + '|' + md + '|' + i + '">' + tx(p) + '</button>'; }).join('') + '</div>' +
            '<div class="fld">' + ic('text') + '<textarea id="ow-note-' + r.id + '" data-ownote="' + r.id + '" rows="3" maxlength="400" placeholder="' + L('اكتب ملاحظة واضحة تصل للأستاذ بإشعار…', 'Write a clear note — it reaches the instructor as a notification…') + '">' + esc(notes[r.id] || '') + '</textarea></div>' +
            '<div class="row"><button type="button" class="btn" data-act="ow-cancel" data-v="' + r.id + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="' + (md === 'changes' ? 'gbtn' : 'btn danger') + '" data-act="ow-confirm" data-v="' + r.id + '">' + ic(md === 'changes' ? 'send' : 'xc', 's') + (md === 'changes' ? L('إرسال طلب التعديل', 'Send change request') : L('تأكيد الرفض', 'Confirm decline')) + '</button></div></div>';
        }
        return '<div class="rq-acts"><button type="button" class="gbtn" data-act="ow-approve" data-v="' + r.id + '">' + ic('checkc', 's') + L('قبول وإصدار الكود', 'Approve & issue code') + '</button><button type="button" class="btn" data-act="ow-mode" data-v="' + r.id + '|changes">' + ic('edit', 's') + L('طلب تعديل', 'Ask for changes') + '</button><button type="button" class="btn danger-t" data-act="ow-mode" data-v="' + r.id + '|reject">' + ic('xc', 's') + L('رفض', 'Decline') + '</button></div>';
      }
      if (r.status === 'approved' || r.status === 'active' || r.status === 'suspended') return '<div class="ticket stack"><div class="row between wrap"><span class="xs muted">' + L('كود التفعيل السنوي', 'Annual activation code') + '</span><span class="xs muted">' + (r.status === 'active' ? L('فعّله الأستاذ', 'Activated by the instructor') + ' · ' + date(r.activatedAt) : L('أُرسل للأستاذ بإشعار', 'Sent to the instructor as a notification')) + '</span></div><div class="code big">' + esc(r.code) + '</div><div class="cut"></div><div class="row between wrap"><span class="xs muted">' + L('صُدر', 'Issued') + ' ' + date(r.decidedAt) + ' · ' + L('صالح سنة من التفعيل', 'valid one year from activation') + '</span><button type="button" class="btn sm" data-act="ow-copy" data-v="' + esc(r.code) + '">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button></div></div>';
      return '<div class="alert ' + (r.status === 'changes' ? 'k-gold' : 'k-rose') + '"><span class="ic">' + ic(r.status === 'changes' ? 'warn' : 'xc') + '</span><div class="small"><b>' + (r.status === 'changes' ? L('طُلب تعديل — بانتظار الأستاذ', 'Changes requested — waiting for the instructor') : L('مرفوض', 'Declined')) + '</b><br>' + esc(r.note) + '</div></div>';
    }
    function card(r) {
      var open = S.open === 'rq-' + r.id, d = discOf(r.f.disc);
      return '<article class="rq card glass' + (open ? ' open' : '') + (r.seen ? '' : ' unseen') + '" data-key="rq-' + r.id + '">' +
        '<button type="button" class="rq-head" data-act="dd" data-v="rq-' + r.id + '" aria-expanded="' + open + '"><span class="av g2" aria-hidden="true">' + esc(ini(r.f.display)) + '</span><span class="t"><b>' + esc(r.f.display) + (r.seen ? '' : ' <i class="newdot" aria-label="' + L('جديد', 'New') + '"></i>') + '</b><span class="xs muted">' + (d ? tx(d.name) + ' · ' : '') + esc(uniLabel(r.f.uni)) + '</span><span class="xs muted"><bdi dir="ltr" class="num">' + esc(r.id) + '</bdi> · ' + ago(r.at, S.lang) + '</span></span>' + stPill(r.status) + '<span class="dd-chev">' + ic('chev') + '</span></button>' +
        '<div class="rq-panel">' + (open ? detail(r) : '') + '</div></article>';
    }
    function empty(t, s) { return '<div class="empty glass card" data-key="emp-' + tab + '"><span class="ti">' + ic('review', 'xl') + '</span><h3>' + t + '</h3><p class="muted small">' + s + '</p></div>'; }


    /* ===================== 3.3 admin panel ===================== */
    var RPR = [['محتوى منسوخ أو بدون حقوق', 'Copied or unlicensed content'], ['أسئلة امتحان مسرّبة', 'Leaked exam questions'], ['ادعاء اعتماد أو شراكة غير صحيح', 'False accreditation or partnership claim'], ['طلب دفع خارج قناة الأستاذ المعلنة', 'Payment requested outside the listed channel'], ['محتوى مسيء أو غير لائق', 'Offensive or inappropriate content'], ['الكورس لا يطابق الوصف', 'Course doesn’t match its description']];
    var YEAR = 365 * 864e5, inOpen = null, act = {}, txt = {}, rpTab = 'open', cmOpen = null;
    function studio() { return IB.studio(); }
    function courseTitle(cid) { var c = studio().courses.find(function (x) { return x.id === cid; }) || DB.courses.find(function (x) { return x.id === cid; }); return c ? (c.title || tx(c.t || ['', ''])) : '—'; }
    function instructors() { return IB.all().filter(function (r) { return ['approved', 'active', 'suspended'].indexOf(r.status) >= 0; }).sort(function (a, b) { return (b.activatedAt || b.decidedAt || 0) - (a.activatedAt || a.decidedAt || 0); }); }
    function daysTo(t) { return Math.ceil((t - Date.now()) / 864e5); }
    function iPill(r) { var end = IB.licenceEnd(r); if (r.status === 'suspended') return pill('k-rose', 'lock', L('موقوف', 'Suspended')); if (r.status === 'approved') return pill('k-gold', 'key', L('لم يفعّل بعد', 'Not activated')); if (end && daysTo(end) <= 0) return pill('k-rose', 'clock', L('منتهي', 'Expired')); if (end && daysTo(end) <= 30) return pill('k-gold', 'clock', L('قارب الانتهاء', 'Expiring')); return pill('k-green', 'checkc', L('فعّال', 'Active')); }
    function seg2(id, items) { return '<div class="rq-acts">' + items.join('') + '</div>'; }
    function noteBox(key, title, ph, ok, cls) { return '<div class="decide stack reveal"><b class="small">' + title + '</b><div class="fld">' + ic('text') + '<textarea data-adtxt="' + key + '" rows="2" maxlength="300" placeholder="' + ph + '">' + esc(txt[key] || '') + '</textarea></div><div class="row"><button type="button" class="btn" data-act="ad-cancel" data-v="' + key + '">' + L('رجوع', 'Back') + '</button><span class="grow"></span><button type="button" class="' + (cls || 'btn danger') + '" data-act="ad-do" data-v="' + key + '">' + ok + '</button></div></div>'; }

    /* ---- instructors & licences ---- */
    function instructorsPage() {
      var list = instructors(), ST = studio(), subs = IB.codes().filter(function (x) { return x.used && !x.revoked; });
      if (!list.length) return empty(L('لا أساتذة بعد', 'No instructors yet'), L('يظهر هنا كل أستاذ تقبل طلبه، مع ترخيصه وكورساته.', 'Every instructor you approve appears here with their licence and courses.'));
      return '<section class="stack" data-key="inl">' + list.map(function (r) {
        var open = inOpen === r.id, end = IB.licenceEnd(r), d = discOf(r.f.disc), mine = ST.courses, pubN = mine.filter(function (c) { return c.status === 'published' && !c.blocked; }).length, a = act['in-' + r.id];
        var body = '';
        if (open) {
          body = '<div class="rq-body stack"><div class="grid g2 rq-facts">' +
            fact('key', L('الترخيص', 'Licence'), r.status === 'approved' ? L('بانتظار التفعيل · الكود ', 'Awaiting activation · code ') + '<bdi dir="ltr">' + esc(r.code) + '</bdi>' : end ? L('ينتهي ', 'Ends ') + date(end) + ' · <span class="num">' + n(Math.max(0, daysTo(end))) + '</span> ' + L('يوماً', 'days') : '—') +
            fact('cal', L('فُعّل', 'Activated'), r.activatedAt ? date(r.activatedAt) : '—') +
            fact('layers', L('الكورسات', 'Courses'), n(pubN) + ' ' + L('منشور من', 'published of') + ' ' + n(mine.length)) +
            fact('users', L('المشتركون', 'Subscribers'), n(subs.length)) + fact('mail', L('الحساب', 'Account'), '<bdi dir="ltr">' + esc(r.by.contact || '') + '</bdi>') + fact(d ? d.icon : 'cap', L('التخصص', 'Field'), d ? tx(d.name) : '—') + '</div>' +
            (r.status === 'suspended' && r.note ? '<div class="alert k-rose"><span class="ic">' + ic('lock') + '</span><div class="small"><b>' + L('سبب الإيقاف', 'Suspension reason') + '</b><br>' + esc(r.note) + '</div></div>' : '') +
            '<div class="row wrap rq-links">' + contactLink(r.f) + (r.status === 'active' && pubN ? '<button type="button" class="btn sm" data-act="pv-go" data-v="student" data-h="doctor-dS">' + ic('eye', 's') + L('صفحته كطالب', 'His page as a student') + '</button>' : '') + '</div>' +
            (a === 'suspend' ? noteBox('in-' + r.id, L('سبب الإيقاف — يصل للأستاذ', 'Reason — the instructor sees it'), L('مثال: بلاغات متكررة عن محتوى منسوخ.', 'e.g. Repeated reports of copied content.'), ic('lock', 's') + L('تأكيد الإيقاف', 'Confirm suspension')) :
              seg2('', [r.status === 'suspended' ? '<button type="button" class="gbtn" data-act="ad-restore" data-v="' + r.id + '">' + ic('unlock', 's') + L('إعادة التفعيل', 'Restore') + '</button>' : '', r.status === 'active' ? '<button type="button" class="btn" data-act="ad-renew" data-v="' + r.id + '">' + ic('refresh', 's') + L('تجديد سنة', 'Renew one year') + '</button>' : '', r.status !== 'suspended' ? '<button type="button" class="btn danger-t" data-act="ad-mode" data-v="in-' + r.id + '|suspend">' + ic('lock', 's') + L('إيقاف مؤقت', 'Suspend') + '</button>' : ''])) + '</div>';
        }
        return '<article class="rq card glass' + (open ? ' open' : '') + '" data-key="in-' + r.id + '"><button type="button" class="rq-head" data-act="ad-in" data-v="' + r.id + '" aria-expanded="' + open + '"><span class="av g2" aria-hidden="true">' + esc(ini(r.f.display)) + '</span><span class="t"><b>' + esc(r.f.display) + '</b><span class="xs muted">' + (d ? tx(d.name) + ' · ' : '') + esc(uniLabel(r.f.uni)) + '</span><span class="xs muted">' + (end && r.status !== 'approved' ? L('الترخيص حتى ', 'Licence until ') + date(end) : L('قُبل ', 'Approved ') + date(r.decidedAt || r.at)) + '</span></span>' + iPill(r) + '<span class="dd-chev">' + ic('chev') + '</span></button><div class="rq-panel">' + body + '</div></article>';
      }).join('') + '</section><p class="xs muted">' + ic('info', 's') + ' ' + L('الإيقاف يخفي كورسات الأستاذ ويقفل الاستوديو، ولا يمس اشتراكات الطلاب الحالية.', 'Suspension hides the instructor’s courses and locks the studio; current subscriptions continue.') + '</p>';
    }
    function date(t) { return new Date(t).toLocaleDateString(loc(S.lang), { year: 'numeric', month: 'short', day: 'numeric' }); }
    function empty(t, s2) { return '<div class="empty glass card"><span class="ti">' + ic('review', 'xl') + '</span><h3>' + t + '</h3><p class="muted small">' + s2 + '</p></div>'; }

    /* ---- course moderation ---- */
    function coursesPage() {
      var ST = studio(), list = ST.courses.filter(function (c) { return c.status === 'published' || c.blocked; }), dj = H.lget('dj', null), owner = dj && dj.f ? dj.f.display : '', codes = IB.codes();
      var reps = IB.reports();
      return '<p class="small muted">' + L('كورسات الأساتذة المنشورة. الإيقاف يخفي الكورس عن الطلاب الجدد ويُبلغ الأستاذ بالسبب، والمشتركون الحاليون يحتفظون بوصولهم.', 'Published instructor courses. Hiding removes a course for new students and tells the instructor why; current subscribers keep access.') + '</p>' +
        (list.length ? '<section class="stack" data-key="cml">' + list.map(function (c) {
          var a = act['cm-' + c.id], sb = codes.filter(function (x) { return x.cid === c.id && x.used && !x.revoked; }).length, rc = reps.filter(function (x) { return x.cid === c.id && x.status === 'open'; }).length, open = cmOpen === c.id;
          return '<article class="rq card glass' + (open ? ' open' : '') + '" data-key="cm-' + c.id + '"><button type="button" class="rq-head" data-act="ad-cm" data-v="' + c.id + '" aria-expanded="' + open + '"><span class="uic swi ' + c.cover + ' cmsw" aria-hidden="true"></span><span class="t"><b>' + esc(c.title) + '</b><span class="xs muted">' + esc(owner) + ' · ' + n(c.units.reduce(function (s3, u) { return s3 + u.l.length; }, 0)) + ' ' + L('درس', 'lessons') + ' · ' + n(sb) + ' ' + L('مشترك', 'subscribers') + '</span>' + (rc ? '<span class="xs err-t">' + ic('warn', 's') + ' ' + n(rc) + ' ' + L('بلاغ مفتوح', 'open reports') + '</span>' : '') + '</span>' + (c.blocked ? pill('k-rose', 'eyeoff', L('موقوف', 'Hidden')) : pill('k-green', 'globe', L('منشور', 'Live'))) + '<span class="dd-chev">' + ic('chev') + '</span></button>' +
            '<div class="rq-panel">' + (open ? '<div class="rq-body stack">' + (c.desc ? '<p class="small">' + esc(c.desc) + '</p>' : '') + '<div class="row wrap xs muted">' + c.units.map(function (u) { return '<span class="tag">' + esc(u.t) + ' · ' + n(u.l.length) + '</span>'; }).join('') + '</div>' +
              (c.blocked ? '<div class="alert k-rose"><span class="ic">' + ic('eyeoff') + '</span><div class="small"><b>' + L('سبب الإيقاف', 'Reason') + '</b><br>' + esc(c.blocked.note) + '</div></div>' + seg2('', ['<button type="button" class="gbtn" data-act="ad-cshow" data-v="' + c.id + '">' + ic('eye', 's') + L('إعادة إظهار الكورس', 'Show the course again') + '</button>'])
                : a === 'hide' ? noteBox('cm-' + c.id, L('سبب الإيقاف — يصل للأستاذ', 'Reason — the instructor sees it'), L('مثال: يحتوي أسئلة امتحان مسرّبة.', 'e.g. Contains leaked exam questions.'), ic('eyeoff', 's') + L('تأكيد الإيقاف', 'Confirm'))
                : seg2('', ['<button type="button" class="btn" data-act="pv-go" data-v="student" data-h="course-' + c.id + '">' + ic('eye', 's') + L('معاينة كطالب', 'Preview as student') + '</button>', '<button type="button" class="btn danger-t" data-act="ad-mode" data-v="cm-' + c.id + '|hide">' + ic('eyeoff', 's') + L('إيقاف الكورس', 'Hide course') + '</button>'])) + '</div>' : '') + '</div></article>';
        }).join('') + '</section>' : empty(L('لا كورسات منشورة بعد', 'No published courses yet'), L('عندما ينشر أستاذ كورساً من الاستوديو يظهر هنا للمراجعة.', 'When an instructor publishes a course from the studio it shows here.')));
    }

    /* ---- reports ---- */
    function reportsPage() {
      var all = IB.reports().slice().sort(function (a, b) { return b.at - a.at; }), list = all.filter(function (r) { return r.status === rpTab; });
      var tabs = [['open', L('مفتوحة', 'Open'), all.filter(function (r) { return r.status === 'open'; }).length], ['resolved', L('محلولة', 'Resolved'), all.filter(function (r) { return r.status === 'resolved'; }).length]];
      return '<div class="tabs fixed" role="tablist" data-key="rpt">' + tabs.map(function (t) { return '<button type="button" role="tab" data-act="ad-rptab" data-v="' + t[0] + '" aria-selected="' + (rpTab === t[0]) + '">' + t[1] + (t[2] ? ' <span class="cnt num">' + n(t[2]) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        (list.length ? '<section class="stack" data-key="rpl-' + rpTab + '">' + list.map(function (r) {
          var a = act['rp-' + r.id], st = studio().courses.find(function (c) { return c.id === r.cid; }), hidden = st && st.blocked;
          return '<article class="card glass stack rpcard" data-key="rp-' + r.id + '"><div class="row between wrap"><span class="row"><span class="ic k-rose">' + ic('warn', 's') + '</span><b class="small">' + tx(RPR[r.reason] || RPR[0]) + '</b></span><span class="xs muted">' + ago(r.at, S.lang) + '</span></div>' +
            '<p class="small"><span class="muted">' + L('الكورس: ', 'Course: ') + '</span><b>' + esc(courseTitle(r.cid)) + '</b>' + (hidden ? ' ' + pill('k-rose', 'eyeoff', L('موقوف', 'Hidden')) : '') + '</p>' + (r.note ? '<p class="small rp-note">' + esc(r.note) + '</p>' : '') + '<span class="xs muted">' + L('من: ', 'From: ') + esc(r.by.name || '') + '</span>' +
            (r.status === 'resolved' ? '<div class="alert k-green"><span class="ic">' + ic('checkc') + '</span><div class="small">' + esc(r.reply || L('تم الحل.', 'Resolved.')) + '</div></div>' :
              a === 'resolve' ? noteBox('rp-' + r.id, L('ملاحظة الحل (داخلية)', 'Resolution note (internal)'), L('مثال: راجعنا الكورس ولا مخالفة.', 'e.g. Reviewed — no violation.'), ic('checkc', 's') + L('تأكيد الحل', 'Confirm'), 'gbtn') :
              seg2('', ['<button type="button" class="btn" data-act="pv-go" data-v="student" data-h="course-' + r.cid + '">' + ic('eye', 's') + L('افتح الكورس', 'Open course') + '</button>', st && !hidden ? '<button type="button" class="btn danger-t" data-act="ad-rphide" data-v="' + r.id + '">' + ic('eyeoff', 's') + L('إيقاف الكورس', 'Hide course') + '</button>' : '', '<button type="button" class="gbtn" data-act="ad-mode" data-v="rp-' + r.id + '|resolve">' + ic('checkc', 's') + L('تم الحل', 'Resolve') + '</button>'])) + '</article>';
        }).join('') + '</section>' : empty(rpTab === 'open' ? L('لا بلاغات مفتوحة', 'No open reports') : L('لا بلاغات محلولة', 'No resolved reports'), L('يبلّغ الطلاب عن الكورسات من صفحة الكورس، وتصلك هنا بإشعار.', 'Students report courses from the course page; you’re notified here.')));
    }

    function adClick(a, v) {
      var p, key, r;
      switch (a) {
        case 'ad-in': inOpen = inOpen === v ? null : v; break;
        case 'ad-cm': cmOpen = cmOpen === v ? null : v; break;
        case 'ad-rptab': rpTab = v; break;
        case 'ad-mode': p = v.split('|'); act[p[0]] = p[1]; txt[p[0]] = ''; H.haptic(); H.render('[data-adtxt="' + p[0] + '"]'); return true;
        case 'ad-cancel': delete act[v]; break;
        case 'ad-do':
          key = v; var note = (txt[key] || '').trim(), kind = act[key], id = key.slice(3);
          if (kind !== 'resolve' && note.length < 6) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب سبباً واضحاً — سيصل للأستاذ.', 'Write a clear reason — the instructor will see it.')); return true; }
          if (kind === 'suspend') { IB.update(id, { status: 'suspended', note: note, suspendedAt: Date.now() }, 'suspended'); lg('isusp', nm(id)); H.say('k-rose', 'lock', L('أُوقف الأستاذ وأُبلغ بالسبب.', 'Instructor suspended and notified.')); }
          else if (kind === 'hide') { hideCourse(id, note); lg('chide', courseTitle(id)); }
          else if (kind === 'resolve') { IB.updReport(id, { status: 'resolved', reply: note || L('راجعنا البلاغ.', 'Reviewed.'), resolvedAt: Date.now() }); lg('rresolve', ''); H.say('k-green', 'checkc', L('أُغلق البلاغ.', 'Report closed.')); }
          delete act[key]; H.haptic('ok'); H.render(); return true;
        case 'ad-restore': IB.update(v, { status: 'active', note: '' }, 'restored'); lg('irestore', nm(v)); H.haptic('ok'); H.say('k-green', 'unlock', L('أُعيد تفعيل الأستاذ.', 'Instructor restored.')); H.render(); return true;
        case 'ad-renew': r = IB.find(v); var end = Math.max(Date.now(), IB.licenceEnd(r)) + YEAR; IB.update(v, { exp: end }, 'renewed'); lg('irenew', nm(v)); H.haptic('ok'); H.say('k-green', 'refresh', L('جُدّد الترخيص حتى ', 'Licence renewed until ') + '<b>' + date(end) + '</b>'); H.render(); return true;
        case 'ad-cshow': var ST = studio(), c = ST.courses.find(function (x) { return x.id === v; }); if (c) { delete c.blocked; IB.saveStudio(ST); evDoc('cshown'); lg('cshow', c.title); } H.haptic('ok'); H.say('k-green', 'eye', L('أُعيد إظهار الكورس.', 'Course visible again.')); H.render(); return true;
        case 'ad-rphide': r = IB.reports().find(function (x) { return x.id === v; }); if (r) { hideCourse(r.cid, tx(RPR[r.reason] || RPR[0]) + (r.note ? ' — ' + r.note : '')); lg('chide', courseTitle(r.cid)); IB.updReport(v, { status: 'resolved', reply: L('أُوقف الكورس.', 'Course hidden.'), resolvedAt: Date.now() }); } H.haptic('ok'); H.render(); return true;
        default: return false;
      }
      H.haptic(); H.render(); return true;
    }
    function hideCourse(cid, note) { var ST = studio(), c = ST.courses.find(function (x) { return x.id === cid; }); if (!c) return; c.blocked = { note: note, at: Date.now() }; IB.saveStudio(ST); evDoc('chidden'); H.say('k-rose', 'eyeoff', L('أُوقف الكورس وأُبلغ الأستاذ.', 'Course hidden and instructor notified.')); }
    function evDoc(k) { var dj = H.lget('dj', null); if (dj && dj.rid) IB.event(dj.rid, k); }

    /* ---------- pages ---------- */
    function requests() {
      var tabs = [['new', L('جديدة', 'New')], ['changes', L('تعديل', 'Changes')], ['approved', L('مقبولة', 'Approved')], ['rejected', L('مرفوضة', 'Declined')]];
      var list = all().filter(function (r) { return tab === 'approved' ? ['approved', 'active', 'suspended'].indexOf(r.status) >= 0 : r.status === tab; });
      return '<div class="tabs fixed rq-tabs" role="tablist" data-key="rqtabs">' + tabs.map(function (t) { var c = t[0] === 'approved' ? count('approved') + count('active') + count('suspended') : count(t[0]); return '<button type="button" role="tab" data-act="ow-tab" data-v="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + (c ? ' <span class="cnt num">' + n(c) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<section class="stack" data-key="rqlist-' + tab + '">' + (list.length ? list.map(card).join('') : empty(tab === 'new' ? L('لا توجد طلبات جديدة', 'No new requests') : L('لا شيء هنا بعد', 'Nothing here yet'), tab === 'new' ? L('عندما يرسل أستاذ طلب انضمام يصلك إشعار ويظهر هنا.', 'When an instructor sends a request you’re notified and it shows here.') : L('ستظهر هنا الطلبات بعد اتخاذ القرار.', 'Requests appear here after a decision.'))) + '</section>';
    }
    function home() {
      var un = DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length, recent = all().slice(0, 3);
      var pubC = IB.studio().courses.filter(function (c) { return c.status === 'published' && !c.blocked; }).length, ins = IB.all().filter(function (r) { return r.status === 'active'; }), soon = ins.filter(function (r) { var e = IB.licenceEnd(r); return e && daysTo(e) <= 30; }).length;
      var stats = [['bell', 'k-sky', count('new'), L('طلبات انضمام جديدة', 'New join requests'), '#requests'], ['teacher', 'k-mint', ins.length, L('أساتذة فعّالون', 'Active instructors'), '#instructors'], ['layers', 'k-indigo', pubC, L('كورسات منشورة', 'Live courses'), '#moderation'], ['users', 'k-green', IB.codes().filter(function (x) { return x.used && !x.revoked; }).length, L('اشتراكات فعّالة', 'Active subscriptions'), '#moderation'], ['warn', 'k-rose', IB.reports().filter(function (r) { return r.status === 'open'; }).length, L('بلاغات مفتوحة', 'Open reports'), '#reports'], ['clock', 'k-gold', soon, L('تراخيص تنتهي خلال ٣٠ يوماً', 'Licences ending in 30 days'), '#instructors']];
      return '<section class="hello glass fixed ohello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('لوحة المالك', 'Owner dashboard') + '</h1><div class="chips-l"><span>' + ic('shield', 's') + L('إدارة فارموسيا', 'Pharmosia team') + '</span><span>' + ic('mail', 's') + '<bdi dir="ltr">' + esc(user.contact) + '</bdi></span></div></div>' +
        '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + un + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>' +
        '<section class="stats fixed ostats" data-key="ostats">' + stats.map(function (s) { return '<a class="stat glass" href="' + s[4] + '"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2]) + '</b><span class="xs muted">' + s[3] + '</span></a>'; }).join('') + '</section>' + (AD ? AD.home() : '') +
        '<section class="stack" data-key="orecent"><div class="sec-h"><h2>' + L('أحدث طلبات الانضمام', 'Latest join requests') + '</h2><a class="small" href="#requests">' + L('الكل', 'All') + '</a></div>' + (recent.length ? recent.map(card).join('') : empty(L('لا توجد طلبات بعد', 'No requests yet'), L('جرّب: بدّل إلى حساب الأستاذ وأرسل طلباً، ثم عد هنا.', 'Try it: switch to the instructor account, send a request, then come back.'))) + '</section>' +
        '<section class="card glass stack" data-key="opv"><h2>' + ic('eye') + L('عاين المنصة', 'Preview the platform') + '</h2><p class="small muted">' + L('شاهد كل شيء كما يظهر للطالب والأستاذ بدقة.', 'See everything exactly as students and instructors do.') + '</p><div class="row wrap"><button type="button" class="btn" data-act="pv-go" data-v="student">' + ic('user', 's') + L('معاينة كطالب', 'Preview as student') + '</button><button type="button" class="btn" data-act="pv-go" data-v="doctor">' + ic('teacher', 's') + L('معاينة كأستاذ', 'Preview as instructor') + '</button></div></section>';
    }
    function menu() {
      var navItem = H.navItem, grp = H.grp;
      return H.sideTop() +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + L('المالك', 'Owner') + ' · <bdi dir="ltr">' + esc(user.contact) + '</bdi></span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('admin', L('الإدارة', 'Management'), navItem('home', 'home', ['لوحة المالك', 'Dashboard']) + navItem('requests', 'review', ['طلبات الانضمام', 'Join requests'], count('new'), 'k-gold') + navItem('instructors', 'teacher', ['الأساتذة والتراخيص', 'Instructors & licences'], 0, 'k-mint') + navItem('moderation', 'layers', ['مراجعة الكورسات', 'Course moderation'], 0, 'k-indigo') + navItem('reports', 'warn', ['البلاغات', 'Reports'], IB.reports().filter(function (r) { return r.status === 'open'; }).length, 'k-rose') + navItem('users', 'users', ['المستخدمون', 'Users'], 0, 'k-green') + navItem('broadcast', 'megaphone', ['الإعلانات', 'Announcements'], 0, 'k-sky') + navItem('audit', 'history', ['سجل النشاط', 'Activity log'], 0, 'k-slate')) +
        grp('plat', L('المنصة', 'Platform'), navItem('platform', 'sliders', ['إعدادات المنصة', 'Platform controls'], window.PH_PLATFORM ? PH_PLATFORM.uniReqs().filter(function (r) { return r.status === 'open'; }).length : 0, 'k-indigo') + navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform']) + navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet')) +
        H.menuTail();
    }

    /* ---------- actions ---------- */
    function seen(id) { var r = IB.find(id); if (r && !r.seen) { r.seen = true; IB.save(r); } }
    function click(a, v, b) {
      if (AD && /^(au|bc|aud|pf|uni)-/.test(a) && AD.click(a, v, b)) return true;
      if (adClick(a, v)) return true;
      var p;
      switch (a) {
        case 'dd': if (v && v.indexOf('rq-') === 0) { S.open = S.open === v ? null : v; if (S.open) seen(v.slice(3)); H.haptic(); H.render(); return true; } return false;
        case 'ow-tab': tab = v; S.open = null; H.haptic(); H.render(); return true;
        case 'ow-mode': p = v.split('|'); mode[p[0]] = p[1]; notes[p[0]] = ''; H.haptic(); H.render('#ow-note-' + p[0]); return true;
        case 'ow-cancel': delete mode[v]; H.haptic(); H.render(); return true;
        case 'ow-preset': p = v.split('|'); var t = tx((p[1] === 'changes' ? CHANGES : REJECT)[+p[2]]); notes[p[0]] = (notes[p[0]] ? notes[p[0]].trim() + ' ' : '') + t; H.haptic(); H.render('#ow-note-' + p[0]); return true;
        case 'ow-confirm':
          var note = (notes[v] || '').trim();
          if (note.length < 8) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب ملاحظة واضحة للأستاذ أولاً.', 'Write a clear note for the instructor first.')); return true; }
          var md = mode[v]; IB.update(v, { status: md === 'changes' ? 'changes' : 'rejected', note: note, decidedAt: Date.now() }, md === 'changes' ? 'changes' : 'rejected'); lg(md === 'changes' ? 'changes' : 'reject', nm(v));
          delete mode[v]; delete notes[v]; H.haptic('ok'); H.say(md === 'changes' ? 'k-gold' : 'k-rose', 'send', md === 'changes' ? L('أُرسل طلب التعديل للأستاذ بإشعار.', 'Change request sent to the instructor.') : L('أُبلغ الأستاذ بالرفض وسببه.', 'The instructor was told, with the reason.')); H.render(); return true;
        case 'ow-approve':
          var code = IB.code(); IB.update(v, { status: 'approved', code: code, note: '', decidedAt: Date.now() }, 'approved'); lg('approve', nm(v));
          H.haptic('ok'); H.say('k-green', 'key', L('تم القبول وأُرسل الكود للأستاذ: ', 'Approved — code sent to the instructor: ') + '<b class="ltr">' + esc(code) + '</b>'); H.render(); return true;
        case 'ow-copy': try { navigator.clipboard.writeText(v); } catch (e) { /* clipboard unavailable */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخ الكود', 'Code copied')); return true;
      }
      return false;
    }
    function input(t) { if (t.dataset.ownote) { notes[t.dataset.ownote] = t.value; return true; } if (t.dataset.adtxt) { txt[t.dataset.adtxt] = t.value; return true; } return false; }

    var api = {
      nav: [['home', 'home', ['لوحتي', 'Dashboard']], ['requests', 'review', ['الطلبات', 'Requests']], ['assistant', 'sparkle', ['المساعد', 'Assistant']], ['explore', 'compass', ['المنصة', 'Platform']], ['account', 'user', ['حسابي', 'Account']]],
      titles: { home: ['لوحة المالك', 'Owner dashboard'], requests: ['طلبات الانضمام', 'Join requests'], instructors: ['الأساتذة والتراخيص', 'Instructors & licences'], moderation: ['مراجعة الكورسات', 'Course moderation'], reports: ['البلاغات', 'Reports'], users: ['المستخدمون', 'Users'], broadcast: ['الإعلانات', 'Announcements'], audit: ['سجل النشاط', 'Activity log'], platform: ['إعدادات المنصة', 'Platform controls'] },
      subs: { instructors: ['جدّد التراخيص أو أوقف الحسابات المخالفة', 'Renew licences or suspend violating accounts'], moderation: ['راجع الكورسات المنشورة وأوقف المخالف منها', 'Review live courses and hide violations'], reports: ['بلاغات الطلاب عن الكورسات', 'Student reports about courses'], requests: ['راجع طلبات الأساتذة واتخذ القرار — يصلهم بإشعار', 'Review instructor requests and decide — they’re notified'], explore: ['المنصة كما يراها الطلاب', 'The platform as students see it'], users: ['ابحث عن أي حساب وأوقف المخالف أو ارفع إيقافه', 'Find any account; suspend or restore it'], broadcast: ['أرسل إعلاناً يصل كإشعار للطلاب أو الأساتذة', 'Send an announcement as an in-app notification'], audit: ['كل قرار وحدث مهم بالترتيب الزمني', 'Every decision and key event, in order'], platform: ['التسجيل، تنبيه الصيانة، حد المساعد، والجامعات المقترحة', 'Sign-ups, maintenance notice, assistant limit and suggested universities'] },
      order: { home: 0, requests: 1, instructors: 1, moderation: 1, reports: 1, users: 1, broadcast: 1, audit: 1, platform: 3, assistant: 2, explore: 3, account: 4 },
      pages: { home: home, requests: requests, instructors: instructorsPage, moderation: coursesPage, reports: reportsPage, users: function () { return AD.users(); }, broadcast: function () { return AD.bcast(); }, audit: function () { return AD.audit(); }, platform: function () { return AD.platform(); } }, noHead: ['home'], newestFirst: true, noStudy: true,
      roleLabel: function () { return L('المالك', 'Owner'); },
      menu: menu, click: click, input: function (t) { return input(t) || (AD ? AD.input(t) : false); }, change: function (t) { return AD ? AD.change(t) : false; }, keydown: function () { return false; },
      refresh: function () { syncN(); }
    };
    AD = window.PH_ADMIN ? window.PH_ADMIN(H, { empty: empty, fact: fact, discOf: discOf, uniLabel: uniLabel, ago: ago, ini: ini, courseTitle: courseTitle }) : null;
    api.refresh();
    return api;
  };
})();
