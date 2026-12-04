/* Pharmosia — account & settings extras (Stage 9).
   Profile completeness, study stats, learning & playback defaults, assistant voice,
   accessibility, data & storage (with a real JSON export), section jump-nav and a
   typed confirmation before deleting the account.
   All preferences live in S.prefs (ph.prefs); see docs/DATA_MODEL.md. */
window.PH_ACCOUNT = function (H) {
  'use strict';
  var S = H.S, L = H.L, ic = H.ic, n = H.n, esc = H.esc;
  var DEF = { playSpeed: 1, playQual: 'auto', resume: true, saver: false, aiVoice: false, aiRate: 1, motion: 'auto', contrast: false, haptics: true };
  Object.keys(DEF).forEach(function (k) { if (S.prefs[k] === undefined) S.prefs[k] = DEF[k]; });
  var st = { clr: null, del: '' };
  var DEL_WORD = function () { return L('حذف', 'DELETE'); };

  function p(k) { return S.prefs[k]; }
  function setP(k, v) { S.prefs[k] = v; H.lset('prefs', S.prefs); }
  function user() { return H.user; }

  /* ---------- look: applied on every render ---------- */
  function apply() {
    var h = document.documentElement, rm = p('motion') === 'reduce';
    if (rm) h.dataset.motion = 'reduce'; else delete h.dataset.motion;
    if (p('contrast')) h.dataset.contrast = 'high'; else delete h.dataset.contrast;
    if (window.requestAnimationFrame) requestAnimationFrame(paint); else setTimeout(paint, 0);
  }

  /* ---------- account: stats + completeness ---------- */
  function stats() {
    var en = S.enroll || {}, ids = Object.keys(en), done = 0, mins = 0;
    ids.forEach(function (c) { done += (en[c].done || []).length; });
    Object.keys(S.log || {}).forEach(function (d) { mins += S.log[d].min || 0; });
    var since = user().since || ids.reduce(function (m, c) { return Math.min(m, en[c].since || m); }, Date.now());
    return [['book', n(ids.length), L('كورس', 'courses')], ['checkc', n(done), L('درس مكتمل', 'lessons done')], ['flame', n(H.streak()), L('يوم متتالٍ', 'day streak')], ['clock', n(Math.round(mins / 60)), L('ساعة دراسة', 'study hours')], ['calendar', new Date(since).toLocaleDateString(S.lang === 'ar' ? 'ar-IQ' : 'en-GB', { month: 'short', year: 'numeric' }), L('عضو منذ', 'member since')]];
  }
  function steps() {
    var u = user();
    return [
      ['photo', 'image', L('صورة شخصية', 'Profile photo'), !!u.photo],
      ['phone', 'phone', L('رقم الهاتف', 'Phone number'), !!u.phone],
      ['stage', 'book', L('المرحلة الدراسية', 'Study year'), u.stage != null && u.stage !== ''],
      ['college', 'building', L('الكلية', 'College'), !!u.college],
      ['tg', 'tg', L('ربط تيليجرام', 'Link Telegram'), !!u.tg]
    ];
  }
  function hero() {
    if (H.EXT || (user().role && user().role !== 'student')) return '';
    var s = steps(), ok = s.filter(function (x) { return x[3]; }).length, pc = Math.round(ok / s.length * 100);
    var strip = '<div class="fact-strip glass fixed ac-stats" data-key="ac-stats">' + stats().map(function (x) { return '<span class="fs-i">' + ic(x[0], 's') + '<b class="num">' + x[1] + '</b><span class="xs muted">' + x[2] + '</span></span>'; }).join('') + '</div>';
    var comp = pc === 100 ? '' : '<section class="card glass stack ac-comp" data-key="ac-comp"><div class="row between"><h2>' + ic('trend') + L('أكمل ملفك', 'Complete your profile') + '</h2><b class="num ac-pc">' + n(pc) + '%</b></div>' +
      '<div class="ac-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc + '"><i data-w="' + pc + '"></i></div>' +
      '<p class="xs muted">' + L('الملف المكتمل يساعد الأستاذ على التعرّف عليك بسرعة عند تفعيل الكود ويحسّن اقتراحات الكورسات.', 'A complete profile helps instructors recognise you when issuing codes and improves course suggestions.') + '</p>' +
      '<div class="row wrap">' + s.map(function (x) { return x[3] ? '<span class="chip sm on ac-done">' + ic('check', 's') + x[2] + '</span>' : '<button type="button" class="chip sm" data-act="ac-fix" data-v="' + x[0] + '">' + ic(x[1], 's') + x[2] + '</button>'; }).join('') + '</div></section>';
    return strip + comp;
  }
  function paint() { document.querySelectorAll('.ac-bar i[data-w], .ac-use i[data-w]').forEach(function (i) { i.style.setProperty('--w', i.dataset.w + '%'); }); }

  /* ---------- settings: jump nav ---------- */
  var SECS = [['look', 'sun', ['المظهر', 'Look']], ['learn', 'play', ['التعلّم', 'Learning']], ['ai', 'sparkle', ['المساعد', 'Assistant']], ['a11y', 'eye', ['سهولة الاستخدام', 'Accessibility']], ['notif', 'bell', ['الإشعارات', 'Alerts']], ['priv', 'shield', ['الخصوصية', 'Privacy']], ['sec', 'lock', ['الأمان', 'Security']], ['data', 'download', ['البيانات', 'Data']]];
  function nav() {
    return '<nav class="ac-nav glass fixed" data-key="ac-nav" aria-label="' + L('أقسام الإعدادات', 'Settings sections') + '">' + SECS.map(function (s) { return '<button type="button" class="chip sm" data-act="ac-jump" data-v="' + s[0] + '">' + ic(s[1], 's') + H.tx(s[2]) + '</button>'; }).join('') + '</nav>';
  }

  function sw(k, t, s) { return '<label class="sw-row"><span class="grow"><b>' + t + '</b>' + (s ? '<span class="xs muted d-block">' + s + '</span>' : '') + '</span><span class="sw"><input type="checkbox" data-acp="' + k + '"' + (p(k) ? ' checked' : '') + '><span class="tr"></span></span></label>'; }
  function chips(k, cur, list) { return '<div class="row wrap ac-chips" role="radiogroup">' + list.map(function (x) { return '<button type="button" class="chip sm" role="radio" data-act="ac-set" data-k="' + k + '" data-v="' + x[0] + '" aria-checked="' + (String(cur) === String(x[0])) + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function row(t, s, ctl) { return '<div class="set-row ac-row"><span class="grow"><b>' + t + '</b>' + (s ? '<span class="xs muted d-block">' + s + '</span>' : '') + '</span>' + ctl + '</div>'; }

  function learn() {
    if (H.EXT && H.EXT.noStudy) return '';
    var goals = [[120, L('٢٠ د', '20m')], [240, L('٣٥ د', '35m')], [360, L('ساعة', '1h')], [600, L('ساعة ونصف', '1.5h')]];
    return '<section class="card glass stack" data-key="learn"><h2>' + ic('play') + L('التعلّم والتشغيل', 'Learning & playback') + '</h2>' +
      row(L('هدفي اليومي', 'Daily goal'), L('يُستخدم في خطة المذاكرة والتذكيرات', 'Used for study plans and reminders'), chips('goal', S.goal, goals)) +
      row(L('السرعة الافتراضية', 'Default speed'), L('تبدأ بها كل محاضرة', 'Every lecture starts at this speed'), chips('playSpeed', p('playSpeed'), [[1, '<bdi>1×</bdi>'], [1.25, '<bdi>1.25×</bdi>'], [1.5, '<bdi>1.5×</bdi>'], [2, '<bdi>2×</bdi>']])) +
      row(L('الجودة الافتراضية', 'Default quality'), p('saver') ? L('توفير البيانات يحدّها بـ 480p', 'Data saver caps it at 480p') : L('«تلقائي» يتبع سرعة الإنترنت', '“Auto” follows your connection'), chips('playQual', p('playQual'), [['auto', L('تلقائي', 'Auto')], ['480', '480p'], ['720', '720p'], ['1080', '1080p']])) +
      '<label class="sw-row"><span class="grow"><b>' + L('تشغيل المحاضرة التالية تلقائياً', 'Autoplay next lecture') + '</b><span class="xs muted d-block">' + L('بعد عدّ تنازلي يمكنك إلغاؤه', 'After a countdown you can cancel') + '</span></span><span class="sw"><input type="checkbox" data-acp="autoNext"' + (S.autoNext ? ' checked' : '') + '><span class="tr"></span></span></label>' +
      sw('resume', L('المتابعة من حيث توقفت', 'Resume where I left off'), L('يسألك قبل المتابعة', 'Asks before resuming')) +
      sw('saver', L('توفير البيانات', 'Data saver'), L('جودة أقل وبدون تشغيل تلقائي — مناسب لبيانات الجوال', 'Lower quality, no autoplay — good on mobile data')) + '</section>';
  }

  function aiSec() {
    var A = window.PH_ASSIST_STATS ? window.PH_ASSIST_STATS() : { convs: 0, used: 0, limit: 20 };
    var voice = !!window.speechSynthesis;
    return '<section class="card glass stack" data-key="ai"><h2>' + ic('sparkle') + L('المساعد الذكي', 'AI assistant') + '</h2>' +
      sw('aiVoice', L('قراءة الردود بصوت تلقائياً', 'Read replies aloud automatically'), voice ? L('يستخدم صوت جهازك', 'Uses your device voice') : L('متصفحك لا يدعم القراءة الصوتية', 'Your browser can’t read aloud')) +
      row(L('سرعة الصوت', 'Voice speed'), '', chips('aiRate', p('aiRate'), [[0.85, L('هادئ', 'Calm')], [1, L('عادي', 'Normal')], [1.2, L('سريع', 'Fast')]]) + (voice ? '<button type="button" class="ibtn xs" data-act="ac-voice" aria-label="' + L('تجربة الصوت', 'Try voice') + '">' + ic('volume', 's') + '</button>' : '')) +
      '<div class="li ac-li"><span class="ic k-indigo">' + ic('chat') + '</span><span class="t"><b>' + L('سجل المحادثات', 'Chat history') + '</b><span>' + L(n(A.convs) + ' محادثة · استخدمت ' + n(A.used) + ' من ' + n(A.limit) + ' اليوم', A.convs + ' chats · ' + A.used + ' of ' + A.limit + ' used today') + '</span></span>' + clearBtn('ai', A.convs) + '</div>' +
      clearConfirm('ai', L('ستُحذف كل محادثاتك مع المساعد، ومنها المثبّتة.', 'All assistant chats will be deleted, including pinned ones.')) + '</section>';
  }

  function a11y() {
    return '<section class="card glass stack" data-key="a11y"><h2>' + ic('eye') + L('سهولة الاستخدام', 'Accessibility') + '</h2>' +
      row(L('الحركة والمؤثرات', 'Motion & effects'), p('motion') === 'reduce' ? L('حركات أقل، والمساعد ثابت', 'Fewer animations; the assistant stays still') : L('يتبع إعداد جهازك', 'Follows your device'), chips('motion', p('motion'), [['auto', L('كاملة', 'Full')], ['reduce', L('مخففة', 'Reduced')]])) +
      sw('contrast', L('تباين عالٍ', 'High contrast'), L('نصوص أوضح وحدود أقوى', 'Clearer text and stronger borders')) +
      sw('haptics', L('الاهتزاز عند اللمس', 'Haptic feedback'), L('على الأجهزة التي تدعمه', 'On devices that support it')) + '</section>';
  }

  /* ---------- data & storage ---------- */
  function size(keys) { var b = 0; keys.forEach(function (k) { try { var v = localStorage.getItem('ph.' + k); if (v) b += (k.length + v.length) * 2; } catch (e) { /* */ } }); return b; }
  function kb(b) { return b < 1024 ? n(b) + ' B' : b < 1048576 ? n(Math.round(b / 102.4) / 10) + ' KB' : n(Math.round(b / 104857.6) / 10) + ' MB'; }
  var GROUPS = [
    ['study', 'book', 'k-mint', ['الدراسة والتقدّم', 'Study & progress'], ['enroll', 'pos', 'log', 'qb', 'saved', 'recent', 'goal']],
    ['notes', 'edit', 'k-gold', ['الملاحظات', 'Notes'], ['notes']],
    ['ai', 'sparkle', 'k-indigo', ['محادثات المساعد', 'Assistant chats'], ['aiConvs', 'aiUse', 'aiCur']],
    ['dl', 'download', 'k-sky', ['التنزيلات', 'Downloads'], ['dl']]];
  function dataSec() {
    var sz = GROUPS.map(function (g) { return size(g[4]); }), tot = sz.reduce(function (a, b) { return a + b; }, 0) || 1, dlN = Object.keys(S.dl || {}).length;
    var notesN = 0; Object.keys(S.notes || {}).forEach(function (k) { notesN += S.notes[k].length; });
    var cnt = { study: Object.keys(S.enroll || {}).length + ' ' + L('كورس', 'courses'), notes: n(notesN) + ' ' + L('ملاحظة', 'notes'), ai: '', dl: n(dlN) + ' ' + L('فيديو', 'videos') };
    return '<section class="card glass stack" data-key="data"><h2>' + ic('download') + L('البيانات والتخزين', 'Data & storage') + '</h2>' +
      '<div class="ac-use" aria-hidden="true">' + GROUPS.map(function (g, i) { return '<i class="' + g[2] + '" data-w="' + Math.max(2, Math.round(sz[i] / tot * 100)) + '"></i>'; }).join('') + '</div>' +
      GROUPS.map(function (g, i) {
        var clr = g[0] === 'dl' ? clearBtn('dl', dlN) : '';
        return '<div class="li ac-li"><span class="ic ' + g[2] + '">' + ic(g[1]) + '</span><span class="t"><b>' + H.tx(g[3]) + '</b><span>' + (cnt[g[0]] ? cnt[g[0]] + ' · ' : '') + kb(sz[i]) + '</span></span>' + clr + '</div>' + (g[0] === 'dl' ? clearConfirm('dl', L('ستُزال الفيديوهات المنزّلة من هذا الجهاز فقط، ويبقى وصولك للكورس كما هو.', 'Downloaded videos are removed from this device only; your course access is unchanged.')) : '');
      }).join('') +
      '<p class="xs muted">' + (user().live ? L('حسابك ودراستك محفوظان على خادم فارموسيا. هذه الأحجام لما يحفظه هذا الجهاز فقط (تفضيلات، تنزيلات، نسخ مؤقتة). الملف أدناه يحتوي كل ما نحفظه عنك على الخادم.', 'Your account and study live on the Pharmosia server. These sizes are only what this device keeps (preferences, downloads, caches). The file below has everything we hold about you on the server.') : L('هذه نسخة معاينة: البيانات محفوظة على هذا المتصفح فقط وتنتقل إلى حسابك عند تشغيل النسخة الحية.', 'Preview build: data is kept in this browser only and moves to your account when the live app launches.')) + '</p>' +
      '<button type="button" class="btn" data-act="ac-export">' + ic('download', 's') + L('تنزيل نسخة من بياناتي (JSON)', 'Download a copy of my data (JSON)') + '</button></section>';
  }
  function clearBtn(k, count) { return count ? '<button type="button" class="btn sm" data-act="ac-clr" data-v="' + k + '" aria-expanded="' + (st.clr === k) + '">' + ic('trash', 's') + L('مسح', 'Clear') + '</button>' : ''; }
  function clearConfirm(k, msg) {
    if (st.clr !== k) return '';
    return '<div class="alert k-red ac-confirm" data-key="clr-' + k + '"><span class="ic">' + ic('warn') + '</span><div class="grow small">' + msg + '</div><div class="row"><button type="button" class="btn sm" data-act="ac-clrno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="dbtn sm" data-act="ac-clryes" data-v="' + k + '">' + L('نعم، امسح', 'Yes, clear') + '</button></div></div>';
  }

  /* live: the server builds the file from everything it holds about this account (I5) */
  function exportLive() {
    if (st.exporting) return; st.exporting = true; H.render();
    fetch('/api/account/export', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw r; return r.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      if (window.PH_NATIVE && window.PH_NATIVE.app && window.PH_NATIVE.has('PharmoNative')) window.PH_NATIVE.save(blob, 'pharmosia-my-data-' + H.today() + '.json').catch(function () { H.say('k-red', 'warn', L('تعذّر حفظ الملف على الهاتف.', 'Couldn’t save the file on the phone.'), 3500); }); else { a.href = url; a.download = 'pharmosia-my-data-' + H.today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); }
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      st.exporting = false; H.say('k-green', 'download', L('نزّلنا نسخة كاملة من بياناتك على الخادم.', 'Downloaded a full copy of your data from the server.'), 3200); H.render();
    }, function (r) { st.exporting = false; H.haptic('err'); H.say('k-red', 'warn', r && r.status === 429 ? L('طلبات كثيرة. انتظر دقيقة ثم أعد المحاولة.', 'Too many requests. Wait a minute and retry.') : L('تعذّر تجهيز الملف. حاول مرة أخرى.', 'Couldn’t prepare the file. Try again.'), 3500); H.render(); });
  }
  function postJson(p, b) { return window.PH_API.call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  function delDate(t) { return new Date(t * 1000).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }
  /* shown on every page while a deletion is scheduled */
  function deletionBanner() {
    var d = user().live && user().deletion; if (!d) return '';
    return '<div class="alert k-red del-banner fixed" data-key="del-banner" role="status"><span class="ic">' + ic('trash') + '</span><div class="small grow"><b>' + L('سيُحذف حسابك يوم ' + delDate(d.scheduled_for), 'Your account will be deleted on ' + delDate(d.scheduled_for)) + '</b><br>' + L('غيّرت رأيك؟ ألغِ الحذف وتبقى بياناتك كما هي.', 'Changed your mind? Cancel and everything stays as it is.') + '</div><button type="button" class="btn sm" data-act="ac-undelete">' + ic('refresh', 's') + L('إلغاء الحذف', 'Cancel deletion') + '</button></div>';
  }
  function exportData() {
    if (user().live && window.PH_API) return exportLive();
    var me = H.meId(), out = { app: 'Pharmosia', build: 'preview', exported: new Date().toISOString(), note: 'Preview data stored in this browser.' };
    ['user', 'prefs', 'enroll', 'pos', 'notes', 'saved', 'recent', 'log', 'qb', 'goal', 'dl', 'aiConvs', 'quiet'].forEach(function (k) { var v = H.lget(k, null); if (v !== null) out[k] = v; });
    if (out.user) { out.user = Object.assign({}, out.user); if (out.user.photo) out.user.photo = '(image)'; }
    if (window.PH_DISC) {
      var D = window.PH_DISC;
      out.discussions = D.all().filter(function (t) { return t.by === me; });
      out.lectureAnswers = D.answers().filter(function (a) { return a.by === me; });
      var w = D.watches(); out.watch = Object.keys(w).filter(function (k) { return w[k].by === me; }).map(function (k) { return w[k]; });
    }
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    if (window.PH_NATIVE && window.PH_NATIVE.app && window.PH_NATIVE.has('PharmoNative')) window.PH_NATIVE.save(blob, 'pharmosia-my-data-' + H.today() + '.json').catch(function () { H.say('k-red', 'warn', L('تعذّر حفظ الملف على الهاتف.', 'Couldn’t save the file on the phone.'), 3500); }); else { a.href = url; a.download = 'pharmosia-my-data-' + H.today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    H.say('k-green', 'download', L('جهّزنا ملف بياناتك وبدأ التنزيل.', 'Your data file is ready and downloading.'), 3000);
  }

  /* ---------- delete account: typed confirmation ---------- */
  function deletePanel() {
    if (user().live && user().deletion) return '<div class="alert k-red"><span class="ic">' + ic('clock') + '</span><div class="small"><b>' + L('الحذف مجدول يوم ' + delDate(user().deletion.scheduled_for), 'Deletion scheduled for ' + delDate(user().deletion.scheduled_for)) + '</b><br>' + L('حتى ذلك اليوم يمكنك التراجع، وبعده يُغلق الحساب وتُحذف بياناتك الشخصية نهائياً.', 'Until then you can undo; afterwards the account is closed and your personal data is deleted for good.') + '</div></div><button type="button" class="btn full" data-act="ac-undelete">' + ic('refresh', 's') + L('إلغاء الحذف', 'Cancel deletion') + '</button>';
    var ok = st.del.trim() === DEL_WORD();
    return '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + L('هذا الإجراء لا يمكن التراجع عنه.', 'This can’t be undone.') + '</b> ' + L('ستفقد اشتراكاتك الفعّالة وتقدّمك وملاحظاتك ومحادثاتك وتقييماتك.', 'You’ll lose active subscriptions, progress, notes, chats and reviews.') + '</div></div>' +
      '<button type="button" class="btn sm full" data-act="ac-export">' + ic('download', 's') + L('نزّل نسخة من بياناتك أولاً', 'Download your data first') + '</button>' +
      '<div class="field"><label class="lab" for="del-in">' + L('للتأكيد اكتب «' + DEL_WORD() + '»', 'To confirm, type “' + DEL_WORD() + '”') + '</label><div class="fld">' + ic('trash') + '<input id="del-in" value="' + esc(st.del) + '" autocomplete="off" spellcheck="false"></div></div>' +
      '<button type="button" class="dbtn full" data-act="ac-delete"' + (ok ? '' : ' disabled') + '>' + ic('trash', 's') + L('حذف حسابي نهائياً', 'Delete my account permanently') + '</button>';
  }
  function wipe() {
    var ks = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^ph\./.test(k) && !/^ph\.(lang|theme|fs|nums|inbox|studio|disc|lqlog|watch|nudge|req|subs|scodes|reports|groups|exams|profiles|base|live)$/.test(k)) ks.push(k); } ks.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* */ }
  }

  function click(a, v, b) {
    switch (a) {
      case 'ac-jump': if (H.S.fold && document.querySelector('[data-key="' + v + '"].folded')) { H.S.fold[v] = false; H.lset('fold', H.S.fold); H.render(); } var el = document.querySelector('[data-key="' + v + '"]'); if (el) { el.scrollIntoView({ behavior: p('motion') === 'reduce' ? 'auto' : 'smooth', block: 'start' }); el.classList.remove('ac-flash'); void el.offsetWidth; el.classList.add('ac-flash'); } H.haptic(); return true;
      case 'ac-set':
        var k = b.dataset.k, val = isNaN(+v) ? v : +v;
        if (k === 'goal') { S.goal = val; H.lset('goal', val); S.goalSet = true; H.lset('goalSet', true); }
        else setP(k, val);
        if (k === 'playSpeed') H.PL.speed = val;
        if (k === 'playQual') H.PL.q = String(val);
        H.haptic('ok'); H.render(); return true;
      case 'ac-voice':
        if (!window.speechSynthesis) return true;
        var u = new SpeechSynthesisUtterance(L('مرحباً، أنا مساعد فارموسيا.', 'Hi, I’m the Pharmosia assistant.')); u.lang = S.lang === 'ar' ? 'ar-SA' : 'en-US'; u.rate = p('aiRate');
        speechSynthesis.cancel(); speechSynthesis.speak(u); H.haptic(); return true;
      case 'ac-clr': st.clr = st.clr === v ? null : v; H.haptic(); H.render(); return true;
      case 'ac-clrno': st.clr = null; H.haptic(); H.render(); return true;
      case 'ac-clryes':
        if (v === 'dl') { S.dl = {}; H.lset('dl', {}); H.say('k-sky', 'trash', L('أُزيلت التنزيلات من هذا الجهاز.', 'Downloads removed from this device.'), 2600); }
        if (v === 'ai') { H.lset('aiConvs', []); H.lset('aiCur', null); if (window.PH_ASSIST_RESET) window.PH_ASSIST_RESET(); H.say('k-sky', 'trash', L('حُذفت محادثات المساعد.', 'Assistant chats deleted.'), 2600); }
        st.clr = null; H.haptic('ok'); H.render(); return true;
      case 'ac-export': H.haptic('ok'); exportData(); return true;
      case 'ac-fix':
        if (v === 'photo') { var pi = document.getElementById('photo-in'); if (pi) pi.click(); return true; }
        if (v === 'tg') { H.say('k-sky', 'info', L('ربط تيليجرام يُفعَّل مع النسخة الحية.', 'Telegram linking turns on with the live app.')); return true; }
        if (v === 'stage') { S.open = 'a-stage'; H.render(); }
        var f = document.querySelector(v === 'phone' ? '#a-ph' : v === 'college' ? '#a-col' : '.dd[data-dd=a-stage]');
        if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (f.focus) setTimeout(function () { f.focus({ preventScroll: true }); }, 350); }
        H.haptic(); return true;
      case 'ac-undelete':
        postJson('/api/account/delete/cancel', {}).then(function (r) { if (!r.ok && r.status !== 404) { H.haptic('err'); H.say('k-red', 'warn', L('تعذّر الإلغاء. حاول مرة أخرى.', 'Couldn’t cancel. Try again.'), 3000); return; } var u = user(); delete u.deletion; H.lset('user', u); H.haptic('ok'); H.say('k-green', 'checkc', L('أُلغي الحذف. حسابك باقٍ كما هو.', 'Deletion cancelled. Your account stays.'), 3500); H.render(); });
        return true;
      case 'ac-delete':
        if (user().live && window.PH_API) {
          if (st.del.trim() !== DEL_WORD() || st.busyDel) return true; st.busyDel = true; H.render();
          postJson('/api/account/delete', { confirm: st.del.trim() }).then(function (r) {
            st.busyDel = false;
            if (!r.ok) { var e = r.data && r.data.error; H.haptic('err'); H.say('k-red', 'warn', e === 'instructor_has_courses' ? L('لديك كورسات في الاستوديو. أرشفها أو راسل الدعم قبل حذف الحساب.', 'You have courses in the studio. Archive them or contact support before deleting.') : e === 'owner_account' ? L('لا يمكن حذف حساب المالك من هنا.', 'The owner account can’t be deleted here.') : e === 'already_scheduled' ? L('الحذف مجدول بالفعل.', 'Deletion is already scheduled.') : L('تعذّر الطلب. حاول مرة أخرى.', 'Couldn’t send the request. Try again.'), 4500); H.render(); return; }
            var u = user(); u.deletion = { scheduled_for: r.data.scheduled_for }; H.lset('user', u); st.del = ''; H.haptic('ok');
            H.say('k-gold', 'clock', L('جدولنا حذف حسابك بعد ' + n(r.data.grace_days) + ' يوماً. يمكنك الإلغاء قبل ذلك.', 'Your account is scheduled for deletion in ' + r.data.grace_days + ' days. You can cancel before then.'), 6000); H.render();
          });
          return true;
        }
        if (st.del.trim() !== DEL_WORD()) return true;
        H.haptic('err'); wipe(); location.href = 'auth.html#signup'; return true;
    }
    return false;
  }
  function input(t) {
    if (t.id !== 'del-in') return false;
    st.del = t.value; var btn = document.querySelector('[data-act=ac-delete]'); if (btn) btn.disabled = st.del.trim() !== DEL_WORD();
    return true;
  }
  function change(t) {
    var k = t.dataset.acp; if (!k) return false;
    if (k === 'autoNext') { S.autoNext = t.checked; H.lset('autoNext', S.autoNext); }
    else setP(k, t.checked);
    if (k === 'saver' && t.checked) { if (p('playQual') === 'auto' || +p('playQual') > 480) { setP('playQual', '480'); H.PL.q = '480'; } S.autoNext = false; H.lset('autoNext', false); }
    if (k === 'haptics' && t.checked) H.haptic('ok');
    H.render(); return true;
  }
  function leaveSettings() { st.clr = null; st.del = ''; }

  return { apply: apply, hero: hero, paint: paint, nav: nav, learn: learn, ai: aiSec, a11y: a11y, data: dataSec, deletePanel: deletePanel, deletionBanner: deletionBanner, click: click, input: input, change: change, leave: leaveSettings, p: p };
};
