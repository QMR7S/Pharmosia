/* Pharmosia — instructor side, Stage 3.1 (simplified):
   terms → one form (info, course, bio, optional contact, teaching sample, optional file) → send.
   The request lands in the owner's inbox (js/inbox.js) as a notification; the owner approves and
   issues the annual code PHD-XXXX-XXXX-XXXX, which the instructor enters to unlock the studio.
   Loaded before student.js, which calls window.PH_DOCTOR(helpers) for instructor accounts. */
(function () {
  'use strict';
  window.PH_DOCTOR = function (H) {
    var S = H.S, user = H.user, DB = H.DB, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, dd = H.dd, pill = H.pill, IB = window.PH_INBOX;
    var DAY = 864e5, YEAR = 365 * DAY, CODE_RX = /^PHD-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
    var YT_RX = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{6,}/i;

    /* ---------- reference ---------- */
    var GOVS = REF.govs;
    var MODES = [['rec', ['مسجّل', 'Recorded'], 'video'], ['live', ['مباشر', 'Live'], 'live'], ['mix', ['مسجّل ومباشر', 'Recorded + live'], 'layers'], ['rev', ['مراجعة امتحانات', 'Exam review'], 'quiz']];
    var TERMS = [
      ['users', ['من يمكنه الانضمام', 'Who can join'], ['التدريسيون وحملة الشهادات وأصحاب الخبرة في تخصصاتهم ممن يقدّمون شرحاً أصلياً للطلاب. حساب الأستاذ شخصي ولا يُشارك.', 'Faculty, degree holders and experienced practitioners who offer original teaching. The instructor account is personal and can’t be shared.']],
      ['review', ['مراجعة الطلب', 'How review works'], ['يصل طلبك إلى إدارة فارموسيا، وتُراجع المعلومات وعيّنة الشرح خلال ٢–٣ أيام عمل عادةً. قد نطلب تعديلاً، ويصلك القرار بإشعار.', 'Your request goes to the Pharmosia team, who review your details and sample, usually within 2–3 working days. We may ask for a change; you’re notified of the decision.']],
      ['key', ['الترخيص السنوي', 'Annual licence'], ['عند القبول يصلك كود تفعيل خاص بحسابك يفتح الاستوديو لمدة ٣٦٥ يوماً، ويُجدَّد قبل انتهائه. انتهاء الترخيص يوقف نشر الكورسات الجديدة فقط ولا يمس اشتراكات الطلاب الفعّالة.', 'Once approved you get a personal code that unlocks the studio for 365 days, renewable before expiry. A lapsed licence only pauses new publishing; active student subscriptions continue.']],
      ['msg', ['التواصل والدفع', 'Contact and payment'], ['التواصل والدفع بينك وبين الطالب يتمّان خارج المنصة عبر قناتك (تيليجرام أو واتساب). المنصة لا تستلم أموالاً ولا تضمن أي معاملة خارجها، وتُصدر أنت كود الطالب بعد التحقق من الدفع.', 'Contact and payment happen outside the platform on your channel (Telegram or WhatsApp). The platform doesn’t take money or guarantee outside deals; you issue the student’s code after confirming payment.']],
      ['shield', ['المحتوى والحقوق', 'Content and rights'], ['تنشر محتوى من إعدادك أو تملك حق نشره. يُمنع المحتوى المنسوخ وأسئلة الامتحانات المسرّبة وادعاء اعتماد أو شراكة رسمية مع جامعة أو وزارة دون دليل.', 'You publish content you made or have the right to share. Copied material, leaked exam questions and claims of official accreditation or partnership without evidence are not allowed.']],
      ['lock', ['بيانات الطلاب', 'Students’ data'], ['ترى من بيانات الطالب ما يلزم للاشتراك فقط، ولا يجوز استخدامها أو مشاركتها خارج المنصة.', 'You see only what a subscription needs and may not use or share it outside the platform.']],
      ['checkc', ['شارة التوثيق', 'Verified badge'], ['تعني أن فريق المنصة راجع طلبك وعيّنتك، ولا تعني اعتماداً رسمياً من جهة حكومية أو جامعة.', 'It means the team reviewed your request and sample — not official accreditation by a ministry or university.']],
      ['warn', ['الإيقاف', 'Suspension'], ['يحق للإدارة إيقاف محتوى أو حساب مخالف بعد إشعار صاحبه وتوضيح السبب.', 'The team may suspend violating content or accounts after notifying the owner with the reason.']]
    ];

    /* ---------- state ---------- */
    function fresh() {
      return { terms: false, tick: false, editing: false, rid: null, at: 0, exp: 0,
        f: { display: user.name || '', gov: null, disc: user.disc || null, uni: user.uni && user.uni !== 'pending' ? user.uni : null, mode: 'rec', about: '', price: null, amount: '', bio: '', channel: 'none', handle: '', sk: 'yt', yt: '' },
        sample: null, file: null };
    }
    var dj = H.lget('dj', null);
    if (!dj || !dj.f || dj.f.sk === undefined) dj = fresh();      // migrate earlier preview drafts
    var err = {}, codeIn = '', codeErr = '';
    function save() { H.lset('dj', dj); }
    /* live backend (Stage 4.3): the application, licence and studio come from the Worker */
    var LS = user.live && window.PH_LSTUDIO && PH_LSTUDIO.ready ? PH_LSTUDIO : null, LUI = LS ? LS.ui(H) : null;
    function liveRec() {
      var a = LS.app; if (!a) return null;
      return { id: a.reference || '—', at: Date.parse(String(a.submitted_at || '').replace(' ', 'T') + 'Z') || Date.now(), note: a.public_message || '', f: dj.f, sample: dj.f.yt ? { kind: 'yt', url: dj.f.yt } : null, file: null, code: '', server: a };
    }
    function rec() { if (LS) return liveRec(); return dj.rid ? IB.find(dj.rid) : null; }
    function st() {
      if (LS) { var ls = LS.state(); if (ls && !dj.editing) return ls === 'expired' ? 'suspended' : ls; return dj.terms ? 'form' : 'terms'; }
      var r = rec();
      if (r && !dj.editing) return { 'new': 'review', changes: 'changes', approved: 'approved', rejected: 'rejected', active: 'active', suspended: 'suspended' }[r.status] || 'review';
      return dj.terms ? 'form' : 'terms';
    }

    /* ---------- dates ---------- */
    function loc(lang) { return lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB'; }
    function date(t, lang) { return new Date(t).toLocaleDateString(loc(lang || S.lang), { year: 'numeric', month: 'long', day: 'numeric' }); }
    function ago(t, lang) {
      var m = Math.max(0, Math.round((Date.now() - t) / 6e4)), ar = lang === 'ar', num = function (x) { return ar && S.nums !== 'en' ? x.toLocaleString('ar-IQ') : String(x); };
      if (m < 1) return ar ? 'الآن' : 'Just now';
      if (m < 60) return ar ? 'قبل ' + num(m) + ' د' : m + ' min ago';
      var h = Math.round(m / 60); if (h < 24) return ar ? 'قبل ' + num(h) + ' س' : h + ' h ago';
      return date(t, lang);
    }

    /* ---------- notifications ---------- */
    var EVN = {
      submitted: ['k-sky', 'send', ['أُرسل طلب الانضمام', 'Join request sent'], ['وصل طلبك إلى إدارة فارموسيا وسنبلغك بالقرار', 'It reached the Pharmosia team — we’ll notify you of the decision']],
      resubmitted: ['k-sky', 'refresh', ['أُعيد إرسال طلبك', 'Request resubmitted'], ['عاد طلبك إلى المراجعة', 'Your request is back in review']],
      changes: ['k-gold', 'warn', ['مطلوب تعديل على طلبك', 'Changes requested'], ['افتح الطلب لقراءة ملاحظة الإدارة', 'Open your request to read the note']],
      approved: ['k-green', 'checkc', ['تم قبول طلبك 🎉', 'You’re approved 🎉'], ['كود التفعيل السنوي جاهز — فعّله لفتح الاستوديو', 'Your annual code is ready — activate it to open the studio']],
      rejected: ['k-rose', 'xc', ['لم يُقبل طلبك هذه المرة', 'Request not approved this time'], ['اقرأ السبب ويمكنك التعديل وإعادة الإرسال', 'Read the reason — you can edit and resend']],
      active: ['k-mint', 'key', ['تم تفعيل الاستوديو', 'Studio activated'], ['صالح لمدة ٣٦٥ يوماً', 'Valid for 365 days']],
      suspended: ['k-rose', 'lock', ['أوقفت الإدارة حسابك مؤقتاً', 'The team suspended your account'], ['افتح طلبك لقراءة السبب', 'Open your request to read the reason']],
      restored: ['k-green', 'unlock', ['أُعيد تفعيل حسابك', 'Your account is restored'], ['الاستوديو وكورساتك متاحة من جديد', 'Your studio and courses are back']],
      renewed: ['k-mint', 'refresh', ['جُدّد ترخيصك السنوي', 'Your annual licence was renewed'], ['صالح لسنة إضافية', 'Valid for another year']],
      chidden: ['k-rose', 'eyeoff', ['أوقفت الإدارة أحد كورساتك', 'The team hid one of your courses'], ['افتح الاستوديو لقراءة السبب', 'Open the studio to read why']],
      cshown: ['k-green', 'eye', ['أُعيد إظهار كورسك', 'Your course is visible again'], ['يراه الطلاب من جديد', 'Students can see it again']]
    };
    var BASE = { k: 'k-gold', icon: 'teacher', t: ['أهلاً بك في فارموسيا', 'Welcome to Pharmosia'], s: ['أرسل طلب الانضمام لفتح الاستوديو', 'Send your join request to unlock the studio'], when: ['عند التسجيل', 'At sign-up'], unread: true, link: '#join' };
    var SEV = { req: ['k-sky', 'send', ['طلب اشتراك جديد', 'New subscription request'], '#subs'], paid: ['k-indigo', 'card', ['طالب رفع وصل الدفع', 'A student uploaded a receipt'], '#subs'], redeemed: ['k-green', 'key', ['طالب فعّل كوده', 'A student activated their code'], '#subs'], cancelled: ['k-slate', 'x', ['طالب ألغى طلبه', 'A student cancelled'], '#subs'] };
    function syncN() {
      if (LS) { DB.notifications = [BASE]; return; }
      var ST = IB.studio(), mineC = function (cid) { return ST.courses.some(function (c) { return c.id === cid; }); }, subs = IB.subs();
      var dq = window.PH_DISC && st() === 'active' ? PH_DISC.all().filter(function (t) { return t.k === 'q' && !t.replies.length; }).map(function (t) { var c = H.course(t.cid); return { k: 'k-gold', icon: 'help', t: ['سؤال جديد من طالب', 'New student question'], s: [(t.name || '') + ' · ' + (c ? tx(c.t) : ''), (t.name || '') + ' · ' + (c ? tx(c.t) : '')], when: [ago(t.at, 'ar'), ago(t.at, 'en')], unread: true, link: '#discuss' }; }) : [];
      DB.notifications = dq.concat([BASE]).concat(IB.log().filter(function (e) { return dj.rid && e.rid === dj.rid && EVN[e.k]; }).map(function (e) {
        var m = EVN[e.k];
        return { k: m[0], icon: m[1], t: m[2], s: m[3], when: [ago(e.at, 'ar'), ago(e.at, 'en')], unread: true, link: ['active', 'restored', 'chidden', 'cshown', 'renewed'].indexOf(e.k) >= 0 ? '#studio' : '#join' };
      })).concat(IB.slog().filter(function (e) { var r = subs.find(function (x) { return x.id === e.rid; }); return SEV[e.k] && r && mineC(r.cid); }).map(function (e) {
        var m = SEV[e.k], r = subs.find(function (x) { return x.id === e.rid; }), c = ST.courses.find(function (x) { return x.id === r.cid; }), who = (r.student && r.student.name || '') + ' · ' + (c ? c.title : '');
        return { k: m[0], icon: m[1], t: m[2], s: [who, who], when: [ago(e.at, 'ar'), ago(e.at, 'en')], unread: true, link: m[3] };
      }));
    }

    /* ---------- helpers ---------- */
    function digits(s) { return String(s || '').replace(/\D/g, ''); }
    function handleOk() {
      var h = dj.f.handle.trim();
      if (dj.f.channel === 'telegram') return /^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(h);
      if (dj.f.channel === 'whatsapp') return /^7\d{9}$/.test(digits(h).replace(/^(964|0)/, ''));
      return true;
    }
    function discOf(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
    function uniLabel(id) { if (!id) return ''; if (id === 'other') return L('جامعة أو جهة أخرى', 'Other university or institution'); if (id === 'pending') return user.uniPending ? user.uniPending.name : L('جامعة قيد الإضافة', 'University pending'); return H.uniName(id); }
    function bioN(v) { var k = String(v).trim().length; return L(n(k) + ' من ' + n(500), k + ' of 500'); }
    function size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
    function errP(k) { return err[k] ? '<p class="err" role="alert">' + ic('warn') + esc(err[k]) + '</p>' : ''; }
    function lab(id, t, opt) { return '<label class="lab" for="' + id + '">' + t + (opt ? ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>' : '') + '</label>'; }
    function priceText(f) { return f.price === 'free' ? L('مجاني', 'Free') : f.price === 'paid' ? L('مدفوع', 'Paid') + (digits(f.amount) ? ' · ' + n(+digits(f.amount)) + ' ' + L('د.ع', 'IQD') : '') : '—'; }
    function contactText(f) { return f.channel === 'telegram' ? '@' + f.handle.replace(/^@/, '') : f.channel === 'whatsapp' ? '+964 ' + digits(f.handle).replace(/^(964|0)/, '') : ''; }
    function statusPill() {
      var m = { terms: ['k-slate', 'review', L('لم يُرسل بعد', 'Not sent yet')], form: ['k-slate', 'edit', L('مسودة', 'Draft')], review: ['k-indigo', 'clock', L('قيد المراجعة', 'In review')], changes: ['k-gold', 'warn', L('مطلوب تعديل', 'Changes needed')], rejected: ['k-rose', 'xc', L('غير مقبول', 'Not approved')], approved: ['k-green', 'checkc', L('مقبول', 'Approved')], active: ['k-mint', 'key', L('مفعّل', 'Active')], suspended: ['k-rose', 'lock', L('موقوف', 'Suspended')] }[st()];
      return pill(m[0], m[1], m[2]);
    }
    function normCode(v) { var c = String(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.indexOf('PHD') === 0) c = c.slice(3); c = c.slice(0, 12); var o = 'PHD'; for (var i = 0; i < c.length; i += 4) o += '-' + c.slice(i, i + 4); return c.length ? o : ''; }
    function expT() { if (LS) { var l = LS.licence(); return l ? (l.end || Date.now() + 3650 * DAY) : Date.now(); } var r = rec(); return (r && IB.licenceEnd(r)) || dj.exp; }
    function atT() { if (LS) { var l = LS.licence(); return l ? l.start : Date.now(); } return dj.at; }
    function daysLeft() { return Math.max(0, Math.ceil((expT() - Date.now()) / DAY)); }

    /* ---------- validation ---------- */
    function validate() {
      var f = dj.f, e = {};
      if (f.display.trim().length < 5) e.display = L('اكتب اسمك كما سيظهر للطلاب (٥ أحرف على الأقل)', 'Enter your name as students will see it (5+ characters)');
      if (f.gov === null) e.gov = L('اختر المحافظة', 'Choose your governorate');
      if (!f.disc) e.disc = L('اختر تخصصك', 'Choose your field');
      if (!f.uni) e.uni = L('اختر جامعتك', 'Choose your university');
      if (f.about.trim().length < 20) e.about = L('صف ما ستشرحه في سطر أو سطرين (٢٠ حرفاً على الأقل)', 'Describe what you’ll teach in a line or two (20+ characters)');
      if (!f.price) e.price = L('اختر مجاني أو مدفوع', 'Choose free or paid');
      if (f.price === 'paid' && digits(f.amount) && (+digits(f.amount) < 1000 || +digits(f.amount) > 1000000)) e.amount = L('اكتب سعراً بين ١٬٠٠٠ و١٬٠٠٠٬٠٠٠ د.ع أو اتركه فارغاً', 'Enter 1,000–1,000,000 IQD or leave it empty');
      if (f.bio.trim().length < 30) e.bio = L('اكتب نبذة قصيرة عنك (٣٠ حرفاً على الأقل)', 'Write a short bio (30+ characters)');
      if (!handleOk()) e.handle = f.channel === 'telegram' ? L('اكتب معرّف تيليجرام صحيحاً مثل dr_name', 'Enter a valid Telegram username like dr_name') : L('اكتب رقم واتساب عراقياً صحيحاً مثل 770 123 4567', 'Enter a valid Iraqi WhatsApp number like 770 123 4567');
      if ((f.sk === 'yt' || LS) && !YT_RX.test(f.yt.trim())) e.sample = L('ألصق رابط فيديو يوتيوب صحيحاً', 'Paste a valid YouTube video link');
      if (!LS && f.sk === 'video' && !dj.sample) e.sample = L('ارفع فيديو قصيراً من شرحك', 'Upload a short video of your teaching');
      return e;
    }
    function filled() {
      var f = dj.f, k = 0;
      if (f.display.trim().length >= 5) k++; if (f.gov !== null) k++; if (f.disc && f.uni) k++; if (f.about.trim().length >= 20) k++; if (f.price) k++; if (f.bio.trim().length >= 30) k++; if (handleOk()) k++; if ((f.sk === 'yt' && YT_RX.test(f.yt.trim())) || (f.sk === 'video' && dj.sample)) k++;
      return Math.round(k / 8 * 100);
    }

    /* ---------- step 1: terms ---------- */
    function steps3(k) {
      var a = [['الشروط', 'Terms'], ['المعلومات', 'Your details'], ['المراجعة', 'Review']];
      return '<nav class="psteps fixed jsteps" aria-label="' + L('مراحل الطلب', 'Request steps') + '">' + a.map(function (s, i) { var c = i + 1 < k ? ' done' : i + 1 === k ? ' now' : ''; return '<span class="pstep' + c + '"><span class="pd">' + (i + 1 < k ? ic('check', 's') : '<span class="num">' + n(i + 1) + '</span>') + '</span><span class="pl">' + tx(s) + '</span></span>' + (i < 2 ? '<i class="pline' + (i + 1 < k ? ' on' : '') + '"></i>' : ''); }).join('') + '</nav>';
    }
    function termsCard() {
      var K = ['k-mint', 'k-sky', 'k-gold', 'k-indigo', 'k-violet', 'k-slate', 'k-green', 'k-rose'];
      return '<section class="card glass lg stack join jterms slide-in" data-key="jterms">' + steps3(1) +
        '<div><h2>' + L('الشروط والتعليمات', 'Terms & instructions') + '</h2><p class="muted small">' + L('اقرأها قبل البدء — مختصرة وفي مكان واحد.', 'Read these first — short and all in one place.') + '</p></div>' +
        '<div class="tlist">' + TERMS.map(function (t, i) { return '<details class="tterm"' + (i < 2 ? ' open' : '') + '><summary><span class="ic ' + K[i] + '">' + ic(t[0], 's') + '</span><b>' + tx(t[1]) + '</b>' + ic('chev', 'tchev s') + '</summary><p class="small">' + tx(t[2]) + '</p></details>'; }).join('') + '</div>' +
        '<label class="chk agree1"><input type="checkbox" data-djchk="terms"' + (dj.tick ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t"><b>' + L('قرأت الشروط والتعليمات وأوافق عليها', 'I’ve read and accept the terms & instructions') + '</b></span></label>' + errP('terms') +
        '<button type="button" class="' + (dj.tick ? 'gbtn' : 'btn') + ' full lg" data-act="dj-terms"' + (dj.tick ? '' : ' aria-disabled="true"') + '>' + L('موافق، متابعة', 'Accept and continue') + ic('arrow', 'dir s') + '</button></section>';
    }

    /* ---------- step 2: the form ---------- */
    function fsec(icon, k, title, body) { return '<fieldset class="fsec"><legend><span class="ic ' + k + '">' + ic(icon, 's') + '</span>' + title + '</legend>' + body + '</fieldset>'; }
    function fileRow(f, key, label, accept) {
      if (f) return '<div class="fchip glass"><span class="ic k-mint">' + ic(/video/.test(f.type) ? 'video' : 'file') + '</span><span class="t"><bdi>' + esc(f.name) + '</bdi><span class="xs muted"><bdi dir="ltr">' + size(f.size) + '</bdi></span></span><label class="btn sm">' + ic('refresh', 's') + L('استبدال', 'Replace') + '<input type="file" class="sr" accept="' + accept + '" data-djfile="' + key + '"></label><button type="button" class="ibtn sm" data-act="dj-fdel" data-v="' + key + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('trash', 's') + '</button></div>';
      return '<label class="drop glass">' + ic('upload', 'l') + '<b>' + label + '</b><span class="xs muted">' + (key === 'sample' ? L('MP4 أو MOV حتى ٢٠٠ ميغابايت · ٣–١٠ دقائق', 'MP4 or MOV up to 200 MB · 3–10 minutes') : L('PDF أو صورة أو عرض تقديمي حتى ٢٠ ميغابايت', 'PDF, image or slides up to 20 MB')) + '</span><input type="file" class="sr" accept="' + accept + '" data-djfile="' + key + '"></label>';
    }
    function form() {
      var f = dj.f, d = discOf(f.disc), r = rec();
      var govDd = dd({ id: 'dj-gov', icon: 'pin', label: L('المحافظة', 'Governorate'), value: f.gov !== null ? tx(GOVS[+f.gov]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list chips-list">' + GOVS.map(function (g, i) { return '<button type="button" class="chip" data-act="pick" data-dd="dj-gov" data-v="' + i + '" aria-pressed="' + (String(f.gov) === String(i)) + '">' + tx(g) + '</button>'; }).join('') + '</div>'; } });
      var discDd = dd({ id: 'dj-disc', icon: d ? d.icon : 'cap', k: d ? d.k : '', label: L('التخصص', 'Field'), value: d ? tx(d.name) : '', ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list">' + REF.disciplines.map(function (x) { var on = f.disc === x.id; return '<button type="button" class="opt" data-act="pick" data-dd="dj-disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon, 's') + '</span><span class="grow"><b>' + tx(x.name) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
      var uniDd = dd({ id: 'dj-uni', icon: 'building', label: L('الجامعة', 'University'), value: esc(uniLabel(f.uni)), ph: L('اختر…', 'Choose…'), panel: function () {
        var g = REF.groupOf[f.disc] || 'any', city = f.gov !== null ? GOVS[+f.gov][0] : null;
        var list = REF.universities.filter(function (u) { return g === 'any' || u.groups.indexOf(g) >= 0; });
        var near = city ? list.filter(function (u) { return REF.govOf(u) === city; }) : [];
        var row = function (u) { var on = f.uni === u.id; return '<button type="button" class="opt" data-act="pick" data-dd="dj-uni" data-v="' + u.id + '" aria-selected="' + on + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + tx(u.name) + '</b><span>' + tx(u.city) + '</span></span>' + (on ? ic('check') : '') + '</button>'; };
        return '<div class="dd-list scroll">' + (near.length ? '<p class="dd-cap">' + L('في محافظتك', 'In your governorate') + '</p>' + near.map(row).join('') + '<p class="dd-cap">' + L('كل الجامعات', 'All universities') + '</p>' : '') + list.filter(function (u) { return near.indexOf(u) < 0; }).map(row).join('') +
          '<button type="button" class="opt" data-act="pick" data-dd="dj-uni" data-v="other" aria-selected="' + (f.uni === 'other') + '"><span class="uic">' + ic('plus', 's') + '</span><span class="grow"><b>' + L('جامعة أو جهة أخرى', 'Other university or institution') + '</b><span>' + L('سنضيفها بعد المراجعة', 'We’ll add it after review') + '</span></span></button></div>';
      } });
      var tg = f.channel === 'telegram';
      var info = '<div class="field">' + lab('dj-display', L('الاسم كما يظهر للطلاب', 'Name shown to students')) + '<div class="fld">' + ic('user') + '<input id="dj-display" data-dj="display" value="' + esc(f.display) + '" maxlength="60" autocomplete="name" placeholder="' + L('مثال: د. سارة الكاظمي', 'e.g. Dr. Sara Al-Kadhimi') + '"></div>' + errP('display') + '</div>' +
        '<div class="grid g2"><div>' + govDd + errP('gov') + '</div><div>' + discDd + errP('disc') + '</div></div>' + uniDd + errP('uni');
      var course = '<div class="field"><span class="lab">' + L('نوع الكورس', 'Course type') + '</span><div class="chips fixed">' + MODES.map(function (m) { return '<button type="button" class="chip" data-act="dj-mode" data-v="' + m[0] + '" aria-pressed="' + (f.mode === m[0]) + '">' + ic(m[2], 's') + tx(m[1]) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field">' + lab('dj-about', L('الشرح — ماذا ستقدّم؟', 'What will you teach?')) + '<div class="fld">' + ic('text') + '<textarea id="dj-about" data-dj="about" maxlength="400" rows="3" placeholder="' + L('مثال: شرح علم الأدوية ١ للمرحلة الثالثة كاملاً مع أسئلة وزارية وحالات سريرية.', 'e.g. Pharmacology I for year 3 with past ministerial questions and clinical cases.') + '">' + esc(f.about) + '</textarea></div>' + errP('about') + '</div>' +
        '<div class="field"><span class="lab">' + L('السعر', 'Price') + '</span>' + H.seg('dj-price', f.price || '', [['free', ic('gift', 's') + L('مجاني', 'Free')], ['paid', ic('card', 's') + L('مدفوع', 'Paid')]]) + errP('price') + '</div>' +
        (f.price === 'paid' ? '<div class="field reveal">' + lab('dj-amount', L('السعر التقريبي', 'Approximate price'), 1) + '<div class="fld">' + ic('card') + '<input id="dj-amount" data-dj="amount" class="ltr" dir="ltr" inputmode="numeric" value="' + esc(f.amount) + '" maxlength="9" placeholder="25000"><span class="pre">' + L('د.ع', 'IQD') + '</span></div><p class="xs muted">' + L('تحدّد السعر النهائي لكل كورس من الاستوديو.', 'You set the final price per course in the studio.') + '</p>' + errP('amount') + '</div>' : '');
      var bio = '<div class="field">' + lab('dj-bio', L('نبذة عنك', 'About you')) + '<div class="fld">' + ic('teacher') + '<textarea id="dj-bio" data-dj="bio" maxlength="500" rows="4" placeholder="' + L('خبرتك وأسلوبك في الشرح وما يميّزك…', 'Your experience, teaching style and what sets you apart…') + '">' + esc(f.bio) + '</textarea></div><p class="xs muted row between"><span>' + L('٣٠ حرفاً على الأقل', 'At least 30 characters') + '</span><span id="bio-n" class="num">' + bioN(f.bio) + '</span></p>' + errP('bio') + '</div>';
      var contact = H.seg('dj-ch', f.channel, [['none', L('لاحقاً', 'Later')], ['telegram', ic('tg', 's') + L('تيليجرام', 'Telegram')], ['whatsapp', ic('wa', 's') + L('واتساب', 'WhatsApp')]]) +
        (f.channel === 'none' ? '<p class="xs muted">' + L('يتواصل معك الطلاب عبر هذه القناة للاشتراك. أضفها الآن أو لاحقاً من الاستوديو.', 'Students use this channel to subscribe. Add it now or later in the studio.') + '</p>' :
          '<div class="field reveal">' + lab('dj-handle', tg ? L('معرّف تيليجرام', 'Telegram username') : L('رقم واتساب', 'WhatsApp number')) + '<div class="fld">' + (tg ? '<span class="pre">@</span>' : '<span class="pre">+964</span>') + '<input id="dj-handle" data-dj="handle" class="ltr" dir="ltr" value="' + esc(f.handle) + '" ' + (tg ? 'placeholder="dr_name" autocapitalize="none" spellcheck="false"' : 'placeholder="770 123 4567" inputmode="tel"') + ' maxlength="32"></div>' + errP('handle') + '</div>');
      var sample = H.seg('dj-sk', f.sk, [['yt', ic('play', 's') + L('رابط يوتيوب', 'YouTube link')], ['video', ic('upload', 's') + L('رفع فيديو', 'Upload video')]]) +
        (f.sk === 'yt' ? '<div class="field reveal">' + lab('dj-yt', L('رابط الفيديو', 'Video link')) + '<div class="fld">' + ic('link') + '<input id="dj-yt" data-dj="yt" class="ltr" dir="ltr" type="url" inputmode="url" value="' + esc(f.yt) + '" placeholder="https://youtu.be/…" spellcheck="false" autocapitalize="none"></div><p class="xs muted">' + L('يكفي أن يكون الفيديو «غير مُدرج» على يوتيوب.', 'An “unlisted” YouTube video is fine.') + '</p></div>' : fileRow(dj.sample, 'sample', L('اختر فيديو من جهازك', 'Choose a video from your device'), 'video/*')) + errP('sample');
      var file = fileRow(dj.file, 'file', L('أرفق ملفاً (ملزمة، سلايدات، شهادة…)', 'Attach a file (notes, slides, certificate…)'), 'application/pdf,image/*,.ppt,.pptx,.doc,.docx');
      return '<section class="card glass lg stack join jform slide-in" data-key="jform">' + steps3(2) +
        (r && r.note && (r.status === 'changes' || r.status === 'rejected') ? '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + L('ملاحظة الإدارة', 'Team note') + '</b><br>' + esc(r.note) + '</div></div>' : '') +
        '<div class="row between jf-head"><div><h2>' + L('معلومات الطلب', 'Your details') + '</h2><p class="muted small">' + L('دقيقتان فقط. ما تكتبه هنا يكوّن ملفك الذي يراه الطلاب بعد القبول.', 'Two minutes. This becomes the profile students see after approval.') + '</p></div>' + H.ring(filled(), 54) + '</div>' +
        fsec('user', 'k-mint', L('المعلومات الأساسية', 'Basics'), info) +
        fsec('layers', 'k-sky', L('الكورس', 'Course'), course) +
        fsec('teacher', 'k-gold', L('عنك', 'About you'), bio) +
        fsec('msg', 'k-indigo', L('حساب التواصل', 'Contact account') + ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>', contact) +
        fsec('video', 'k-violet', L('عيّنة من شرحك', 'A teaching sample'), LS ? '<div class="field">' + lab('dj-yt', L('رابط فيديو يوتيوب من شرحك', 'A YouTube link to your teaching')) + '<div class="fld">' + ic('link') + '<input id="dj-yt" data-dj="yt" class="ltr" dir="ltr" type="url" inputmode="url" value="' + esc(f.yt) + '" placeholder="https://youtu.be/…" spellcheck="false" autocapitalize="none"></div><p class="xs muted">' + L('يكفي أن يكون الفيديو «غير مُدرج». رفع الملفات يُفعَّل لاحقاً.', 'An “unlisted” video is fine. File uploads come later.') + '</p>' + errP('sample') + '</div>' : sample) +
        (LS ? '' : fsec('folder', 'k-slate', L('ملف مرفق', 'Attachment') + ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>', file)) +
        '<div class="sendbar fixed"><button type="button" class="linkbtn xs" data-act="dj-reterms">' + ic('review', 's') + L('الشروط', 'Terms') + '</button><span class="grow"></span>' + (dj.editing ? '<button type="button" class="btn" data-act="dj-cancel">' + L('إلغاء', 'Cancel') + '</button>' : '') + '<button type="button" class="gbtn lg" data-act="dj-send">' + ic('send', 's') + (dj.editing ? L('إعادة الإرسال', 'Resend') : L('إرسال الطلب', 'Send request')) + '</button></div>' +
        '<p class="xs muted center">' + ic('checkc', 's') + ' ' + L('تُحفظ مسودتك تلقائياً · يصل الطلب إلى إدارة فارموسيا بإشعار', 'Draft saves automatically · the request reaches the Pharmosia team as a notification') + '</p></section>';
    }

    /* ---------- step 3: tracker ---------- */
    function summary(f, sample, file) {
      var d = discOf(f.disc), m = MODES.find(function (x) { return x[0] === f.mode; });
      return '<dl class="kv">' +
        '<dt>' + L('الاسم', 'Name') + '</dt><dd>' + esc(f.display) + '</dd>' +
        '<dt>' + L('المحافظة', 'Governorate') + '</dt><dd>' + (f.gov !== null ? tx(GOVS[+f.gov]) : '—') + '</dd>' +
        '<dt>' + L('التخصص', 'Field') + '</dt><dd>' + (d ? tx(d.name) : '—') + '</dd>' +
        '<dt>' + L('الجامعة', 'University') + '</dt><dd>' + esc(uniLabel(f.uni)) + '</dd>' +
        '<dt>' + L('نوع الكورس', 'Course type') + '</dt><dd>' + (m ? tx(m[1]) : '—') + '</dd>' +
        '<dt>' + L('الشرح', 'Teaching') + '</dt><dd>' + esc(f.about) + '</dd>' +
        '<dt>' + L('السعر', 'Price') + '</dt><dd>' + priceText(f) + '</dd>' +
        '<dt>' + L('النبذة', 'Bio') + '</dt><dd>' + esc(f.bio) + '</dd>' +
        '<dt>' + L('التواصل', 'Contact') + '</dt><dd>' + (f.channel === 'none' ? L('لاحقاً', 'Later') : '<bdi dir="ltr">' + esc(contactText(f)) + '</bdi>') + '</dd>' +
        '<dt>' + L('العيّنة', 'Sample') + '</dt><dd>' + (sample && sample.kind === 'yt' ? '<bdi dir="ltr" class="brk">' + esc(sample.url) + '</bdi>' : sample ? '<bdi>' + esc(sample.name) + '</bdi>' : '—') + '</dd>' +
        '<dt>' + L('المرفق', 'Attachment') + '</dt><dd>' + (file ? '<bdi>' + esc(file.name) + '</bdi>' : L('لا يوجد', 'None')) + '</dd></dl>';
    }
    function rsteps(s) {
      var k = { review: 1, changes: 1, rejected: 1, approved: 2, active: 3, suspended: 3 }[s];
      var a = [[['أُرسل الطلب', 'Request sent'], ''], [s === 'changes' ? ['مطلوب تعديل', 'Changes requested'] : s === 'rejected' ? ['غير مقبول', 'Not approved'] : ['مراجعة الإدارة', 'Team review'], L('عادةً خلال ٢–٣ أيام عمل', 'Usually within 2–3 working days')], [['كود التفعيل السنوي', 'Annual activation code'], L('فعّله لفتح الاستوديو', 'Activate it to open the studio')]];
      return '<div class="rsteps">' + a.map(function (x, i) {
        var done = i < k, now = i === k && s !== 'active', warn = now && (s === 'changes' || s === 'rejected');
        return '<div class="rstep' + (done ? ' done' : now ? ' now' : '') + (warn ? ' warn' : '') + '"><span class="rd">' + (done ? ic('check', 's') : '<span class="num">' + n(i + 1) + '</span>') + '</span><span><b class="small d-block">' + tx(x[0]) + '</b>' + (now && x[1] && !warn ? '<span class="xs muted">' + x[1] + '</span>' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    function codeBlock(r) {
      if (LS) {
        var pc = LS.codes && LS.codes.pending_instructor_code, okL = /^[A-Za-z0-9_-]{43}$/.test(codeIn);
        return '<div class="alert k-green"><span class="ic">' + ic('key') + '</span><div class="small"><b>' + L('تمت الموافقة على طلبك', 'Your application is approved') + '</b><br>' + (pc ? L('صدر كود ترخيص لحسابك (' + (pc.duration_days === null ? 'دائم' : n(pc.duration_days) + ' يوماً') + ')، صالح للتفعيل حتى ' + date(pc.expires_at * 1000) + '. يصلك الكود من الإدارة مباشرة؛ لا يمكن استرجاعه من النظام.', 'A licence code was issued for your account (' + (pc.duration_days === null ? 'no expiry' : pc.duration_days + ' days') + '), redeem before ' + date(pc.expires_at * 1000) + '. The team sends it to you directly; it can’t be retrieved from the system.') : L('سيصلك كود الترخيص من الإدارة. الصقه هنا لفتح الاستوديو.', 'The team will send your licence code. Paste it here to open the studio.')) + '</div></div>' +
          '<div class="field">' + lab('dj-code', L('كود الترخيص', 'Licence code')) + '<div class="fld codein">' + ic('key') + '<input id="dj-code" class="ltr code" dir="ltr" value="' + esc(codeIn) + '" placeholder="' + L('الصق الكود هنا', 'Paste the code here') + '" maxlength="64" autocomplete="one-time-code" autocapitalize="off" spellcheck="false"></div>' + (codeErr ? '<p class="err" role="alert">' + ic('warn') + esc(codeErr) + '</p>' : '') + '</div>' +
          '<button type="button" class="' + (okL ? 'gbtn' : 'btn') + ' full lg" data-act="dj-activate"' + (okL ? '' : ' aria-disabled="true"') + '>' + ic('unlock', 's') + L('فعّل الترخيص', 'Activate the licence') + '</button>';
      }
      var ok = CODE_RX.test(codeIn);
      return '<div class="ticket stack" data-key="tk"><div class="row between wrap"><span class="xs muted">' + L('كود التفعيل السنوي', 'Annual activation code') + '</span><span class="xs muted">' + L('وصلك من إدارة فارموسيا', 'From the Pharmosia team') + '</span></div><div class="code big">' + esc(r.code) + '</div><div class="cut"></div>' +
        '<span class="xs muted">' + L('لحسابك فقط · لا تشاركه مع أحد', 'For your account only · never share it') + '</span></div>' +
        '<div class="field">' + lab('dj-code', L('أدخل الكود لتفعيل الاستوديو', 'Enter the code to unlock the studio')) + '<div class="fld codein">' + ic('key') + '<input id="dj-code" class="ltr code" dir="ltr" value="' + esc(codeIn) + '" placeholder="PHD-XXXX-XXXX-XXXX" maxlength="18" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false"><button type="button" class="btn sm" data-act="dj-paste">' + ic('copy', 's') + L('لصق', 'Paste') + '</button></div>' + (codeErr ? '<p class="err" role="alert">' + ic('warn') + esc(codeErr) + '</p>' : '') + '</div>' +
        '<button type="button" class="' + (ok ? 'gbtn' : 'btn') + ' full lg" data-act="dj-activate"' + (ok ? '' : ' aria-disabled="true"') + '>' + ic('unlock', 's') + L('فعّل الاستوديو لمدة سنة', 'Unlock the studio for one year') + '</button>';
    }
    function licence(compact) {
      var left = daysLeft(), p = Math.round(left / 365 * 100), soon = left <= 30, r = rec();
      return '<div class="ticket lic stack" data-key="lic"><div class="row between"><span><span class="xs muted d-block">' + L('ترخيص الاستوديو السنوي', 'Annual studio licence') + '</span><b class="d-block">' + esc(dj.f.display) + '</b></span>' + H.ring(p, 60) + '</div>' +
        '<div class="row between wrap"><span class="xs muted">' + L('فُعّل', 'Activated') + ' <b>' + date(atT()) + '</b></span><span class="xs muted">' + L('ينتهي', 'Expires') + ' <b>' + date(expT()) + '</b></span></div>' +
        '<div class="cut"></div><div class="row between wrap"><span class="code">' + esc(r ? r.code : '') + '</span><span class="pill plain"><span class="num">' + n(left) + '</span> ' + L('يوماً متبقياً', 'days left') + '</span></div></div>' +
        (compact ? '' : '<p class="xs muted">' + (soon ? L('اقترب موعد التجديد — أرسل طلب التجديد الآن.', 'Renewal is due — send it now.') : L('يُفتح التجديد قبل الانتهاء بـ ٣٠ يوماً وسنذكّرك بإشعار.', 'Renewal opens 30 days before expiry; we’ll remind you.')) + '</p>');
    }
    function tracker() {
      var s = st(), r = rec(), act = '';
      if (s === 'review') act = '<div class="alert k-sky"><span class="ic">' + ic('bell') + '</span><div class="small">' + L('وصل طلبك إلى إدارة فارموسيا. سيصلك القرار بإشعار، ولا تحتاج لفعل أي شيء الآن.', 'Your request reached the Pharmosia team. You’ll be notified of the decision — nothing to do now.') + '</div></div>' +
        (LS ? '' : '<div class="pvhint"><span class="ic k-gold">' + ic('eye', 's') + '</span><span class="grow small">' + L('في المعاينة: افتح حساب المالك لترى الطلب كما يصل وتقرّر فيه.', 'In the preview: open the owner account to see the request arrive and decide on it.') + '</span><button type="button" class="btn sm" data-act="pv-go" data-v="owner">' + ic('shield', 's') + L('حساب المالك', 'Owner') + '</button></div>') +
        '<button type="button" class="linkbtn xs" data-act="dj-edit">' + ic('edit', 's') + L('تعديل الطلب قبل القرار', 'Edit before the decision') + '</button>';
      else if (s === 'changes' || s === 'rejected') act = '<div class="alert ' + (s === 'changes' ? 'k-gold' : 'k-rose') + '"><span class="ic">' + ic(s === 'changes' ? 'warn' : 'xc') + '</span><div class="small"><b>' + (s === 'changes' ? L('المطلوب تعديله', 'What to change') : L('سبب عدم القبول', 'Reason')) + '</b><br>' + esc(r.note || '') + '</div></div>' +
        (LS && s === 'rejected' ? '<p class="small muted">' + L('للاستفسار راسل الدعم: ', 'Questions? Email support: ') + '<bdi dir="ltr">' + esc(LS.support) + '</bdi></p>' : '<button type="button" class="gbtn full lg" data-act="dj-edit">' + ic('edit', 's') + L('عدّل الطلب وأعد إرساله', 'Edit and resend') + '</button>');
      else if (s === 'suspended') act = '<div class="alert k-rose"><span class="ic">' + ic('lock') + '</span><div class="small"><b>' + L('الحساب موقوف مؤقتاً', 'Account temporarily suspended') + '</b><br>' + esc(r.note || '') + '</div></div><p class="xs muted">' + L('كورساتك مخفية عن الطلاب حتى إعادة التفعيل، واشتراكات الطلاب الحالية لا تتأثر. للاستفسار راسل SupportPharmosia@gmail.com.', 'Your courses are hidden until restored; current subscriptions aren’t affected. Questions: SupportPharmosia@gmail.com.') + '</p>';
      else if (s === 'approved') act = codeBlock(r);
      else if (s === 'active') act = licence() + '<a class="gbtn full lg" href="#studio">' + ic('grid', 's') + L('افتح الاستوديو', 'Open the studio') + '</a>';
      var headT = { review: L('طلبك قيد المراجعة', 'Your request is in review'), changes: L('طلبك يحتاج تعديلاً بسيطاً', 'Your request needs a small change'), rejected: L('لم يُقبل طلبك هذه المرة', 'Not approved this time'), approved: L('مبروك! تم قبولك أستاذاً في فارموسيا', 'Congratulations — you’re approved!'), suspended: L('حسابك موقوف مؤقتاً', 'Your account is suspended'), active: L('أنت أستاذ موثّق في فارموسيا', 'You’re a verified Pharmosia instructor') }[s];
      var orbS = { review: 'thinking', changes: 'alert', rejected: 'alert', approved: 'happy', active: 'happy', suspended: 'alert' }[s];
      var log = IB.log().filter(function (e) { return e.rid === dj.rid && EVN[e.k]; }).reverse();
      return '<section class="card glass lg stack jtrack slide-in" data-key="jt">' + steps3(s === 'approved' || s === 'active' ? 4 : 3) +
        '<div class="row jt-head">' + H.orb(orbS, 'jt-orb', 'jt-orb') + '<span class="grow"><b class="d-block">' + headT + '</b><span class="xs muted">' + L('رقم الطلب', 'Request') + ' <bdi dir="ltr" class="num">' + esc(dj.rid) + '</bdi> · ' + date(r.at) + '</span></span>' + statusPill() + '</div>' +
        rsteps(s) + act + '</section>' +
        dd({ id: 'dj-sum', icon: 'review', label: L('ما أرسلته', 'What you sent'), value: esc(LS ? (r.server.specialization || '') : r.f.display), panel: function () { return '<div class="dd-panel-pad">' + (LS ? '<dl class="kv"><dt>' + L('التخصص', 'Specialization') + '</dt><dd>' + esc(r.server.specialization || '') + '</dd><dt>' + L('الجهة', 'Institution') + '</dt><dd>' + esc(r.server.institution || '') + '</dd><dt>' + L('التفاصيل', 'Details') + '</dt><dd class="prose-p">' + esc(r.server.bio || '') + '</dd><dt>' + L('المراجعة', 'Revision') + '</dt><dd class="num">' + n(r.server.revision || 1) + '</dd></dl>' : summary(r.f, r.sample, r.file)) + '</div>'; } }) +
        (LS ? '<section class="card glass stack" data-key="jtl"><h2>' + ic('clock') + L('سجل الطلب', 'Request history') + '</h2><div class="list">' + (r.server.reviewed_at ? '<div class="li"><span class="ic k-indigo">' + ic('review') + '</span><span class="t"><b>' + L('راجعت الإدارة الطلب', 'The team reviewed it') + '</b><span>' + date(Date.parse(String(r.server.reviewed_at).replace(' ', 'T') + 'Z')) + '</span></span></div>' : '') + '<div class="li"><span class="ic k-sky">' + ic('send') + '</span><span class="t"><b>' + L('أُرسل الطلب', 'Request sent') + '</b><span>' + date(r.at) + '</span></span></div></div></section>' : '<section class="card glass stack" data-key="jtl"><h2>' + ic('clock') + L('سجل الطلب', 'Request history') + '</h2><div class="list">' + log.map(function (e) { var m = EVN[e.k]; return '<div class="li"><span class="ic ' + m[0] + '">' + ic(m[1]) + '</span><span class="t"><b>' + tx(m[2]) + '</b><span>' + ago(e.at, S.lang) + '</span></span></div>'; }).join('') + '</div></section>');
    }
    function joinPage() { var s = st(); return s === 'terms' ? termsCard() : s === 'form' ? form() : tracker(); }

    /* ---------- dashboard ---------- */
    var JOURNEY = [['إنشاء الحساب', 'Create account'], ['الشروط والتعليمات', 'Terms & instructions'], ['المعلومات وعيّنة الشرح', 'Details & teaching sample'], ['مراجعة الإدارة', 'Team review'], ['كود التفعيل وفتح الاستوديو', 'Activation code & studio']];
    function jIdx() { return { terms: 1, form: 2, review: 3, changes: 2, rejected: 2, approved: 4, active: 5, suspended: 4 }[st()]; }
    function jNow() { return { terms: L('اقرأ الشروط ووافق عليها', 'Read and accept the terms'), form: L('أكمل معلوماتك وأرسل الطلب', 'Complete your details and send'), changes: L('الإدارة طلبت تعديلاً بسيطاً', 'The team asked for a small change'), rejected: L('اقرأ السبب وعدّل الطلب', 'Read the reason and edit'), review: L('عادةً خلال ٢–٣ أيام عمل', 'Usually 2–3 working days'), approved: L('الكود جاهز — فعّله الآن', 'Your code is ready — activate it'), active: '', suspended: L('الحساب موقوف مؤقتاً من الإدارة', 'Temporarily suspended by the team') }[st()]; }
    function cta() {
      var s = st();
      if (s === 'terms') return '<a class="gbtn full lg" href="#join">' + ic('send', 's') + L('ابدأ طلب الانضمام', 'Start your join request') + '</a><p class="xs muted center">' + L('دقيقتان فقط', 'Takes two minutes') + '</p>';
      if (s === 'form') { var p = filled(); return '<div class="row between"><b class="small">' + L('اكتمال الطلب', 'Request complete') + '</b><span class="num small">' + n(p) + '%</span></div><span class="bar"><i class="' + H.w5(p) + '"></i></span><a class="gbtn full lg" href="#join">' + ic('edit', 's') + L('أكمل طلبك', 'Continue your request') + '</a>'; }
      if (s === 'changes' || s === 'rejected') return '<a class="gbtn full lg" href="#join">' + ic('warn', 's') + L('اقرأ الملاحظة وعدّل', 'Read the note and edit') + '</a>';
      if (s === 'approved') return '<a class="gbtn full lg" href="#join">' + ic('key', 's') + L('فعّل كود الاستوديو', 'Activate your studio code') + '</a>';
      if (s === 'suspended') return '<a class="btn full lg" href="#join">' + ic('lock', 's') + L('اقرأ سبب الإيقاف', 'Read why') + '</a>';
      if (s === 'active') return licence(true) + '<a class="gbtn full" href="#studio">' + ic('grid', 's') + L('افتح الاستوديو', 'Open the studio') + '</a>';
      return '<a class="btn full lg" href="#join">' + ic('eye', 's') + L('تابع حالة الطلب', 'Track your request') + '</a>';
    }
    var TOOLS = [['layers', 'k-mint', ['الكورسات والدروس', 'Courses & lessons'], ['ارفع وحدات ودروساً وملفات', 'Upload units, lessons and files']], ['users', 'k-sky', ['المشتركون', 'Subscribers'], ['طلبات وتفعيلات ومدد', 'Requests, activations, durations']], ['key', 'k-gold', ['أكواد الطلاب', 'Student codes'], ['أصدر كوداً لكل طالب', 'Issue a code per student']], ['msg', 'k-indigo', ['قناة التواصل', 'Contact channel'], ['تيليجرام أو واتساب', 'Telegram or WhatsApp']], ['chart', 'k-violet', ['التحليلات', 'Analytics'], ['مشاهدات وتقدّم وتقييمات', 'Views, progress, ratings']], ['megaphone', 'k-rose', ['الإعلانات', 'Announcements'], ['جلسات مباشرة وتنبيهات', 'Live sessions and alerts']]];
    function toolsGrid() {
      var on = st() === 'active';
      return '<section class="tiles fixed dtools' + (on ? '' : ' locked') + '" data-key="dtools">' + TOOLS.map(function (t) { return '<a class="tile glass ' + t[1] + '" href="#studio"><span class="tile-ic">' + ic(t[0], 'l') + '</span><b>' + tx(t[2]) + '</b><span class="xs muted">' + tx(t[3]) + '</span>' + (on ? '' : '<span class="lockb">' + ic('lock', 's') + '</span>') + '</a>'; }).join('') + '</section>';
    }
    function publicCard() {
      var f = dj.f, d = discOf(f.disc), m = MODES.find(function (x) { return x[0] === f.mode; }), on = st() === 'active';
      var ini = (f.display || user.name || '؟').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('');
      return '<div class="card glass stack pubcard" data-key="pub"><div class="row"><span class="av g2 lg" aria-hidden="true">' + esc(ini) + '</span><span class="grow"><b class="d-block">' + esc(f.display || user.name) + (on ? ' <span class="verified">' + ic('checkc', 's') + '</span>' : '') + '</b><span class="xs muted d-block">' + (d ? tx(d.name) : L('التخصص', 'Field')) + (f.gov !== null ? ' · ' + tx(GOVS[+f.gov]) : '') + '</span><span class="xs muted d-block">' + esc(uniLabel(f.uni) || L('الجامعة', 'University')) + '</span></span></div>' +
        (f.bio ? '<p class="small muted clamp3">' + esc(f.bio) + '</p>' : '<p class="small muted">' + L('ستظهر نبذتك هنا.', 'Your bio will appear here.') + '</p>') +
        '<div class="chips-l">' + (m ? '<span>' + ic(m[2], 's') + tx(m[1]) + '</span>' : '') + (f.price ? '<span>' + ic(f.price === 'free' ? 'gift' : 'card', 's') + priceText(f) + '</span>' : '') + (f.channel !== 'none' ? '<span>' + ic(f.channel === 'telegram' ? 'tg' : 'wa', 's') + (f.channel === 'telegram' ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</span>' : '') + '</div>' +
        '<span class="xs muted">' + (on ? L('منشور للطلاب', 'Live for students') : L('يُنشر للطلاب بعد القبول والتفعيل', 'Published after approval and activation')) + '</span></div>';
    }
    function home() {
      var un = DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length, d = discOf(dj.f.disc || user.disc), k = jIdx();
      var hero = '<section class="hello glass fixed dhello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('أهلاً، ', 'Hi, ') + esc(dj.f.display || user.name) + '</h1>' +
        '<div class="chips-l"><span>' + ic('teacher', 's') + L('حساب أستاذ', 'Instructor account') + '</span>' + (d ? '<span>' + ic(d.icon, 's') + tx(d.name) + '</span>' : '') + (dj.f.uni ? '<span>' + ic('building', 's') + esc(uniLabel(dj.f.uni)) + '</span>' : '') + '</div></div>' +
        '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + un + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>';
      var journey = '<section class="card glass stack" data-key="journey"><div class="row between"><h2>' + ic('trend') + L('خطوات الانضمام', 'Steps to start teaching') + '</h2>' + statusPill() + '</div><div class="grid g2 jgrid"><div class="steps">' +
        JOURNEY.map(function (s, i) { var cls = i < k ? 'done' : i === k ? 'now' : ''; return '<div class="step ' + cls + '"><div class="sn">' + (i < k ? ic('check') : '<span class="num">' + n(i + 1) + '</span>') + '</div><div class="sc"><b>' + tx(s) + '</b>' + (i === k ? '<span>' + jNow() + '</span>' : '') + '</div></div>'; }).join('') +
        '</div><div class="stack">' + cta() + '</div></div></section>';
      var asStudent = '<section class="card glass pvcard" data-key="pvcard"><span class="ic k-sky">' + ic('eye') + '</span><span class="grow"><b class="d-block">' + L('شاهد المنصة كطالب', 'See the platform as a student') + '</b><span class="xs muted">' + L('اعرف كيف تظهر صفحات الكورسات والشرح للمشتركين.', 'Check how course pages and lessons look to subscribers.') + '</span></span><button type="button" class="btn sm" data-act="pv-go" data-v="student">' + ic('user', 's') + L('معاينة كطالب', 'Preview as student') + '</button></section>';
      return hero + (st() === 'active' && INS ? INS.dashCard() : '') + (st() === 'active' ? '' : journey) + asStudent +
        '<section class="stack" data-key="tools-s"><div class="sec-h"><h2>' + L('أدوات الاستوديو', 'Studio tools') + '</h2>' + (st() === 'active' ? '' : '<span class="pill k-slate plain">' + ic('lock', 's') + L('تُفتح بعد التفعيل', 'Unlock after activation') + '</span>') + '</div>' + toolsGrid() + '</section>' +
        '<section class="stack" data-key="pubrow"><div class="sec-h"><h2>' + L('ملفك كما يراه الطلاب', 'Your profile as students see it') + '</h2>' + (st() === 'form' || st() === 'terms' ? '<a class="small" href="#join">' + L('تعديل', 'Edit') + '</a>' : '') + '</div>' + publicCard() + '</section>';
    }

    /* ---------- studio (3.2) ---------- */
    var SX = window.PH_STUDIO ? window.PH_STUDIO(H, { MODES: MODES, f: function () { return dj.f; }, channel: function () { return dj.f.channel; }, daysLeft: daysLeft, date: date, exp: expT, saveF: save, handleOk: handleOk }) : null;
    function sp(k) { return function () { if (LUI && st() === 'active') return k === 'codes' ? LUI.codes() : LUI.studio(); return st() === 'active' && SX ? SX[k]() : studioPage(); }; }
    function studioPage() {
      if (LUI && st() === 'active') return LUI.studio();
      if (st() === 'active' && SX) return SX.overview();
      if (st() !== 'active') return '<div class="empty glass card lockpage" data-key="slock"><span class="ti">' + ic('lock', 'xl') + '</span><h3>' + (st() === 'suspended' ? L('الاستوديو موقوف مؤقتاً', 'The studio is suspended') : L('الاستوديو مقفل', 'The studio is locked')) + '</h3><p class="muted small">' + (st() === 'suspended' ? esc((rec() || {}).note || '') : L('يُفتح بكود التفعيل السنوي بعد قبول طلب انضمامك.', 'It unlocks with your annual code once your join request is approved.')) + '</p>' + statusPill() + '<a class="gbtn" href="#join">' + (st() === 'terms' || st() === 'form' ? L('ابدأ طلب الانضمام', 'Start your join request') : L('تابع طلبك', 'Track your request')) + '</a></div>';
      return licence() + '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><div class="small">' + L('أدوات الاستوديو الكاملة تأتي في المرحلة ٣.٢ من البناء.', 'The full studio tools arrive in build stage 3.2.') + '</div></div>' + toolsGrid();
    }

    /* ---------- menu ---------- */
    function menu() {
      var navItem = H.navItem, grp = H.grp, s = st(), on = s === 'active';
      return H.sideTop() +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(dj.f.display || user.name) + '</b><span>' + L('أستاذ', 'Instructor') + (dj.f.uni ? ' · ' + esc(uniLabel(dj.f.uni)) : '') + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('teach', L('التدريس', 'Teaching'), navItem('home', 'home', ['لوحتي', 'Dashboard']) + navItem('join', on ? 'key' : 'send', on ? ['الترخيص السنوي', 'Annual licence'] : ['طلب الانضمام', 'Join request'], s === 'changes' || s === 'approved' || s === 'rejected' ? 1 : 0, 'k-gold') + navItem('studio', on ? 'grid' : 'lock', ['الاستوديو', 'Studio'], 0, 'k-mint') + (on && LS ? (H.LENG ? navItem('subs', 'users', ['طلبات الاشتراك', 'Subscription requests'], H.LENG.openCount(), 'k-sky') : '') + navItem('codes', 'key', ['أكواد الطلاب', 'Student codes'], 0, 'k-gold') : on ? navItem('subs', 'users', ['المشتركون', 'Subscribers'], IB.subs().filter(function (r) { return (r.status === 'sent' || r.status === 'paid') && IB.studio().courses.some(function (c) { return c.id === r.cid; }); }).length, 'k-sky') + navItem('codes', 'key', ['أكواد الطلاب', 'Student codes'], 0, 'k-gold') + navItem('channel', 'msg', ['قناة التواصل', 'Contact channel'], 0, 'k-indigo') + navItem('stats', 'chart', ['التحليلات', 'Analytics'], 0, 'k-violet') : '')) +
        (on && LS && H.LENG ? grp('class', L('الطلاب', 'Students'), navItem('discuss', 'msg', ['أسئلة الطلاب', 'Student questions'], 0, 'k-gold') + navItem('insights', 'chart', ['تحليلات التعلّم', 'Learning insights'], 0, 'k-indigo')) :
        on && window.PH_DISC ? grp('class', L('الطلاب', 'Students'), navItem('discuss', 'msg', ['أسئلة الطلاب', 'Student questions'], PH_DISC.open(), 'k-gold') + (INS ? navItem('insights', 'chart', ['تحليلات التعلّم', 'Learning insights'], 0, 'k-indigo') : '')) : '') +
        grp('plat', L('المنصة', 'Platform'), navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform']) + navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet')) +
        H.menuTail();
    }

    /* ---------- actions ---------- */
    function send() {
      err = validate();
      if (Object.keys(err).length) { H.haptic('err'); H.render(); var e1 = document.querySelector('.jform .err'); if (e1) e1.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (LS) {
        var f0 = dj.f, d0 = discOf(f0.disc), m0 = MODES.find(function (x) { return x[0] === f0.mode; });
        var spec = ((d0 ? d0.name[0] : '') + (m0 ? ' — ' + m0[1][0] : '')).slice(0, 150);
        var inst = (uniLabel(f0.uni) + (f0.gov !== null ? ' · ' + GOVS[+f0.gov][0] : '')).slice(0, 150);
        var bio = (f0.bio.trim() + '\n\nالاسم الظاهر: ' + f0.display.trim() + '\nالشرح: ' + f0.about.trim() + '\nالسعر: ' + (f0.price === 'free' ? 'مجاني' : 'مدفوع' + (digits(f0.amount) ? ' ' + digits(f0.amount) + ' د.ع' : '')) + (f0.channel !== 'none' ? '\nالتواصل: ' + (f0.channel === 'telegram' ? 'تيليجرام ' : 'واتساب ') + contactText(f0) : '') + '\nعيّنة الشرح: ' + f0.yt.trim()).slice(0, 2000);
        H.haptic(); dj.busy = true; H.render();
        LS.submit({ specialization: spec, institution: inst, bio: bio }).then(function (r) {
          dj.busy = false;
          if (!r.ok) { H.haptic('err'); H.say('k-red', 'warn', LS.error(r, S.lang)); H.render(); return; }
          dj.editing = false; save(); H.haptic('ok'); H.say('k-green', 'send', L('وصل طلبك إلى إدارة فارموسيا. سيظهر القرار هنا.', 'Your request reached the Pharmosia team. The decision will show here.')); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        return;
      }
      var f = JSON.parse(JSON.stringify(dj.f)), sample = f.sk === 'yt' ? { kind: 'yt', url: f.yt.trim() } : Object.assign({ kind: 'video' }, dj.sample);
      if (dj.rid && IB.find(dj.rid)) IB.update(dj.rid, { f: f, sample: sample, file: dj.file, status: 'new', note: '', seen: false, at: Date.now() }, 'resubmitted');
      else { dj.rid = IB.newId(); IB.save({ id: dj.rid, at: Date.now(), by: { name: user.name, contact: user.contact }, f: f, sample: sample, file: dj.file, status: 'new', note: '', code: '', seen: false }); IB.event(dj.rid, 'submitted'); }
      dj.editing = false; save(); H.haptic('ok');
      H.say('k-green', 'send', L('وصل طلبك إلى إدارة فارموسيا. سنبلغك بالقرار.', 'Your request reached the Pharmosia team. We’ll notify you.'));
      H.render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function activate() {
      if (LS) {
        codeIn = String(codeIn || '').trim();
        if (!/^[A-Za-z0-9_-]{43}$/.test(codeIn)) { codeErr = L('الصق كود الترخيص كما وصلك من الإدارة تماماً (٤٣ حرفاً ورقماً).', 'Paste the licence code exactly as the team sent it (43 characters).'); H.haptic('err'); H.render('#dj-code'); return; }
        LS.redeemLicence(codeIn).then(function (r) {
          if (!r.ok) { codeErr = LS.error(r, S.lang); H.haptic('err'); H.render('#dj-code'); return; }
          codeIn = ''; codeErr = ''; H.haptic('ok'); H.say('k-green', 'key', L('فُعّل ترخيص الأستاذ. الاستوديو مفتوح الآن.', 'Instructor licence active. The studio is open.')); location.hash = '#studio'; H.render();
        });
        return;
      }
      var r = rec(); codeIn = normCode(codeIn);
      if (!CODE_RX.test(codeIn)) { codeErr = L('اكتب الكود كاملاً (١٢ حرفاً ورقماً بعد PHD).', 'Enter the full code (12 letters and digits after PHD).'); H.haptic('err'); H.render('#dj-code'); return; }
      if (!r || codeIn !== r.code) { codeErr = L('الكود غير صحيح أو لا يخص حسابك.', 'This code is wrong or isn’t for your account.'); H.haptic('err'); H.render('#dj-code'); return; }
      dj.at = Date.now(); dj.exp = dj.at + YEAR; codeErr = ''; IB.update(dj.rid, { status: 'active', activatedAt: dj.at, exp: dj.at + YEAR }, 'active');
      user.verified = true; H.lset('user', user); save(); H.haptic('ok');
      H.say('k-green', 'key', L('تم تفعيل الاستوديو حتى ', 'Studio unlocked until ') + '<b>' + date(expT()) + '</b>');
      H.render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function readFile(t) {
      var key = t.dataset.djfile, f = t.files && t.files[0]; if (!f) return;
      var ok = key === 'sample' ? /^video\//.test(f.type) && f.size <= 200 * 1048576 : f.size <= 20 * 1048576;
      if (!ok) { H.haptic('err'); H.say('k-red', 'warn', key === 'sample' ? L('اختر فيديو حتى ٢٠٠ ميغابايت.', 'Choose a video up to 200 MB.') : L('الملف أكبر من ٢٠ ميغابايت.', 'The file is larger than 20 MB.')); t.value = ''; return; }
      dj[key] = { name: f.name.slice(0, 70), size: f.size, type: f.type || 'application/octet-stream' };
      if (key === 'sample') delete err.sample;
      save(); H.haptic('ok'); H.render();
    }

    /* ---------- student questions & comments on lectures ---------- */
    var dfil = 'open', dopen = null, INS = window.PH_INSIGHTS ? window.PH_INSIGHTS(H) : null;
    function discussPage() {
      var D = window.PH_DISC; if (!D) return '';
      var all = D.all().slice().sort(function (a, b) { return b.at - a.at; }), open = all.filter(function (t) { return t.k === 'q' && !t.replies.length; });
      var list = dfil === 'open' ? open : dfil === 'done' ? all.filter(function (t) { return t.replies.length; }) : all;
      var head = '<div class="fact-strip glass fixed"><span class="fs-i' + (open.length ? ' warn' : '') + '">' + ic('help', 's') + '<b class="num">' + n(open.length) + '</b><span class="xs muted">' + L('بانتظار ردك', 'awaiting reply') + '</span></span><span class="fs-i">' + ic('checkc', 's') + '<b class="num">' + n(all.filter(function (t) { return t.replies.length; }).length) + '</b><span class="xs muted">' + L('تم الرد', 'answered') + '</span></span><span class="fs-i">' + ic('msg', 's') + '<b class="num">' + n(all.filter(function (t) { return t.k === 'c'; }).length) + '</b><span class="xs muted">' + L('تعليقات', 'comments') + '</span></span></div>' +
        H.seg('dq-fil', dfil, [['open', ic('help', 's') + L('بانتظار الرد', 'Awaiting')], ['done', ic('checkc', 's') + L('تم الرد', 'Answered')], ['all', ic('msg', 's') + L('الكل', 'All')]], 'full');
      var body = list.length ? '<section class="stack dq-list">' + list.map(function (t) {
        var c = H.course(t.cid), lx = c ? H.lessonsOf(c).find(function (x) { return x.key === t.key; }) : null, isOpen = dopen === t.id, ini = String(t.name || '؟').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join('');
        return '<article class="dq glass' + (t.k === 'q' && !t.replies.length ? ' wait' : '') + '" data-key="dq-' + t.id + '"><div class="dq-h"><span class="av s40 g2">' + esc(ini) + '</span><div class="grow"><b>' + esc(t.name || L('طالب', 'Student')) + '</b><span class="xs muted d-block">' + (c ? esc(tx(c.t)) : '') + (lx ? ' · ' + esc(H.T(lx.l.t)) : '') + ' · ' + H.ago(t.at) + '</span></div><span class="pill ' + (t.k === 'q' ? (t.replies.length ? 'k-green' : 'k-gold') : 'k-slate') + ' plain xs">' + (t.k === 'q' ? (t.replies.length ? L('تم الرد', 'Answered') : L('سؤال', 'Question')) : L('تعليق', 'Comment')) + '</span></div>' +
          '<p class="dq-x">' + esc(t.x) + '</p>' + t.replies.map(function (r) { return '<div class="dq-r">' + ic('checkc', 's') + '<div class="grow"><span class="xs muted">' + L('ردّك', 'Your reply') + ' · ' + H.ago(r.at) + '</span><p class="small">' + esc(r.x) + '</p></div></div>'; }).join('') +
          (isOpen ? '<div class="dq-form stack reveal"><div class="chips fixed">' + [L('سؤال ممتاز! ', 'Great question! '), L('راجع الدقيقة ', 'Check minute '), L('سأشرحها في المحاضرة القادمة.', 'I’ll cover it next lecture.')].map(function (q) { return '<button type="button" class="chip sm" data-act="dq-quick" data-v="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div><div class="fld area">' + ic('msg') + '<textarea id="dq-in" rows="3" maxlength="800" placeholder="' + L('اكتب ردك على الطالب…', 'Write your reply…') + '"></textarea></div><div class="row fixed"><button type="button" class="btn" data-act="dq-close">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="gbtn" data-act="dq-send" data-v="' + t.id + '">' + ic('send', 's') + L('إرسال الرد', 'Send reply') + '</button></div></div>'
            : '<div class="row fixed dq-acts">' + (c && lx ? '<a class="btn sm" href="#lesson-' + t.cid + '-' + t.key + '">' + ic('play', 's') + L('افتح المحاضرة', 'Open lecture') + '</a>' : '') + '<span class="grow"></span><button type="button" class="' + (t.replies.length ? 'btn' : 'gbtn') + ' sm" data-act="dq-open" data-v="' + t.id + '">' + ic('msg', 's') + (t.replies.length ? L('رد إضافي', 'Reply again') : L('رد', 'Reply')) + '</button></div>') + '</article>';
      }).join('') + '</section>' : '<div class="empty glass card"><span class="ti">' + ic(dfil === 'open' ? 'checkc' : 'msg', 'xl') + '</span><h3>' + (dfil === 'open' ? L('لا أسئلة بانتظار ردك 🎉', 'Nothing waiting for you 🎉') : L('لا مشاركات بعد', 'Nothing here yet')) + '</h3><p class="muted small">' + L('تصلك هنا أسئلة الطلاب وتعليقاتهم من تبويب «النقاش» تحت كل محاضرة.', 'Student questions and comments from each lecture’s Discussion tab arrive here.') + '</p></div>';
      return head + body;
    }
    function discussClick(a, v) {
      var D = window.PH_DISC; if (!D) return false;
      switch (a) {
        case 'dq-fil': dfil = v; dopen = null; H.haptic(); H.render(); return true;
        case 'dq-open': dopen = v; H.haptic(); H.render(); var ta = document.getElementById('dq-in'); if (ta) ta.focus(); return true;
        case 'dq-close': dopen = null; H.haptic(); H.render(); return true;
        case 'dq-quick': var t2 = document.getElementById('dq-in'); if (t2) { t2.value = (t2.value ? t2.value + ' ' : '') + v; t2.focus(); } H.haptic(); return true;
        case 'dq-send':
          var ti = document.getElementById('dq-in'), x = ti && ti.value.trim();
          if (!x) { H.haptic('err'); H.say('k-gold', 'msg', L('اكتب ردك أولاً.', 'Write your reply first.'), 2500); return true; }
          D.reply(v, x, dj.f.display || user.name); dopen = null; H.haptic('ok');
          H.say('k-green', 'send', '<b>' + L('أُرسل ردك.', 'Reply sent.') + '</b> ' + L('سيصل الطالب إشعار بالرد.', 'The student gets a notification.'), 3500); syncN(); api.nav = nav(); H.render(); return true;
      }
      return false;
    }
    function click(a, v, b) {
      if (discussClick(a, v)) return true;
      if (INS && INS.click(a, v)) return true;
      var f = dj.f;
      switch (a) {
        case 'dj-terms': if (!dj.tick) { err.terms = L('ضع علامة الموافقة للمتابعة', 'Tick the box to continue'); H.haptic('err'); H.render(); return true; } dj.terms = true; err = {}; save(); H.haptic('ok'); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true;
        case 'dj-reterms': dj.terms = false; save(); H.haptic(); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true;
        case 'dj-send': send(); return true;
        case 'dj-edit': dj.editing = true; dj.terms = true; var r = LS ? null : rec(); if (r) { dj.f = JSON.parse(JSON.stringify(r.f)); dj.file = r.file; if (r.sample && r.sample.kind === 'video') dj.sample = { name: r.sample.name, size: r.sample.size, type: r.sample.type }; } err = {}; save(); H.haptic(); H.render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true;
        case 'dj-cancel': dj.editing = false; err = {}; save(); H.haptic(); H.render(); return true;
        case 'dj-mode': f.mode = v; save(); H.haptic(); H.render(); return true;
        case 'dj-price': f.price = v; delete err.price; save(); H.haptic(); H.render(); return true;
        case 'dj-ch': if (f.channel !== v) { f.channel = v; f.handle = ''; delete err.handle; save(); } H.haptic(); H.render(v === 'none' ? null : '#dj-handle'); return true;
        case 'dj-sk': f.sk = v; delete err.sample; save(); H.haptic(); H.render(); return true;
        case 'dj-fdel': dj[v] = null; save(); H.haptic(); H.render(); return true;
        case 'dj-paste': var rr = rec(); codeIn = rr ? rr.code : ''; codeErr = ''; H.haptic(); H.render('#dj-code'); return true;
        case 'dj-activate': activate(); return true;
        case 'pick':
          var id = b.dataset.dd, val = v === '' ? null : v;
          if (id === 'dj-gov') { f.gov = val; delete err.gov; }
          else if (id === 'dj-disc') { f.disc = val; delete err.disc; var u = REF.universities.find(function (x) { return x.id === f.uni; }), g = REF.groupOf[val]; if (u && g && g !== 'any' && u.groups.indexOf(g) < 0) f.uni = null; }
          else if (id === 'dj-uni') { f.uni = val; delete err.uni; }
          else return false;
          S.open = null; save(); H.haptic(); H.render(); return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.dj) {
        var k = t.dataset.dj;
        if (k === 'amount') { var dg = digits(t.value).slice(0, 7); if (dg !== t.value) t.value = dg; }
        dj.f[k] = t.value;
        if (err[k] || (k === 'yt' && err.sample)) { delete err[k]; if (k === 'yt') delete err.sample; var fe = t.closest('.fsec') || t.closest('.field'), pe = fe && fe.querySelector('.err'); if (pe) pe.remove(); }
        save(); if (k === 'bio') { var c = document.getElementById('bio-n'); if (c) c.textContent = bioN(t.value); }
        return true;
      }
      if (t.id === 'dj-code' && LS) { codeIn = t.value.trim(); if (codeErr) { codeErr = ''; H.render('#dj-code'); } var bl = document.querySelector('[data-act=dj-activate]'); if (bl) { var okl = /^[A-Za-z0-9_-]{43}$/.test(codeIn); if (okl) bl.removeAttribute('aria-disabled'); else bl.setAttribute('aria-disabled', 'true'); bl.classList.toggle('gbtn', okl); bl.classList.toggle('btn', !okl); } return true; }
      if (t.id === 'dj-code') { var c2 = normCode(t.value); if (c2 !== t.value) t.value = c2; codeIn = c2; if (codeErr) { codeErr = ''; H.render('#dj-code'); } var bt = document.querySelector('[data-act=dj-activate]'); if (bt) { var okc = CODE_RX.test(codeIn); if (okc) bt.removeAttribute('aria-disabled'); else bt.setAttribute('aria-disabled', 'true'); bt.classList.toggle('gbtn', okc); bt.classList.toggle('btn', !okc); } return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.djfile) { readFile(t); return true; }
      if (t.dataset.djchk === 'terms') { dj.tick = t.checked; delete err.terms; save(); H.haptic(); H.render(); return true; }
      return false;
    }
    function nav() { var on = st() === 'active'; return [['home', 'home', ['لوحتي', 'Dashboard']], ['join', on ? 'key' : 'send', on ? ['الترخيص', 'Licence'] : ['طلبي', 'Request']], ['assistant', 'sparkle', ['المساعد', 'Assistant']], ['studio', 'grid', ['الاستوديو', 'Studio']], ['account', 'user', ['حسابي', 'Account']]]; }

    var api = {
      nav: [], titles: {}, subs: { insights: ['المشاهدة، أين يتوقف الطلاب، من يحتاج متابعة، والأسئلة الأصعب', 'Viewing, where students stop, who needs a nudge, and the hardest questions'], discuss: ['ردّ على أسئلة الطلاب وتعليقاتهم تحت المحاضرات', 'Reply to student questions and comments under lectures'], subs: ['اقبل الطلبات وتحقق من الدفع وأصدر الأكواد', 'Accept requests, check payments, issue codes'], codes: ['أصدر أكواداً وتابع حالتها', 'Issue codes and track them'], channel: ['صورتك وتعريفك وحسابات التواصل وشروطك', 'Your photo, bio, contacts and terms'], stats: ['أداء كورساتك واشتراكاتك', 'How your courses and subscriptions perform'], join: ['الشروط، معلوماتك، ثم الإرسال', 'Terms, your details, then send'], studio: ['أنشئ كورساتك ورتّب دروسها وانشرها للطلاب', 'Create courses, arrange lessons and publish to students'], explore: ['شاهد المنصة كما يراها الطلاب', 'See the platform as students do'] },
      order: { home: 0, join: 1, assistant: 2, studio: 3, subs: 3, codes: 3, channel: 3, stats: 3, discuss: 3, insights: 3, account: 4 },
      pages: { home: home, join: joinPage, studio: studioPage, discuss: function () { return st() === 'active' ? (LS && H.LENG ? H.LENG.discussPage() : discussPage()) : studioPage(); }, insights: function () { return st() === 'active' && LS && H.LENG ? H.LENG.insightsPage() : st() === 'active' && INS ? INS.page() : studioPage(); }, subs: function () { return st() === 'active' && LS && H.LENG ? H.LENG.subsPage() : sp('subs')(); }, codes: sp('codes'), channel: function () { return LUI && LUI.profile && H.SOC ? LUI.profile() : sp('channel')(); }, stats: sp('stats'), scourse: function (id) { return st() === 'active' && LUI ? LUI.editor(id) : st() === 'active' && SX ? SX.editor(id) : studioPage(); } }, noHead: ['home', 'scourse'], newestFirst: true,
      roleLabel: function () { return L('أستاذ', 'Instructor'); },
      menu: menu, click: function (a, v, b) { if (H.LENG && /^le-/.test(a)) return H.LENG.click(a, v, b); return click(a, v, b) || (LUI && st() === 'active' ? LUI.click(a, v, b) : SX && st() === 'active' ? SX.click(a, v, b) : false); }, input: function (t) { return (H.LENG && H.LENG.input(t)) || input(t) || (LUI ? LUI.input(t) : SX ? SX.input(t) : false); }, change: function (t) { return (H.LENG && H.LENG.change(t)) || change(t) || (LUI ? LUI.change(t) : SX ? SX.change(t) : false); }, keydown: function (e) { return SX ? SX.keydown(e) : false; },
      refresh: function () { if (SX) SX.onRoute(); syncN(); api.nav = nav(); var on = st() === 'active'; api.titles = { discuss: ['أسئلة الطلاب', 'Student questions'], insights: ['تحليلات التعلّم', 'Learning insights'], home: ['لوحتي', 'Dashboard'], join: on ? ['الترخيص السنوي', 'Annual licence'] : ['طلب الانضمام', 'Join request'], studio: ['الاستوديو', 'Studio'], subs: ['المشتركون والطلبات', 'Subscribers & requests'], codes: ['أكواد الطلاب', 'Student codes'], channel: LS ? ['ملفي العام', 'My public page'] : ['قناة التواصل', 'Contact channel'], stats: ['التحليلات', 'Analytics'] }; api.subs.join = on ? ['ترخيصك السنوي وتاريخ التجديد', 'Your annual licence and renewal date'] : st() === 'terms' || st() === 'form' ? ['الشروط، معلوماتك، ثم الإرسال', 'Terms, your details, then send'] : ['حالة طلبك وقرار الإدارة', 'Your request status and the team’s decision']; }
    };
    api.refresh();
    /* alert the instructor when new student questions arrived since the last visit */
    setTimeout(function () {
      if (!window.PH_DISC || st() !== 'active') return;
      var ids = PH_DISC.all().filter(function (t) { return t.k === 'q' && !t.replies.length; }).map(function (t) { return t.id; }), seen = H.lget('dqSeen', []), fresh = ids.filter(function (x) { return seen.indexOf(x) < 0; });
      H.lset('dqSeen', ids);
      if (fresh.length) H.say('k-gold', 'help', '<b>' + (fresh.length === 1 ? L('سؤال جديد من طالب', 'A new student question') : L(n(fresh.length) + ' أسئلة جديدة من الطلاب', fresh.length + ' new student questions')) + '</b> ' + L('افتح «أسئلة الطلاب» للرد.', 'Open Student questions to reply.'), 7000, L('الطلاب', 'Students'));
    }, 800);
    return api;
  };
})();
