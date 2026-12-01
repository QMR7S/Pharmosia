/* Pharmosia — Stage 1: sign-in & registration.
   Front-end only. Real authentication happens server-side (see
   docs/STAGE1_REGISTRATION.md). While API.ready is false the screen runs in
   preview mode: nothing is sent anywhere and Google/Telegram are simulated. */
'use strict';
(function () {
  var REF = window.REF, ic = window.ic;
  var API = {
    ready: false,                                   // flip once the Workers auth API exists
    googleStart: '/api/auth/google/start',          // OIDC (state + nonce + PKCE) handled by the server
    login: '/api/auth/login',
    signup: '/api/auth/signup',
    reset: '/api/auth/password-reset',
    uniRequest: '/api/universities/requests'
  };

  /* ---------- state ---------- */
  function load(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('ph.' + k, v); } catch (e) { /* storage unavailable */ } }
  var S = {
    lang: load('lang', 'ar'), theme: load('theme', (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'),
    mode: location.hash === '#signup' ? 'signup' : 'login', step: 1, loginBy: 'email', signBy: 'email',
    f: { id: '', pw: '', name: '', email: '', phone: '', spw: '', spw2: '', college: '' },
    remember: true, showPw: false, google: null, role: null, disc: null, uni: null, uniPending: null, stage: null, title: null,
    agree: { terms: false, privacy: false, instr: false, news: false }, err: {}, busy: false, done: null,
    combo: { open: false, q: '', hl: 0 }
  };
  function L(a, e) { return S.lang === 'ar' ? a : e; }
  function tx(p) { return p ? (S.lang === 'ar' ? p[0] : p[1]) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  var GMARK = '<svg class="gmark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';

  /* ---------- validation ---------- */
  var RX = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, phone: /^(?:\+?964|0)?7[3-9]\d{8}$/ };
  function digits(s) { return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[\s-]/g, ''); }
  function pwScore(p) { var r = pwRules(p); return r.filter(function (x) { return x.ok; }).length; }
  function pwRules(p) {
    return [
      { ok: p.length >= 8, t: L('٨ أحرف أو أكثر', '8+ characters') },
      { ok: /\d/.test(p), t: L('رقم', 'a number') },
      { ok: /[A-Za-z؀-ۿ]/.test(p), t: L('حرف', 'a letter') },
      { ok: /[^A-Za-z0-9؀-ۿ\s]/.test(p) || p.length >= 12, t: L('رمز أو ١٢ حرفاً', 'symbol or 12+') }
    ];
  }
  function vLogin() {
    var e = {}, id = S.f.id.trim();
    if (!id) e.id = L('أدخل ' + (S.loginBy === 'email' ? 'بريدك الإلكتروني' : 'رقم هاتفك'), 'Enter your ' + (S.loginBy === 'email' ? 'email' : 'phone number'));
    else if (S.loginBy === 'email' && !RX.email.test(id)) e.id = L('صيغة البريد غير صحيحة', 'That email doesn’t look right');
    else if (S.loginBy === 'phone' && !RX.phone.test(digits(id))) e.id = L('أدخل رقماً عراقياً صحيحاً مثل 07701234567', 'Enter a valid Iraqi number, e.g. 07701234567');
    if (!S.f.pw) e.pw = L('أدخل كلمة المرور', 'Enter your password');
    return e;
  }
  function vStep() {
    var e = {};
    if (S.step === 1 && !S.google) {
      var n = S.f.name.trim();
      if (n.length < 3) e.name = L('أدخل اسمك الكامل (٣ أحرف على الأقل)', 'Enter your full name (3+ characters)');
      if (S.signBy === 'email') { if (!RX.email.test(S.f.email.trim())) e.email = L('أدخل بريداً إلكترونياً صحيحاً', 'Enter a valid email'); }
      else if (!RX.phone.test(digits(S.f.phone))) e.phone = L('أدخل رقماً عراقياً صحيحاً مثل 07701234567', 'Enter a valid Iraqi number, e.g. 07701234567');
      if (pwScore(S.f.spw) < 3) e.spw = L('اختر كلمة مرور أقوى', 'Choose a stronger password');
      if (!S.f.spw2 || S.f.spw2 !== S.f.spw) e.spw2 = L('كلمتا المرور غير متطابقتين', 'Passwords don’t match');
    }
    if (S.step === 2 && !S.role) e.role = L('اختر نوع حسابك للمتابعة', 'Choose an account type to continue');
    if (S.step === 3) {
      if (!S.disc) e.disc = L('اختر تخصصك', 'Choose your field');
      if (!S.uni) e.uni = L('اختر جامعتك أو أضفها إن لم تكن في القائمة', 'Choose your university, or add it if it’s missing');
      if (S.role === 'student' && S.stage === null) e.stage = L('اختر مرحلتك الدراسية', 'Choose your year');
      if (S.role === 'doctor' && !S.title) e.title = L('اختر لقبك العلمي', 'Choose your academic title');
    }
    if (S.step === 4) {
      if (!S.agree.terms || !S.agree.privacy || (S.role === 'doctor' && !S.agree.instr)) e.agree = L('يجب الموافقة على البنود المطلوبة لإنشاء الحساب', 'Please accept the required items to create your account');
    }
    return e;
  }

  /* ---------- small builders ---------- */
  function errHtml(k) { return S.err[k] ? '<p class="err" id="e-' + k + '" role="alert">' + ic('warn') + esc(S.err[k]) + '</p>' : ''; }
  function described(k) { return S.err[k] ? ' aria-invalid="true" aria-describedby="e-' + k + '"' : ''; }
  function field(o) {
    var bad = S.err[o.k] ? ' bad' : '';
    return '<div class="field"><label class="lab" for="f-' + o.k + '">' + o.label + (o.opt ? ' <span class="opt">' + L('(اختياري)', '(optional)') + '</span>' : '') + '</label>' +
      '<div class="fld' + bad + '">' + (o.icon ? ic(o.icon) : '') + (o.pre ? '<span class="pre">' + o.pre + '</span>' : '') +
      '<input id="f-' + o.k + '" data-f="' + (o.f || o.k) + '" type="' + (o.type || 'text') + '"' + (o.ltr ? ' class="ltr" dir="ltr"' : '') +
      ' value="' + esc(o.val) + '" placeholder="' + esc(o.ph || '') + '" autocomplete="' + (o.ac || 'off') + '"' + (o.im ? ' inputmode="' + o.im + '"' : '') + described(o.k) + (o.max ? ' maxlength="' + o.max + '"' : '') + '>' +
      (o.after || '') + '</div>' + (o.extra || '') + errHtml(o.k) + '</div>';
  }
  function chk(k, html, req, disabled) {
    return '<label class="chk"><input type="checkbox" data-agree="' + k + '"' + (S.agree[k] ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t">' + html + (req ? ' <span class="req" aria-label="' + L('مطلوب', 'required') + '">*</span>' : '') + '</span></label>';
  }
  function seg(name, val, opts) {
    return '<div class="seg full" role="group">' + opts.map(function (o) { return '<button type="button" data-seg="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (val === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }

  /* ---------- views ---------- */
  function topBar() {
    return '<header class="auth-top"><a class="brand" href="/" aria-label="Pharmosia — ' + L('الصفحة الرئيسية', 'home') + '"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<div class="row"><div class="lang glass" role="group" aria-label="' + L('اللغة', 'Language') + '"><button type="button" data-act="lang" data-v="ar" aria-pressed="' + (S.lang === 'ar') + '" lang="ar">ع</button><button type="button" data-act="lang" data-v="en" aria-pressed="' + (S.lang === 'en') + '" lang="en">EN</button></div>' +
      '<button type="button" class="ibtn glass" data-act="theme" aria-label="' + L('تبديل الوضع الفاتح أو الداكن', 'Toggle light or dark mode') + '">' + ic(S.theme === 'dark' ? 'sun' : 'moon') + '</button></div></header>';
  }

  function googleBtn(intent) {
    return '<button type="button" class="gbtn-google" data-act="google" data-intent="' + intent + '"' + (S.busy === 'google' ? ' aria-busy="true" disabled' : '') + '>' +
      '<span class="rec">' + L('موصى به', 'Recommended') + '</span>' + GMARK +
      '<span>' + (S.busy === 'google' ? L('جارٍ الاتصال بـ Google…', 'Connecting to Google…') : (intent === 'login' ? L('المتابعة باستخدام Google', 'Continue with Google') : L('إنشاء حساب باستخدام Google', 'Sign up with Google'))) + '</span></button>' +
      '<div class="why-google"><span>' + ic('shield') + L('بدون كلمة مرور جديدة', 'No new password') + '</span><span>' + ic('checkc') + L('بريد موثّق تلقائياً', 'Email verified automatically') + '</span><span>' + ic('clock') + L('أسرع بخطوة كاملة', 'One step faster') + '</span></div>';
  }

  function loginView() {
    var id = S.loginBy === 'email'
      ? field({ k: 'id', label: L('البريد الإلكتروني', 'Email'), icon: 'mail', type: 'email', val: S.f.id, ph: 'name@example.com', ac: 'username', im: 'email', ltr: true })
      : field({ k: 'id', label: L('رقم الهاتف', 'Phone number'), pre: '+964', type: 'tel', val: S.f.id, ph: '770 123 4567', ac: 'tel', im: 'tel', ltr: true, max: 14 });
    return '<div class="seg full lg" role="tablist" aria-label="' + L('نوع النموذج', 'Form') + '">' +
      '<button type="button" role="tab" data-act="mode" data-v="login" aria-pressed="true" aria-selected="true">' + L('تسجيل الدخول', 'Sign in') + '</button>' +
      '<button type="button" role="tab" data-act="mode" data-v="signup" aria-pressed="false" aria-selected="false">' + L('إنشاء حساب', 'Create account') + '</button></div>' +
      '<div><h1 id="title">' + L('أهلاً بعودتك', 'Welcome back') + '</h1><p class="lead">' + L('سجّل دخولك لتكمل التعلّم من حيث توقفت.', 'Sign in to pick up where you left off.') + '</p></div>' +
      googleBtn('login') +
      '<div class="or">' + L('أو باستخدام', 'or use') + '</div>' +
      '<form class="form" data-form="login" novalidate>' + seg('loginBy', S.loginBy, [['email', L('البريد', 'Email')], ['phone', L('الهاتف', 'Phone')]]) + id +
      field({ k: 'pw', label: L('كلمة المرور', 'Password'), icon: 'lock', type: S.showPw ? 'text' : 'password', val: S.f.pw, ph: L('أدخل كلمة المرور', 'Enter your password'), ac: 'current-password',
        after: '<button type="button" class="eye" data-act="eye" aria-label="' + (S.showPw ? L('إخفاء كلمة المرور', 'Hide password') : L('إظهار كلمة المرور', 'Show password')) + '">' + ic(S.showPw ? 'eyeoff' : 'eye') + '</button>' }) +
      '<div class="row between"><label class="chk"><input type="checkbox" data-act="remember"' + (S.remember ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('تذكّر هذا الجهاز', 'Remember this device') + '</span></label>' +
      '<button type="button" class="linkbtn small" data-act="forgot">' + L('نسيت كلمة المرور؟', 'Forgot password?') + '</button></div>' +
      '<button type="submit" class="gbtn lg full"' + (S.busy === 'login' ? ' disabled aria-busy="true"' : '') + '>' + (S.busy === 'login' ? L('جارٍ التحقق…', 'Checking…') : L('تسجيل الدخول', 'Sign in')) + '</button></form>' +
      '<div class="alt-row"><button type="button" class="altbtn" data-act="telegram"><span class="tgdot">' + ic('tg') + '</span>' + L('تيليجرام', 'Telegram') + '</button>' +
      '<button type="button" class="altbtn" data-act="mode" data-v="signup">' + ic('plus') + L('حساب جديد', 'New account') + '</button></div>';
  }

  var STEPS = [['الحساب', 'Account'], ['نوع الحساب', 'Account type'], ['الدراسة والجامعة', 'Study & university'], ['الموافقة', 'Agreement']];
  function progress() {
    var h = '';
    for (var i = 1; i <= 4; i++) h += '<i class="' + (i <= S.step ? 'on' : '') + '"></i>';
    return '<div class="prog" aria-label="' + L('الخطوة ', 'Step ') + S.step + L(' من ٤', ' of 4') + '"><div class="hsteps" aria-hidden="true">' + h + '</div>' +
      '<div class="prog-l"><b>' + tx(STEPS[S.step - 1]) + '</b><span class="num ltr">' + S.step + ' / 4</span></div></div>';
  }

  function signupView() {
    var head = '<div class="seg full lg" role="tablist"><button type="button" role="tab" data-act="mode" data-v="login" aria-pressed="false" aria-selected="false">' + L('تسجيل الدخول', 'Sign in') + '</button>' +
      '<button type="button" role="tab" data-act="mode" data-v="signup" aria-pressed="true" aria-selected="true">' + L('إنشاء حساب', 'Create account') + '</button></div>' + progress();
    var body = [step1, step2, step3, step4][S.step - 1]();
    var nav = '<div class="nav-btns">' + (S.step > 1 ? '<button type="button" class="btn lg" data-act="back">' + ic('back', 'flip') + L('رجوع', 'Back') + '</button>' : '') +
      '<button type="submit" form="sf" class="gbtn lg"' + (S.busy === 'signup' ? ' disabled aria-busy="true"' : '') + '>' +
      (S.step < 4 ? L('متابعة', 'Continue') + ic('arrow', 'flip') : (S.busy === 'signup' ? L('جارٍ إنشاء الحساب…', 'Creating account…') : L('إنشاء الحساب', 'Create account'))) + '</button></div>';
    return head + '<form id="sf" class="form" data-form="signup" novalidate>' + body + '</form>' + nav;
  }

  function step1() {
    if (S.google) {
      return '<div><h1 id="title">' + L('تم ربط حساب Google', 'Google account connected') + '</h1><p class="lead">' + L('أكمل ثلاث خطوات قصيرة لتجهيز حسابك.', 'Three short steps to finish setting up.') + '</p></div>' +
        '<div class="li glass card tight"><span class="av s56">' + esc(S.google.initials) + '</span><div class="t"><b>' + esc(S.google.name) + '</b><span class="ltr">' + esc(S.google.email) + '</span></div><span class="pill k-green"><i>' + ic('check') + '</i>' + L('موثّق', 'Verified') + '</span></div>' +
        '<button type="button" class="linkbtn small" data-act="ungoogle">' + L('استخدام حساب آخر', 'Use a different account') + '</button>';
    }
    var r = pwRules(S.f.spw), sc = pwScore(S.f.spw);
    var meter = '<div class="pw-meter s' + (S.f.spw ? sc : 0) + '" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="pw-rules">' + r.map(function (x) { return '<span class="' + (x.ok ? 'ok' : '') + '">' + ic(x.ok ? 'checkc' : 'minusc') + x.t + '</span>'; }).join('') + '</div>';
    return '<div><h1 id="title">' + L('أنشئ حسابك', 'Create your account') + '</h1><p class="lead">' + L('الطريقة الأسرع: سجّل بحساب Google بنقرة واحدة.', 'Fastest: sign up with your Google account in one tap.') + '</p></div>' +
      googleBtn('signup') + '<div class="or">' + L('أو أنشئ حساباً يدوياً', 'or sign up manually') + '</div>' +
      field({ k: 'name', label: L('الاسم الكامل', 'Full name'), icon: 'user', val: S.f.name, ph: L('كما سيظهر في ملفك الشخصي', 'As it will appear on your profile'), ac: 'name', max: 60 }) +
      seg('signBy', S.signBy, [['email', L('البريد', 'Email')], ['phone', L('الهاتف', 'Phone')]]) +
      (S.signBy === 'email' ? field({ k: 'email', label: L('البريد الإلكتروني', 'Email'), icon: 'mail', type: 'email', val: S.f.email, ph: 'name@example.com', ac: 'email', im: 'email', ltr: true })
        : field({ k: 'phone', label: L('رقم الهاتف', 'Phone number'), pre: '+964', type: 'tel', val: S.f.phone, ph: '770 123 4567', ac: 'tel', im: 'tel', ltr: true, max: 14, extra: '<p class="hint">' + L('سنرسل رمز تحقق برسالة قصيرة.', 'We’ll send a verification code by SMS.') + '</p>' })) +
      field({ k: 'spw', label: L('كلمة المرور', 'Password'), icon: 'lock', type: S.showPw ? 'text' : 'password', val: S.f.spw, ph: L('٨ أحرف على الأقل', 'At least 8 characters'), ac: 'new-password',
        after: '<button type="button" class="eye" data-act="eye" aria-label="' + (S.showPw ? L('إخفاء كلمة المرور', 'Hide password') : L('إظهار كلمة المرور', 'Show password')) + '">' + ic(S.showPw ? 'eyeoff' : 'eye') + '</button>', extra: '<div id="meter">' + meter + '</div>' }) +
      field({ k: 'spw2', label: L('تأكيد كلمة المرور', 'Confirm password'), icon: 'lock', type: S.showPw ? 'text' : 'password', val: S.f.spw2, ph: L('أعد كتابة كلمة المرور', 'Re-type your password'), ac: 'new-password' });
  }

  function step2() {
    function card(v, icon, k, t, d) {
      return '<button type="button" class="role" role="radio" aria-checked="' + (S.role === v) + '" data-act="role" data-v="' + v + '"><span class="ti ' + k + '">' + ic(icon, 'l') + '</span><span class="grow"><b>' + t + '</b><span>' + d + '</span></span><span class="go">' + ic(S.role === v ? 'check' : 'arrow', S.role === v ? '' : 'flip') + '</span></button>';
    }
    return '<div><h1 id="title">' + L('كيف ستستخدم فارموسيا؟', 'How will you use Pharmosia?') + '</h1><p class="lead">' + L('يحدد هذا ما تراه بعد تسجيل الدخول. يمكن للأستاذ أن يتعلّم أيضاً.', 'This decides what you see after signing in. Instructors can learn too.') + '</p></div>' +
      '<div class="stack" role="radiogroup" aria-labelledby="title"' + described('role') + '>' +
      card('student', 'cap', 'k-mint', L('طالب', 'Student'), L('تصفّح الكورسات، فعّل اشتراكك بكود، وتابع تقدّمك.', 'Browse courses, activate with a code and track progress.')) +
      card('doctor', 'teacher', 'k-gold', L('دكتور / أستاذ', 'Doctor / Instructor'), L('انشر كورساتك وأدِر مشتركيك من الاستوديو بعد الموافقة.', 'Publish courses and manage subscribers from the studio after approval.')) + '</div>' +
      errHtml('role') +
      (S.role === 'doctor' ? '<div class="alert k-gold">' + '<span class="ic">' + ic('info') + '</span><div><b>' + L('حساب الأستاذ يمرّ بمراجعة', 'Instructor accounts are reviewed') + '</b><br><span class="small">' + L('بعد إنشاء الحساب ترسل طلب الانضمام مع وثائقك. عند الموافقة يصدر لك كود تفعيل سنوي يفتح الاستوديو والكورسات.', 'After sign-up you send a join request with your documents. Once approved you receive an annual activation code that unlocks the studio.') + '</span></div></div>' : '');
  }

  var TITLES = [['معيد / مدرّس مساعد', 'Teaching assistant'], ['مدرّس', 'Lecturer'], ['أستاذ مساعد', 'Assistant professor'], ['أستاذ', 'Professor'], ['طبيب / اختصاص ممارس', 'Practising specialist'], ['مدرّب معتمد', 'Certified trainer']];
  function uniName(id) { if (id === 'pending') return S.uniPending ? S.uniPending.name : ''; var u = REF.universities.find(function (x) { return x.id === id; }); return u ? tx(u.name) : ''; }
  function uniList() {
    var d = REF.disciplines.find(function (x) { return x.id === S.disc; }), grp = d ? d.group : 'any';
    var q = S.combo.q.trim().toLowerCase();
    return REF.universities.filter(function (u) {
      if (grp !== 'any' && u.groups.indexOf(grp) < 0) return false;
      if (!q) return true;
      return (u.name[0] + ' ' + u.name[1] + ' ' + u.city[0] + ' ' + u.city[1]).toLowerCase().indexOf(q) >= 0;
    });
  }
  function hl(s) {
    var q = S.combo.q.trim(); if (!q) return esc(s);
    var i = s.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(s);
    return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length));
  }
  function comboList() {
    var list = uniList(), h = '', idx = 0;
    [['gov', L('جامعات حكومية', 'Public universities')], ['priv', L('جامعات وكليات أهلية', 'Private universities & colleges')]].forEach(function (g) {
      var items = list.filter(function (u) { return u.type === g[0]; });
      if (!items.length) return;
      h += '<div class="combo-grp" role="presentation">' + g[1] + ' · <span class="num">' + items.length + '</span></div>';
      items.forEach(function (u) {
        h += '<button type="button" class="opt' + (idx === S.combo.hl ? ' hl' : '') + '" role="option" id="opt-' + idx + '" data-act="pickuni" data-v="' + u.id + '" aria-selected="' + (S.uni === u.id) + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + hl(tx(u.name)) + '</b><span>' + esc(tx(u.city)) + '</span></span>' + (S.uni === u.id ? ic('check') : '') + '</button>';
        idx++;
      });
    });
    if (!list.length) h = '<div class="combo-empty">' + L('لا توجد نتائج مطابقة.', 'No matches.') + '</div>';
    return h + '<button type="button" class="combo-add" data-act="adduni">' + ic('plus') + '<span class="grow">' + (S.combo.q.trim() ? L('إضافة «' + esc(S.combo.q.trim()) + '» كجامعة جديدة', 'Add “' + esc(S.combo.q.trim()) + '” as a new university') : L('لم تجد جامعتك؟ أضفها', 'Can’t find yours? Add it')) + '</span></button>';
  }
  function step3() {
    var d = REF.disciplines.find(function (x) { return x.id === S.disc; });
    var discs = '<div class="disc-grid" role="radiogroup" aria-label="' + L('التخصص', 'Field') + '"' + described('disc') + '>' + REF.disciplines.map(function (x) {
      return '<button type="button" class="disc" role="radio" aria-checked="' + (S.disc === x.id) + '" data-act="disc" data-v="' + x.id + '"><span class="di ' + x.k + '">' + ic(x.icon) + '</span>' + tx(x.name) + '</button>';
    }).join('') + '</div>';
    var count = d ? uniList().length : 0;
    var combo = '<div class="field"><span class="lab" id="uni-l">' + (S.role === 'doctor' ? L('الجامعة أو جهة العمل', 'University / affiliation') : L('الجامعة', 'University')) + '</span>' +
      '<div class="combo"><button type="button" class="fld combo-btn' + (S.err.uni ? ' bad' : '') + '" data-act="combo" aria-haspopup="listbox" aria-expanded="' + S.combo.open + '" aria-labelledby="uni-l"' + (d ? '' : ' disabled') + described('uni') + '>' + ic('building') +
      '<span class="val' + (S.uni ? '' : ' ph') + '">' + (S.uni ? esc(uniName(S.uni)) : (d ? L('اختر من ' + count + ' جامعة في تخصص ' + tx(d.name), 'Choose from ' + count + ' universities offering ' + tx(d.name)) : L('اختر التخصص أولاً', 'Choose a field first'))) + '</span>' + ic('chev') + '</button>' +
      (S.combo.open ? '<div class="combo-pop" id="combo-pop"><div class="fld">' + ic('search') + '<input id="uni-q" type="search" role="combobox" aria-expanded="true" aria-controls="uni-list" aria-autocomplete="list" aria-activedescendant="opt-' + S.combo.hl + '" placeholder="' + L('ابحث باسم الجامعة أو المحافظة…', 'Search by name or governorate…') + '" value="' + esc(S.combo.q) + '" autocomplete="off"></div>' +
        '<div class="combo-list" id="uni-list" role="listbox" aria-labelledby="uni-l">' + comboList() + '</div></div>' : '') +
      '</div>' + (S.uni === 'pending' ? '<div class="uni-pending"><span class="pill k-gold"><i>' + ic('clock') + '</i>' + L('قيد المراجعة', 'Pending review') + '</span><span class="small muted">' + L('يمكنك المتابعة الآن، وسنثبّتها بعد التحقق.', 'You can continue now; we’ll confirm it after checking.') + '</span></div>' : '') + errHtml('uni') + '</div>';
    var extra = S.role === 'doctor'
      ? '<div class="field"><label class="lab" for="f-title">' + L('اللقب العلمي', 'Academic title') + '</label><div class="fld' + (S.err.title ? ' bad' : '') + '">' + ic('badge') + '<select id="f-title" data-sel="title"' + described('title') + '><option value="">' + L('اختر…', 'Choose…') + '</option>' + TITLES.map(function (t, i) { return '<option value="' + i + '"' + (S.title === String(i) ? ' selected' : '') + '>' + tx(t) + '</option>'; }).join('') + '</select>' + ic('chev') + '</div>' + errHtml('title') + '</div>'
      : '<div class="field"><label class="lab" for="f-stage">' + L('المرحلة الدراسية', 'Year of study') + '</label><div class="fld' + (S.err.stage ? ' bad' : '') + '">' + ic('cap') + '<select id="f-stage" data-sel="stage"' + described('stage') + '><option value="">' + L('اختر…', 'Choose…') + '</option>' + REF.stages.map(function (t, i) { return '<option value="' + i + '"' + (S.stage === String(i) ? ' selected' : '') + '>' + tx(t) + '</option>'; }).join('') + '</select>' + ic('chev') + '</div>' + errHtml('stage') + '</div>';
    return '<div><h1 id="title">' + L('الدراسة والجامعة', 'Study & university') + '</h1><p class="lead">' + (S.role === 'doctor' ? L('اختصاصك وجهة عملك يظهران في ملفك المهني.', 'Your field and affiliation appear on your professional profile.') : L('نعرض لك الكورسات المناسبة لتخصصك ومرحلتك.', 'We’ll show courses that match your field and year.')) + '</p></div>' +
      '<div><span class="lab">' + L('التخصص', 'Field') + '</span>' + discs + errHtml('disc') + '</div>' + combo +
      '<div class="form g2">' + extra + field({ k: 'college', label: L('الكلية', 'College'), opt: true, icon: 'book', val: S.f.college, ph: L('مثال: كلية الصيدلة', 'e.g. College of Pharmacy'), max: 80 }) + '</div>';
  }

  function step4() {
    var doc = S.role === 'doctor';
    return '<div><h1 id="title">' + L('الموافقة والخصوصية', 'Agreement & privacy') + '</h1><p class="lead">' + L('اقرأ الملخص قبل الموافقة. النص الكامل متاح بنقرة.', 'Read the summary before agreeing. Full text is one tap away.') + '</p></div>' +
      '<div class="agree' + (S.err.agree ? ' bad' : '') + '"' + described('agree') + '>' +
      chk('terms', L('أوافق على <button type="button" class="linkbtn" data-act="doc" data-v="terms">شروط الاستخدام</button> وسياسة الاشتراك بأكواد التفعيل.', 'I agree to the <button type="button" class="linkbtn" data-act="doc" data-v="terms">Terms of use</button> and activation-code policy.'), true) +
      chk('privacy', L('قرأت <button type="button" class="linkbtn" data-act="doc" data-v="privacy">سياسة الخصوصية</button> وأوافق على معالجة بياناتي لتشغيل حسابي.', 'I have read the <button type="button" class="linkbtn" data-act="doc" data-v="privacy">Privacy policy</button> and agree to my data being used to run my account.'), true) +
      (doc ? chk('instr', L('أوافق على <button type="button" class="linkbtn" data-act="doc" data-v="instr">اتفاقية الأستاذ</button>: صحة الوثائق، ملكية المحتوى، والتواصل الخارجي مع الطلاب.', 'I accept the <button type="button" class="linkbtn" data-act="doc" data-v="instr">Instructor agreement</button>: genuine documents, content ownership and external contact with students.'), true) : '') +
      chk('news', L('أرغب بتلقي إشعارات الكورسات الجديدة والعروض.', 'Send me news about new courses and offers.'), false) +
      '</div>' + errHtml('agree') +
      '<div class="alert k-sky"><span class="ic">' + ic('shield') + '</span><div class="small">' + L('لا نبيع بياناتك ولا نعرض رقم هاتفك للطلاب أو الأساتذة دون إذنك. يمكنك حذف حسابك في أي وقت من الإعدادات.', 'We never sell your data or show your phone number without your permission. You can delete your account anytime in settings.') + '</div></div>';
  }

  function doneView() {
    var d = S.done;
    if (d.kind === 'login') {
      return '<div class="done-ic">' + ic('check') + '</div><div><h1 id="title">' + L('أهلاً بعودتك', 'Welcome back') + '</h1><p class="lead">' + L('تم التحقق من حسابك. ستنتقل إلى لوحة التعلّم.', 'You’re signed in. Taking you to your dashboard.') + '</p></div>' +
        '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><div class="small">' + L('نسخة معاينة: لوحة الطالب هي المرحلة القادمة من البناء.', 'Preview build: the student dashboard is the next stage.') + '</div></div>' +
        '<button type="button" class="btn lg full" data-act="restart">' + ic('back', 'flip') + L('العودة لتسجيل الدخول', 'Back to sign in') + '</button>';
    }
    var disc = REF.disciplines.find(function (x) { return x.id === S.disc; });
    var summary = '<dl class="kv glass card tight"><dt>' + L('الاسم', 'Name') + '</dt><dd>' + esc(d.name) + '</dd><dt>' + L('التخصص', 'Field') + '</dt><dd>' + esc(tx(disc && disc.name)) + '</dd><dt>' + L('الجامعة', 'University') + '</dt><dd>' + esc(uniName(S.uni)) + (S.uni === 'pending' ? ' <span class="pill k-gold plain">' + L('قيد المراجعة', 'Pending') + '</span>' : '') + '</dd>' +
      (S.role === 'student' ? '<dt>' + L('المرحلة', 'Year') + '</dt><dd>' + esc(tx(REF.stages[+S.stage])) + '</dd>' : '<dt>' + L('اللقب', 'Title') + '</dt><dd>' + esc(tx(TITLES[+S.title])) + '</dd>') + '</dl>';
    function stp(cls, n, t, s) { return '<div class="step ' + cls + '"><div class="sn">' + (cls === 'done' ? ic('check') : n) + '</div><div class="sc"><b>' + t + '</b><span>' + s + '</span></div></div>'; }
    if (S.role === 'doctor') {
      return '<div class="done-ic gold">' + ic('teacher') + '</div><div><h1 id="title">' + L('تم إنشاء حساب الأستاذ', 'Instructor account created') + '</h1><p class="lead">' + L('خطوتك التالية: إرسال طلب الانضمام لفتح الاستوديو.', 'Next: send your join request to unlock the studio.') + '</p></div>' + summary +
        '<div class="steps">' + stp('done', 1, L('إنشاء الحساب', 'Create account'), L('اكتمل الآن', 'Done just now')) + stp('now', 2, L('طلب الانضمام والوثائق', 'Join request & documents'), L('الشهادة، الهوية المهنية، نموذج من المحتوى', 'Degree, professional ID, content sample')) +
        stp('', 3, L('مراجعة الإدارة', 'Review'), L('عادةً خلال ٢–٣ أيام عمل', 'Usually 2–3 working days')) + stp('', 4, L('كود التفعيل السنوي', 'Annual activation code'), L('يفتح الاستوديو لمدة ٣٦٥ يوماً', 'Unlocks the studio for 365 days')) + stp('', 5, L('فتح الكورسات', 'Open courses'), L('انشر وأدِر مشتركيك', 'Publish and manage subscribers')) + '</div>' +
        '<button type="button" class="gbtn lg full" data-act="next-stage">' + L('متابعة طلب الانضمام', 'Continue to join request') + ic('arrow', 'flip') + '</button>';
    }
    return '<div class="done-ic">' + ic('cap', 'xl') + '</div><div><h1 id="title">' + L('أهلاً بك في فارموسيا', 'Welcome to Pharmosia') + '</h1><p class="lead">' + L('تم إنشاء حسابك بنجاح.', 'Your account is ready.') + (d.via === 'email' ? ' ' + L('أرسلنا رابط تأكيد إلى بريدك.', 'We sent a confirmation link to your email.') : d.via === 'phone' ? ' ' + L('أرسلنا رمز تحقق إلى هاتفك.', 'We sent a code to your phone.') : '') + '</p></div>' + summary +
      '<div class="steps">' + stp('done', 1, L('إنشاء الحساب', 'Create account'), L('اكتمل', 'Done')) + stp('now', 2, L('أضف صورتك الشخصية', 'Add your photo'), L('يظهر في ملفك وتقييماتك', 'Shown on your profile and reviews')) + stp('', 3, L('اختر كورساً وفعّله بالكود', 'Pick a course & activate it'), L('تواصل مع الأستاذ واستلم كود التفعيل', 'Contact the instructor to receive your code')) + '</div>' +
      '<button type="button" class="gbtn lg full" data-act="next-stage">' + L('الدخول إلى المنصة', 'Go to the platform') + ic('arrow', 'flip') + '</button>';
  }

  function hero() {
    return '<section class="auth-hero" aria-label="' + L('عن فارموسيا', 'About Pharmosia') + '"><span class="eyebrow">' + ic('sparkle', 's') + L('منصة تعليمية عراقية متعددة التخصصات', 'Iraqi multi-discipline learning platform') + '</span>' +
      '<h2>' + L('تعلّم من الأساتذة <em>الذين يدرّسون مادتك</em>', 'Learn from the instructors <em>who teach your subject</em>') + '</h2>' +
      '<p class="lead">' + L('كورسات وملفات وتواصل مباشر مع الأستاذ عبر تيليجرام أو واتساب، لكل التخصصات الجامعية.', 'Courses, files and direct contact with your instructor on Telegram or WhatsApp — across every university field.') + '</p>' +
      '<p class="tagline">' + L('المعرفة بمنظور جديد', 'Knowledge. Evolved.') + '</p>' +
      '<div class="feats">' +
      '<div class="f"><span class="ti glass">' + ic('shield') + '</span><div><b>' + L('أساتذة موثّقون', 'Verified instructors') + '</b><span>' + L('كل أستاذ يُراجع قبل فتح كورساته.', 'Every instructor is reviewed before publishing.') + '</span></div></div>' +
      '<div class="f"><span class="ti glass">' + ic('key') + '</span><div><b>' + L('تفعيل بكود خاص', 'Private activation codes') + '</b><span>' + L('اشتراكك مرتبط بحسابك فقط.', 'Your subscription is tied to your account.') + '</span></div></div>' +
      '<div class="f"><span class="ti glass">' + ic('video') + '</span><div><b>' + L('فيديو وملفات واختبارات', 'Video, files & quizzes') + '</b><span>' + L('كل ما تحتاجه للمادة في مكان واحد.', 'Everything for the subject in one place.') + '</span></div></div></div>' +
      '<div class="preview" aria-hidden="true"><div class="pcard glass"><div class="pv cover cv-mint"><span class="pl">' + ic('play') + '</span></div><span class="pill k-mint plain">' + L('معاينة كورس', 'Course preview') + '</span><b>' + L('علم الأدوية — المرحلة الثالثة', 'Pharmacology — 3rd year') + '</b><div class="meta"><span>' + L('٤٢ درساً · ٢٦ ساعة', '42 lessons · 26 h') + '</span><span class="stars">' + ic('star') + '<span class="num">4.9</span></span></div></div>' +
      '<div class="ministack"><div class="mini glass"><span class="tgdot">' + ic('tg') + '</span>' + L('قناة تيليجرام لكل كورس', 'Telegram channel per course') + '</div><div class="mini glass"><span class="verified">' + ic('check') + '</span>' + L('مراجعة قبل النشر', 'Reviewed before publishing') + '</div></div></div></section>';
  }

  function footer() {
    return '<div class="auth-foot"><button type="button" data-act="doc" data-v="terms">' + L('الشروط', 'Terms') + '</button><button type="button" data-act="doc" data-v="privacy">' + L('الخصوصية', 'Privacy') + '</button><button type="button" data-act="help">' + L('المساعدة', 'Help') + '</button><span class="sec">' + ic('lock') + L('اتصال مشفّر', 'Encrypted connection') + '</span></div>';
  }

  /* ---------- render ---------- */
  function render(focusSel) {
    var h = document.documentElement;
    h.lang = S.lang; h.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; h.dataset.theme = S.theme;
    document.title = (S.mode === 'login' ? L('تسجيل الدخول', 'Sign in') : L('إنشاء حساب', 'Create account')) + ' | Pharmosia فارموسيا';
    $('.skip').textContent = L('انتقل إلى نموذج التسجيل', 'Skip to the form');
    var inner = S.done ? doneView() : (S.mode === 'login' ? loginView() : signupView());
    $('#app').innerHTML = '<div class="auth">' + topBar() + '<main class="auth-body"><section id="card" class="auth-card glass enter" aria-labelledby="title">' + inner + footer() + '</section>' + hero() + '</main></div>';
    if (focusSel) { var el = $(focusSel); if (el) el.focus(); }
  }
  function refreshCombo() {
    var l = $('#uni-list'); if (l) l.innerHTML = comboList();
    var q = $('#uni-q'); if (q) q.setAttribute('aria-activedescendant', 'opt-' + S.combo.hl);
    var o = $('#opt-' + S.combo.hl); if (o) o.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- overlays ---------- */
  function toast(msg, icon) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span class="ic">' + ic(icon || 'check', 's') + '</span>' + esc(msg);
    $('#layer').appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  var lastFocus = null;
  function dialog(html, cls, onMount) {
    lastFocus = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="dlg ' + (cls || '') + '" role="dialog" aria-modal="true" aria-labelledby="dlg-t">' + html + '</div>';
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-close]')) close(); });
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { var f = ov.querySelectorAll('button,input,select,textarea,a[href]'); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } }
    });
    function close() { ov.remove(); if (lastFocus && lastFocus.isConnected) lastFocus.focus(); }
    $('#layer').appendChild(ov);
    var first = ov.querySelector('input,select,textarea,button:not([data-close])') || ov.querySelector('button'); if (first) first.focus();
    if (onMount) onMount(ov, close);
    return close;
  }
  function dlgHead(icon, k, t, s) { return '<div class="dlg-h"><span class="si ' + k + '">' + ic(icon, 'l') + '</span><div class="grow"><h2 id="dlg-t">' + t + '</h2>' + (s ? '<p>' + s + '</p>' : '') + '</div><button type="button" class="ibtn sm" data-close aria-label="' + L('إغلاق', 'Close') + '">' + ic('x') + '</button></div>'; }

  var GOVS = ['بغداد|Baghdad', 'البصرة|Basrah', 'نينوى|Nineveh', 'أربيل|Erbil', 'السليمانية|Sulaymaniyah', 'دهوك|Duhok', 'كركوك|Kirkuk', 'الأنبار|Anbar', 'صلاح الدين|Salah al-Din', 'ديالى|Diyala', 'بابل|Babylon', 'كربلاء|Karbala', 'النجف|Najaf', 'القادسية|Al-Qadisiyah', 'واسط|Wasit', 'ميسان|Maysan', 'ذي قار|Dhi Qar', 'المثنى|Muthanna', 'حلبجة|Halabja'];
  function addUniDialog() {
    S.combo.open = false;
    var pre = S.combo.q.trim();
    dialog(dlgHead('building', 'k-mint', L('إضافة جامعة', 'Add a university'), L('تُراجع الإضافة خلال ٤٨ ساعة وتظهر للجميع بعد التحقق. يمكنك إكمال التسجيل الآن.', 'Reviewed within 48 h and shown to everyone after checking. You can finish signing up now.')) +
      '<form class="form" id="uniF" novalidate>' +
      '<div class="field"><label class="lab" for="u-n">' + L('اسم الجامعة أو الكلية', 'University or college name') + '</label><div class="fld">' + ic('building') + '<input id="u-n" value="' + esc(pre) + '" maxlength="100" placeholder="' + L('الاسم الرسمي الكامل', 'Full official name') + '"></div><p class="err" id="u-e" hidden>' + ic('warn') + L('أدخل الاسم الرسمي (٤ أحرف على الأقل)', 'Enter the official name (4+ characters)') + '</p></div>' +
      '<div class="form g2"><div class="field"><label class="lab" for="u-g">' + L('المحافظة', 'Governorate') + '</label><div class="fld">' + ic('pin') + '<select id="u-g">' + GOVS.map(function (g) { var p = g.split('|'); return '<option value="' + p[1] + '">' + (S.lang === 'ar' ? p[0] : p[1]) + '</option>'; }).join('') + '</select>' + ic('chev') + '</div></div>' +
      '<div class="field"><span class="lab">' + L('النوع', 'Type') + '</span>' + '<div class="seg full" role="group" id="u-t"><button type="button" data-t="gov" aria-pressed="true">' + L('حكومية', 'Public') + '</button><button type="button" data-t="priv" aria-pressed="false">' + L('أهلية', 'Private') + '</button></div></div></div>' +
      '<div class="field"><label class="lab" for="u-w">' + L('الموقع الرسمي', 'Official website') + ' <span class="opt">' + L('(اختياري)', '(optional)') + '</span></label><div class="fld">' + ic('globe') + '<input id="u-w" class="ltr" dir="ltr" placeholder="https://" maxlength="120"></div></div>' +
      '</form><div class="dlg-f"><button type="button" class="btn" data-close>' + L('إلغاء', 'Cancel') + '</button><button type="submit" form="uniF" class="gbtn">' + ic('send', 's') + L('إرسال للمراجعة', 'Send for review') + '</button></div>', '', function (ov, close) {
      var type = 'gov';
      ov.querySelectorAll('#u-t button').forEach(function (b) { b.addEventListener('click', function () { type = b.dataset.t; ov.querySelectorAll('#u-t button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }); });
      ov.querySelector('#uniF').addEventListener('submit', function (e) {
        e.preventDefault();
        var n = ov.querySelector('#u-n').value.trim();
        if (n.length < 4) { ov.querySelector('#u-e').hidden = false; ov.querySelector('#u-n').closest('.fld').classList.add('bad'); ov.querySelector('#u-n').focus(); return; }
        S.uniPending = { name: n, gov: ov.querySelector('#u-g').value, type: type, site: ov.querySelector('#u-w').value.trim(), disc: S.disc };
        S.uni = 'pending'; S.combo.q = ''; delete S.err.uni;
        close(); render('[data-act=combo]'); toast(L('أُرسلت الجامعة للمراجعة', 'University sent for review'), 'send');
      });
    });
  }

  function forgotDialog() {
    dialog(dlgHead('key', 'k-gold', L('استعادة كلمة المرور', 'Reset your password'), L('أدخل البريد أو الهاتف المرتبط بحسابك وسنرسل رابط أو رمز الاستعادة.', 'Enter the email or phone on your account and we’ll send a reset link or code.')) +
      '<form id="fgF" class="form" novalidate><div class="fld">' + ic('mail') + '<input id="fg" class="ltr" dir="ltr" placeholder="name@example.com / 07XXXXXXXXX" autocomplete="username"></div><p class="err" id="fg-e" hidden>' + ic('warn') + L('أدخل بريداً أو رقماً صحيحاً', 'Enter a valid email or number') + '</p>' +
      '<div class="alert k-sky"><span class="ic">' + ic('shield') + '</span><span class="small">' + L('إذا سجّلت عبر Google فلا تحتاج كلمة مرور — استخدم زر Google مباشرة.', 'If you signed up with Google you don’t need a password — just use the Google button.') + '</span></div></form>' +
      '<div class="dlg-f"><button type="button" class="btn" data-close>' + L('إلغاء', 'Cancel') + '</button><button type="submit" form="fgF" class="gbtn">' + L('إرسال', 'Send') + '</button></div>', '', function (ov, close) {
      ov.querySelector('#fgF').addEventListener('submit', function (e) {
        e.preventDefault(); var v = ov.querySelector('#fg').value.trim();
        if (!RX.email.test(v) && !RX.phone.test(digits(v))) { ov.querySelector('#fg-e').hidden = false; ov.querySelector('#fg').closest('.fld').classList.add('bad'); return; }
        close(); toast(L('إن كان الحساب موجوداً فستصلك التعليمات خلال دقائق', 'If the account exists, instructions are on their way'), 'send');
      });
    });
  }

  var DOCS = {
    terms: { icon: 'review', k: 'k-mint', t: ['شروط الاستخدام', 'Terms of use'],
      sum: [['باختصار', 'In short'], ['حسابك شخصي، والاشتراك يُفعَّل بكود خاص لحسابك فقط. التواصل والدفع للأستاذ يتمّان خارج المنصة عبر تيليجرام أو واتساب، والمحتوى ملك أصحابه.', 'Your account is personal and each subscription is activated by a code tied to it. Contact and payment with the instructor happen off-platform via Telegram or WhatsApp, and content belongs to its authors.']],
      body: [
        [['الحساب', 'Your account'], [['حساب واحد لكل شخص، بمعلومات صحيحة.', 'One account per person, with accurate details.'], ['أنت مسؤول عن سرية الدخول، وننصح بتسجيل الدخول عبر Google.', 'You are responsible for keeping access secure; we recommend Google sign-in.'], ['يمكن إيقاف الحساب عند انتحال الشخصية أو إساءة الاستخدام.', 'Accounts may be suspended for impersonation or abuse.']]],
        [['أكواد التفعيل', 'Activation codes'], [['كل كود مرتبط بكورس وحساب واحد ويُستخدم مرة واحدة.', 'Each code is tied to one course and one account and works once.'], ['مشاركة الكود أو بيعه يلغي الوصول دون استرداد.', 'Sharing or reselling a code cancels access without refund.'], ['مدة الوصول تظهر في صفحة الكورس قبل الاشتراك.', 'The access period is shown on the course page before you subscribe.']]],
        [['التواصل والدفع', 'Contact & payment'], [['يتم الاشتراك بالتواصل مع الأستاذ عبر القناة التي يحددها (تيليجرام أو واتساب).', 'You subscribe by contacting the instructor on the channel they choose (Telegram or WhatsApp).'], ['الاتفاق على السعر والدفع والاسترداد يتم بينك وبين الأستاذ وفق شروطه المعروضة في ملفه.', 'Price, payment and refunds are agreed with the instructor under the terms shown on their profile.'], ['لا تشارك كلمات المرور أو رموز التحقق مع أي شخص.', 'Never share passwords or verification codes with anyone.']]],
        [['المحتوى', 'Content'], [['المحتوى ملك الأستاذ ومحمي؛ يُمنع التسجيل أو إعادة النشر.', 'Content belongs to the instructor; recording or republishing is not allowed.'], ['قد تحمل المحاضرات علامة مائية باسم حسابك.', 'Lectures may carry a watermark with your account name.']]],
        [['حالة المنصة', 'Platform status'], [['المنصة في مرحلة ما قبل الإطلاق، وستُنشر النسخة القانونية النهائية ومعلومات الجهة المشغلة قبل الإطلاق التجاري.', 'Pharmosia is pre-launch; the final legal text and operator details will be published before commercial launch.']]]
      ] },
    privacy: { icon: 'shield', k: 'k-sky', t: ['سياسة الخصوصية', 'Privacy policy'],
      sum: [['باختصار', 'In short'], ['نجمع ما يلزم لتشغيل حسابك فقط: الاسم، وسيلة الدخول، التخصص والجامعة والمرحلة. لا نبيع بياناتك، ولا نظهر هاتفك لأحد دون إذنك.', 'We collect only what runs your account: name, sign-in method, field, university and year. We never sell your data or show your phone without permission.']],
      body: [
        [['ما نجمعه', 'What we collect'], [['من Google: الاسم والبريد والصورة فقط، دون الوصول لملفاتك أو بريدك.', 'From Google: name, email and photo only — no access to your files or mail.'], ['بيانات الدراسة التي تدخلها لتخصيص الكورسات.', 'Study details you enter, to tailor courses.'], ['سجلات تقنية لازمة للأمان (الأجهزة والجلسات).', 'Technical logs needed for security (devices and sessions).']]],
        [['كيف نستخدمها', 'How we use it'], [['تشغيل الحساب وربط أكواد التفعيل.', 'Running your account and linking activation codes.'], ['عرض اسمك في التقييمات التي تكتبها.', 'Showing your name on reviews you write.'], ['الإشعارات التي توافق عليها فقط.', 'Only the notifications you opt into.']]],
        [['حقوقك', 'Your rights'], [['تعديل بياناتك أو تنزيل نسخة منها.', 'Edit your data or download a copy.'], ['حذف الحساب نهائياً من الإعدادات.', 'Delete your account permanently from settings.']]]
      ] },
    instr: { icon: 'teacher', k: 'k-gold', t: ['اتفاقية الأستاذ', 'Instructor agreement'],
      sum: [['باختصار', 'In short'], ['تقدّم وثائق صحيحة للمراجعة، وبعد الموافقة تحصل على كود تفعيل سنوي. تحدد بنفسك قناة التواصل مع طلابك وأسعارك وشروطك، وتبقى مسؤولاً عن صحة محتواك.', 'You submit genuine documents for review; once approved you get an annual activation code. You choose your contact channel, prices and terms, and remain responsible for your content.']],
      body: [
        [['الانضمام والمراجعة', 'Joining & review'], [['تُراجع الشهادة والهوية المهنية ونموذج من المحتوى قبل الموافقة.', 'Degree, professional ID and a content sample are reviewed before approval.'], ['يصدر كود تفعيل سنوي (٣٦٥ يوماً) يُجدد بطلب.', 'An annual activation code (365 days) is issued and renewable on request.']]],
        [['التواصل مع الطلاب', 'Contact with students'], [['تختار تيليجرام أو واتساب كقناة للاشتراك، ويظهر للطلاب الحساب الذي تحدده فقط.', 'You choose Telegram or WhatsApp; students only see the account you set.'], ['تصدر أكواد الطلاب من الاستوديو بعد تأكيد الدفع.', 'You issue student codes from the studio after confirming payment.']]],
        [['المحتوى والمسؤولية', 'Content & responsibility'], [['تملك محتواك وتمنح فارموسيا ترخيص عرضه لمشتركيك فقط.', 'You own your content and grant Pharmosia a licence to show it to your subscribers only.'], ['يُمنع نشر محتوى منسوخ أو مضلّل أو ادعاء اعتماد غير موجود.', 'No copied or misleading content and no false accreditation claims.']]]
      ] }
  };
  function docDialog(key) {
    var d = DOCS[key];
    var body = d.body.map(function (s, i) { return '<h3><span class="n">' + (i + 1) + '</span>' + tx(s[0]) + '</h3><ul>' + s[1].map(function (li) { return '<li>' + tx(li) + '</li>'; }).join('') + '</ul>'; }).join('');
    var agreeable = S.mode === 'signup' && !S.done && S.step === 4 && (key !== 'instr' || S.role === 'doctor');
    dialog(dlgHead(d.icon, d.k, tx(d.t), L('مسودة ما قبل الإطلاق · آخر تحديث كانون الأول ٢٠٢٦', 'Pre-launch draft · updated December 2026')) +
      '<div class="sumbox"><b>' + tx(d.sum[0]) + '</b>' + tx(d.sum[1]) + '</div><div class="prose">' + body + '</div>' +
      '<div class="dlg-f"><button type="button" class="btn" data-close>' + L('إغلاق', 'Close') + '</button>' + (agreeable ? '<button type="button" class="gbtn" data-agree-doc="' + key + '">' + ic('check', 's') + L('قرأت وأوافق', 'I’ve read and agree') + '</button>' : '') + '</div>', 'wide terms-dlg', function (ov, close) {
      var b = ov.querySelector('[data-agree-doc]');
      if (b) b.addEventListener('click', function () { S.agree[key] = true; delete S.err.agree; close(); render(); });
    });
  }

  /* ---------- actions ---------- */
  function fakeGoogle(intent) {
    if (API.ready) { location.href = API.googleStart + '?intent=' + intent + (S.lang === 'en' ? '&lang=en' : ''); return; }
    S.busy = 'google'; render();
    setTimeout(function () {
      S.busy = false;
      S.google = { name: L('مستخدم Google', 'Google user'), email: 'you@gmail.com', initials: 'G' };
      if (intent === 'login') { S.done = { kind: 'login' }; render(); toast(L('معاينة: تمت محاكاة الدخول عبر Google', 'Preview: Google sign-in simulated'), 'info'); return; }
      S.mode = 'signup'; S.step = 2; S.err = {}; render('#title');
      toast(L('معاينة: تمت محاكاة ربط Google', 'Preview: Google connection simulated'), 'info');
    }, 900);
  }
  function submitLogin() {
    S.err = vLogin(); if (Object.keys(S.err).length) { render(); shake(); return; }
    S.busy = 'login'; render();
    setTimeout(function () { S.busy = false; S.done = { kind: 'login' }; render('#title'); }, 800);
  }
  function submitStep() {
    S.err = vStep();
    if (Object.keys(S.err).length) { render(); shake(); return; }
    if (S.step < 4) { S.step++; S.combo.open = false; render('#title'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    S.busy = 'signup'; render();
    setTimeout(function () {
      S.busy = false;
      S.done = { kind: 'signup', name: S.google ? S.google.name : S.f.name.trim(), via: S.google ? 'google' : S.signBy };
      render('#title'); window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 900);
  }
  function shake() {
    var first = document.querySelector('[aria-invalid=true], .fld.bad input, .agree.bad input');
    var c = $('#card'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
    if (first) first.focus();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act],[data-seg]');
    if (!b) { if (S.combo.open && !e.target.closest('.combo')) { S.combo.open = false; render(); } return; }
    if (b.dataset.seg) { S[b.dataset.seg] = b.dataset.v; S.err = {}; render(); return; }
    var a = b.dataset.act, v = b.dataset.v;
    if (a === 'lang') { S.lang = v; save('lang', v); render(); }
    else if (a === 'theme') { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save('theme', S.theme); render('[data-act=theme]'); }
    else if (a === 'mode') { if (S.mode !== v) { S.mode = v; S.err = {}; S.done = null; history.replaceState(null, '', v === 'signup' ? '#signup' : '#'); render('#title'); } }
    else if (a === 'eye') { S.showPw = !S.showPw; render('[data-act=eye]'); }
    else if (a === 'remember') { S.remember = b.checked; }
    else if (a === 'forgot') forgotDialog();
    else if (a === 'google') fakeGoogle(b.dataset.intent);
    else if (a === 'ungoogle') { S.google = null; render(); }
    else if (a === 'telegram') toast(L('الدخول عبر تيليجرام يُفعَّل بعد ربط البوت الرسمي. استخدم Google الآن.', 'Telegram sign-in arrives once the official bot is connected. Use Google for now.'), 'info');
    else if (a === 'role') { S.role = v; delete S.err.role; if (v === 'student') S.agree.instr = false; render('[data-act=role][data-v=' + v + ']'); }
    else if (a === 'disc') { if (S.disc !== v) { S.disc = v; var u = REF.universities.find(function (x) { return x.id === S.uni; }); var g = REF.groupOf[v]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) S.uni = null; } delete S.err.disc; render('[data-act=disc][data-v=' + v + ']'); }
    else if (a === 'combo') { S.combo.open = !S.combo.open; S.combo.q = ''; S.combo.hl = 0; render(S.combo.open ? '#uni-q' : '[data-act=combo]'); }
    else if (a === 'pickuni') { S.uni = v; S.uniPending = null; S.combo.open = false; delete S.err.uni; render('[data-act=combo]'); }
    else if (a === 'adduni') addUniDialog();
    else if (a === 'back') { S.step--; S.err = {}; render('#title'); }
    else if (a === 'doc') docDialog(v);
    else if (a === 'help') toast(L('الدعم الرسمي يُعلن عند الإطلاق · يوتيوب @Pharmosia', 'Official support will be announced at launch · YouTube @Pharmosia'), 'help');
    else if (a === 'restart') { S.done = null; S.mode = 'login'; S.google = null; render('#title'); }
    else if (a === 'next-stage') toast(L('هذه هي المرحلة القادمة من البناء', 'That’s the next build stage'), 'sparkle');
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.f) {
      S.f[t.dataset.f] = t.value;
      if (S.err[t.dataset.f === 'id' ? 'id' : t.dataset.f]) { delete S.err[t.dataset.f]; var fl = t.closest('.fld'); if (fl) fl.classList.remove('bad'); var er = $('#e-' + t.dataset.f); if (er) er.remove(); t.removeAttribute('aria-invalid'); }
      if (t.dataset.f === 'spw') { var r = pwRules(t.value), sc = pwScore(t.value); $('#meter').innerHTML = '<div class="pw-meter s' + (t.value ? sc : 0) + '" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="pw-rules">' + r.map(function (x) { return '<span class="' + (x.ok ? 'ok' : '') + '">' + ic(x.ok ? 'checkc' : 'minusc') + x.t + '</span>'; }).join('') + '</div>'; }
    } else if (t.id === 'uni-q') { S.combo.q = t.value; S.combo.hl = 0; refreshCombo(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.agree) { S.agree[t.dataset.agree] = t.checked; if (S.err.agree) { delete S.err.agree; render(); } }
    if (t.dataset.sel) { S[t.dataset.sel] = t.value || null; delete S.err[t.dataset.sel]; }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.dataset.form; if (!f) return; e.preventDefault();
    if (f === 'login') submitLogin(); else submitStep();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'uni-q') {
      var n = $('#uni-list').querySelectorAll('.opt').length;
      if (e.key === 'ArrowDown') { S.combo.hl = Math.min(n - 1, S.combo.hl + 1); refreshCombo(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { S.combo.hl = Math.max(0, S.combo.hl - 1); refreshCombo(); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); var o = $('#opt-' + S.combo.hl); if (o) o.click(); else if (S.combo.q.trim()) addUniDialog(); }
      else if (e.key === 'Escape') { S.combo.open = false; render('[data-act=combo]'); }
    } else if (e.key === 'Escape' && S.combo.open) { S.combo.open = false; render('[data-act=combo]'); }
  });
  window.addEventListener('hashchange', function () { var m = location.hash === '#signup' ? 'signup' : 'login'; if (m !== S.mode && !S.done) { S.mode = m; S.err = {}; render(); } });

  render();
})();
