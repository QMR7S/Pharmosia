/* Pharmosia — owner account (SupportPharmosia@gmail.com): join-request inbox and decisions.
   Every new or resubmitted instructor request arrives here as a notification. The owner approves
   (issues the annual code PHD-XXXX-XXXX-XXXX, delivered to the instructor's notifications),
   asks for a change, or declines with a reason. Full admin panel comes in 3.3. */
(function () {
  'use strict';
  window.PH_OWNER = function (H) {
    var S = H.S, user = H.user, DB = H.DB, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill, IB = window.PH_INBOX;
    var MODES = { rec: [['مسجّل', 'Recorded'], 'video'], live: [['مباشر', 'Live'], 'live'], mix: [['مسجّل ومباشر', 'Recorded + live'], 'layers'], rev: [['مراجعة امتحانات', 'Exam review'], 'quiz'] };
    var CHANGES = [['أرسل رابط عيّنة أوضح أو أطول (٣–١٠ دقائق).', 'Send a clearer or longer sample (3–10 minutes).'], ['أكمل النبذة بخبرتك وجهة عملك.', 'Add your experience and workplace to the bio.'], ['وضّح المادة والمرحلة التي ستشرحها.', 'Clarify the subject and year you’ll teach.']];
    var REJECT = [['العيّنة لا تكفي لتقييم مستوى الشرح.', 'The sample isn’t enough to judge the teaching.'], ['المعلومات غير مكتملة أو غير دقيقة.', 'The details are incomplete or inaccurate.'], ['التخصص غير متاح على المنصة حالياً.', 'This field isn’t on the platform yet.']];
    var tab = 'new', mode = {}, notes = {};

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
      var m = { 'new': ['k-sky', 'bell', L('جديد', 'New')], changes: ['k-gold', 'warn', L('بانتظار التعديل', 'Awaiting changes')], approved: ['k-green', 'checkc', L('مقبول', 'Approved')], rejected: ['k-rose', 'xc', L('مرفوض', 'Declined')], active: ['k-mint', 'key', L('مفعّل', 'Active')] }[s];
      return pill(m[0], m[1], m[2]);
    }
    function safeUrl(u) { u = String(u || '').trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(u.replace(/^http:/i, 'https:')) ? u.replace(/^http:/i, 'https:') : ''; }

    /* ---------- notifications ---------- */
    var EVN = { submitted: ['k-sky', 'send', ['طلب انضمام جديد', 'New join request']], resubmitted: ['k-gold', 'refresh', ['أُعيد إرسال طلب', 'Request resubmitted']], active: ['k-mint', 'key', ['أستاذ فعّل الاستوديو', 'Instructor activated the studio']] };
    var BASE = { k: 'k-mint', icon: 'shield', t: ['حساب المالك', 'Owner account'], s: ['تصلك هنا طلبات انضمام الأساتذة وقراراتها', 'Instructor join requests and decisions arrive here'], when: ['الآن', 'Now'], unread: false, link: '#requests' };
    function syncN() {
      DB.notifications = [BASE].concat(IB.log().filter(function (e) { return EVN[e.k]; }).map(function (e) {
        var r = IB.find(e.rid), m = EVN[e.k], nm = r ? r.f.display : '';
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
      if (r.status === 'approved' || r.status === 'active') return '<div class="ticket stack"><div class="row between wrap"><span class="xs muted">' + L('كود التفعيل السنوي', 'Annual activation code') + '</span><span class="xs muted">' + (r.status === 'active' ? L('فعّله الأستاذ', 'Activated by the instructor') + ' · ' + date(r.activatedAt) : L('أُرسل للأستاذ بإشعار', 'Sent to the instructor as a notification')) + '</span></div><div class="code big">' + esc(r.code) + '</div><div class="cut"></div><div class="row between wrap"><span class="xs muted">' + L('صُدر', 'Issued') + ' ' + date(r.decidedAt) + ' · ' + L('صالح سنة من التفعيل', 'valid one year from activation') + '</span><button type="button" class="btn sm" data-act="ow-copy" data-v="' + esc(r.code) + '">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button></div></div>';
      return '<div class="alert ' + (r.status === 'changes' ? 'k-gold' : 'k-rose') + '"><span class="ic">' + ic(r.status === 'changes' ? 'warn' : 'xc') + '</span><div class="small"><b>' + (r.status === 'changes' ? L('طُلب تعديل — بانتظار الأستاذ', 'Changes requested — waiting for the instructor') : L('مرفوض', 'Declined')) + '</b><br>' + esc(r.note) + '</div></div>';
    }
    function card(r) {
      var open = S.open === 'rq-' + r.id, d = discOf(r.f.disc);
      return '<article class="rq card glass' + (open ? ' open' : '') + (r.seen ? '' : ' unseen') + '" data-key="rq-' + r.id + '">' +
        '<button type="button" class="rq-head" data-act="dd" data-v="rq-' + r.id + '" aria-expanded="' + open + '"><span class="av g2" aria-hidden="true">' + esc(ini(r.f.display)) + '</span><span class="t"><b>' + esc(r.f.display) + (r.seen ? '' : ' <i class="newdot" aria-label="' + L('جديد', 'New') + '"></i>') + '</b><span class="xs muted">' + (d ? tx(d.name) + ' · ' : '') + esc(uniLabel(r.f.uni)) + '</span><span class="xs muted"><bdi dir="ltr" class="num">' + esc(r.id) + '</bdi> · ' + ago(r.at, S.lang) + '</span></span>' + stPill(r.status) + '<span class="dd-chev">' + ic('chev') + '</span></button>' +
        '<div class="rq-panel">' + (open ? detail(r) : '') + '</div></article>';
    }
    function empty(t, s) { return '<div class="empty glass card" data-key="emp-' + tab + '"><span class="ti">' + ic('review', 'xl') + '</span><h3>' + t + '</h3><p class="muted small">' + s + '</p></div>'; }

    /* ---------- pages ---------- */
    function requests() {
      var tabs = [['new', L('جديدة', 'New')], ['changes', L('تعديل', 'Changes')], ['approved', L('مقبولة', 'Approved')], ['rejected', L('مرفوضة', 'Declined')]];
      var list = all().filter(function (r) { return tab === 'approved' ? r.status === 'approved' || r.status === 'active' : r.status === tab; });
      return '<div class="tabs fixed rq-tabs" role="tablist" data-key="rqtabs">' + tabs.map(function (t) { var c = t[0] === 'approved' ? count('approved') + count('active') : count(t[0]); return '<button type="button" role="tab" data-act="ow-tab" data-v="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + (c ? ' <span class="cnt num">' + n(c) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<section class="stack" data-key="rqlist-' + tab + '">' + (list.length ? list.map(card).join('') : empty(tab === 'new' ? L('لا توجد طلبات جديدة', 'No new requests') : L('لا شيء هنا بعد', 'Nothing here yet'), tab === 'new' ? L('عندما يرسل أستاذ طلب انضمام يصلك إشعار ويظهر هنا.', 'When an instructor sends a request you’re notified and it shows here.') : L('ستظهر هنا الطلبات بعد اتخاذ القرار.', 'Requests appear here after a decision.'))) + '</section>';
    }
    function home() {
      var un = DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length, recent = all().slice(0, 3);
      var stats = [['bell', 'k-sky', count('new'), L('طلبات جديدة', 'New requests')], ['warn', 'k-gold', count('changes'), L('بانتظار تعديل', 'Awaiting changes')], ['checkc', 'k-green', count('approved'), L('مقبولة لم تُفعّل', 'Approved, not active')], ['key', 'k-mint', count('active'), L('أساتذة مفعّلون', 'Active instructors')]];
      return '<section class="hello glass fixed ohello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('لوحة المالك', 'Owner dashboard') + '</h1><div class="chips-l"><span>' + ic('shield', 's') + L('إدارة فارموسيا', 'Pharmosia team') + '</span><span>' + ic('mail', 's') + '<bdi dir="ltr">' + esc(user.contact) + '</bdi></span></div></div>' +
        '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + un + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>' +
        '<section class="stats fixed ostats" data-key="ostats">' + stats.map(function (s) { return '<a class="stat glass" href="#requests"><span class="ic ' + s[1] + '">' + ic(s[0]) + '</span><b class="num">' + n(s[2]) + '</b><span class="xs muted">' + s[3] + '</span></a>'; }).join('') + '</section>' +
        '<section class="stack" data-key="orecent"><div class="sec-h"><h2>' + L('أحدث طلبات الانضمام', 'Latest join requests') + '</h2><a class="small" href="#requests">' + L('الكل', 'All') + '</a></div>' + (recent.length ? recent.map(card).join('') : empty(L('لا توجد طلبات بعد', 'No requests yet'), L('جرّب: بدّل إلى حساب الأستاذ وأرسل طلباً، ثم عد هنا.', 'Try it: switch to the instructor account, send a request, then come back.'))) + '</section>' +
        '<section class="card glass stack" data-key="opv"><h2>' + ic('eye') + L('عاين المنصة', 'Preview the platform') + '</h2><p class="small muted">' + L('شاهد كل شيء كما يظهر للطالب والأستاذ بدقة.', 'See everything exactly as students and instructors do.') + '</p><div class="row wrap"><button type="button" class="btn" data-act="pv-go" data-v="student">' + ic('user', 's') + L('معاينة كطالب', 'Preview as student') + '</button><button type="button" class="btn" data-act="pv-go" data-v="doctor">' + ic('teacher', 's') + L('معاينة كأستاذ', 'Preview as instructor') + '</button></div></section>';
    }
    function menu() {
      var navItem = H.navItem, grp = H.grp;
      return H.sideTop() +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + L('المالك', 'Owner') + ' · <bdi dir="ltr">' + esc(user.contact) + '</bdi></span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('admin', L('الإدارة', 'Management'), navItem('home', 'home', ['لوحة المالك', 'Dashboard']) + navItem('requests', 'review', ['طلبات الانضمام', 'Join requests'], count('new'), 'k-gold')) +
        grp('plat', L('المنصة', 'Platform'), navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform']) + navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet')) +
        H.menuTail();
    }

    /* ---------- actions ---------- */
    function seen(id) { var r = IB.find(id); if (r && !r.seen) { r.seen = true; IB.save(r); } }
    function click(a, v, b) {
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
          var md = mode[v]; IB.update(v, { status: md === 'changes' ? 'changes' : 'rejected', note: note, decidedAt: Date.now() }, md === 'changes' ? 'changes' : 'rejected');
          delete mode[v]; delete notes[v]; H.haptic('ok'); H.say(md === 'changes' ? 'k-gold' : 'k-rose', 'send', md === 'changes' ? L('أُرسل طلب التعديل للأستاذ بإشعار.', 'Change request sent to the instructor.') : L('أُبلغ الأستاذ بالرفض وسببه.', 'The instructor was told, with the reason.')); H.render(); return true;
        case 'ow-approve':
          var code = IB.code(); IB.update(v, { status: 'approved', code: code, note: '', decidedAt: Date.now() }, 'approved');
          H.haptic('ok'); H.say('k-green', 'key', L('تم القبول وأُرسل الكود للأستاذ: ', 'Approved — code sent to the instructor: ') + '<b class="ltr">' + esc(code) + '</b>'); H.render(); return true;
        case 'ow-copy': try { navigator.clipboard.writeText(v); } catch (e) { /* clipboard unavailable */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخ الكود', 'Code copied')); return true;
      }
      return false;
    }
    function input(t) { if (t.dataset.ownote) { notes[t.dataset.ownote] = t.value; return true; } return false; }

    var api = {
      nav: [['home', 'home', ['لوحتي', 'Dashboard']], ['requests', 'review', ['الطلبات', 'Requests']], ['assistant', 'sparkle', ['المساعد', 'Assistant']], ['explore', 'compass', ['المنصة', 'Platform']], ['account', 'user', ['حسابي', 'Account']]],
      titles: { home: ['لوحة المالك', 'Owner dashboard'], requests: ['طلبات الانضمام', 'Join requests'] },
      subs: { requests: ['راجع طلبات الأساتذة واتخذ القرار — يصلهم بإشعار', 'Review instructor requests and decide — they’re notified'], explore: ['المنصة كما يراها الطلاب', 'The platform as students see it'] },
      order: { home: 0, requests: 1, assistant: 2, explore: 3, account: 4 },
      pages: { home: home, requests: requests }, noHead: ['home'], newestFirst: true, noStudy: true,
      roleLabel: function () { return L('المالك', 'Owner'); },
      menu: menu, click: click, input: input, change: function () { return false; }, keydown: function () { return false; },
      refresh: function () { syncN(); }
    };
    api.refresh();
    return api;
  };
})();
