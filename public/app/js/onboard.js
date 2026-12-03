/* Pharmosia — first-run setup for new live accounts (Stage T2b).
   A new account first chooses how it will use Pharmosia, then follows that path's own steps:
     Student    → field → university → study year → saved to the server profile → home
     Instructor → field → university / workplace → what the review involves → the join application (#home in the instructor view)
   Shown full screen over the app until finished; there is no "preview as" for ordinary accounts.
   Done when the profile has a field (student), the account is an instructor/owner/admin,
   or this account chose the instructor path on this device (ph.intent.<id>). */
'use strict';
window.PH_ONB = function (H) {
  var S = H.S, L = H.L, tx = H.tx, esc = H.esc, ic = window.ic, REF = window.REF, n = H.n;
  var user = H.user, el = null;
  function lget(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* */ } }
  var roles = user.roles || [];
  var st = { path: null, step: 0, disc: user.disc || null, uni: user.uni && user.uni !== 'pending' ? user.uni : null, stage: user.stage != null && user.stage !== '' ? +user.stage : null, q: '', busy: false };

  function need() {
    if (!user.live || user.role !== 'student') return false;
    if (roles.some(function (r) { return r === 'instructor' || r === 'owner' || r === 'admin' || r === 'support'; })) return false;
    if (user.disc) return false;
    return lget('intent.' + user.id, null) !== 'instructor';
  }
  function steps() { return st.path === 'doctor' ? [L('الصفة', 'Role'), L('التخصص', 'Field'), L('جهة العمل', 'Workplace'), L('الطلب', 'Application')] : [L('الصفة', 'Role'), L('التخصص', 'Field'), L('الجامعة', 'University'), L('المرحلة', 'Year')]; }
  function stepper() {
    return '<ol class="onb-steps" aria-label="' + L('خطوات الإعداد', 'Setup steps') + '">' + steps().map(function (t, i) {
      var cls = i < st.step ? 'done' : i === st.step ? 'on' : '';
      return '<li class="' + cls + '"' + (i === st.step ? ' aria-current="step"' : '') + '><span class="ds-n">' + (i < st.step ? ic('check') : n(i + 1)) + '</span><span class="lb">' + t + '</span></li>';
    }).join('') + '</ol>';
  }
  function disc(id) { return REF.disciplines.find(function (x) { return x.id === id; }); }
  function head(t, s) { return '<div class="onb-h"><h1 id="onb-t" tabindex="-1">' + t + '</h1><p class="muted">' + s + '</p></div>'; }
  function nav(canNext, nextTxt, act) {
    return '<div class="onb-nav">' + (st.step > 0 ? '<button type="button" class="btn" data-onb="back">' + ic('arrow', 'back') + L('رجوع', 'Back') + '</button>' : '<span></span>') +
      '<button type="button" class="gbtn" data-onb="' + (act || 'next') + '"' + (canNext && !st.busy ? '' : ' disabled') + '>' + (st.busy ? '<span class="spin"></span>' : '') + nextTxt + (st.busy ? '' : ic('arrow', 'dir')) + '</button></div>';
  }
  function body() {
    var doc = st.path === 'doctor';
    if (st.step === 0) {
      var card = function (v, icon, k, t, s, pts) { var on = st.path === v; return '<button type="button" class="onb-role' + (on ? ' on' : '') + '" data-onb="path" data-v="' + v + '" aria-pressed="' + on + '"><span class="ic ' + k + '">' + ic(icon, 'l') + '</span><span class="t"><b>' + t + '</b><span>' + s + '</span><ul>' + pts.map(function (p) { return '<li>' + ic('check', 's') + p + '</li>'; }).join('') + '</ul></span>' + (on ? '<span class="tick">' + ic('checkc') + '</span>' : '') + '</button>'; };
      return head(L('أهلاً ' + esc(H.firstName()) + '، كيف ستستخدم فارموسيا؟', 'Welcome ' + esc(H.firstName()) + ' — how will you use Pharmosia?'), L('اختر صفتك. لكل صفة خطواتها، ويمكنك التقديم كأستاذ لاحقاً من حسابك.', 'Pick your role. Each has its own steps; you can apply as an instructor later from your account.')) +
        '<div class="onb-roles">' +
        card('student', 'user', 'k-mint', L('طالب', 'Student'), L('أتعلّم من كورسات الأساتذة', 'I learn from instructors’ courses'), [L('كورسات مرتبة حسب تخصصك ومرحلتك', 'Courses matched to your field and year'), L('تفعيل بكود من الأستاذ', 'Activate with the instructor’s code'), L('بنك أسئلة ومساعد ذكي', 'Question bank and AI assistant')]) +
        card('doctor', 'teacher', 'k-gold', L('أستاذ', 'Instructor'), L('أنشر كورساتي وأدير طلابي', 'I publish courses and manage students'), [L('طلب انضمام تراجعه الإدارة', 'An application reviewed by the team'), L('ترخيص أستاذ بعد القبول', 'An instructor licence once approved'), L('استوديو لبناء الكورسات والأكواد', 'A studio for courses and codes')]) +
        '</div>' + nav(!!st.path, L('متابعة', 'Continue'));
    }
    if (st.step === 1) {
      return head(doc ? L('ما تخصصك الذي تدرّسه؟', 'What field do you teach?') : L('ما تخصصك؟', 'What do you study?'), doc ? L('يظهر في ملفك المهني ويحدد قسم كورساتك.', 'Shown on your profile and decides where your courses appear.') : L('نعرض لك كورسات تخصصك أولاً.', 'We show your field’s courses first.')) +
        '<div class="onb-grid">' + REF.disciplines.map(function (x) { var on = st.disc === x.id; return '<button type="button" class="onb-opt' + (on ? ' on' : '') + '" data-onb="disc" data-v="' + x.id + '" aria-pressed="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon) + '</span><b>' + tx(x.name) + '</b>' + (on ? ic('checkc', 's tick') : '') + '</button>'; }).join('') + '</div>' + nav(!!st.disc, L('متابعة', 'Continue'));
    }
    if (st.step === 2) {
      var g = REF.groupOf[st.disc] || 'any', q = st.q.trim().toLowerCase();
      var list = REF.universities.filter(function (u) { return (g === 'any' || u.groups.indexOf(g) >= 0) && (!q || (u.name.join(' ') + ' ' + u.city.join(' ')).toLowerCase().indexOf(q) >= 0); });
      return head(doc ? L('أين تدرّس أو تعمل؟', 'Where do you teach or work?') : L('في أي جامعة تدرس؟', 'Which university?'), doc ? L('اختر الجامعة الأقرب لعملك. يمكنك كتابة جهة عملك بالتفصيل في الطلب.', 'Pick the closest university. You can describe your workplace in the application.') : L('ابحث بالاسم أو المدينة.', 'Search by name or city.')) +
        '<div class="fld onb-q">' + ic('search') + '<input id="onb-q" type="search" dir="auto" value="' + esc(st.q) + '" placeholder="' + L('ابحث باسم الجامعة أو المدينة…', 'Search by university or city…') + '" autocomplete="off"></div>' +
        '<div class="onb-list scroll">' + (list.length ? list.map(function (u) { var on = st.uni === u.id; return '<button type="button" class="onb-li' + (on ? ' on' : '') + '" data-onb="uni" data-v="' + u.id + '" aria-pressed="' + on + '"><span class="ic k-sky">' + ic('building') + '</span><span class="t"><b>' + tx(u.name) + '</b><span>' + tx(u.city) + '</span></span>' + (on ? ic('checkc') : '') + '</button>'; }).join('') : '<p class="small muted center">' + L('لا نتائج. جرّب اسماً آخر.', 'No matches. Try another name.') + '</p>') + '</div>' +
        nav(!!st.uni, L('متابعة', 'Continue'));
    }
    if (!doc) {
      return head(L('في أي مرحلة أنت؟', 'Which year are you in?'), L('نرتب الكورسات والأسئلة حسب مرحلتك.', 'We order courses and questions by your year.')) +
        '<div class="onb-grid sm">' + REF.stagesFor(st.disc).map(function (i) { var on = st.stage === i; return '<button type="button" class="onb-opt' + (on ? ' on' : '') + '" data-onb="stage" data-v="' + i + '" aria-pressed="' + on + '"><b>' + tx(REF.stages[i]) + '</b>' + (on ? ic('checkc', 's tick') : '') + '</button>'; }).join('') + '</div>' +
        nav(st.stage !== null, L('ابدأ التعلّم', 'Start learning'), 'finish-s');
    }
    var d = disc(st.disc);
    return head(L('طلب الانضمام كأستاذ', 'Instructor application'), L('هكذا يتم قبولك. الطلب مجاني وتراجعه إدارة فارموسيا.', 'Here’s how approval works. Applying is free and reviewed by the Pharmosia team.')) +
      '<ol class="doc-steps onb-doc">' +
      '<li><span class="ds-n">1</span><div><b>' + L('املأ الطلب', 'Fill in the application') + '</b><ul><li>' + L('اللقب العلمي والنبذة والمواد التي تدرّسها', 'Title, bio and the subjects you teach') + '</li><li>' + L('قناة التواصل الرسمية (تيليجرام أو واتساب)', 'Your official contact channel (Telegram or WhatsApp)') + '</li></ul></div></li>' +
      '<li><span class="ds-n">2</span><div><b>' + L('مراجعة الإدارة', 'Team review') + '</b><ul><li>' + L('قد نطلب إثبات الهوية أو الشهادة أو نموذجاً من المحتوى', 'We may ask for ID, a degree or a content sample') + '</li><li>' + L('تصلك النتيجة في التطبيق', 'You get the decision in the app') + '</li></ul></div></li>' +
      '<li><span class="ds-n">3</span><div><b>' + L('ترخيص الأستاذ', 'Instructor licence') + '</b><ul><li>' + L('بعد القبول تفعّل ترخيصك بكود من الإدارة', 'After approval you activate your licence with a code from the team') + '</li></ul></div></li>' +
      '<li><span class="ds-n">4</span><div><b>' + L('افتح الاستوديو', 'Open your studio') + '</b><ul><li>' + L('أنشئ كورساتك وأصدر أكواد طلابك', 'Build courses and issue your students’ codes') + '</li></ul></div></li></ol>' +
      '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><div class="small">' + L('اخترت: ', 'You chose: ') + '<b>' + esc(tx(d && d.name)) + '</b> · <b>' + esc(tx((REF.universities.find(function (u) { return u.id === st.uni; }) || {}).name)) + '</b>. ' + L('يبقى حسابك طالباً حتى قبول الطلب، فتستطيع التعلّم أيضاً.', 'Your account stays a student account until approval, so you can learn too.') + '</div></div>' +
      nav(true, L('متابعة إلى الطلب', 'Continue to the application'), 'finish-d');
  }
  function paint(focus) {
    if (!el) return;
    el.innerHTML = '<div class="onb-card glass" role="dialog" aria-modal="true" aria-labelledby="onb-t"><div class="onb-top"><span class="brand-mini">' + ic('sparkle') + L('إعداد حسابك', 'Set up your account') + '</span><button type="button" class="linkbtn small" data-onb="logout">' + L('تسجيل الخروج', 'Sign out') + '</button></div>' + (st.step > 0 ? stepper() : '') + '<div class="onb-b">' + body() + '</div></div>';
    var f = focus && el.querySelector(focus); if (f) f.focus({ preventScroll: false });
  }
  function save() {
    user.disc = st.disc; user.uni = st.uni; if (st.path === 'student') user.stage = String(st.stage);
    lset('user', user); if (window.PH_API) window.PH_API.saveProfile(user);
  }
  function close() {
    document.documentElement.classList.remove('onb-open');
    Array.prototype.forEach.call(document.body.children, function (c) { if (c !== el) c.removeAttribute('inert'); });
    if (el) el.remove(); el = null;
  }
  function on(e) {
    var b = e.target.closest('[data-onb]'); if (!b || b.disabled) return;
    var a = b.dataset.onb, v = b.dataset.v;
    H.haptic();
    if (a === 'path') { st.path = v; paint(); return; }
    if (a === 'disc') { if (st.disc !== v) { st.disc = v; var u = REF.universities.find(function (x) { return x.id === st.uni; }), g = REF.groupOf[v]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) st.uni = null; if (st.stage !== null && REF.stagesFor(v).indexOf(st.stage) < 0) st.stage = null; } paint(); return; }
    if (a === 'uni') { st.uni = v; paint(); return; }
    if (a === 'stage') { st.stage = +v; paint(); return; }
    if (a === 'next') { st.step++; paint('#onb-t'); return; }
    if (a === 'back') { st.step = Math.max(0, st.step - 1); paint('#onb-t'); return; }
    if (a === 'logout') { if (window.PH_API) window.PH_API.logout(); return; }
    if (a === 'finish-s') {
      save(); if (window.PH_API && PH_API.queuePref) { PH_API.queuePref('intent', 'student'); if (PH_API.flushPrefs) PH_API.flushPrefs(); } close(); H.haptic('ok'); location.hash = '#home'; H.render();
      H.say('k-green', 'sparkle', '<b>' + L('حسابك جاهز 🎉', 'You’re all set 🎉') + '</b> ' + L('هذه كورسات تخصصك. فعّل أي كورس بكود من الأستاذ.', 'Here are your field’s courses. Activate any course with the instructor’s code.'), 6000);
      return;
    }
    if (a === 'finish-d') {
      save(); lset('intent.' + user.id, 'instructor');
      if (window.PH_API && PH_API.queuePref) { PH_API.queuePref('intent', 'instructor'); if (PH_API.flushPrefs) PH_API.flushPrefs(); }
      user.view = 'doctor'; user.role = 'doctor'; lset('user', user);
      try { sessionStorage.setItem('ph.welcome', ''); } catch (x) { /* */ }
      location.hash = '#home'; setTimeout(function () { location.reload(); }, 450);   // let the saved choice reach the server first
    }
  }
  function mount() {
    if (!need() || el) return false;
    el = document.createElement('div'); el.className = 'onb'; el.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.body.appendChild(el);
    Array.prototype.forEach.call(document.body.children, function (c) { if (c !== el && c.tagName !== 'SCRIPT') c.setAttribute('inert', ''); });
    document.documentElement.classList.add('onb-open');
    el.addEventListener('click', on);
    el.addEventListener('input', function (e) { if (e.target.id === 'onb-q') { st.q = e.target.value; var pos = e.target.selectionStart; paint(); var i = el.querySelector('#onb-q'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) { /* */ } } } });
    paint('#onb-t');
    return true;
  }
  return { need: need, mount: mount, open: function () { return !!el; }, relang: function () { if (el) { el.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; paint(); } } };
};
