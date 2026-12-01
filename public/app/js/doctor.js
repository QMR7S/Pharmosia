/* Pharmosia — instructor side, Stage 3.1: join request, review tracker, annual activation code.
   Loaded before student.js; student.js calls window.PH_DOCTOR(helpers) when the signed-in user is an instructor.
   Preview only: review decisions are simulated with clearly marked buttons; documents never leave the device. */
(function () {
  'use strict';
  window.PH_DOCTOR = function (H) {
    var S = H.S, user = H.user, DB = H.DB, REF = H.REF, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, dd = H.dd, opts = H.opts, pill = H.pill;
    var DAY = 864e5, YEAR = 365 * DAY;

    /* ---------- reference lists ---------- */
    var TTL = [['معيد / مدرّس مساعد', 'Teaching assistant'], ['مدرّس', 'Lecturer'], ['أستاذ مساعد', 'Assistant professor'], ['أستاذ', 'Professor'], ['طبيب / اختصاص ممارس', 'Practising specialist'], ['مدرّب معتمد', 'Certified trainer']];
    var EXP = [['أقل من ٣ سنوات', 'Under 3 years'], ['٣–٧ سنوات', '3–7 years'], ['٨–١٥ سنة', '8–15 years'], ['أكثر من ١٥ سنة', '15+ years']];
    var PRICE = [['مجاني', 'Free'], ['أقل من ٢٥ ألف د.ع', 'Under 25k IQD'], ['٢٥–٤٠ ألف د.ع', '25k–40k IQD'], ['أكثر من ٤٠ ألف د.ع', 'Over 40k IQD']];
    var MODES = [['rec', ['مسجّل', 'Recorded'], 'video'], ['live', ['مباشر', 'Live'], 'live'], ['mix', ['مختلط', 'Mixed'], 'layers']];
    var DOCS = [
      ['id', 'user', ['الهوية الشخصية أو المهنية', 'Personal or professional ID'], ['البطاقة الوطنية، هوية النقابة، أو هوية الجامعة', 'National ID, syndicate or university card'], true],
      ['degree', 'cert', ['الشهادة الأكاديمية', 'Academic degree'], ['أعلى شهادة حصلت عليها', 'Your highest degree'], true],
      ['work', 'building', ['إثبات جهة العمل أو التدريس', 'Proof of workplace or teaching'], ['كتاب تكليف، عقد، أو تأييد — مستحسن', 'Assignment letter, contract or endorsement — recommended'], false],
      ['sample', 'video', ['نموذج من شرحك', 'A teaching sample'], ['فيديو قصير (٣–١٠ دقائق) أو ملف PDF', 'A short video (3–10 min) or a PDF'], true]
    ];
    var PLEDGE = [
      ['orig', ['المحتوى من إعدادي أو أملك حق نشره، ولن أنشر محتوى منسوخاً.', 'The content is mine or I hold the right to publish it — no copied material.']],
      ['claims', ['لن أدّعي اعتماداً أو شراكة رسمية مع جامعة أو وزارة دون دليل.', 'I won’t claim accreditation or an official partnership without evidence.']],
      ['price', ['أعلن السعر والمدة وما يشمله الكورس بوضوح قبل أي دفع.', 'I state price, duration and what’s included before any payment.']],
      ['privacy', ['أحافظ على خصوصية بيانات الطلاب ولا أستخدمها خارج المنصة.', 'I keep students’ data private and never use it outside the platform.']],
      ['conduct', ['ألتزم بآداب التعامل وأرد على الطلاب عبر قناتي المعلنة فقط.', 'I follow the code of conduct and reply only on my listed channel.']]
    ];
    var WSTEPS = [['الملف المهني', 'Profile'], ['الوثائق', 'Documents'], ['التواصل', 'Contact'], ['المراجعة', 'Review']];
    var JSTEPS = [
      ['submitted', ['أُرسل الطلب', 'Request sent'], ['استلمنا طلبك ووثائقك', 'We received your request and documents']],
      ['review', ['قيد المراجعة', 'Under review'], ['نتحقق من الوثائق والمحتوى — عادةً ٢–٣ أيام عمل', 'Checking documents and content — usually 2–3 working days']],
      ['approved', ['تمت الموافقة', 'Approved'], ['صدر كود التفعيل السنوي — فعّله لفتح الاستوديو', 'Your annual code is issued — activate it to open the studio']],
      ['active', ['الاستوديو مفعّل', 'Studio active'], ['صالح لمدة ٣٦٥ يوماً من التفعيل', 'Valid for 365 days from activation']]
    ];
    var CODE_RX = /^PHD-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

    /* ---------- state ---------- */
    function fresh() {
      return { status: 'draft', step: 1, id: 'PHJ-' + String(Date.now()).slice(-6), f: { display: user.name || '', title: user.title != null ? String(user.title) : null, disc: user.disc || null, uni: user.uni || null, years: null, bio: '', subjects: [], stages: [], channel: 'telegram', handle: '', own: false, plan: '', mode: 'rec', price: null }, docs: {}, agree: {}, events: [], fix: [], note: '', code: '', at: 0, exp: 0 };
    }
    var dj = H.lget('dj', null) || fresh();
    var err = {}, codeIn = '', codeErr = '';
    function save() { H.lset('dj', dj); }
    function ev(k) { dj.events.push({ k: k, at: Date.now() }); syncN(); }
    function loc(lang) { return lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB'; }
    function date(t, lang) { return new Date(t).toLocaleDateString(loc(lang || S.lang), { year: 'numeric', month: 'long', day: 'numeric' }); }
    function ago(t, lang) {
      var m = Math.max(0, Math.round((Date.now() - t) / 6e4)), ar = lang === 'ar', num = function (x) { return ar && S.nums !== 'en' ? x.toLocaleString('ar-IQ') : String(x); };
      if (m < 1) return ar ? 'الآن' : 'Just now';
      if (m < 60) return ar ? 'قبل ' + num(m) + ' د' : m + ' min ago';
      var h = Math.round(m / 60); if (h < 24) return ar ? 'قبل ' + num(h) + ' س' : h + ' h ago';
      return date(t, lang);
    }

    /* ---------- notifications (built from the request timeline) ---------- */
    var EVN = {
      submitted: ['k-sky', 'send', ['أُرسل طلب الانضمام', 'Join request sent'], ['سنراجع وثائقك خلال ٢–٣ أيام عمل', 'We’ll review it within 2–3 working days']],
      review: ['k-indigo', 'review', ['بدأت مراجعة طلبك', 'Review started'], ['فريق المراجعة يتحقق من وثائقك', 'The team is checking your documents']],
      changes: ['k-gold', 'warn', ['مطلوب تعديل على طلبك', 'Changes requested'], ['افتح الطلب لرؤية ملاحظة المراجِع', 'Open your request to read the reviewer’s note']],
      resubmitted: ['k-sky', 'refresh', ['أُعيد إرسال الطلب', 'Request resubmitted'], ['عاد طلبك إلى المراجعة', 'Your request is back in review']],
      approved: ['k-green', 'checkc', ['تمت الموافقة على طلبك 🎉', 'Your request is approved 🎉'], ['كود التفعيل السنوي جاهز — فعّله لفتح الاستوديو', 'Your annual code is ready — activate it to open the studio']],
      active: ['k-mint', 'key', ['تم تفعيل الاستوديو', 'Studio activated'], ['صالح لمدة ٣٦٥ يوماً', 'Valid for 365 days']],
      withdrawn: ['k-slate', 'x', ['سحبت طلب الانضمام', 'You withdrew your request'], ['يمكنك تعديله وإرساله مجدداً متى شئت', 'You can edit and send it again anytime']]
    };
    var BASE = { k: 'k-gold', icon: 'teacher', t: ['أهلاً بك في فارموسيا', 'Welcome to Pharmosia'], s: ['أرسل طلب الانضمام لفتح الاستوديو', 'Send your join request to unlock the studio'], when: ['عند التسجيل', 'At sign-up'], unread: true, link: '#join' };
    function syncN() {
      DB.notifications = [BASE].concat(dj.events.map(function (e) {
        var m = EVN[e.k] || EVN.submitted;
        return { k: m[0], icon: m[1], t: m[2], s: m[3], when: [ago(e.at, 'ar'), ago(e.at, 'en')], unread: true, link: e.k === 'active' ? '#studio' : '#join' };
      }));
    }
    syncN();

    /* ---------- validation ---------- */
    function digits(s) { return String(s || '').replace(/\D/g, ''); }
    function handleOk() {
      var h = dj.f.handle.trim();
      if (dj.f.channel === 'telegram') return /^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(h);
      return /^7\d{9}$/.test(digits(h).replace(/^(964|0)/, ''));
    }
    function vStep(st) {
      var f = dj.f, e = {};
      if (st === 1) {
        if (f.display.trim().length < 5) e.display = L('اكتب اسمك كما سيظهر للطلاب (٥ أحرف على الأقل)', 'Enter your name as students will see it (5+ characters)');
        if (f.title === null) e.title = L('اختر لقبك العلمي', 'Choose your academic title');
        if (!f.disc) e.disc = L('اختر تخصصك', 'Choose your field');
        if (!f.uni) e.uni = L('اختر جامعتك أو جهة عملك', 'Choose your university or affiliation');
        if (f.years === null) e.years = L('اختر سنوات الخبرة', 'Choose your experience');
        if (!f.subjects.length) e.subjects = L('أضف مادة واحدة على الأقل تدرّسها', 'Add at least one subject you teach');
        if (!f.stages.length) e.stages = L('اختر مرحلة واحدة على الأقل', 'Pick at least one year');
        if (f.bio.trim().length < 80) e.bio = L('اكتب نبذة لا تقل عن ٨٠ حرفاً', 'Write a bio of at least 80 characters');
      } else if (st === 2) {
        DOCS.forEach(function (d) { if (d[4] && !dj.docs[d[0]]) e['doc-' + d[0]] = L('هذه الوثيقة مطلوبة', 'This document is required'); });
      } else if (st === 3) {
        if (!handleOk()) e.handle = dj.f.channel === 'telegram' ? L('اكتب معرّف تيليجرام صحيحاً مثل ‎@dr_name', 'Enter a valid Telegram username like @dr_name') : L('اكتب رقم واتساب عراقياً صحيحاً مثل 770 123 4567', 'Enter a valid Iraqi WhatsApp number like 770 123 4567');
        if (!f.own) e.own = L('أكّد أن الحساب يعود لك', 'Confirm the account is yours');
        if (f.plan.trim().length < 6) e.plan = L('اكتب عنوان أول كورس تخطط له', 'Enter the title of your first planned course');
        if (f.price === null) e.price = L('اختر نطاق السعر المتوقع', 'Choose an expected price range');
      } else if (st === 4) {
        if (PLEDGE.some(function (p) { return !dj.agree[p[0]]; })) e.agree = L('يجب الموافقة على جميع التعهدات لإرسال الطلب', 'Accept every pledge to send your request');
      }
      return e;
    }
    function draftPct() { var ok = 0; for (var i = 1; i <= 4; i++) if (!Object.keys(vStep(i)).length) ok++; return ok * 25; }

    /* ---------- small builders ---------- */
    function errP(k) { return err[k] ? '<p class="err" role="alert">' + ic('warn') + esc(err[k]) + '</p>' : ''; }
    function lab(id, t, opt) { return '<label class="lab" for="' + id + '">' + t + (opt ? ' <span class="optl">' + opt + '</span>' : '') + '</label>'; }
    function uniLabel(id) { if (id === 'pending') return user.uniPending ? user.uniPending.name : L('جامعة قيد الإضافة', 'University pending'); return H.uniName(id); }
    function discOf(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
    function statusPill() {
      var m = { draft: ['k-slate', 'edit', L('مسودة', 'Draft')], submitted: ['k-sky', 'send', L('أُرسل', 'Sent')], review: ['k-indigo', 'clock', L('قيد المراجعة', 'In review')], changes: ['k-gold', 'warn', L('مطلوب تعديل', 'Changes needed')], approved: ['k-green', 'checkc', L('مقبول', 'Approved')], active: ['k-mint', 'key', L('مفعّل', 'Active')] }[dj.status];
      return pill(m[0], m[1], m[2]);
    }
    function daysLeft() { return Math.max(0, Math.ceil((dj.exp - Date.now()) / DAY)); }
    function genCode() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', o = 'PHD'; for (var i = 0; i < 12; i++) { if (i % 4 === 0) o += '-'; o += a[Math.floor(Math.random() * a.length)]; } return o; }
    function normCode(v) { var c = String(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.indexOf('PHD') === 0) c = c.slice(3); c = c.slice(0, 12); var o = 'PHD'; for (var i = 0; i < c.length; i += 4) o += '-' + c.slice(i, i + 4); return c.length ? o : ''; }
    function size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

    /* ---------- wizard ---------- */
    function psteps() {
      var h = '';
      for (var i = 1; i <= 4; i++) h += '<button type="button" class="pstep' + (i < dj.step ? ' done' : i === dj.step ? ' now' : '') + '" data-act="dj-goto" data-v="' + i + '"' + (i < dj.step ? '' : ' disabled') + '><span class="pd">' + (i < dj.step ? ic('check', 's') : '<span class="num">' + n(i) + '</span>') + '</span><span class="pl">' + tx(WSTEPS[i - 1]) + '</span></button>' + (i < 4 ? '<i class="pline' + (i < dj.step ? ' on' : '') + '"></i>' : '');
      return '<nav class="psteps fixed jsteps" aria-label="' + L('خطوات الطلب', 'Request steps') + '">' + h + '</nav>';
    }
    function step1() {
      var f = dj.f, d = discOf(f.disc);
      var title = dd({ id: 'dj-title', icon: 'teacher', k: 'k-gold', label: L('اللقب العلمي', 'Academic title'), value: f.title !== null ? tx(TTL[+f.title]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('dj-title', TTL, f.title); } });
      var disc = dd({ id: 'dj-disc', icon: d ? d.icon : 'cap', k: d ? d.k : '', label: L('التخصص', 'Field'), value: d ? tx(d.name) : '', ph: L('اختر…', 'Choose…'), panel: function () { return '<div class="dd-list">' + REF.disciplines.map(function (x) { var on = f.disc === x.id; return '<button type="button" class="opt" data-act="pick" data-dd="dj-disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon, 's') + '</span><span class="grow"><b>' + tx(x.name) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
      var uni = dd({ id: 'dj-uni', icon: 'building', label: L('الجامعة أو جهة العمل', 'University or affiliation'), value: f.uni ? esc(uniLabel(f.uni)) : '', ph: L('اختر…', 'Choose…'), panel: function () {
        var g = REF.groupOf[f.disc] || 'any';
        return '<div class="dd-list scroll">' + REF.universities.filter(function (u) { return g === 'any' || u.groups.indexOf(g) >= 0; }).map(function (u) { var on = f.uni === u.id; return '<button type="button" class="opt" data-act="pick" data-dd="dj-uni" data-v="' + u.id + '" aria-selected="' + on + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + tx(u.name) + '</b><span>' + tx(u.city) + '</span></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>';
      } });
      var years = dd({ id: 'dj-years', icon: 'briefcase', label: L('سنوات الخبرة في التدريس', 'Teaching experience'), value: f.years !== null ? tx(EXP[+f.years]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('dj-years', EXP, f.years); } });
      var stages = '<div class="chips fixed">' + REF.stages.map(function (s, i) { return '<button type="button" class="chip" data-act="dj-stage" data-v="' + i + '" aria-pressed="' + (f.stages.indexOf(i) >= 0) + '">' + tx(s) + '</button>'; }).join('') + '</div>';
      var subs = '<div class="chips fixed">' + f.subjects.map(function (s, i) { return '<span class="chip subj">' + esc(s) + '<button type="button" class="ibtn xs" data-act="dj-subdel" data-v="' + i + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('x', 's') + '</button></span>'; }).join('') + '</div>';
      var bl = f.bio.trim().length;
      return '<div class="field">' + lab('dj-display', L('الاسم الظاهر للطلاب', 'Name shown to students')) + '<div class="fld">' + ic('user') + '<input id="dj-display" data-dj="display" value="' + esc(f.display) + '" maxlength="60" autocomplete="name" placeholder="' + L('مثال: د. سارة الكاظمي', 'e.g. Dr. Sara Al-Kadhimi') + '"></div>' + errP('display') + '</div>' +
        '<div class="grid g2">' + '<div>' + title + errP('title') + '</div><div>' + years + errP('years') + '</div></div>' +
        disc + errP('disc') + uni + errP('uni') +
        '<div class="field">' + lab('dj-sub', L('المواد التي تدرّسها', 'Subjects you teach'), L('(حتى ٨)', '(up to 8)')) + '<div class="fld">' + ic('book') + '<input id="dj-sub" maxlength="40" placeholder="' + L('اكتب اسم المادة واضغط إضافة', 'Type a subject and press Add') + '" enterkeyhint="done"' + (f.subjects.length >= 8 ? ' disabled' : '') + '><button type="button" class="btn sm" data-act="dj-subadd">' + ic('plus', 's') + L('إضافة', 'Add') + '</button></div>' + subs + errP('subjects') + '</div>' +
        '<div class="field"><span class="lab">' + L('المراحل التي تدرّسها', 'Years you teach') + '</span>' + stages + errP('stages') + '</div>' +
        '<div class="field">' + lab('dj-bio', L('نبذة مهنية', 'Professional bio')) + '<div class="fld">' + ic('text') + '<textarea id="dj-bio" data-dj="bio" maxlength="600" placeholder="' + L('خبرتك، أسلوبك في الشرح، وما يميّز كورساتك…', 'Your experience, teaching style and what makes your courses different…') + '">' + esc(f.bio) + '</textarea></div><p class="xs muted row between"><span>' + L('٨٠ حرفاً على الأقل', 'At least 80 characters') + '</span><bdi dir="ltr" class="num"><span id="bio-n">' + n(bl) + '</span> / ' + n(600) + '</bdi></p>' + errP('bio') + '</div>';
    }
    function docSlot(d, mark) {
      var f = dj.docs[d[0]], need = dj.fix.indexOf(d[0]) >= 0;
      var head = '<span class="ic ' + (f && !need ? 'k-green' : need ? 'k-gold' : 'k-slate') + '">' + ic(f && !need ? 'checkc' : d[1]) + '</span><span class="t"><b>' + tx(d[2]) + (d[4] ? '' : ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>') + '</b><span>' + (f ? '<bdi>' + esc(f.name) + '</bdi> — <bdi dir="ltr" class="num">' + size(f.size) + '</bdi>' : tx(d[3])) + '</span></span>';
      var thumb = f && f.thumb ? '<img class="dthumb" src="' + esc(f.thumb) + '" alt="">' : f ? '<span class="dthumb ph">' + ic(/pdf/.test(f.type) ? 'file' : /video/.test(f.type) ? 'video' : 'file', 'l') + '</span>' : '';
      return '<div class="docslot glass' + (need ? ' need' : '') + (mark ? ' mark' : '') + '" data-key="ds-' + d[0] + '"><div class="li">' + head + '</div>' +
        (f ? '<div class="row">' + thumb + '<span class="grow"></span>' : '<div class="row">') +
        '<label class="btn sm">' + ic('upload', 's') + (f ? L('استبدال', 'Replace') : L('رفع ملف', 'Upload')) + '<input type="file" class="sr" accept="image/*,application/pdf' + (d[0] === 'sample' ? ',video/*' : '') + '" data-djdoc="' + d[0] + '"></label>' +
        (f && !need ? '<button type="button" class="btn sm" data-act="dj-docdel" data-v="' + d[0] + '">' + ic('trash', 's') + L('حذف', 'Remove') + '</button>' : '') + '</div>' + errP('doc-' + d[0]) + '</div>';
    }
    function step2() {
      return '<div class="alert k-sky"><span class="ic">' + ic('shield') + '</span><div class="small"><b>' + L('وثائقك للتحقق فقط', 'Your documents are for verification only') + '</b><br>' + L('لا تظهر للطلاب أبداً، ويطّلع عليها فريق المراجعة فقط ثم تُحذف بعد القرار بـ ٩٠ يوماً.', 'Students never see them. Only the review team does, and they’re deleted 90 days after the decision.') + '</div></div>' +
        '<div class="stack">' + DOCS.map(function (d) { return docSlot(d); }).join('') + '</div>' +
        '<p class="xs muted">' + L('الصيغ المقبولة: JPG أو PNG أو PDF حتى ١٠ ميغابايت، والفيديو حتى ١٠٠ ميغابايت. تأكد أن الاسم في الوثائق يطابق اسمك.', 'Accepted: JPG, PNG or PDF up to 10 MB; video up to 100 MB. Make sure the name on your documents matches yours.') + '</p>';
    }
    function step3() {
      var f = dj.f, tg = f.channel === 'telegram';
      var priceDd = dd({ id: 'dj-price', icon: 'card', label: L('نطاق سعر الكورس المتوقع', 'Expected course price'), value: f.price !== null ? tx(PRICE[+f.price]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('dj-price', PRICE, f.price); } });
      return '<div class="field"><span class="lab">' + L('قناة التواصل مع الطلاب', 'Your channel with students') + '</span>' + H.seg('dj-ch', f.channel, [['telegram', ic('tg', 's') + L('تيليجرام', 'Telegram')], ['whatsapp', ic('wa', 's') + L('واتساب', 'WhatsApp')]]) +
        '<p class="xs muted">' + L('يتواصل الطلاب معك خارج المنصة عبر هذه القناة لطلب الاشتراك واستلام الكود. يمكنك تغييرها لاحقاً من الاستوديو.', 'Students reach you on this channel to subscribe and receive codes. You can change it later in the studio.') + '</p></div>' +
        '<div class="field">' + lab('dj-handle', tg ? L('معرّف تيليجرام', 'Telegram username') : L('رقم واتساب', 'WhatsApp number')) + '<div class="fld">' + (tg ? '<span class="pre">@</span>' : '<span class="pre">+964</span>') + '<input id="dj-handle" data-dj="handle" class="ltr" dir="ltr" value="' + esc(f.handle) + '" ' + (tg ? 'placeholder="dr_name" autocapitalize="none" spellcheck="false"' : 'placeholder="770 123 4567" inputmode="tel"') + ' maxlength="32"></div>' + errP('handle') + '</div>' +
        '<label class="chk"><input type="checkbox" data-djchk="own"' + (f.own ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('أؤكد أن هذا الحساب يعود لي شخصياً، وسنرسل رسالة تحقق إليه أثناء المراجعة.', 'I confirm this account is mine; we’ll send a verification message to it during review.') + '</span></label>' + errP('own') +
        '<div class="field">' + lab('dj-plan', L('عنوان أول كورس تخطط له', 'Your first planned course')) + '<div class="fld">' + ic('layers') + '<input id="dj-plan" data-dj="plan" value="' + esc(f.plan) + '" maxlength="80" placeholder="' + L('مثال: علم الأدوية ١ — الشامل للمرحلة الثالثة', 'e.g. Pharmacology I — complete for year 3') + '"></div>' + errP('plan') + '</div>' +
        '<div class="field"><span class="lab">' + L('طريقة التدريس', 'Teaching format') + '</span><div class="chips fixed">' + MODES.map(function (m) { return '<button type="button" class="chip" data-act="dj-mode" data-v="' + m[0] + '" aria-pressed="' + (f.mode === m[0]) + '">' + ic(m[2], 's') + tx(m[1]) + '</button>'; }).join('') + '</div></div>' +
        priceDd + errP('price');
    }
    function summary() {
      var f = dj.f, d = discOf(f.disc);
      return '<dl class="kv">' +
        '<dt>' + L('الاسم', 'Name') + '</dt><dd>' + esc(f.display) + '</dd>' +
        '<dt>' + L('اللقب', 'Title') + '</dt><dd>' + (f.title !== null ? tx(TTL[+f.title]) : '—') + '</dd>' +
        '<dt>' + L('التخصص', 'Field') + '</dt><dd>' + (d ? tx(d.name) : '—') + '</dd>' +
        '<dt>' + L('الجهة', 'Affiliation') + '</dt><dd>' + esc(uniLabel(f.uni)) + '</dd>' +
        '<dt>' + L('الخبرة', 'Experience') + '</dt><dd>' + (f.years !== null ? tx(EXP[+f.years]) : '—') + '</dd>' +
        '<dt>' + L('المواد', 'Subjects') + '</dt><dd>' + esc(f.subjects.join('، ')) + '</dd>' +
        '<dt>' + L('المراحل', 'Years') + '</dt><dd>' + f.stages.map(function (i) { return tx(REF.stages[i]); }).join('، ') + '</dd>' +
        '<dt>' + L('الوثائق', 'Documents') + '</dt><dd>' + n(Object.keys(dj.docs).length) + ' / ' + n(DOCS.length) + '</dd>' +
        '<dt>' + L('التواصل', 'Contact') + '</dt><dd><span class="ltr">' + esc(f.channel === 'telegram' ? '@' + f.handle.replace(/^@/, '') : '+964 ' + digits(f.handle).replace(/^(964|0)/, '')) + '</span></dd>' +
        '<dt>' + L('أول كورس', 'First course') + '</dt><dd>' + esc(f.plan) + '</dd></dl>';
    }
    function step4() {
      return '<div class="card glass stack sumbox">' + '<div class="row between"><b>' + L('ملخص طلبك', 'Your request') + '</b><button type="button" class="linkbtn xs" data-act="dj-goto" data-v="1">' + ic('edit', 's') + L('تعديل', 'Edit') + '</button></div>' + summary() + '</div>' +
        '<div class="agree stack"><b>' + L('تعهد الأستاذ', 'Instructor pledge') + '</b>' + PLEDGE.map(function (p) { return '<label class="chk"><input type="checkbox" data-djagree="' + p[0] + '"' + (dj.agree[p[0]] ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t">' + tx(p[1]) + ' <span class="req">*</span></span></label>'; }).join('') + '</div>' + errP('agree') +
        '<details class="havecode"><summary>' + ic('review', 's') + L('اقرأ اتفاقية الأستاذ كاملة', 'Read the full instructor agreement') + '</summary><div class="prose small stack agree-doc">' +
        '<p><b>' + L('١. الترخيص السنوي', '1. Annual licence') + '</b> — ' + L('يُفعَّل الاستوديو بكود سنوي صالح لمدة ٣٦٥ يوماً من تاريخ التفعيل، ويُجدَّد بطلب تجديد قبل انتهائه بـ ٣٠ يوماً. انتهاء الترخيص يوقف نشر الكورسات الجديدة وإصدار الأكواد، ولا يمس اشتراكات الطلاب الفعّالة حتى نهاية مدتها.', 'The studio is unlocked by an annual code valid for 365 days from activation, renewable from 30 days before expiry. When it lapses you can’t publish or issue codes, but students’ active subscriptions continue until they end.') + '</p>' +
        '<p><b>' + L('٢. التواصل والدفع', '2. Contact and payment') + '</b> — ' + L('يتم التواصل والدفع بينك وبين الطالب خارج المنصة عبر قناتك المعلنة فقط. المنصة لا تستلم أموالاً ولا تضمن معاملات خارجها، وتطلب منك إصدار كود الطالب بعد التحقق من الدفع مباشرة.', 'Contact and payment happen between you and the student outside the platform, on your listed channel only. The platform doesn’t receive money or guarantee outside deals, and asks you to issue the student’s code right after confirming payment.') + '</p>' +
        '<p><b>' + L('٣. المحتوى', '3. Content') + '</b> — ' + L('أنت مسؤول عن دقة المحتوى وحقوقه. يُمنع نشر أسئلة امتحانات مسرّبة أو محتوى منسوخ أو ادعاءات غير موثّقة. يحق للمنصة إيقاف المحتوى المخالف بعد إشعارك.', 'You’re responsible for accuracy and rights. Leaked exam questions, copied material and unverified claims are not allowed. The platform may suspend violating content after notifying you.') + '</p>' +
        '<p><b>' + L('٤. البيانات', '4. Data') + '</b> — ' + L('ترى من بيانات الطالب ما يلزم للاشتراك فقط (الاسم والمرحلة والجامعة). لا يُسمح بتصديرها أو استخدامها لأغراض أخرى.', 'You see only what a subscription needs (name, year, university). Exporting it or using it for anything else is not allowed.') + '</p>' +
        '<p><b>' + L('٥. التوثيق', '5. Verification') + '</b> — ' + L('شارة «موثّق» تعني أن هويتك ووثائقك راجعها فريق المنصة، ولا تعني اعتماداً رسمياً من جهة حكومية أو جامعة.', 'The “verified” badge means the team reviewed your identity and documents; it doesn’t mean official accreditation by a ministry or university.') + '</p></div></details>';
    }
    function wizard() {
      var body = dj.step === 1 ? step1() : dj.step === 2 ? step2() : dj.step === 3 ? step3() : step4();
      var desc = [L('هذه المعلومات تكوّن ملفك العام الذي يراه الطلاب بعد التفعيل.', 'This becomes the public profile students see after activation.'), L('نتحقق من هويتك ومؤهلك لحماية الطلاب وحمايتك.', 'We verify your identity and credentials to protect students and you.'), L('اختر كيف يصل إليك الطلاب وماذا تخطط أن تقدّم.', 'Choose how students reach you and what you plan to offer.'), L('راجع طلبك ووافق على التعهدات ثم أرسله.', 'Review your request, accept the pledges and send it.')][dj.step - 1];
      return '<section class="card glass lg stack join slide-in" data-key="jw-' + dj.step + '">' + psteps() +
        '<div><h2>' + tx(WSTEPS[dj.step - 1]) + '</h2><p class="muted small">' + desc + '</p></div>' + body +
        '<div class="row fixed jnav">' + (dj.step > 1 ? '<button type="button" class="btn" data-act="dj-back">' + ic('back', 'dir s') + L('السابق', 'Back') + '</button>' : '') + '<span class="grow"></span>' +
        (dj.step < 4 ? '<button type="button" class="gbtn" data-act="dj-next">' + L('التالي', 'Next') + ic('arrow', 'dir s') + '</button>' : '<button type="button" class="gbtn" data-act="dj-submit">' + ic('send', 's') + L('إرسال الطلب', 'Send request') + '</button>') + '</div>' +
        '<p class="xs muted center">' + ic('checkc', 's') + ' ' + L('تُحفظ مسودتك تلقائياً على هذا الجهاز.', 'Your draft saves automatically on this device.') + '</p></section>';
    }

    /* ---------- tracker ---------- */
    function sIdx() { return { submitted: 0, review: 1, changes: 1, approved: 2, active: 3 }[dj.status]; }
    function rsteps() {
      var k = sIdx();
      return '<div class="rsteps">' + JSTEPS.map(function (s, i) {
        var done = i < k || dj.status === 'active', now = i === k && dj.status !== 'active';
        var t = dj.status === 'changes' && i === 1 ? L('مطلوب تعديل', 'Changes requested') : tx(s[1]);
        return '<div class="rstep' + (done ? ' done' : now ? ' now' : '') + (dj.status === 'changes' && i === 1 ? ' warn' : '') + '"><span class="rd">' + (done ? ic('check', 's') : '<span class="num">' + n(i + 1) + '</span>') + '</span><span><b class="small d-block">' + t + '</b>' + (now ? '<span class="xs muted">' + (dj.status === 'changes' ? L('عدّل ما طُلب وأعد الإرسال', 'Fix what was asked and resubmit') : tx(s[2])) + '</span>' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    function orbState() { return { submitted: 'thinking', review: 'thinking', changes: 'alert', approved: 'happy', active: 'happy' }[dj.status] || 'idle'; }
    function codeBlock() {
      var ok = CODE_RX.test(codeIn);
      return '<div class="ticket stack" data-key="tk"><div class="row between"><span class="xs muted">' + L('كود التفعيل السنوي', 'Annual activation code') + '</span><span class="xs muted">' + L('أُرسل إلى بريدك وإشعاراتك', 'Sent to your email and notifications') + '</span></div><div class="code big">' + esc(dj.code) + '</div><div class="cut"></div>' +
        '<span class="xs muted">' + L('صالح للتفعيل خلال ١٤ يوماً · لحسابك فقط · لا تشاركه مع أحد', 'Activate within 14 days · for your account only · never share it') + '</span></div>' +
        '<div class="field">' + lab('dj-code', L('أدخل الكود لتفعيل الاستوديو', 'Enter the code to unlock the studio')) + '<div class="fld codein">' + ic('key') + '<input id="dj-code" class="ltr code" dir="ltr" value="' + esc(codeIn) + '" placeholder="PHD-XXXX-XXXX-XXXX" maxlength="18" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false"><button type="button" class="btn sm" data-act="dj-paste">' + ic('copy', 's') + L('من الإشعار', 'From notice') + '</button></div>' + (codeErr ? '<p class="err" role="alert">' + ic('warn') + esc(codeErr) + '</p>' : '') + '</div>' +
        '<button type="button" class="' + (ok ? 'gbtn' : 'btn') + ' full" data-act="dj-activate"' + (ok ? '' : ' aria-disabled="true"') + '>' + ic('unlock', 's') + L('فعّل الاستوديو لمدة سنة', 'Unlock the studio for one year') + '</button>';
    }
    function licence(compact) {
      var left = daysLeft(), p = Math.round(left / 365 * 100), soon = left <= 30;
      return '<div class="ticket lic stack" data-key="lic"><div class="row between"><span><span class="xs muted d-block">' + L('ترخيص الاستوديو السنوي', 'Annual studio licence') + '</span><b class="d-block">' + esc(dj.f.display) + '</b></span>' + H.ring(p, 64) + '</div>' +
        '<div class="row between wrap"><span class="xs muted">' + L('فُعّل', 'Activated') + ' <b>' + date(dj.at) + '</b></span><span class="xs muted">' + L('ينتهي', 'Expires') + ' <b>' + date(dj.exp) + '</b></span></div>' +
        '<div class="cut"></div><div class="row between wrap"><span class="code">' + esc(dj.code) + '</span><span class="pill ' + (soon ? 'k-rose' : 'k-green') + ' plain"><span class="num">' + n(left) + '</span> ' + L('يوماً متبقياً', 'days left') + '</span></div></div>' +
        (compact ? '' : '<p class="xs muted">' + (soon ? L('اقترب موعد التجديد — أرسل طلب التجديد الآن حتى لا يتوقف نشر الكورسات.', 'Renewal is due — send it now so publishing doesn’t pause.') : L('يُفتح طلب التجديد قبل الانتهاء بـ ٣٠ يوماً وسنذكّرك بإشعار.', 'Renewal opens 30 days before expiry; we’ll remind you.')) + '</p>');
    }
    function timeline() {
      var lab2 = { submitted: EVN.submitted[2], review: EVN.review[2], changes: EVN.changes[2], resubmitted: EVN.resubmitted[2], approved: EVN.approved[2], active: EVN.active[2], withdrawn: EVN.withdrawn[2] };
      return '<section class="card glass stack" data-key="jtl"><h2>' + ic('clock') + L('سجل الطلب', 'Request history') + '</h2><div class="list">' + dj.events.slice().reverse().map(function (e) { var m = EVN[e.k]; return '<div class="li"><span class="ic ' + m[0] + '">' + ic(m[1]) + '</span><span class="t"><b>' + tx(lab2[e.k]) + '</b><span>' + ago(e.at, S.lang) + '</span></span></div>'; }).join('') + '</div></section>';
    }
    function tracker() {
      var act = '', st = dj.status;
      if (st === 'submitted') act = '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><div class="small">' + L('سيصلك إشعار مع كل خطوة. لا تحتاج لفعل أي شيء الآن.', 'You’ll be notified at every step. Nothing to do right now.') + '</div></div>' +
        '<button type="button" class="btn sm sim" data-act="dj-sim" data-v="review">' + ic('sparkle', 's') + L('معاينة: بدء المراجعة', 'Preview: start review') + '</button>';
      else if (st === 'review') act = '<p class="small muted">' + L('نتحقق الآن من هويتك ووثائقك ونموذج الشرح، وقد نرسل رسالة تحقق إلى قناتك.', 'We’re checking your identity, documents and sample, and may message your channel to verify it.') + '</p>' +
        '<div class="row wrap"><button type="button" class="btn sm sim" data-act="dj-sim" data-v="changes">' + ic('sparkle', 's') + L('معاينة: طلب تعديل', 'Preview: request changes') + '</button><button type="button" class="btn sm sim" data-act="dj-sim" data-v="approved">' + ic('sparkle', 's') + L('معاينة: الموافقة', 'Preview: approve') + '</button></div>';
      else if (st === 'changes') {
        var left = dj.fix.filter(function (k) { return dj.docs[k] && dj.docs[k].fixed; }).length;
        act = '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + L('ملاحظة المراجِع', 'Reviewer’s note') + '</b><br>' + tx(dj.note) + '</div></div>' +
          '<div class="stack">' + DOCS.filter(function (d) { return dj.fix.indexOf(d[0]) >= 0; }).map(function (d) { return docSlot(d, true); }).join('') + '</div>' +
          '<button type="button" class="' + (left === dj.fix.length ? 'gbtn' : 'btn') + ' full" data-act="dj-resubmit"' + (left === dj.fix.length ? '' : ' aria-disabled="true"') + '>' + ic('refresh', 's') + L('إعادة إرسال الطلب', 'Resubmit request') + '</button>';
      } else if (st === 'approved') act = codeBlock();
      else if (st === 'active') act = licence() + '<a class="gbtn full" href="#studio">' + ic('grid', 's') + L('افتح الاستوديو', 'Open the studio') + '</a>';
      var head = '<div class="row jt-head">' + H.orb(orbState(), 'jt-orb', 'jt-orb') + '<span class="grow"><b class="d-block">' + (st === 'active' ? L('أنت أستاذ موثّق في فارموسيا', 'You’re a verified Pharmosia instructor') : st === 'approved' ? L('مبروك! تمت الموافقة على طلبك', 'Congratulations — you’re approved!') : st === 'changes' ? L('طلبك يحتاج تعديلاً بسيطاً', 'Your request needs a small fix') : L('طلبك قيد المتابعة', 'Your request is in progress')) + '</b><span class="xs muted">' + L('رقم الطلب', 'Request') + ' <bdi dir="ltr" class="num">' + esc(dj.id) + '</bdi> · ' + L('أُرسل', 'Sent') + ' ' + date(dj.sent || Date.now()) + '</span></span>' + statusPill() + '</div>';
      return '<section class="card glass lg stack jtrack" data-key="jt">' + head + rsteps() + act +
        (st === 'submitted' || st === 'review' || st === 'changes' ? '<button type="button" class="linkbtn xs" data-act="dj-withdraw">' + L('سحب الطلب وتعديله', 'Withdraw and edit') + '</button>' : '') + '</section>' +
        dd({ id: 'dj-sum', icon: 'review', label: L('ما أرسلته', 'What you sent'), value: esc(dj.f.display), panel: function () { return '<div class="dd-panel-pad">' + summary() + '</div>'; } }) +
        timeline();
    }
    function joinPage() { return dj.status === 'draft' ? wizard() : tracker(); }

    /* ---------- home (instructor dashboard) ---------- */
    var JOURNEY = [['إنشاء الحساب', 'Create account'], ['طلب الانضمام والوثائق', 'Join request & documents'], ['مراجعة الإدارة', 'Review'], ['كود التفعيل السنوي', 'Annual activation code'], ['فتح الاستوديو', 'Open the studio']];
    function jIdx() { return { draft: 1, submitted: 2, review: 2, changes: 1, approved: 3, active: 5 }[dj.status]; }
    function cta() {
      var st = dj.status;
      if (st === 'draft') { var p = draftPct(); return '<div class="stack"><div class="row between"><b class="small">' + L('اكتمال المسودة', 'Draft complete') + '</b><span class="num small">' + n(p) + '%</span></div><span class="bar"><i class="' + H.w5(p) + '"></i></span><a class="gbtn full" href="#join">' + ic('send', 's') + (p ? L('أكمل طلب الانضمام', 'Continue your join request') : L('ابدأ طلب الانضمام', 'Start your join request')) + '</a></div>'; }
      if (st === 'changes') return '<a class="gbtn full" href="#join">' + ic('warn', 's') + L('عدّل الطلب الآن', 'Fix your request now') + '</a>';
      if (st === 'approved') return '<a class="gbtn full" href="#join">' + ic('key', 's') + L('فعّل كود الاستوديو', 'Activate your studio code') + '</a>';
      if (st === 'active') return licence(true) + '<a class="gbtn full" href="#studio">' + ic('grid', 's') + L('افتح الاستوديو', 'Open the studio') + '</a>';
      return '<a class="btn full" href="#join">' + ic('eye', 's') + L('تابع حالة الطلب', 'Track your request') + '</a>';
    }
    var TOOLS = [['layers', 'k-mint', ['الكورسات والدروس', 'Courses & lessons'], ['ارفع وحدات ودروس وملفات', 'Upload units, lessons and files']], ['users', 'k-sky', ['المشتركون', 'Subscribers'], ['طلبات وتفعيلات ومدد', 'Requests, activations, durations']], ['key', 'k-gold', ['أكواد الطلاب', 'Student codes'], ['أصدر كوداً لكل طالب', 'Issue a code per student']], ['tg', 'k-indigo', ['قناة التواصل', 'Contact channel'], ['تيليجرام أو واتساب', 'Telegram or WhatsApp']], ['chart', 'k-violet', ['التحليلات', 'Analytics'], ['مشاهدات وتقدّم وتقييمات', 'Views, progress, ratings']], ['megaphone', 'k-rose', ['الإعلانات', 'Announcements'], ['جلسات مباشرة وتنبيهات', 'Live sessions and alerts']]];
    function toolsGrid() {
      var on = dj.status === 'active';
      return '<section class="tiles fixed dtools' + (on ? '' : ' locked') + '" data-key="dtools">' + TOOLS.map(function (t) { return '<a class="tile glass ' + t[1] + '" href="#studio"><span class="tile-ic">' + ic(t[0], 'l') + '</span><b>' + tx(t[2]) + '</b><span class="xs muted">' + tx(t[3]) + '</span>' + (on ? '' : '<span class="lockb">' + ic('lock', 's') + '</span>') + '</a>'; }).join('') + '</section>';
    }
    function publicCard() {
      var f = dj.f, d = discOf(f.disc), ini = (f.display || user.name || '؟').replace(/^(د\.|م\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('');
      return '<div class="card glass stack pubcard" data-key="pub"><div class="row"><span class="av g2 lg" aria-hidden="true">' + esc(ini) + '</span><span class="grow"><b class="d-block">' + esc(f.display || user.name) + (dj.status === 'active' ? ' <span class="verified">' + ic('checkc', 's') + '</span>' : '') + '</b><span class="xs muted d-block">' + (f.title !== null ? tx(TTL[+f.title]) + ' · ' : '') + (d ? tx(d.name) : '') + '</span><span class="xs muted d-block">' + esc(uniLabel(f.uni)) + '</span></span></div>' +
        (f.bio ? '<p class="small muted clamp3">' + esc(f.bio) + '</p>' : '<p class="small muted">' + L('ستظهر نبذتك هنا.', 'Your bio will appear here.') + '</p>') +
        (f.subjects.length ? '<div class="chips-l">' + f.subjects.slice(0, 4).map(function (s) { return '<span>' + ic('book', 's') + esc(s) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="row between wrap">' + pill(f.channel === 'telegram' ? 'k-sky' : 'k-green', f.channel === 'telegram' ? 'tg' : 'wa', f.channel === 'telegram' ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '<span class="xs muted">' + (dj.status === 'active' ? L('منشور للطلاب', 'Live for students') : L('يُنشر بعد التفعيل', 'Published after activation')) + '</span></div></div>';
    }
    function home() {
      var un = DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length, t = dj.f.title !== null ? tx(TTL[+dj.f.title]) : '', d = discOf(dj.f.disc || user.disc), k = jIdx();
      var hero = '<section class="hello glass fixed dhello" data-key="hero"><div class="grow"><span class="eyebrow">' + H.greeting() + '</span><h1>' + L('أهلاً، ', 'Hi, ') + esc(dj.f.display || user.name) + '</h1>' +
        '<div class="chips-l">' + (t ? '<span>' + ic('teacher', 's') + t + '</span>' : '') + (d ? '<span>' + ic(d.icon, 's') + tx(d.name) + '</span>' : '') + '<span>' + ic('building', 's') + esc(uniLabel(dj.f.uni || user.uni)) + '</span></div></div>' +
        '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + un + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>';
      var journey = '<section class="card glass stack" data-key="journey"><div class="row between"><h2>' + ic('trend') + L('رحلة الانضمام', 'Your path to teaching') + '</h2>' + statusPill() + '</div><div class="grid g2 jgrid"><div class="steps">' +
        JOURNEY.map(function (s, i) { var cls = i < k ? 'done' : i === k ? 'now' : ''; return '<div class="step ' + cls + '"><div class="sn">' + (i < k ? ic('check') : '<span class="num">' + n(i + 1) + '</span>') + '</div><div class="sc"><b>' + tx(s) + '</b>' + (i === k ? '<span>' + jNow() + '</span>' : '') + '</div></div>'; }).join('') +
        '</div><div class="stack">' + cta() + '</div></div></section>';
      var tips = dj.status === 'active' ? '' : '<section class="card glass stack" data-key="tips"><h2>' + ic('sparkle') + L('لقبول أسرع', 'For a faster approval') + '</h2><ul class="mini-steps">' +
        '<li><b>' + L('صور واضحة', 'Clear scans') + '</b>' + L('كل الزوايا ظاهرة ولا انعكاس', 'All corners visible, no glare') + '</li>' +
        '<li><b>' + L('اسم مطابق', 'Matching name') + '</b>' + L('الاسم في الوثائق نفسه في ملفك', 'Same name on documents and profile') + '</li>' +
        '<li><b>' + L('نموذج قصير', 'A short sample') + '</b>' + L('٣–١٠ دقائق من شرح حقيقي', '3–10 minutes of real teaching') + '</li></ul></section>';
      return hero + journey + '<section class="stack" data-key="tools-s"><div class="sec-h"><h2>' + L('أدوات الاستوديو', 'Studio tools') + '</h2>' + (dj.status === 'active' ? '' : '<span class="pill k-slate plain">' + ic('lock', 's') + L('تُفتح بعد التفعيل', 'Unlock after activation') + '</span>') + '</div>' + toolsGrid() + '</section>' +
        '<section class="grid g2" data-key="pubrow"><div class="stack"><div class="sec-h"><h2>' + L('ملفك كما يراه الطلاب', 'Your profile as students see it') + '</h2><a class="small" href="#join">' + L('تعديل', 'Edit') + '</a></div>' + publicCard() + '</div><div class="stack">' + tips + '</div></section>';
    }
    function jNow() {
      return { draft: L('أكمل ملفك ووثائقك ثم أرسل الطلب', 'Complete your profile and documents, then send'), changes: L('المراجِع طلب تعديلاً بسيطاً', 'The reviewer asked for a small fix'), submitted: L('استلمنا طلبك', 'We received your request'), review: L('عادةً خلال ٢–٣ أيام عمل', 'Usually 2–3 working days'), approved: L('الكود جاهز — فعّله الآن', 'Your code is ready — activate it'), active: '' }[dj.status];
    }

    /* ---------- studio (unlocked in 3.2) ---------- */
    function studioPage() {
      if (dj.status !== 'active') return '<div class="empty glass card lockpage" data-key="slock"><span class="ti">' + ic('lock', 'xl') + '</span><h3>' + L('الاستوديو مقفل', 'The studio is locked') + '</h3><p class="muted small">' + L('يُفتح الاستوديو بكود التفعيل السنوي بعد الموافقة على طلب انضمامك.', 'The studio unlocks with your annual code once your join request is approved.') + '</p>' + statusPill() + '<a class="gbtn" href="#join">' + (dj.status === 'draft' ? L('ابدأ طلب الانضمام', 'Start your join request') : L('تابع طلبك', 'Track your request')) + '</a></div>';
      return licence() + '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><div class="small">' + L('أدوات الاستوديو الكاملة (الكورسات، المشتركون، أكواد الطلاب، التحليلات) تأتي في المرحلة ٣.٢ من البناء.', 'Full studio tools (courses, subscribers, student codes, analytics) arrive in build stage 3.2.') + '</div></div>' + toolsGrid();
    }

    /* ---------- menu ---------- */
    function menu() {
      var navItem = H.navItem, grp = H.grp, sl = dj.status === 'active' ? 0 : 1;
      return '<div class="side-top"><a class="brand" href="#home"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
        '<button type="button" class="ibtn sm hide-m" data-act="mini" aria-label="' + L('طي القائمة', 'Collapse menu') + '">' + ic('sidebar') + '</button><button type="button" class="ibtn sm show-m" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '">' + ic('x') + '</button></div>' +
        '<a class="me glass" href="#account">' + H.avatarImg('s40') + '<span class="me-t"><b>' + esc(dj.f.display || user.name) + '</b><span>' + (dj.f.title !== null ? tx(TTL[+dj.f.title]) : L('أستاذ', 'Instructor')) + ' · ' + esc(uniLabel(dj.f.uni || user.uni)) + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
        grp('teach', L('التدريس', 'Teaching'), navItem('home', 'home', ['لوحتي', 'Dashboard']) + navItem('join', dj.status === 'active' ? 'key' : 'send', dj.status === 'active' ? ['الترخيص السنوي', 'Annual licence'] : ['طلب الانضمام', 'Join request'], dj.status === 'changes' || dj.status === 'approved' ? 1 : 0, 'k-gold') + navItem('studio', sl ? 'lock' : 'grid', ['الاستوديو', 'Studio'], 0, 'k-mint')) +
        grp('plat', L('المنصة', 'Platform'), navItem('explore', 'compass', ['تصفّح المنصة', 'Browse the platform']) + navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet')) +
        grp('acct', L('الحساب', 'Account'), navItem('notifications', 'bell', ['الإشعارات', 'Notifications'], DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length) + navItem('account', 'user', ['حسابي', 'My account']) + navItem('settings', 'settings', ['الإعدادات', 'Settings'])) +
        grp('help', L('الدعم', 'Support'), navItem('terms', 'review', ['الشروط والتعليمات', 'Terms & instructions']) + navItem('help', 'help', ['المساعدة والأسئلة', 'Help & FAQ'])) +
        '<div class="side-prefs fixed">' + H.prefSw('lang', S.lang, [['ar', 'ع', 'ar'], ['en', 'EN', 'en']], S.langAuto) + H.prefSw('theme', S.theme, [['light', ic('sun')], ['dark', ic('moon')]], S.themeAuto) + '</div>' +
        '<button type="button" class="nav danger" data-act="logout"><span class="nav-ic">' + ic('logout') + '</span><span class="lbl">' + L('تسجيل الخروج', 'Sign out') + '</span></button>';
    }

    /* ---------- actions ---------- */
    function next() {
      err = vStep(dj.step);
      if (Object.keys(err).length) { H.haptic('err'); H.render(); var e1 = document.querySelector('.join .err'); if (e1) e1.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      H.haptic('ok'); dj.step++; save(); H.render(); top();
    }
    function top() { var j = document.querySelector('.join'); if (j && j.getBoundingClientRect().top < 0) j.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    function submit() {
      for (var i = 1; i <= 4; i++) { err = vStep(i); if (Object.keys(err).length) { dj.step = i; save(); H.haptic('err'); H.render(); top(); return; } }
      dj.status = 'submitted'; dj.sent = Date.now(); dj.fix = []; ev(dj.events.length ? 'resubmitted' : 'submitted'); save(); H.haptic('ok');
      H.say('k-green', 'send', L('أُرسل طلبك! سيصلك إشعار بكل خطوة.', 'Request sent! You’ll be notified at every step.'));
      H.render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function sim(v) {
      if (v === 'review') { dj.status = 'review'; ev('review'); }
      else if (v === 'changes') { dj.status = 'changes'; dj.fix = ['degree']; if (dj.docs.degree) dj.docs.degree.fixed = false; dj.note = ['صورة الشهادة غير واضحة والزاوية السفلية مقطوعة. ارفع نسخة كاملة وواضحة من فضلك.', 'The degree scan is blurry and the bottom corner is cut off. Please upload a full, clear copy.']; ev('changes'); }
      else if (v === 'approved') { dj.status = 'approved'; dj.code = genCode(); codeIn = ''; codeErr = ''; ev('approved'); }
      save(); H.haptic('ok'); H.render();
    }
    function activate() {
      codeIn = normCode(codeIn);
      if (!CODE_RX.test(codeIn)) { codeErr = L('اكتب الكود كاملاً بالصيغة الصحيحة (١٢ حرفاً ورقماً بعد PHD).', 'Enter the full code (12 letters and digits after PHD).'); H.haptic('err'); H.render('#dj-code'); return; }
      if (codeIn !== dj.code) { codeErr = L('الكود غير صحيح أو لا يخص حسابك.', 'This code is wrong or isn’t for your account.'); H.haptic('err'); H.render('#dj-code'); return; }
      dj.status = 'active'; dj.at = Date.now(); dj.exp = dj.at + YEAR; codeErr = ''; ev('active');
      user.role = 'doctor'; user.verified = true; H.lset('user', user); save(); H.haptic('ok');
      H.say('k-green', 'key', L('تم تفعيل الاستوديو حتى ', 'Studio unlocked until ') + '<b>' + date(dj.exp) + '</b>');
      H.render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function readDoc(t) {
      var key = t.dataset.djdoc, f = t.files && t.files[0]; if (!f) return;
      var isVid = /^video\//.test(f.type), ok = /^image\//.test(f.type) || f.type === 'application/pdf' || (isVid && key === 'sample');
      if (!ok || f.size > (isVid ? 100 : 10) * 1048576) { H.haptic('err'); H.say('k-red', 'warn', L('اختر صورة أو PDF حتى ١٠ ميغابايت (والفيديو حتى ١٠٠).', 'Choose an image or PDF up to 10 MB (video up to 100 MB).')); t.value = ''; return; }
      var meta = { name: f.name.slice(0, 60), size: f.size, type: f.type, at: Date.now(), fixed: dj.fix.indexOf(key) >= 0 };
      var done = function () { dj.docs[key] = meta; delete err['doc-' + key]; save(); H.haptic('ok'); H.render(); };
      if (!/^image\//.test(f.type)) { done(); return; }
      var fr = new FileReader();   // data: URL — the CSP allows data: images but not blob:
      fr.onload = function () {
        var im = new Image();
        im.onload = function () { var cv = document.createElement('canvas'), sc = Math.min(1, 200 / Math.max(im.width, im.height)); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); meta.thumb = cv.toDataURL('image/jpeg', 0.7); done(); };
        im.onerror = done; im.src = fr.result;
      };
      fr.onerror = done; fr.readAsDataURL(f);
    }

    function click(a, v) {
      var f = dj.f;
      switch (a) {
        case 'dj-next': next(); return true;
        case 'dj-back': if (dj.step > 1) { dj.step--; err = {}; save(); H.haptic(); H.render(); top(); } return true;
        case 'dj-goto': if (+v < dj.step || dj.status === 'draft') { dj.step = +v; err = {}; save(); H.haptic(); H.render(); top(); } return true;
        case 'dj-submit': submit(); return true;
        case 'dj-stage': var si = f.stages.indexOf(+v); if (si >= 0) f.stages.splice(si, 1); else f.stages.push(+v); f.stages.sort(); delete err.stages; save(); H.haptic(); H.render(); return true;
        case 'dj-subadd': var inp = document.getElementById('dj-sub'), sv = inp && inp.value.trim(); if (sv && f.subjects.length < 8 && f.subjects.indexOf(sv) < 0) { f.subjects.push(sv); delete err.subjects; save(); H.haptic('ok'); H.render('#dj-sub'); var i2 = document.getElementById('dj-sub'); if (i2) i2.value = ''; } else H.haptic('err'); return true;
        case 'dj-subdel': f.subjects.splice(+v, 1); save(); H.haptic(); H.render(); return true;
        case 'dj-ch': if (f.channel !== v) { f.channel = v; f.handle = ''; delete err.handle; save(); } H.haptic(); H.render(); return true;
        case 'dj-mode': f.mode = v; save(); H.haptic(); H.render(); return true;
        case 'dj-docdel': delete dj.docs[v]; save(); H.haptic(); H.render(); return true;
        case 'dj-sim': sim(v); return true;
        case 'dj-resubmit': if (dj.fix.some(function (k) { return !(dj.docs[k] && dj.docs[k].fixed); })) { H.haptic('err'); H.say('k-gold', 'upload', L('ارفع الوثيقة المطلوبة أولاً.', 'Upload the requested document first.')); return true; } dj.status = 'review'; dj.fix = []; dj.note = ''; ev('resubmitted'); save(); H.haptic('ok'); H.say('k-green', 'refresh', L('أُعيد إرسال طلبك للمراجعة.', 'Sent back for review.')); H.render(); return true;
        case 'dj-withdraw': dj.status = 'draft'; dj.step = 4; dj.fix = []; ev('withdrawn'); save(); H.haptic(); H.render(); return true;
        case 'dj-paste': codeIn = dj.code; codeErr = ''; H.haptic(); H.render('#dj-code'); return true;
        case 'dj-activate': activate(); return true;
        case 'pick':
          var id = arguments[2].dataset.dd, val = v === '' ? null : v;
          if (id === 'dj-title') { f.title = val; delete err.title; }
          else if (id === 'dj-years') { f.years = val; delete err.years; }
          else if (id === 'dj-price') { f.price = val; delete err.price; }
          else if (id === 'dj-disc') { f.disc = val; delete err.disc; var u = REF.universities.find(function (x) { return x.id === f.uni; }), g = REF.groupOf[val]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) f.uni = null; }
          else if (id === 'dj-uni') { f.uni = val; delete err.uni; }
          else return false;
          S.open = null; save(); H.haptic(); H.render(); return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.dj) {
        dj.f[t.dataset.dj] = t.value; if (err[t.dataset.dj]) { delete err[t.dataset.dj]; var fe = t.closest('.field'), pe = fe && fe.querySelector('.err'); if (pe) pe.remove(); }
        save(); if (t.id === 'dj-bio') { var c = document.getElementById('bio-n'); if (c) c.textContent = n(t.value.trim().length); }
        return true;
      }
      if (t.id === 'dj-code') { var c2 = normCode(t.value); if (c2 !== t.value) t.value = c2; codeIn = c2; if (codeErr) { codeErr = ''; H.render('#dj-code'); } var b = document.querySelector('[data-act=dj-activate]'); if (b) { var okc = CODE_RX.test(codeIn); if (okc) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); b.classList.toggle('gbtn', okc); b.classList.toggle('btn', !okc); } return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.djdoc) { readDoc(t); return true; }
      if (t.dataset.djchk) { dj.f[t.dataset.djchk] = t.checked; delete err[t.dataset.djchk]; save(); H.haptic(); return true; }
      if (t.dataset.djagree) { dj.agree[t.dataset.djagree] = t.checked; if (PLEDGE.every(function (p) { return dj.agree[p[0]]; })) { delete err.agree; H.render(); } save(); H.haptic(); return true; }
      return false;
    }
    function keydown(e) { if (e.key === 'Enter' && e.target.id === 'dj-sub') { e.preventDefault(); click('dj-subadd'); return true; } return false; }

    return {
      nav: [['home', 'home', ['لوحتي', 'Dashboard']], ['join', 'send', dj.status === 'active' ? ['الترخيص', 'Licence'] : ['طلبي', 'Request']], ['assistant', 'sparkle', ['المساعد', 'Assistant']], ['studio', 'grid', ['الاستوديو', 'Studio']], ['account', 'user', ['حسابي', 'Account']]],
      titles: { home: ['لوحتي', 'Dashboard'], join: dj.status === 'active' ? ['الترخيص السنوي', 'Annual licence'] : ['طلب الانضمام', 'Join request'], studio: ['الاستوديو', 'Studio'] },
      subs: { join: ['ملفك المهني ووثائقك ومتابعة المراجعة', 'Your profile, documents and review status'], studio: ['أدِر كورساتك ومشتركيك وأكوادك', 'Manage your courses, subscribers and codes'], explore: ['شاهد المنصة كما يراها الطلاب', 'See the platform as students do'] },
      order: { home: 0, join: 1, assistant: 2, studio: 3, account: 4 },
      pages: { home: home, join: joinPage, studio: studioPage },
      noHead: ['home'],
      newestFirst: true,
      roleLabel: function () { return L('أستاذ', 'Instructor'); },
      menu: menu, click: click, input: input, change: change, keydown: keydown,
      refresh: function () { syncN(); this.nav[1][2] = dj.status === 'active' ? ['الترخيص', 'Licence'] : ['طلبي', 'Request']; this.titles.join = dj.status === 'active' ? ['الترخيص السنوي', 'Annual licence'] : ['طلب الانضمام', 'Join request']; }
    };
  };
})();
