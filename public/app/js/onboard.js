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
  var st = { path: null, step: 0, disc: user.disc || null, uni: user.uni && user.uni !== 'pending' ? user.uni : null, stage: user.stage != null && user.stage !== '' ? +user.stage : null, q: '', busy: false, open: null };

  function need() {
    if (!user.live || user.role !== 'student') return false;
    if (roles.some(function (r) { return r === 'instructor' || r === 'owner' || r === 'admin' || r === 'support'; })) return false;
    if (user.disc) return false;
    return lget('intent.' + user.id, null) !== 'instructor';
  }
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
  /* Batch 2: one clear form with drop-down pickers (role → field → university → year), each list opens in place,
     the next one opens by itself, and the university list is searchable. Instructors then see how approval works. */
  function steps() { return st.path === 'doctor' ? [L('بياناتك', 'Your details'), L('طلب الانضمام', 'Application')] : [L('بياناتك', 'Your details'), L('ابدأ', 'Start')]; }
  function picker(key, label, icon, val, ph, enabled, list, search) {
    var open = st.open === key && enabled;
    return '<div class="pk' + (open ? ' open' : '') + (enabled ? '' : ' dis') + (val ? ' has' : '') + '">' +
      '<span class="pk-l" id="pk-l-' + key + '">' + label + '</span>' +
      '<button type="button" class="pk-f" data-onb="pk" data-v="' + key + '" aria-expanded="' + open + '" aria-haspopup="listbox" aria-labelledby="pk-l-' + key + '"' + (enabled ? '' : ' disabled') + '>' +
        '<span class="pk-ic">' + ic(icon) + '</span><span class="pk-v">' + (val || '<span class="muted">' + ph + '</span>') + '</span><span class="pk-ch">' + ic('chev') + '</span></button>' +
      (open ? '<div class="pk-pop" role="listbox" aria-labelledby="pk-l-' + key + '">' + (search || '') + '<div class="pk-list scroll">' + list + '</div></div>' : '') + '</div>';
  }
  function opt(act, v, on, icon, k, t, sub) {
    return '<button type="button" role="option" class="pk-o' + (on ? ' on' : '') + '" data-onb="' + act + '" data-v="' + v + '" aria-selected="' + on + '">' +
      (icon ? '<span class="uic ' + (k || 'k-mint') + '">' + ic(icon) + '</span>' : '') + '<span class="t"><b>' + t + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + (on ? ic('checkc', 's tick') : '') + '</button>';
  }
  function body() {
    var doc = st.path === 'doctor';
    if (st.step === 0) {
      var dd = disc(st.disc), uu = REF.universities.find(function (x) { return x.id === st.uni; });
      var g = REF.groupOf[st.disc] || 'any', q = st.q.trim().toLowerCase();
      var unis = REF.universities.filter(function (u) { return (g === 'any' || u.groups.indexOf(g) >= 0) && (!q || (u.name.join(' ') + ' ' + u.city.join(' ')).toLowerCase().indexOf(q) >= 0); });
      var ready = st.path && st.disc && st.uni && (doc || st.stage !== null);
      return head(L('أهلاً ' + esc(H.firstName()) + ' 👋', 'Welcome ' + esc(H.firstName()) + ' 👋'), L('أكمل بياناتك لنرتّب لك فارموسيا حسب تخصصك. يمكنك تعديلها لاحقاً من حسابك.', 'Complete your details so Pharmosia fits your field. You can change them later in your account.')) +
        '<div class="pk-form">' +
        picker('path', L('أنا', 'I am'), st.path === 'doctor' ? 'teacher' : 'user', st.path ? '<b>' + (doc ? L('أستاذ', 'Instructor') : L('طالب', 'Student')) + '</b>' : '', L('طالب أم أستاذ؟', 'Student or instructor?'), true,
          opt('path', 'student', st.path === 'student', 'user', 'k-mint', L('طالب', 'Student'), L('أتعلّم من كورسات الأساتذة · تفعيل بكود', 'I learn from instructors’ courses · activate with a code')) +
          opt('path', 'doctor', st.path === 'doctor', 'teacher', 'k-gold', L('أستاذ', 'Instructor'), L('أنشر كورساتي · طلب انضمام تراجعه الإدارة', 'I publish courses · an application reviewed by the team'))) +
        picker('disc', doc ? L('التخصص الذي تدرّسه', 'Field you teach') : L('التخصص', 'Field of study'), dd ? dd.icon : 'book', dd ? '<b>' + tx(dd.name) + '</b>' : '', L('اختر تخصصك', 'Choose your field'), !!st.path,
          REF.disciplines.map(function (x) { return opt('disc', x.id, st.disc === x.id, x.icon, x.k, tx(x.name)); }).join('')) +
        picker('uni', doc ? L('جهة العمل', 'Workplace') : L('الجامعة', 'University'), 'building', uu ? '<b>' + tx(uu.name) + '</b><span class="xs muted">' + tx(uu.city) + '</span>' : '', L('اختر الجامعة', 'Choose your university'), !!st.disc,
          unis.length ? unis.map(function (u) { return opt('uni', u.id, st.uni === u.id, null, null, tx(u.name), tx(u.city)); }).join('') : '<p class="small muted pk-none">' + L('لا نتائج — جرّب اسم المدينة.', 'No results — try the city name.') + '</p>',
          '<div class="fld pk-q">' + ic('search') + '<input id="onb-q" type="search" dir="auto" value="' + esc(st.q) + '" placeholder="' + L('ابحث باسم الجامعة أو المدينة…', 'Search by university or city…') + '" autocomplete="off"></div>') +
        (doc ? '' : picker('stage', L('المرحلة', 'Year'), 'cap', st.stage !== null ? '<b>' + tx(REF.stages[st.stage]) + '</b>' : '', L('اختر مرحلتك', 'Choose your year'), !!st.disc,
          (st.disc ? REF.stagesFor(st.disc) : []).map(function (i) { return opt('stage', i, st.stage === i, null, null, tx(REF.stages[i])); }).join(''))) +
        '</div>' + nav(ready, doc ? L('متابعة', 'Continue') : L('ابدأ التعلّم', 'Start learning'), doc ? 'next' : 'finish-s');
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
    if (a === 'pk') { st.open = st.open === v ? null : v; st.q = ''; paint(st.open === 'uni' ? '#onb-q' : null); return; }
    if (a === 'path') { st.path = v; st.open = st.disc ? null : 'disc'; paint(); return; }
    if (a === 'disc') { if (st.disc !== v) { st.disc = v; var u = REF.universities.find(function (x) { return x.id === st.uni; }), g = REF.groupOf[v]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) st.uni = null; if (st.stage !== null && REF.stagesFor(v).indexOf(st.stage) < 0) st.stage = null; } st.open = st.uni ? null : 'uni'; st.q = ''; paint(st.open === 'uni' ? '#onb-q' : null); return; }
    if (a === 'uni') { st.uni = v; st.q = ''; st.open = st.path !== 'doctor' && st.stage === null ? 'stage' : null; paint(); return; }
    if (a === 'stage') { st.stage = +v; st.open = null; paint(); return; }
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
