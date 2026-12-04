/* Pharmosia — Stage 1.1: sign-in & registration.
   Front-end only. Real authentication happens server-side (see
   docs/STAGE1_REGISTRATION.md). While API.ready is false the screen runs in
   preview mode: nothing is sent anywhere and Google/Telegram are simulated.

   Interaction rules (owner): every list or menu opens as an inline drop-down
   that pushes content down — no floating pop-ups or modal dialogs. Language
   and theme follow the device until the user taps to change them. Switching
   language keeps the layout fixed; only the text changes. */
'use strict';
(function () {
  var REF = window.REF, ic = window.ic;
  var API = {
    ready: false,
    googleStart: '/api/auth/google/start'   // live sign-in is Google-only; email/password screens exist in preview mode only
  };
  var AVATAR = 'assets/avatar-default.svg';

  /* ---------- storage & device preferences ---------- */
  function load(k) { try { return localStorage.getItem('ph.' + k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem('ph.' + k, v); } catch (e) { /* unavailable */ } }
  function sLoad(k) { try { return JSON.parse(localStorage.getItem('ph.' + k) || sessionStorage.getItem('ph.' + k) || 'null'); } catch (e) { return null; } }
  function sSave(k, v) { try { if (v === null) localStorage.removeItem('ph.' + k); else localStorage.setItem('ph.' + k, JSON.stringify(v)); sessionStorage.removeItem('ph.' + k); } catch (e) { /* unavailable */ } }
  var mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function deviceLang() { var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'ar'; return /^(ar|ku|ckb|fa)/i.test(l) ? 'ar' : (/^en/i.test(l) ? 'en' : 'ar'); }
  function deviceTheme() { return mqDark && mqDark.matches ? 'dark' : 'light'; }

  var S = {
    lang: load('lang') || deviceLang(), langAuto: !load('lang'),
    theme: load('theme') || deviceTheme(), themeAuto: !load('theme'),
    mode: location.hash === '#signup' ? 'signup' : 'login', step: 1, dirAnim: '',
    live: /(^|\.)pharmosia\.pages\.dev$/.test(location.hostname),   // the real address never shows the preview (email/password) screens, even for a moment
    loginBy: 'email', signBy: 'email',
    f: { id: '', pw: '', name: '', email: '', phone: '', spw: '', spw2: '', college: '', fg: '', uN: '', uW: '' },
    remember: true, showPw: false, google: null, role: null, disc: null, uni: null, uniPending: null, uGov: 'Baghdad', uType: 'gov',
    stage: null, title: null, agree: { terms: false, privacy: false, instr: false, news: false },
    err: {}, busy: false, done: null, open: null, addUni: false, q: '', hl: 0, notice: null, fgSent: false
  };
  var draft = sLoad('draft');
  if (draft && location.hash === '#signup') { ['step', 'signBy', 'role', 'disc', 'uni', 'uniPending', 'stage', 'title', 'agree', 'google'].forEach(function (k) { if (draft[k] !== undefined) S[k] = draft[k]; }); ['name', 'email', 'phone', 'college'].forEach(function (k) { S.f[k] = draft.f[k] || ''; }); if (S.step === 1 && !S.google) S.step = 1; }
  function saveDraft() { if (S.done) { sSave('draft', null); return; } sSave('draft', { step: S.step, signBy: S.signBy, role: S.role, disc: S.disc, uni: S.uni, uniPending: S.uniPending, stage: S.stage, title: S.title, agree: S.agree, google: S.google, f: { name: S.f.name, email: S.f.email, phone: S.f.phone, college: S.f.college } }); }

  function L(a, e) { return S.lang === 'ar' ? a : e; }
  function tx(p) { return p ? (S.lang === 'ar' ? p[0] : p[1]) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------- touch feedback ---------- */
  function haptic(kind) {
    if (!navigator.vibrate) return;
    try { navigator.vibrate(kind === 'err' ? [28, 50, 28] : kind === 'ok' ? [14, 40, 22] : 9); } catch (e) { /* not allowed */ }
  }
  /* ripple drawn in an overlay so the pressed element itself is never modified (keeps taps reliable) */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('button, .chk, .opt');
    if (!b || b.disabled) return;
    var r = b.getBoundingClientRect(), cs = getComputedStyle(b), d = Math.max(r.width, r.height) * 2.2;
    var box = document.createElement('span'), s = document.createElement('span');
    box.className = 'rip-box'; box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.width = r.width + 'px'; box.style.height = r.height + 'px'; box.style.borderRadius = cs.borderRadius; box.style.color = cs.color;
    s.className = 'rip'; s.style.width = s.style.height = d + 'px'; s.style.left = (e.clientX - r.left - d / 2) + 'px'; s.style.top = (e.clientY - r.top - d / 2) + 'px';
    box.appendChild(s); document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 650);
  }, { passive: true });

  var GMARK = '<svg class="gmark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';

  /* ---------- validation ---------- */
  var RX = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, phone: /^(?:\+?964|0)?7[3-9]\d{8}$/ };
  function digits(s) { return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[\s-]/g, ''); }
  function pwRules(p) {
    return [
      { ok: p.length >= 8, t: L('٨ أحرف أو أكثر', '8+ characters') },
      { ok: /\d/.test(p), t: L('رقم', 'a number') },
      { ok: /[A-Za-z؀-ۿ]/.test(p), t: L('حرف', 'a letter') },
      { ok: /[^A-Za-z0-9؀-ۿ\s]/.test(p) || p.length >= 12, t: L('رمز أو ١٢ حرفاً', 'symbol or 12+') }
    ];
  }
  function pwScore(p) { return pwRules(p).filter(function (x) { return x.ok; }).length; }
  function vLogin() {
    var e = {}, id = S.f.id.trim();
    if (!id) e.id = S.loginBy === 'email' ? L('أدخل بريدك الإلكتروني', 'Enter your email') : L('أدخل رقم هاتفك', 'Enter your phone number');
    else if (S.loginBy === 'email' && !RX.email.test(id)) e.id = L('صيغة البريد غير صحيحة', 'That email doesn’t look right');
    else if (S.loginBy === 'phone' && !RX.phone.test(digits(id))) e.id = L('أدخل رقماً عراقياً صحيحاً مثل 07701234567', 'Enter a valid Iraqi number, e.g. 07701234567');
    if (!S.f.pw) e.pw = L('أدخل كلمة المرور', 'Enter your password');
    return e;
  }
  function vStep() {
    var e = {};
    if (S.step === 1 && S.google && S.f.name.trim().length < 3) e.name = L('أدخل اسمك الكامل (٣ أحرف على الأقل)', 'Enter your full name (3+ characters)');
    if (S.step === 1 && !S.google) {
      if (S.f.name.trim().length < 3) e.name = L('أدخل اسمك الكامل (٣ أحرف على الأقل)', 'Enter your full name (3+ characters)');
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
      if (S.role === 'doctor' && S.title === null) e.title = L('اختر لقبك العلمي', 'Choose your academic title');
    }
    if (S.step === 4 && (!S.agree.terms || !S.agree.privacy || (S.role === 'doctor' && !S.agree.instr))) e.agree = L('يجب الموافقة على البنود المطلوبة لإنشاء الحساب', 'Please accept the required items to create your account');
    return e;
  }

  /* ---------- builders ---------- */
  function errHtml(k) { return S.err[k] ? '<p class="err" id="e-' + k + '" role="alert">' + ic('warn') + esc(S.err[k]) + '</p>' : ''; }
  function described(k) { return S.err[k] ? ' aria-invalid="true" aria-describedby="e-' + k + '"' : ''; }
  function field(o) {
    return '<div class="field"><label class="lab" for="f-' + o.k + '">' + o.label + (o.opt ? ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span>' : '') + '</label>' +
      '<div class="fld' + (S.err[o.k] ? ' bad' : '') + '">' + (o.icon ? ic(o.icon) : '') + (o.pre ? '<span class="pre">' + o.pre + '</span>' : '') +
      '<input id="f-' + o.k + '" data-f="' + o.k + '" type="' + (o.type || 'text') + '"' + (o.ltr ? ' class="ltr" dir="ltr"' : '') +
      ' value="' + esc(S.f[o.k]) + '" placeholder="' + esc(o.ph || '') + '" autocomplete="' + (o.ac || 'off') + '" enterkeyhint="' + (o.ek || 'next') + '"' + (o.im ? ' inputmode="' + o.im + '"' : '') + described(o.k) + (o.max ? ' maxlength="' + o.max + '"' : '') + '>' +
      (o.after || '') + '</div>' + (o.extra || '') + errHtml(o.k) + '</div>';
  }
  function seg(name, val, opts, cls) {
    return '<div class="seg full fixed ' + (cls || '') + '" role="group"><span class="seg-ind" aria-hidden="true"></span>' + opts.map(function (o) { return '<button type="button" data-seg="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (val === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  /* one drop-down component for every list on the screen */
  function dd(o) {
    var open = S.open === o.id;
    return '<div class="dd' + (open ? ' open' : '') + (S.err[o.err] ? ' bad' : '') + '" data-dd="' + o.id + '">' +
      '<button type="button" class="dd-head" data-act="dd" data-v="' + o.id + '" aria-expanded="' + open + '" aria-controls="ddp-' + o.id + '"' + (o.disabled ? ' disabled' : '') + (o.err ? described(o.err) : '') + '>' +
      (o.icon ? '<span class="dd-ic">' + ic(o.icon) + '</span>' : '') + '<span class="dd-t"><span class="dd-l">' + o.label + '</span><span class="dd-v' + (o.value ? '' : ' ph') + '">' + (o.value || o.ph) + '</span></span>' +
      (o.badge || '') + '<span class="dd-chev">' + ic('chev') + '</span></button>' +
      '<div class="dd-body" id="ddp-' + o.id + '"' + (open ? '' : ' inert') + '><div class="dd-in"><div class="dd-panel">' + o.panel() + '</div></div></div></div>' + (o.err ? errHtml(o.err) : '');
  }
  function optList(id, items, cur) {
    return '<div class="dd-list" role="listbox">' + items.map(function (t, i) {
      return '<button type="button" class="opt" role="option" data-act="pick" data-dd="' + id + '" data-v="' + i + '" aria-selected="' + (cur === String(i)) + '"><span class="grow"><b>' + tx(t) + '</b></span>' + (cur === String(i) ? ic('check') : '') + '</button>';
    }).join('') + '</div>';
  }
  /* modern toasts live in js/toast.js (shared with the app) */
  function say(k, icon, html, ms) { return window.PH_TOAST.say(k, icon, html, ms); }

  /* ---------- views ---------- */
  function topBar() {
    function sw(act, cur, opts, label, auto) {
      return '<div class="pref-sw glass fixed" role="group" aria-label="' + label + '"><span class="seg-ind" aria-hidden="true"></span>' + opts.map(function (o) {
        return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (o[2] ? ' aria-label="' + o[2] + '"' : '') + (o[3] ? ' lang="' + o[3] + '"' : '') + '>' + o[1] + '</button>';
      }).join('') + (auto ? '<span class="auto" title="' + L('حسب إعدادات جهازك', 'Following your device') + '">' + L('تلقائي', 'Auto') + '</span>' : '') + '</div>';
    }
    return '<header class="auth-top fixed"><a class="brand" href="/" aria-label="Pharmosia"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<div class="row fixed prefs">' +
      sw('lang', S.lang, [['ar', 'ع', 'العربية', 'ar'], ['en', 'EN', 'English', 'en']], L('اللغة', 'Language'), S.langAuto) +
      sw('theme', S.theme, [['light', ic('sun'), L('فاتح', 'Light')], ['dark', ic('moon'), L('داكن', 'Dark')]], L('المظهر', 'Appearance'), S.themeAuto) +
      '</div></header>';
  }
  function tabs() {
    return '<div class="seg full lg fixed" role="tablist" aria-label="' + L('النموذج', 'Form') + '"><span class="seg-ind" aria-hidden="true"></span>' +
      '<button type="button" role="tab" data-act="mode" data-v="login" aria-selected="' + (S.mode === 'login') + '" aria-pressed="' + (S.mode === 'login') + '">' + L('تسجيل الدخول', 'Sign in') + '</button>' +
      '<button type="button" role="tab" data-act="mode" data-v="signup" aria-selected="' + (S.mode === 'signup') + '" aria-pressed="' + (S.mode === 'signup') + '">' + L('إنشاء حساب', 'Create account') + '</button></div>';
  }
  function googleBtn(intent) {
    var busy = S.busy === 'google';
    return '<button type="button" class="gbtn-google" data-act="google" data-intent="' + intent + '"' + (busy ? ' aria-busy="true" disabled' : '') + '>' +
      '<span class="rec">' + L('موصى به', 'Recommended') + '</span>' + GMARK +
      '<span>' + (busy ? L('جارٍ الاتصال بـ Google…', 'Connecting to Google…') : (intent === 'login' ? L('المتابعة باستخدام Google', 'Continue with Google') : L('إنشاء حساب باستخدام Google', 'Sign up with Google'))) + '</span></button>' +
      '<div class="why-google"><span>' + ic('shield') + L('بدون كلمة مرور جديدة', 'No new password') + '</span><span>' + ic('checkc') + L('دخول آمن من Google', 'Secure Google sign-in') + '</span><span>' + ic('clock') + L('أسرع بخطوة كاملة', 'One step faster') + '</span></div>';
  }
  /* Stage T2: passwordless sign-in / sign-up through the official bot (phone number shared in Telegram) */
  function tgBtn(up) {
    return '<button type="button" class="tgbtn lg full au-tg" data-act="tg-login"' + (S.busy === 'tg' ? ' disabled aria-busy="true"' : '') + '>' + (S.busy === 'tg' ? '<span class="spin"></span>' + L('جارٍ التحضير…', 'Preparing…') : ic('btg') + (up ? L('إنشاء حساب برقم الهاتف عبر تيليجرام', 'Sign up with your phone via Telegram') : L('الدخول عبر تيليجرام', 'Continue with Telegram'))) + '</button>';
  }
  function tgPanel(up) {
    var t = S.tg, st = t.status, left = Math.max(1, Math.ceil((t.until - Date.now()) / 60000));
    var pillTxt = st === 'contact' ? L('بانتظار مشاركة الرقم', 'Waiting for your number') : st === 'ok' ? L('جارٍ الدخول…', 'Signing in…') : L('بانتظار البوت', 'Waiting for the bot');
    return '<div class="au-tgp glass" role="status" aria-live="polite"><div class="row"><span class="soc-tile t-tg" aria-hidden="true">' + ic('btg') + '</span><div class="grow"><b>' + L('أكمل في تيليجرام', 'Finish in Telegram') + '</b><span class="xs muted d-block">' + L('صالح ' + left + ' دقائق · بوت فارموسيا الرسمي @', 'Valid ' + left + ' min · official bot @') + esc(t.bot || 'Pharmoapp') + '</span></div></div><span class="pill k-sky"><i>' + ic(st === 'ok' ? 'check' : 'clock') + '</i>' + pillTxt + '</span>' +
      '<ol class="doc-steps"><li><span class="ds-n">1</span><div><b>' + L('افتح البوت واضغط «Start»', 'Open the bot and tap Start') + '</b></div></li>' +
      '<li><span class="ds-n">2</span><div><b>' + L('جديد؟ شارك رقم هاتفك بالزر', 'New? Share your number with the button') + '</b><ul><li>' + L('لديك حساب مرتبط؟ اضغط «نعم، سجّل دخولي».', 'Already linked? Tap “Yes, sign me in”.') + '</li></ul></div></li>' +
      '<li><span class="ds-n">3</span><div><b>' + L('ارجع هنا، تدخل تلقائياً', 'Come back here — you’re in automatically') + '</b></div></li></ol>' +
      '<a class="tgbtn lg full" href="' + esc(t.url) + '" target="_blank" rel="noopener">' + ic('btg') + L('افتح بوت فارموسيا', 'Open the Pharmosia bot') + '</a>' +
      '<button type="button" class="linkbtn small center-b" data-act="tg-cancel">' + L('إلغاء والرجوع', 'Cancel and go back') + '</button></div>';
  }
  var tgTimer = 0;
  function tgStop() { if (tgTimer) clearInterval(tgTimer); tgTimer = 0; }
  function tgPoll() {
    if (!S.tg || S.tg.polling) return;
    if (Date.now() > S.tg.until) { tgStop(); S.tg = null; say('k-gold', 'clock', L('انتهت مهلة الدخول عبر تيليجرام. ابدأ من جديد.', 'The Telegram sign-in timed out. Start again.')); render(); return; }
    S.tg.polling = true;
    window.PH_API.call('/api/auth/telegram/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) {
      if (!S.tg) return; S.tg.polling = false;
      var d = r.data || {};
      if (d.status === 'signed_in') { tgStop(); S.tg.status = 'ok'; haptic('ok'); render(); try { sessionStorage.setItem('ph.welcome', d.new_account ? '1' : ''); } catch (x) { /* */ } location.replace((d.next || '/app/index.html#home').replace(/^\/app\//, '')); return; }
      if (d.status === 'denied') { tgStop(); S.tg = null; haptic('err'); say('k-red', 'warn', L('لم يكتمل الدخول: رُفض الطلب في البوت أو التسجيل الجديد متوقف.', 'Sign-in didn’t finish: it was declined in the bot, or new sign-ups are paused.')); render(); return; }
      if (d.status === 'expired') { tgStop(); S.tg = null; say('k-gold', 'clock', L('انتهت صلاحية الطلب. ابدأ من جديد.', 'That request expired. Start again.')); render(); return; }
      if (d.status && d.status !== S.tg.status) { S.tg.status = d.status; render(); }
    });
  }
  function tgStart() {
    S.busy = 'tg'; haptic(); render();
    window.PH_API.call('/api/auth/telegram/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) {
      S.busy = false;
      if (!r.ok || !r.data || !r.data.url) { haptic('err'); say('k-red', 'warn', r.status === 429 ? L('محاولات كثيرة. انتظر دقيقة.', 'Too many tries. Wait a minute.') : L('بوت فارموسيا غير متاح الآن. جرّب Google أو حاول بعد قليل.', 'The Pharmosia bot isn’t available right now. Try Google or try again shortly.')); render(); return; }
      S.tg = { url: r.data.url, bot: r.data.bot, until: Date.now() + (r.data.expires_in || 600) * 1000, status: 'waiting' };
      tgStop(); tgTimer = setInterval(function () { if (!document.hidden) tgPoll(); }, 2500);
      render();
    });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.tg) tgPoll(); });

  function eyeBtn() { return '<button type="button" class="eye" data-act="eye" aria-label="' + (S.showPw ? L('إخفاء كلمة المرور', 'Hide password') : L('إظهار كلمة المرور', 'Show password')) + '">' + ic(S.showPw ? 'eyeoff' : 'eye') + '</button>'; }

  function liveView() {
    var up = S.mode === 'signup';
    return '<div><h1 id="title">' + (up ? L('أنشئ حسابك في فارموسيا', 'Create your Pharmosia account') : L('أهلاً بعودتك', 'Welcome back')) + '</h1><p class="lead">' +
      (up ? L('بضغطة واحدة عبر Google أو برقم هاتفك عبر تيليجرام، ثم تكمل تخصصك وجامعتك ومرحلتك داخل التطبيق.', 'One tap with Google, or your phone number through Telegram, then add your field, university and year inside the app.') : L('سجّل دخولك بحساب Google أو عبر تيليجرام لتكمل من حيث توقفت. بدون كلمة مرور.', 'Sign in with Google or through Telegram to pick up where you left off. No password.')) + '</p></div>' +
      (S.refused ? '<div class="alert k-gold au-refused" role="status"><span class="ic">' + ic('lock') + '</span><div class="small"><b>' + L('التسجيل الجديد متوقف مؤقتاً.', 'New sign-ups are paused for now.') + '</b> ' + L('لم يُنشأ حساب. إن كان لديك حساب مسجّل فاختره الآن، أو راسل الدعم.', 'No account was created. If you have a registered account, pick it now, or contact support.') + '</div></div>' : '') +
      (S.tg ? tgPanel(up) : googleBtn(up ? 'signup' : 'login') + '<div class="or">' + L('أو', 'or') + '</div>' + tgBtn(up)) +
      (up && !S.refused && !S.tg ? '<ol class="up-steps"><li><span class="num">1</span>' + L('سجّل عبر Google أو تيليجرام', 'Sign up with Google or Telegram') + '</li><li><span class="num">2</span>' + L('اختر صفتك: طالب أو أستاذ', 'Choose: student or instructor') + '</li><li><span class="num">3</span>' + L('أكمل تخصصك وابدأ', 'Add your field and start') + '</li></ol>' : '') +
      (S.refused ? '<a class="btn block" href="https://t.me/Farmosia" target="_blank" rel="noopener noreferrer">' + ic('tg', 's') + L('راسل الدعم', 'Contact support') + '</a>' : '') +
      '<p class="xs muted center au-switch">' + (up ? L('لديك حساب؟ ', 'Have an account? ') + '<button type="button" class="linkbtn" data-act="mode" data-v="login">' + L('سجّل الدخول', 'Sign in') + '</button>' : L('جديد هنا؟ ', 'New here? ') + '<button type="button" class="linkbtn" data-act="mode" data-v="signup">' + L('أنشئ حساباً', 'Create an account') + '</button>') + '</p>' +
      '<p class="xs muted center">' + L('بالمتابعة توافق على الشروط وسياسة الخصوصية. نأخذ من Google اسمك وصورتك فقط، ومن تيليجرام اسمك ورقم هاتفك فقط.', 'By continuing you accept the terms and privacy policy. We take only your name and photo from Google, and only your name and phone number from Telegram.') + '</p>';
  }

  function loginView() {
    var id = S.loginBy === 'email'
      ? field({ k: 'id', label: L('البريد الإلكتروني', 'Email'), icon: 'mail', type: 'email', ph: 'name@example.com', ac: 'username', im: 'email', ltr: true })
      : field({ k: 'id', label: L('رقم الهاتف', 'Phone number'), pre: '+964', type: 'tel', ph: '770 123 4567', ac: 'tel', im: 'tel', ltr: true, max: 14 });
    var forgot = dd({ id: 'forgot', icon: 'key', label: L('مشكلة في الدخول؟', 'Trouble signing in?'), value: '', ph: L('استعادة كلمة المرور', 'Reset your password'), panel: function () {
      if (S.fgSent) return '<div class="alert k-green"><span class="ic">' + ic('checkc') + '</span><div class="small"><b>' + L('تم الإرسال', 'Sent') + '</b><br>' + L('إن كان الحساب موجوداً فستصلك التعليمات خلال دقائق.', 'If the account exists, instructions are on their way.') + '</div></div>';
      return '<p class="small muted">' + L('أدخل البريد أو الهاتف المرتبط بحسابك.', 'Enter the email or phone on your account.') + '</p>' +
        '<div class="fld' + (S.err.fg ? ' bad' : '') + '">' + ic('mail') + '<input id="f-fg" data-f="fg" class="ltr" dir="ltr" value="' + esc(S.f.fg) + '" placeholder="name@example.com / 07XXXXXXXXX" autocomplete="username" enterkeyhint="send"' + described('fg') + '></div>' + errHtml('fg') +
        '<div class="alert k-sky"><span class="ic">' + ic('info') + '</span><span class="small">' + L('سجّلت عبر Google؟ لا تحتاج كلمة مرور — استخدم زر Google.', 'Signed up with Google? No password needed — use the Google button.') + '</span></div>' +
        '<button type="button" class="gbtn full" data-act="fg-send">' + ic('send', 's') + L('إرسال رابط الاستعادة', 'Send reset link') + '</button>';
    } });
    return '<div><h1 id="title">' + L('أهلاً بعودتك', 'Welcome back') + '</h1><p class="lead">' + L('سجّل دخولك لتكمل التعلّم من حيث توقفت.', 'Sign in to pick up where you left off.') + '</p></div>' +
      googleBtn('login') + '<div class="or">' + L('أو باستخدام', 'or use') + '</div>' +
      '<form class="form" data-form="login" novalidate>' + seg('loginBy', S.loginBy, [['email', L('البريد', 'Email')], ['phone', L('الهاتف', 'Phone')]]) + id +
      field({ k: 'pw', label: L('كلمة المرور', 'Password'), icon: 'lock', type: S.showPw ? 'text' : 'password', ph: L('أدخل كلمة المرور', 'Enter your password'), ac: 'current-password', ek: 'go', after: eyeBtn() }) +
      '<label class="chk"><input type="checkbox" data-act="remember"' + (S.remember ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('تذكّر هذا الجهاز', 'Remember this device') + '</span></label>' +
      '<button type="submit" class="gbtn lg full"' + (S.busy === 'login' ? ' disabled aria-busy="true"' : '') + '>' + (S.busy === 'login' ? '<span class="spin"></span>' + L('جارٍ التحقق…', 'Checking…') : L('تسجيل الدخول', 'Sign in')) + '</button></form>' +
      forgot +
      '<div class="alt-row fixed"><button type="button" class="altbtn" data-act="telegram"><span class="tgdot">' + ic('tg') + '</span>' + L('تيليجرام', 'Telegram') + '</button>' +
      '<button type="button" class="altbtn" data-act="mode" data-v="signup">' + ic('plus') + L('حساب جديد', 'New account') + '</button></div>';
  }

  var STEPS = [['الحساب', 'Account'], ['نوع الحساب', 'Account type'], ['الدراسة والجامعة', 'Study & university'], ['الموافقة', 'Agreement']];
  function progress() {
    var h = '';
    for (var i = 1; i <= 4; i++) h += '<button type="button" class="pstep' + (i < S.step ? ' done' : i === S.step ? ' now' : '') + '" data-act="goto" data-v="' + i + '"' + (i < S.step ? '' : ' disabled') + ' aria-label="' + tx(STEPS[i - 1]) + '"><span class="pd">' + (i < S.step ? ic('check', 's') : '<span class="num">' + i + '</span>') + '</span><span class="pl">' + tx(STEPS[i - 1]) + '</span></button>' + (i < 4 ? '<i class="pline' + (i < S.step ? ' on' : '') + '"></i>' : '');
    return '<nav class="psteps fixed" aria-label="' + L('خطوات التسجيل', 'Sign-up steps') + '">' + h + '</nav>';
  }
  function signupView() {
    var body = [step1, step2, step3, step4][S.step - 1]();
    var nav = '<div class="nav-btns fixed">' + (S.step > 1 ? '<button type="button" class="btn lg" data-act="back">' + ic('back', 'dir') + L('رجوع', 'Back') + '</button>' : '') +
      '<button type="submit" form="sf" class="gbtn lg"' + (S.busy === 'signup' ? ' disabled aria-busy="true"' : '') + '>' +
      (S.step < 4 ? L('متابعة', 'Continue') + ic('arrow', 'dir') : (S.busy === 'signup' ? '<span class="spin"></span>' + L('جارٍ إنشاء الحساب…', 'Creating account…') : L('إنشاء الحساب', 'Create account'))) + '</button></div>' +
      '<p class="swipe-hint">' + ic('sparkle', 's') + L('اسحب البطاقة يميناً أو يساراً للتنقل بين الخطوات', 'Swipe the card to move between steps') + '</p>';
    return progress() + '<form id="sf" class="form step-body ' + S.dirAnim + '" data-key="step-' + S.step + '" data-form="signup" novalidate>' + body + '</form>' + nav;
  }
  function avatarRow(name, sub, verified) {
    return '<div class="me-card glass"><img class="av-img" src="' + (S.google && S.google.photo ? esc(S.google.photo) : AVATAR) + '" alt="" width="56" height="56"><div class="t grow"><b>' + esc(name) + '</b><span class="ltr">' + esc(sub) + '</span></div>' + (verified ? '<span class="pill k-green"><i>' + ic('check') + '</i>' + L('موثّق', 'Verified') + '</span>' : '') + '</div>';
  }
  function step1() {
    if (S.google) {
      return '<div><h1 id="title">' + L('تم ربط حساب Google', 'Google account connected') + '</h1><p class="lead">' + L('أكمل ثلاث خطوات قصيرة لتجهيز حسابك.', 'Three short steps to finish setting up.') + '</p></div>' +
        avatarRow(S.f.name.trim() || L('اسمك', 'Your name'), S.google.email, true) +
        field({ k: 'name', label: L('الاسم الكامل', 'Full name'), icon: 'user', ph: L('كما سيظهر في ملفك وتقييماتك', 'As shown on your profile and reviews'), ac: 'name', max: 60, ek: 'done', extra: '<p class="hint">' + L('في النسخة الحية يأتي اسمك من Google تلقائياً ويمكنك تعديله هنا.', 'In the live app your name comes from Google and you can edit it here.') + '</p>' }) +
        '<button type="button" class="linkbtn small" data-act="ungoogle">' + L('استخدام حساب آخر', 'Use a different account') + '</button>';
    }
    return '<div><h1 id="title">' + L('أنشئ حسابك', 'Create your account') + '</h1><p class="lead">' + L('الطريقة الأسرع: سجّل بحساب Google بنقرة واحدة.', 'Fastest: sign up with your Google account in one tap.') + '</p></div>' +
      googleBtn('signup') + '<div class="or">' + L('أو أنشئ حساباً يدوياً', 'or sign up manually') + '</div>' +
      field({ k: 'name', label: L('الاسم الكامل', 'Full name'), icon: 'user', ph: L('كما سيظهر في ملفك الشخصي', 'As it will appear on your profile'), ac: 'name', max: 60 }) +
      seg('signBy', S.signBy, [['email', L('البريد', 'Email')], ['phone', L('الهاتف', 'Phone')]]) +
      (S.signBy === 'email' ? field({ k: 'email', label: L('البريد الإلكتروني', 'Email'), icon: 'mail', type: 'email', ph: 'name@example.com', ac: 'email', im: 'email', ltr: true })
        : field({ k: 'phone', label: L('رقم الهاتف', 'Phone number'), pre: '+964', type: 'tel', ph: '770 123 4567', ac: 'tel', im: 'tel', ltr: true, max: 14, extra: '<p class="hint">' + L('سنرسل رمز تحقق برسالة قصيرة.', 'We’ll send a verification code by SMS.') + '</p>' })) +
      field({ k: 'spw', label: L('كلمة المرور', 'Password'), icon: 'lock', type: S.showPw ? 'text' : 'password', ph: L('٨ أحرف على الأقل', 'At least 8 characters'), ac: 'new-password', after: eyeBtn(), extra: '<div id="meter">' + meterHtml() + '</div>' }) +
      field({ k: 'spw2', label: L('تأكيد كلمة المرور', 'Confirm password'), icon: 'lock', type: S.showPw ? 'text' : 'password', ph: L('أعد كتابة كلمة المرور', 'Re-type your password'), ac: 'new-password', ek: 'done' });
  }
  function meterHtml() {
    var p = S.f.spw, sc = pwScore(p);
    return '<div class="pw-meter fixed s' + (p ? sc : 0) + '" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="pw-rules">' + pwRules(p).map(function (x) { return '<span class="' + (x.ok ? 'ok' : '') + '">' + ic(x.ok ? 'checkc' : 'minusc') + x.t + '</span>'; }).join('') + '</div>';
  }
  function step2() {
    function card(v, icon, k, t, d) {
      var shut = closed(v); if (shut) d = L('التسجيل بهذه الصفة متوقف مؤقتاً من إدارة المنصة.', 'Sign-ups with this role are paused by the platform team.');
      return '<button type="button" class="role' + (shut ? ' shut' : '') + '" role="radio" aria-checked="' + (S.role === v) + '"' + (shut ? ' aria-disabled="true"' : '') + ' data-act="role" data-v="' + v + '"><span class="ti ' + k + '">' + ic(shut ? 'lock' : icon, 'l') + '</span><span class="grow"><b>' + t + '</b><span>' + d + '</span></span><span class="go">' + ic(S.role === v ? 'check' : 'arrow', S.role === v ? '' : 'dir') + '</span></button>';
    }
    return '<div><h1 id="title">' + L('كيف ستستخدم فارموسيا؟', 'How will you use Pharmosia?') + '</h1><p class="lead">' + L('يحدد هذا ما تراه بعد تسجيل الدخول. يمكن للأستاذ أن يتعلّم أيضاً.', 'This decides what you see after signing in. Instructors can learn too.') + '</p></div>' +
      '<div class="stack" role="radiogroup" aria-labelledby="title"' + described('role') + '>' +
      card('student', 'cap', 'k-mint', L('طالب', 'Student'), L('تصفّح الكورسات، فعّل اشتراكك بكود، وتابع تقدّمك.', 'Browse courses, activate with a code and track progress.')) +
      card('doctor', 'teacher', 'k-gold', L('دكتور / أستاذ', 'Doctor / Instructor'), L('انشر كورساتك وأدِر مشتركيك من الاستوديو بعد الموافقة.', 'Publish courses and manage subscribers from the studio after approval.')) + '</div>' + errHtml('role') +
      (S.role === 'doctor' ? '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><div><b>' + L('حساب الأستاذ يمرّ بمراجعة', 'Instructor accounts are reviewed') + '</b><br><span class="small">' + L('بعد إنشاء الحساب ترسل طلب الانضمام مع وثائقك. عند الموافقة يصدر لك كود تفعيل سنوي يفتح الاستوديو والكورسات.', 'After sign-up you send a join request with your documents. Once approved you receive an annual activation code that unlocks the studio.') + '</span></div></div>' : '');
  }

  var TITLES = [['معيد / مدرّس مساعد', 'Teaching assistant'], ['مدرّس', 'Lecturer'], ['أستاذ مساعد', 'Assistant professor'], ['أستاذ', 'Professor'], ['طبيب / اختصاص ممارس', 'Practising specialist'], ['مدرّب معتمد', 'Certified trainer']];
  var GOVS = [['بغداد', 'Baghdad'], ['البصرة', 'Basrah'], ['نينوى', 'Nineveh'], ['أربيل', 'Erbil'], ['السليمانية', 'Sulaymaniyah'], ['دهوك', 'Duhok'], ['كركوك', 'Kirkuk'], ['الأنبار', 'Anbar'], ['صلاح الدين', 'Salah al-Din'], ['ديالى', 'Diyala'], ['بابل', 'Babylon'], ['كربلاء', 'Karbala'], ['النجف', 'Najaf'], ['القادسية', 'Al-Qadisiyah'], ['واسط', 'Wasit'], ['ميسان', 'Maysan'], ['ذي قار', 'Dhi Qar'], ['المثنى', 'Muthanna'], ['حلبجة', 'Halabja']];
  function uniName(id) { if (id === 'pending') return S.uniPending ? S.uniPending.name : ''; var u = REF.universities.find(function (x) { return x.id === id; }); return u ? tx(u.name) : ''; }
  function uniList() {
    var d = REF.disciplines.find(function (x) { return x.id === S.disc; }), grp = d ? d.group : 'any', q = S.q.trim().toLowerCase();
    return REF.universities.filter(function (u) {
      if (grp !== 'any' && u.groups.indexOf(grp) < 0) return false;
      return !q || (u.name[0] + ' ' + u.name[1] + ' ' + u.city[0] + ' ' + u.city[1]).toLowerCase().indexOf(q) >= 0;
    });
  }
  function hl(s) { var q = S.q.trim(); if (!q) return esc(s); var i = s.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(s); return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); }
  function uniItems() {
    var list = uniList(), h = '', idx = 0;
    [['gov', L('جامعات حكومية', 'Public universities')], ['priv', L('جامعات وكليات أهلية', 'Private universities & colleges')]].forEach(function (g) {
      var items = list.filter(function (u) { return u.type === g[0]; });
      if (!items.length) return;
      h += '<div class="dd-grp" role="presentation">' + g[1] + ' · <span class="num">' + items.length + '</span></div>';
      items.forEach(function (u) {
        h += '<button type="button" class="opt' + (idx === S.hl ? ' hl' : '') + '" role="option" id="opt-' + idx + '" data-act="pickuni" data-v="' + u.id + '" aria-selected="' + (S.uni === u.id) + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + hl(tx(u.name)) + '</b><span>' + esc(tx(u.city)) + '</span></span>' + (S.uni === u.id ? ic('check') : '') + '</button>';
        idx++;
      });
    });
    return h || '<div class="dd-empty">' + L('لا توجد نتائج مطابقة.', 'No matches.') + '</div>';
  }
  function addUniForm() {
    var govOpen = S.open2 === 'gov';
    return '<div class="sub-panel"><b class="small">' + L('إضافة جامعة جديدة', 'Add a new university') + '</b><p class="xs muted">' + L('تُراجع خلال ٤٨ ساعة وتظهر للجميع بعد التحقق. يمكنك إكمال التسجيل الآن.', 'Reviewed within 48 h and shown to everyone after checking. You can finish signing up now.') + '</p>' +
      '<div class="fld' + (S.err.uN ? ' bad' : '') + '">' + ic('building') + '<input id="f-uN" data-f="uN" value="' + esc(S.f.uN) + '" maxlength="100" placeholder="' + L('الاسم الرسمي الكامل', 'Full official name') + '"' + described('uN') + '></div>' + errHtml('uN') +
      '<div class="dd mini' + (govOpen ? ' open' : '') + '"><button type="button" class="dd-head" data-act="dd2" data-v="gov" aria-expanded="' + govOpen + '"><span class="dd-ic">' + ic('pin') + '</span><span class="dd-t"><span class="dd-l">' + L('المحافظة', 'Governorate') + '</span><span class="dd-v">' + tx(GOVS.find(function (g) { return g[1] === S.uGov; })) + '</span></span><span class="dd-chev">' + ic('chev') + '</span></button>' +
      (govOpen ? '<div class="dd-panel"><div class="dd-list chips-list">' + GOVS.map(function (g) { return '<button type="button" class="chip" data-act="gov" data-v="' + g[1] + '" aria-pressed="' + (S.uGov === g[1]) + '">' + tx(g) + '</button>'; }).join('') + '</div></div>' : '') + '</div>' +
      seg('uType', S.uType, [['gov', L('حكومية', 'Public')], ['priv', L('أهلية', 'Private')]]) +
      '<div class="fld">' + ic('globe') + '<input id="f-uW" data-f="uW" class="ltr" dir="ltr" value="' + esc(S.f.uW) + '" maxlength="120" placeholder="' + L('الموقع الرسمي (اختياري) https://', 'Official website (optional) https://') + '"></div>' +
      '<div class="row fixed"><button type="button" class="btn sm" data-act="adduni-cancel">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="gbtn sm grow" data-act="adduni-send">' + ic('send', 's') + L('إرسال للمراجعة', 'Send for review') + '</button></div></div>';
  }
  function yearsTxt(d) { return L(d.years + ' مراحل + خريج', d.years + ' years + graduate'); }
  /* field list: grouped, with icon and number of study years */
  function discList() {
    var html = '', last = null;
    REF.disciplines.forEach(function (x) {
      if (x.group !== last) { last = x.group; html += '<p class="dd-group">' + tx(REF.groupNames[x.group]) + '</p>'; }
      var on = S.disc === x.id;
      html += '<button type="button" class="opt" role="option" data-act="disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="di ' + x.k + '">' + ic(x.icon) + '</span>' +
        '<span class="grow"><b>' + tx(x.name) + '</b><small>' + yearsTxt(x) + '</small></span>' + (on ? ic('check') : '') + '</button>';
    });
    return '<div class="dd-list scroll tall" role="listbox" aria-label="' + L('التخصص', 'Field') + '">' + html + '</div>';
  }
  /* year list follows the chosen field (index 6 = graduate) */
  function stageList(d) {
    if (!d) return '';
    return '<div class="dd-list stage-list fixed c' + (d.years > 5 ? 3 : d.years) + '" role="listbox">' + REF.stagesFor(d.id).map(function (i) {
      var on = S.stage === String(i), grad = i === REF.GRAD, name = tx(REF.stages[i]);
      return '<button type="button" class="opt st' + (grad ? ' grad' : '') + '" role="option" data-act="pick" data-dd="stage" data-v="' + i + '" aria-selected="' + on + '" aria-label="' + esc(name) + '">' +
        '<span class="num">' + (grad ? ic('cap', 's') : (i + 1)) + '</span><b>' + (grad ? name : esc(name.replace('المرحلة ', ''))) + '</b></button>';
    }).join('') + '</div>';
  }
  function step3() {
    var d = REF.disciplines.find(function (x) { return x.id === S.disc; });
    var discs = dd({ id: 'disc', err: 'disc', icon: d ? d.icon : 'cap', label: L('التخصص', 'Field') + (d ? '<span class="dd-sub"> · ' + yearsTxt(d) + '</span>' : ''),
      value: d ? tx(d.name) : '', ph: L('اختر تخصصك…', 'Choose your field…'),
      panel: discList });
    var uni = dd({ id: 'uni', err: 'uni', icon: 'building', label: S.role === 'doctor' ? L('الجامعة أو جهة العمل', 'University / affiliation') : L('الجامعة', 'University'),
      value: S.uni ? esc(uniName(S.uni)) : '', disabled: !d,
      ph: d ? L(uniList().length + ' جامعة تدرّس ' + tx(d.name), uniList().length + ' universities teach ' + tx(d.name)) : L('اختر التخصص أولاً', 'Choose a field first'),
      badge: S.uni === 'pending' ? '<span class="pill k-gold plain">' + L('قيد المراجعة', 'Pending') + '</span>' : '',
      panel: function () {
        if (S.addUni) return addUniForm();
        return '<div class="fld">' + ic('search') + '<input id="uni-q" type="search" role="combobox" aria-expanded="true" aria-controls="uni-list" aria-autocomplete="list" aria-activedescendant="opt-' + S.hl + '" placeholder="' + L('ابحث باسم الجامعة أو المحافظة…', 'Search by name or governorate…') + '" value="' + esc(S.q) + '" autocomplete="off" enterkeyhint="search"></div>' +
          '<div class="dd-list scroll" id="uni-list" role="listbox">' + uniItems() + '</div>' +
          '<button type="button" class="dd-add" data-act="adduni">' + ic('plus') + '<span class="grow">' + L('لم تجد جامعتك؟ أضفها', 'Can’t find yours? Add it') + '</span>' + ic('chev', 'dir-chev') + '</button>';
      } });
    var extra = S.role === 'doctor'
      ? dd({ id: 'title', err: 'title', icon: 'badge', label: L('اللقب العلمي', 'Academic title'), value: S.title !== null ? tx(TITLES[+S.title]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return optList('title', TITLES, S.title); } })
      : dd({ id: 'stage', err: 'stage', icon: 'cap', label: L('المرحلة الدراسية', 'Year of study'), disabled: !d,
          value: S.stage !== null ? tx(REF.stages[+S.stage]) : '', ph: d ? L('اختر مرحلتك', 'Choose your year') : L('اختر التخصص أولاً', 'Choose a field first'),
          panel: function () { return stageList(d); } });
    return '<div><h1 id="title">' + L('الدراسة والجامعة', 'Study & university') + '</h1><p class="lead">' + (S.role === 'doctor' ? L('اختصاصك وجهة عملك يظهران في ملفك المهني.', 'Your field and affiliation appear on your professional profile.') : L('نعرض لك الكورسات المناسبة لتخصصك ومرحلتك.', 'We’ll show courses that match your field and year.')) + '</p></div>' +
      discs + uni + extra +
      field({ k: 'college', label: L('الكلية', 'College'), opt: true, icon: 'book', ph: L('مثال: كلية الصيدلة', 'e.g. College of Pharmacy'), max: 80, ek: 'done' });
  }

  var DOCS = {
    terms: { icon: 'review', t: ['شروط الاستخدام', 'Terms of use'],
      sum: ['حسابك شخصي، والاشتراك يُفعَّل بكود خاص لحسابك فقط. التواصل والدفع للأستاذ يتمّان خارج المنصة عبر تيليجرام أو واتساب، والمحتوى ملك أصحابه.', 'Your account is personal and each subscription is activated by a code tied to it. Contact and payment with the instructor happen off-platform via Telegram or WhatsApp, and content belongs to its authors.'],
      body: [
        [['الحساب', 'Your account'], [['حساب واحد لكل شخص، بمعلومات صحيحة.', 'One account per person, with accurate details.'], ['أنت مسؤول عن سرية الدخول، وننصح بتسجيل الدخول عبر Google.', 'You are responsible for keeping access secure; we recommend Google sign-in.'], ['يمكن إيقاف الحساب عند انتحال الشخصية أو إساءة الاستخدام.', 'Accounts may be suspended for impersonation or abuse.']]],
        [['أكواد التفعيل', 'Activation codes'], [['كل كود مرتبط بكورس وحساب واحد ويُستخدم مرة واحدة.', 'Each code is tied to one course and one account and works once.'], ['مشاركة الكود أو بيعه يلغي الوصول دون استرداد.', 'Sharing or reselling a code cancels access without refund.'], ['مدة الوصول تظهر في صفحة الكورس قبل الاشتراك.', 'The access period is shown on the course page before you subscribe.']]],
        [['التواصل والدفع', 'Contact & payment'], [['يتم الاشتراك بالتواصل مع الأستاذ عبر القناة التي يحددها (تيليجرام أو واتساب).', 'You subscribe by contacting the instructor on the channel they choose (Telegram or WhatsApp).'], ['الاتفاق على السعر والدفع والاسترداد يتم مع الأستاذ وفق شروطه المعروضة في ملفه.', 'Price, payment and refunds are agreed with the instructor under the terms on their profile.'], ['لا تشارك كلمات المرور أو رموز التحقق مع أي شخص.', 'Never share passwords or verification codes with anyone.']]],
        [['المحتوى', 'Content'], [['المحتوى ملك الأستاذ ومحمي؛ يُمنع التسجيل أو إعادة النشر.', 'Content belongs to the instructor; recording or republishing is not allowed.'], ['قد تحمل المحاضرات علامة مائية باسم حسابك.', 'Lectures may carry a watermark with your account name.']]],
        [['حالة المنصة', 'Platform status'], [['المنصة في مرحلة ما قبل الإطلاق، وستُنشر النسخة القانونية النهائية ومعلومات الجهة المشغلة قبل الإطلاق التجاري.', 'Pharmosia is pre-launch; the final legal text and operator details will be published before commercial launch.']]]
      ] },
    privacy: { icon: 'shield', t: ['سياسة الخصوصية', 'Privacy policy'],
      sum: ['نجمع ما يلزم لتشغيل حسابك فقط: الاسم، وسيلة الدخول، التخصص والجامعة والمرحلة. الصورة الشخصية اختيارية. لا نبيع بياناتك، ولا نظهر هاتفك لأحد دون إذنك.', 'We collect only what runs your account: name, sign-in method, field, university and year. A profile photo is optional. We never sell your data or show your phone without permission.'],
      body: [
        [['ما نجمعه', 'What we collect'], [['من Google: الاسم والصورة فقط، دون بريدك أو ملفاتك.', 'From Google: name and photo only — not your email or files.'], ['من تيليجرام (إن اخترته): الاسم ورقم الهاتف الذي تشاركه بنفسك، ولا يظهر الرقم للأساتذة أو الطلاب.', 'From Telegram (if you choose it): your name and the phone number you share yourself; the number is never shown to instructors or students.'], ['بيانات الدراسة التي تدخلها لتخصيص الكورسات.', 'Study details you enter, to tailor courses.'], ['صورة الحساب إن رفعتها (نسخة مصغّرة تُحفظ على حسابك لتظهر في كل أجهزتك).', 'Your profile photo if you upload one (a small copy kept on your account so it shows on all your devices).'], ['اسم الجهاز والمدينة التقريبية لكل تسجيل دخول، لتعرض لك أجهزتك وتسجّل خروج ما لا تعرفه.', 'The device name and approximate city of each sign-in, so you can see your devices and sign out any you don’t recognise.']]],
        [['كيف نستخدمها', 'How we use it'], [['تشغيل الحساب وربط أكواد التفعيل.', 'Running your account and linking activation codes.'], ['عرض اسمك وصورتك (أو الصورة الافتراضية) في التقييمات التي تكتبها.', 'Showing your name and photo (or the default) on reviews you write.'], ['الإشعارات التي توافق عليها فقط.', 'Only the notifications you opt into.']]],
        [['حقوقك', 'Your rights'], [['تعديل بياناتك أو صورتك أو تنزيل نسخة منها من الإعدادات.', 'Edit your details or photo, or download a copy, from settings.'], ['حذف الحساب نهائياً من الإعدادات.', 'Delete your account permanently from settings.']]]
      ] },
    instr: { icon: 'teacher', t: ['اتفاقية الأستاذ', 'Instructor agreement'],
      sum: ['تقدّم وثائق صحيحة للمراجعة، وبعد الموافقة تحصل على كود تفعيل سنوي. تحدد بنفسك قناة التواصل مع طلابك وأسعارك وشروطك، وتبقى مسؤولاً عن صحة محتواك.', 'You submit genuine documents for review; once approved you get an annual activation code. You choose your contact channel, prices and terms, and remain responsible for your content.'],
      body: [
        [['الانضمام والمراجعة', 'Joining & review'], [['تُراجع الشهادة والهوية المهنية ونموذج من المحتوى قبل الموافقة.', 'Degree, professional ID and a content sample are reviewed before approval.'], ['يصدر كود تفعيل سنوي (٣٦٥ يوماً) يُجدد بطلب.', 'An annual activation code (365 days) is issued and renewable on request.']]],
        [['التواصل مع الطلاب', 'Contact with students'], [['تختار تيليجرام أو واتساب كقناة للاشتراك، ويظهر للطلاب الحساب الذي تحدده فقط.', 'You choose Telegram or WhatsApp; students only see the account you set.'], ['تصدر أكواد الطلاب من الاستوديو بعد تأكيد الدفع.', 'You issue student codes from the studio after confirming payment.']]],
        [['المحتوى والمسؤولية', 'Content & responsibility'], [['تملك محتواك وتمنح فارموسيا ترخيص عرضه لمشتركيك فقط.', 'You own your content and grant Pharmosia a licence to show it to your subscribers only.'], ['يُمنع نشر محتوى منسوخ أو مضلّل أو ادعاء اعتماد غير موجود.', 'No copied or misleading content and no false accreditation claims.']]]
      ] }
  };
  function docBody(key, agreeable) {
    var d = DOCS[key];
    return '<div class="alert k-mint doc-sum"><div class="small"><b>' + L('باختصار', 'In short') + '</b> ' + tx(d.sum) + '</div></div><ol class="doc-steps">' +
      d.body.map(function (s, i) { return '<li><span class="ds-n num">' + (i + 1) + '</span><div class="grow"><b>' + tx(s[0]) + '</b><ul>' + s[1].map(function (li) { return '<li>' + tx(li) + '</li>'; }).join('') + '</ul></div></li>'; }).join('') +
      '</ol><p class="doc-upd"><span class="pill k-slate plain xs">' + ic('clock', 's') + L('آخر تحديث: كانون الأول ٢٠٢٦', 'Updated: December 2026') + '</span></p>' +
      (agreeable ? '<button type="button" class="gbtn full" data-act="agree-doc" data-v="' + key + '">' + ic('check', 's') + (S.agree[key] ? L('تمت الموافقة', 'Agreed') : L('قرأت وأوافق', 'I’ve read and agree')) + '</button>' : '');
  }
  function agreeRow(k, label, req) {
    var open = S.open === 'doc-' + k;
    return '<div class="ag' + (open ? ' open' : '') + '"><div class="ag-row"><label class="chk grow"><input type="checkbox" data-agree="' + k + '"' + (S.agree[k] ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t">' + label + (req ? ' <span class="req" aria-label="' + L('مطلوب', 'required') + '">*</span>' : '') + '</span></label>' +
      (DOCS[k] ? '<button type="button" class="ag-read" data-act="dd" data-v="doc-' + k + '" aria-expanded="' + open + '">' + L('اقرأ', 'Read') + '<span class="dd-chev">' + ic('chev', 's') + '</span></button>' : '') + '</div>' +
      (DOCS[k] ? '<div class="dd-body"' + (open ? '' : ' inert') + '><div class="dd-in"><div class="dd-panel">' + docBody(k, true) + '</div></div></div>' : '') + '</div>';
  }
  function step4() {
    return '<div><h1 id="title">' + L('الموافقة والخصوصية', 'Agreement & privacy') + '</h1><p class="lead">' + L('افتح أي بند لقراءة ملخصه ونصه الكامل هنا مباشرة.', 'Open any item to read its summary and full text right here.') + '</p></div>' +
      '<div class="agree' + (S.err.agree ? ' bad' : '') + '"' + described('agree') + '>' +
      agreeRow('terms', L('أوافق على شروط الاستخدام وسياسة أكواد التفعيل', 'I agree to the Terms of use and activation-code policy'), true) +
      agreeRow('privacy', L('قرأت سياسة الخصوصية وأوافق على معالجة بياناتي لتشغيل حسابي', 'I’ve read the Privacy policy and agree to my data being used to run my account'), true) +
      (S.role === 'doctor' ? agreeRow('instr', L('أوافق على اتفاقية الأستاذ', 'I accept the Instructor agreement'), true) : '') +
      agreeRow('news', L('أرغب بتلقي إشعارات الكورسات الجديدة والعروض', 'Send me news about new courses and offers'), false) +
      '</div>' + errHtml('agree') +
      '<div class="alert k-sky"><span class="ic">' + ic('user') + '</span><div class="small">' + L('الصورة الشخصية غير مطلوبة الآن — سنضع صورة افتراضية يمكنك تغييرها لاحقاً من إعدادات الحساب.', 'No profile photo needed now — we’ll use a default you can change later in account settings.') + '</div></div>';
  }

  function stp(cls, n, t, s) { return '<div class="step ' + cls + '"><div class="sn">' + (cls === 'done' ? ic('check') : '<span class="num">' + n + '</span>') + '</div><div class="sc"><b>' + t + '</b><span>' + s + '</span></div></div>'; }
  function doneView() {
    var d = S.done;
    if (d.kind === 'login') {
      return '<div class="done-ic">' + ic('check') + '</div><div class="center"><h1 id="title">' + L('أهلاً بعودتك', 'Welcome back') + '</h1><p class="lead">' + L('تم التحقق من حسابك.', 'You’re signed in.') + '</p></div>' +
        '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><div class="small">' + L('نسخة معاينة: لوحة الطالب هي المرحلة القادمة من البناء.', 'Preview build: the student dashboard is the next stage.') + '</div></div>' +
        '<button type="button" class="btn lg full" data-act="restart">' + ic('back', 'dir') + L('العودة لتسجيل الدخول', 'Back to sign in') + '</button>';
    }
    var disc = REF.disciplines.find(function (x) { return x.id === S.disc; });
    var summary = avatarRow(d.name, d.contact, !!S.google) +
      '<dl class="kv glass card tight"><dt>' + L('التخصص', 'Field') + '</dt><dd>' + esc(tx(disc && disc.name)) + '</dd><dt>' + L('الجامعة', 'University') + '</dt><dd>' + esc(uniName(S.uni)) + (S.uni === 'pending' ? ' <span class="pill k-gold plain">' + L('قيد المراجعة', 'Pending') + '</span>' : '') + '</dd>' +
      (S.role === 'student' ? '<dt>' + L('المرحلة', 'Year') + '</dt><dd>' + esc(tx(REF.stages[+S.stage])) + '</dd>' : '<dt>' + L('اللقب', 'Title') + '</dt><dd>' + esc(tx(TITLES[+S.title])) + '</dd>') + '</dl>' +
      '<p class="xs muted center">' + L('هذه صورتك الافتراضية — غيّرها متى شئت من إعدادات الحساب.', 'This is your default photo — change it anytime in account settings.') + '</p>';
    if (S.role === 'doctor') {
      return '<div class="done-ic gold">' + ic('teacher') + '</div><div class="center"><h1 id="title">' + L('تم إنشاء حساب الأستاذ', 'Instructor account created') + '</h1><p class="lead">' + L('خطوتك التالية: إرسال طلب الانضمام لفتح الاستوديو.', 'Next: send your join request to unlock the studio.') + '</p></div>' + summary +
        '<div class="steps">' + stp('done', 1, L('إنشاء الحساب', 'Create account'), L('اكتمل الآن', 'Done just now')) + stp('now', 2, L('طلب الانضمام والوثائق', 'Join request & documents'), L('الشهادة، الهوية المهنية، نموذج من المحتوى', 'Degree, professional ID, content sample')) +
        stp('', 3, L('مراجعة الإدارة', 'Review'), L('عادةً خلال ٢–٣ أيام عمل', 'Usually 2–3 working days')) + stp('', 4, L('كود التفعيل السنوي', 'Annual activation code'), L('يفتح الاستوديو لمدة ٣٦٥ يوماً', 'Unlocks the studio for 365 days')) + stp('', 5, L('فتح الكورسات', 'Open courses'), L('انشر وأدِر مشتركيك', 'Publish and manage subscribers')) + '</div>' +
        '<button type="button" class="gbtn lg full" data-act="next-stage">' + L('متابعة طلب الانضمام', 'Continue to join request') + ic('arrow', 'dir') + '</button>';
    }
    return '<div class="done-ic">' + ic('cap', 'xl') + '</div><div class="center"><h1 id="title">' + L('أهلاً بك في فارموسيا', 'Welcome to Pharmosia') + '</h1><p class="lead">' + L('تم إنشاء حسابك بنجاح.', 'Your account is ready.') + (d.via === 'email' ? ' ' + L('أرسلنا رابط تأكيد إلى بريدك.', 'We sent a confirmation link to your email.') : d.via === 'phone' ? ' ' + L('أرسلنا رمز تحقق إلى هاتفك.', 'We sent a code to your phone.') : '') + '</p></div>' + summary +
      '<div class="steps">' + stp('done', 1, L('إنشاء الحساب', 'Create account'), L('اكتمل', 'Done')) + stp('now', 2, L('اختر كورساً من تخصصك', 'Pick a course in your field'), L('الكورسات مرتبة حسب مرحلتك وجامعتك', 'Sorted by your year and university')) + stp('', 3, L('فعّله بكود الأستاذ', 'Activate it with the instructor’s code'), L('تواصل مع الأستاذ واستلم كود التفعيل', 'Contact the instructor to receive your code')) + '</div>' +
      '<button type="button" class="gbtn lg full" data-act="next-stage">' + L('الدخول إلى المنصة', 'Go to the platform') + ic('arrow', 'dir') + '</button>';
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
      '<div class="preview fixed" aria-hidden="true"><div class="pcard glass"><div class="pv cover cv-mint"><span class="pl">' + ic('play') + '</span></div><span class="pill k-mint plain">' + L('مثال توضيحي', 'Example') + '</span><b>' + L('كورس من أستاذك', 'A course by your instructor') + '</b><div class="meta"><span>' + L('دروس فيديو · ملفات · اختبارات', 'Video lessons · files · quizzes') + '</span></div></div>' +
      '<div class="ministack"><div class="mini glass"><span class="tgdot">' + ic('tg') + '</span>' + L('قناة تيليجرام لكل كورس', 'Telegram channel per course') + '</div><div class="mini glass"><span class="verified">' + ic('check') + '</span>' + L('مراجعة قبل النشر', 'Reviewed before publishing') + '</div></div></div></section>';
  }
  // official Pharmosia accounts, shown with each platform's mark in a tinted glass tile
  var ACCOUNTS = [
    ['t-sup btg', ['الدعم والتواصل', 'Support'], 'Telegram · @Farmosia', 'https://t.me/Farmosia'],
    ['t-tg btg', ['القناة الرئيسية', 'Main channel'], 'Telegram · @Pharmosia', 'https://t.me/Pharmosia'],
    ['t-ig big', ['إنستغرام', 'Instagram'], '@Pharmosia.iq', 'https://www.instagram.com/Pharmosia.iq/'],
    ['t-yt byt', ['يوتيوب', 'YouTube'], '@Pharmosia', 'https://www.youtube.com/@Pharmosia']
  ];
  function helpBody() {
    var faq = [
      ['k-mint', ['كيف أنشئ حساباً؟', 'How do I create an account?'], ['طريقتان بدون كلمة مرور: «إنشاء حساب باستخدام Google»، أو «إنشاء حساب برقم الهاتف عبر تيليجرام» ثم تشارك رقمك في بوت فارموسيا الرسمي ‎@Pharmoapp. بعدها تختار صفتك (طالب أو أستاذ) وتكمل تخصصك وجامعتك ومرحلتك.', 'Two ways, no password: “Sign up with Google”, or “Sign up with your phone via Telegram” and share your number in the official bot @Pharmoapp. Then choose your role (student or instructor) and add your field, university and year.']],
      ['k-sky', ['هل يلزمني كود؟', 'Do I need a code?'], ['لا لإنشاء الحساب. الكود يفعّل كورساً معيّناً، وتحصل عليه من أستاذ الكورس.', 'Not to sign up. A code unlocks a specific course; you get it from that course’s instructor.']],
      ['k-indigo', ['أريد التدريس على فارموسيا', 'I want to teach on Pharmosia'], ['أنشئ حسابك واختر «أستاذ» في أول خطوة، ثم أرسل طلب الانضمام. تراجعه الإدارة وقد تطلب إثبات الهوية أو الشهادة، وبعد القبول تفعّل ترخيصك وتفتح الاستوديو.', 'Create your account and pick “Instructor” in the first step, then send the join application. The team reviews it and may ask for ID or a degree; once approved you activate your licence and open the studio.']],
      ['k-gold', ['لم أستطع الدخول', 'I can’t sign in'], ['تأكد من الاتصال واختر نفس الطريقة التي سجّلت بها (Google أو تيليجرام). في تيليجرام اضغط «نعم، سجّل دخولي» داخل البوت ثم ارجع للصفحة. إن استمرت المشكلة راسل الدعم ‎@Farmosia.', 'Check your connection and use the same way you signed up (Google or Telegram). In Telegram, tap “Yes, sign me in” in the bot, then come back. If it persists, message support @Farmosia.']],
      ['k-rose', ['هل يرى أحد رقم هاتفي؟', 'Can anyone see my phone number?'], ['لا. الرقم لحسابك فقط ولا يظهر للأساتذة أو الطلاب، ولن نطلب منك أي رمز في رسالة أو مكالمة.', 'No. It’s for your account only and never shown to instructors or students, and we never ask for a code by message or call.']]
    ];
    return '<p class="hp-h">' + L('أسئلة شائعة', 'Common questions') + '</p><div class="hp-faq">' + faq.map(function (f, i) { var on = S.faq === i; return '<div class="hp-q' + (on ? ' on' : '') + '"><button type="button" data-act="faq" data-v="' + i + '" aria-expanded="' + on + '"><span class="grow">' + tx(f[1]) + '</span>' + ic('chev', 's') + '</button>' + (on ? '<div class="alert ' + f[0] + '"><div class="small">' + tx(f[2]) + '</div></div>' : '') + '</div>'; }).join('') + '</div>' +
      '<p class="hp-h">' + L('حساباتنا الرسمية — احذر الحسابات المنتحلة', 'Our official accounts — beware of impostors') + '</p>' +
      '<div class="hp-acc">' + ACCOUNTS.map(function (a) { return '<a class="hp-a" href="' + a[3] + '" target="_blank" rel="noopener noreferrer"><span class="soc-tile ' + a[0].split(' ')[0] + '" aria-hidden="true">' + ic(a[0].split(' ')[1]) + '</span><span class="grow"><b>' + tx(a[1]) + '</b><span class="xs muted ltr">' + a[2] + '</span></span>' + ic('ext', 's') + '</a>'; }).join('') + '</div>';
  }
  function footer() {
    var open = S.open && S.open.indexOf('foot-') === 0 ? S.open.slice(5) : null;
    if (open) S.lastFoot = open; var fd = open || S.lastFoot || 'terms';
    var T = { terms: [DOCS.terms.icon, DOCS.terms.t], privacy: [DOCS.privacy.icon, DOCS.privacy.t], help: ['help', ['المساعدة والتواصل', 'Help & contact']] };
    var tab = function (k, lab) { return '<button type="button" class="ft-tab" data-act="dd" data-v="foot-' + k + '" aria-expanded="' + (open === k) + '">' + ic(T[k][0], 's') + lab + '</button>'; };
    return '<div class="ft-tabs" role="group" aria-label="' + L('معلومات', 'Information') + '">' + tab('terms', L('الشروط', 'Terms')) + tab('privacy', L('الخصوصية', 'Privacy')) + tab('help', L('المساعدة', 'Help')) + '</div>' +
      '<div class="dd foot-doc' + (open ? ' open' : '') + '"><div class="dd-body"' + (open ? '' : ' inert') + '><div class="dd-in"><div class="dd-head static"><span class="dd-ic">' + ic(T[fd][0]) + '</span><span class="dd-t"><span class="dd-v">' + tx(T[fd][1]) + '</span></span><button type="button" class="ibtn xs" data-act="dd" data-v="foot-' + fd + '" aria-label="' + L('إغلاق', 'Close') + '">' + ic('x', 's') + '</button></div><div class="dd-panel">' + (fd === 'help' ? helpBody() : docBody(fd, false)) + '</div></div></div></div>' +
      '<p class="auth-sec xs muted">' + ic('lock', 's') + L('اتصال مشفّر · بياناتك لا تُباع', 'Encrypted connection · your data is never sold') + '</p>';
  }


  /* ---------- DOM morphing: keeps elements alive so CSS transitions animate ---------- */
  function keyOf(n) { return n.nodeType === 1 ? (n.getAttribute('data-key') || n.id || '') : ''; }
  function patch(a, b) {
    var live = [].filter.call(a.childNodes, function (n) { return !(n.nodeType === 1 && n.classList.contains('rip')); });
    var next = [].slice.call(b.childNodes);
    next.forEach(function (y, i) {
      var x = live[i];
      if (!x) { a.appendChild(y); return; }
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || keyOf(x) !== keyOf(y)) { a.replaceChild(y, x); return; }
      if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
      var i2, at;
      for (i2 = x.attributes.length - 1; i2 >= 0; i2--) { at = x.attributes[i2].name; if (!y.hasAttribute(at) && at !== 'style') x.removeAttribute(at); }
      for (i2 = 0; i2 < y.attributes.length; i2++) { at = y.attributes[i2]; if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value); }
      if (x.nodeName === 'INPUT') {
        if (x.type === 'checkbox') x.checked = y.hasAttribute('checked');
        else if (document.activeElement !== x && x.value !== (y.getAttribute('value') || '')) x.value = y.getAttribute('value') || '';
      }
      patch(x, y);
    });
    for (var j = next.length; j < live.length; j++) if (live[j].parentNode === a) a.removeChild(live[j]);
  }
  function morph(root, html) { var t = document.createElement('div'); t.innerHTML = html; patch(root, t); }
  function placeIndicators() {
    document.querySelectorAll('.seg-ind').forEach(function (ind) {
      var on = ind.parentNode.querySelector('[aria-pressed=true]');
      if (!on) { ind.style.opacity = '0'; return; }
      ind.style.opacity = '1'; ind.style.width = on.offsetWidth + 'px'; ind.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    });
  }
  window.addEventListener('resize', placeIndicators);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeIndicators);
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function transition(kind, x, y, fn) {
    if (!document.startViewTransition || reduced) { fn(); return; }
    var h = document.documentElement;
    h.style.setProperty('--vx', x + 'px'); h.style.setProperty('--vy', y + 'px'); h.dataset.vt = kind;
    var t = document.startViewTransition(fn);
    t.finished.then(function () { delete h.dataset.vt; }, function () { delete h.dataset.vt; });
  }

  /* ---------- render ---------- */
  function render(focusSel) {
    var h = document.documentElement;
    h.lang = S.lang; h.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; h.dataset.theme = S.theme;
    var meta = $('meta[name=theme-color]'); if (meta) meta.content = S.theme === 'dark' ? '#0C1928' : '#F4F7FA';
    document.title = (S.mode === 'login' ? L('تسجيل الدخول', 'Sign in') : L('إنشاء حساب', 'Create account')) + ' | Pharmosia فارموسيا';
    $('.skip').textContent = L('انتقل إلى نموذج التسجيل', 'Skip to the form');
    var inner = S.live ? liveView() : S.done ? doneView() : (S.mode === 'login' ? loginView() : signupView());
    var key = S.live ? 'live' : S.done ? 'done-' + S.done.kind : S.mode;
    morph($('#app'), '<div class="auth">' + topBar() + '<main class="auth-body fixed"><section id="card" class="auth-card glass" aria-labelledby="title">' + (S.done ? '' : tabs()) + '<div class="view" data-key="' + key + '">' + inner + '</div>' + footer() + '</section>' + hero() + '</main></div>');
    S.dirAnim = '';
    placeIndicators();
    if (focusSel) { var el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  }
  function refreshUni() {
    var l = $('#uni-list'); if (l) l.innerHTML = uniItems();
    var q = $('#uni-q'); if (q) q.setAttribute('aria-activedescendant', 'opt-' + S.hl);
    var o = $('#opt-' + S.hl); if (o) o.scrollIntoView({ block: 'nearest' });
  }
  function toggle(id, focusSel) {
    S.open = S.open === id ? null : id; S.q = ''; S.hl = 0; S.addUni = false; S.open2 = null;
    haptic(); render(S.open === id ? (focusSel || '[data-dd=' + id + '] .dd-panel input, [data-dd=' + id + '] .dd-panel .opt[aria-selected=true], [data-dd=' + id + '] .dd-panel .opt') : '[data-act=dd][data-v="' + id + '"]');
    if (S.open === id) { var p = $('[data-dd=' + id + ']') || $('.foot-doc'); if (p && p.getBoundingClientRect().bottom > innerHeight) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }

  /* ---------- actions ---------- */
  function fakeGoogle(intent) {
    if (S.live) { S.busy = 'google'; render(); window.PH_API.googleStart().catch(function (e) { S.busy = false; haptic('err'); say('k-red', 'warn', window.PH_API.errorText(e && e.message === 'rate_limited' ? 'rate_limited' : 'login', S.lang)); render(); }); return; }
    if (API.ready) { location.href = API.googleStart + '?intent=' + intent + '&lang=' + S.lang; return; }
    S.busy = 'google'; render();
    setTimeout(function () {
      S.busy = false; haptic('ok');
      S.google = { name: '', email: 'you@gmail.com', photo: null };   // live: name, email and photo come from Google
      if (intent === 'login') { openApp(returning('you@gmail.com')); return; }
      S.mode = 'signup'; S.step = 1; S.err = {}; S.dirAnim = 'in-next'; saveDraft(); render('#f-name');
      say('k-sky', 'info', L('معاينة: تمت محاكاة ربط Google. صورتك من Google — أو الصورة الافتراضية — تُستخدم تلقائياً.', 'Preview: Google connection simulated. Your Google photo — or the default — is used automatically.'));
    }, 900);
  }
  function fail() {
    haptic('err');
    var c = $('#card'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
    var first = document.querySelector('[aria-invalid=true]'); if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function submitLogin() {
    S.err = vLogin(); if (Object.keys(S.err).length) { render(); fail(); return; }
    S.busy = 'login'; render();
    setTimeout(function () { S.busy = false; haptic('ok'); openApp(returning(S.loginBy === 'email' ? S.f.id.trim() : '+964 ' + digits(S.f.id).replace(/^(\+?964|0)/, ''))); }, 700);
  }
  /* hand the new session to the app (preview: browser storage; live: server session cookie) */
  function returning(contact) {
    if (String(contact || '').trim().toLowerCase() === 'supportpharmosia@gmail.com') return { isNew: false, name: L('إدارة فارموسيا', 'Pharmosia team'), contact: contact, via: 'login', role: 'owner', photo: null };
    var prev = null; try { prev = JSON.parse(localStorage.getItem('ph.user') || 'null'); } catch (e) { /* none */ }
    return prev && prev.role ? Object.assign(prev, { isNew: false }) : { isNew: false, name: L('طالب فارموسيا', 'Pharmosia student'), contact: contact, via: 'login', role: 'student', disc: 'pharm', uni: 'uob', stage: '2', college: '', photo: null };
  }
  var OWNER = 'supportpharmosia@gmail.com';   // the owner account — join requests are delivered to it
  function closed(role) { var P = window.PH_PLATFORM && PH_PLATFORM.get(); return !!P && ((role === 'student' && !P.regStudent) || (role === 'doctor' && !P.regDoctor)); }
  function openApp(user) {
    if (user.isNew && user.uniPending && window.PH_PLATFORM) PH_PLATFORM.addUniReq(user.uniPending, { name: user.name, contact: user.contact, role: user.role });
    if (String(user.contact || '').trim().toLowerCase() === OWNER) user.role = 'owner';
    try { if (user.role === 'doctor' && user.isNew) localStorage.removeItem('ph.dj'); localStorage.setItem('ph.user', JSON.stringify(user)); if (window.PH_CLAIM_DEVICE) window.PH_CLAIM_DEVICE(); localStorage.removeItem('ph.base'); localStorage.removeItem('ph.profiles'); sessionStorage.setItem('ph.welcome', user.isNew ? '1' : ''); } catch (e) { /* storage unavailable */ }
    sSave('draft', null);
    location.href = 'index.html#' + (user.role === 'doctor' && user.isNew ? 'join' : 'home');
  }
  function next() {
    S.err = vStep(); S.open = null;
    var nErr = Object.keys(S.err).length;
    if (nErr) { render(); fail(); if (nErr > 1) say('k-red', 'warn', '<b>' + L('أكمل ' + nErr + ' حقول مطلوبة', 'Complete ' + nErr + ' required fields') + '</b> ' + L('الحقول المحددة بالأحمر.', 'They’re marked in red.')); return; }
    haptic('ok');
    if (S.step < 4) { S.step++; S.dirAnim = 'in-next'; saveDraft(); render('#title'); $('#card').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    S.busy = 'signup'; render();
    setTimeout(function () {
      S.busy = false;
      S.done = { kind: 'signup', name: S.f.name.trim(), contact: S.google ? S.google.email : (S.signBy === 'email' ? S.f.email.trim() : '+964 ' + digits(S.f.phone).replace(/^(\+?964|0)/, '')), via: S.google ? 'google' : S.signBy };
      if (S.role === 'student' || S.role === 'doctor') { haptic('ok'); openApp({ isNew: true, name: S.done.name, contact: S.done.contact, via: S.done.via, role: S.role, title: S.title, disc: S.disc, uni: S.uni, uniPending: S.uniPending, stage: S.role === 'student' ? S.stage : null, college: S.f.college.trim(), photo: null, news: S.agree.news }); return; }
      saveDraft(); render('#title'); window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 900);
  }
  function back() { if (S.step > 1) { S.step--; S.err = {}; S.open = null; S.dirAnim = 'in-back'; haptic(); saveDraft(); render('#title'); } }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act],[data-seg]');
    if (!b) return;
    if (b.dataset.seg) { if (S[b.dataset.seg] !== b.dataset.v) { S[b.dataset.seg] = b.dataset.v; if (b.dataset.seg !== 'uType') S.err = {}; haptic(); render(); } return; }
    var a = b.dataset.act, v = b.dataset.v;
    switch (a) {
      case 'lang': if (v !== S.lang || S.langAuto) { haptic(); S.langAuto = false; save('lang', v); transition('lang', 0, 0, function () { S.lang = v; render(); }); } break;
      case 'theme':
        if (v !== S.theme || S.themeAuto) { haptic(); S.themeAuto = false; save('theme', v); var r = b.getBoundingClientRect(); transition('theme', r.left + r.width / 2, r.top + r.height / 2, function () { S.theme = v; render(); }); }
        break;
      case 'mode': if (S.mode !== v) { S.mode = v; S.err = {}; S.done = null; S.open = null; try { history.pushState(null, '', v === 'signup' ? '#signup' : '#login'); } catch (x) { /* */ } haptic(); render('#title'); } break;
      case 'eye': S.showPw = !S.showPw; render('[data-act=eye]'); break;
      case 'remember': S.remember = b.checked; haptic(); break;
      case 'dd': toggle(v); break;
      case 'dd2': S.open2 = S.open2 === v ? null : v; haptic(); render('[data-act=dd2]'); break;
      case 'gov': S.uGov = v; S.open2 = null; haptic(); render('[data-act=dd2]'); break;
      case 'pick': S[b.dataset.dd] = v; delete S.err[b.dataset.dd]; S.open = null; haptic(); saveDraft(); render('[data-act=dd][data-v=' + b.dataset.dd + ']'); break;
      case 'pickuni': S.uni = v; S.uniPending = null; S.open = null; delete S.err.uni; haptic(); saveDraft(); render('[data-act=dd][data-v=uni]'); break;
      case 'adduni': S.addUni = true; S.f.uN = S.q.trim(); delete S.err.uN; haptic(); render('#f-uN'); break;
      case 'adduni-cancel': S.addUni = false; render('#uni-q'); break;
      case 'adduni-send':
        if (S.f.uN.trim().length < 4) { S.err.uN = L('أدخل الاسم الرسمي (٤ أحرف على الأقل)', 'Enter the official name (4+ characters)'); render('#f-uN'); fail(); break; }
        S.uniPending = { name: S.f.uN.trim(), gov: S.uGov, type: S.uType, site: S.f.uW.trim(), disc: S.disc };
        S.uni = 'pending'; S.addUni = false; S.open = null; delete S.err.uni; delete S.err.uN; haptic('ok'); saveDraft(); render('[data-act=dd][data-v=uni]');
        say('k-green', 'send', '<b>' + L('أُرسلت الجامعة للمراجعة.', 'University sent for review.') + '</b> ' + L('يمكنك المتابعة الآن.', 'You can continue now.'));
        break;
      case 'fg-send':
        if (!RX.email.test(S.f.fg.trim()) && !RX.phone.test(digits(S.f.fg))) { S.err.fg = L('أدخل بريداً أو رقماً صحيحاً', 'Enter a valid email or number'); render('#f-fg'); fail(); break; }
        delete S.err.fg; S.fgSent = true; haptic('ok'); render(); break;
      case 'google': fakeGoogle(b.dataset.intent); break;
      case 'ungoogle': S.google = null; saveDraft(); render(); break;
      case 'tg-login': if (S.live) tgStart(); else { haptic(); say('k-sky', 'tg', L('الدخول عبر تيليجرام يعمل في النسخة الحية.', 'Telegram sign-in works in the live app.')); } break;
      case 'tg-cancel': tgStop(); S.tg = null; haptic(); render(); break;
      case 'telegram': haptic(); say('k-sky', 'tg', L('الدخول عبر تيليجرام يُفعَّل بعد ربط البوت الرسمي. استخدم Google الآن.', 'Telegram sign-in arrives once the official bot is connected. Use Google for now.')); break;
      case 'role': if (closed(v)) { haptic('err'); say('k-gold', 'lock', L('التسجيل بهذه الصفة متوقف مؤقتاً. حاول لاحقاً أو راسل الدعم.', 'Sign-ups with this role are paused. Try later or contact support.')); break; } S.role = v; delete S.err.role; if (v === 'student') S.agree.instr = false; haptic(); saveDraft(); render('[data-act=role][data-v=' + v + ']'); break;
      case 'disc':
        if (S.disc !== v) {
          S.disc = v; var u = REF.universities.find(function (x) { return x.id === S.uni; }), g = REF.groupOf[v], nd = REF.disciplines.find(function (x) { return x.id === v; });
          if (u && g !== 'any' && u.groups.indexOf(g) < 0) { S.uni = null; say('k-gold', 'warn', '<b>' + L('تم إلغاء اختيار الجامعة.', 'University cleared.') + '</b> ' + L('الجامعة السابقة لا تدرّس ' + tx(nd.name) + '.', 'The previous university doesn’t teach ' + tx(nd.name) + '.')); }
          if (S.stage !== null && REF.stagesFor(v).indexOf(+S.stage) < 0) { S.stage = null; say('k-gold', 'warn', '<b>' + L('أعد اختيار مرحلتك.', 'Pick your year again.') + '</b> ' + L(tx(nd.name) + ' ' + yearsTxt(nd) + ' فقط.', tx(nd.name) + ' has ' + yearsTxt(nd) + ' only.')); }
        }
        delete S.err.disc; S.open = null; haptic(); saveDraft(); render('[data-act=dd][data-v=disc]'); break;
      case 'agree-doc': S.agree[v] = true; delete S.err.agree; S.open = null; haptic('ok'); saveDraft(); render('[data-agree=' + v + ']'); break;
      case 'goto': if (+v < S.step) { S.dirAnim = 'in-back'; S.step = +v; S.err = {}; S.open = null; haptic(); render('#title'); } break;
      case 'back': back(); break;
      case 'help': S.open = 'foot-help'; haptic(); render(); break;
      case 'faq': S.faq = S.faq === +v ? null : +v; haptic(); render('[data-act=faq][data-v="' + v + '"]'); break;
      case 'help-old': haptic(); say('k-sky', 'help', L('الدعم الرسمي يُعلن عند الإطلاق. تابعنا على يوتيوب @Pharmosia.', 'Official support will be announced at launch. Follow us on YouTube @Pharmosia.')); break;
      case 'restart': S.done = null; S.mode = 'login'; S.google = null; render('#title'); break;
      case 'next-stage': haptic('ok'); if (S.done) openApp({ isNew: true, name: S.done.name, contact: S.done.contact, via: S.done.via, role: S.role || 'doctor', title: S.title, disc: S.disc, uni: S.uni, uniPending: S.uniPending, stage: S.role === 'student' ? S.stage : null, college: S.f.college.trim(), photo: null, news: S.agree.news }); break;
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.f) {
      var k = t.dataset.f; S.f[k] = t.value;
      if (S.err[k]) { delete S.err[k]; var fl = t.closest('.fld'); if (fl) fl.classList.remove('bad'); var er = $('#e-' + k); if (er) er.remove(); t.removeAttribute('aria-invalid'); }
      if (k === 'spw') $('#meter').innerHTML = meterHtml();
      if (k === 'name' || k === 'email' || k === 'phone' || k === 'college') saveDraft();
    } else if (t.id === 'uni-q') { S.q = t.value; S.hl = 0; refreshUni(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.agree) { S.agree[t.dataset.agree] = t.checked; haptic(); saveDraft(); if (S.err.agree) { delete S.err.agree; render('[data-agree=' + t.dataset.agree + ']'); } }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.dataset.form; if (!f) return; e.preventDefault();
    if (f === 'login') submitLogin(); else next();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'uni-q') {
      var n = document.querySelectorAll('#uni-list .opt').length;
      if (e.key === 'ArrowDown') { S.hl = Math.min(n - 1, S.hl + 1); refreshUni(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { S.hl = Math.max(0, S.hl - 1); refreshUni(); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); var o = $('#opt-' + S.hl); if (o) o.click(); else if (S.q.trim()) $('[data-act=adduni]').click(); }
    }
    if (e.key === 'Escape' && S.open) { var id = S.open; S.open = null; render('[data-act=dd][data-v="' + id + '"]'); }
    if (e.key === 'Enter' && e.target.id === 'f-fg') { e.preventDefault(); $('[data-act=fg-send]').click(); }
  });

  /* swipe between sign-up steps: the card follows the finger, then commits or springs back.
     Layout is fixed right-to-left, so pulling the card to the left moves forward. */
  var sw = null;
  document.addEventListener('touchstart', function (e) {
    if (S.mode !== 'signup' || S.done || e.touches.length !== 1 || e.target.closest('input, textarea, .dd.open, .disc-grid, .psteps')) { sw = null; return; }
    var card = e.target.closest('#card'); if (!card) { sw = null; return; }
    sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), dx: 0, lock: null, el: card.querySelector('.view') };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!sw) return;
    var dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
    if (sw.lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    if (sw.lock !== 'x') return;
    var edge = (dx > 0 && S.step === 1) ? 0.25 : 1;           // resist past the first step
    sw.dx = dx; sw.el.style.transition = 'none';
    sw.el.style.transform = 'translateX(' + (dx * 0.55 * edge) + 'px)'; sw.el.style.opacity = String(1 - Math.min(Math.abs(dx) / 600, 0.35));
  }, { passive: true });
  document.addEventListener('touchend', function () {
    if (!sw) return; var s0 = sw; sw = null;
    var el = s0.el; el.style.transition = ''; el.style.transform = ''; el.style.opacity = '';
    if (s0.lock !== 'x') return;
    var fast = Math.abs(s0.dx) > 40 && Date.now() - s0.t < 280;
    if (Math.abs(s0.dx) < 90 && !fast) return;              // springs back via CSS transition
    if (s0.dx < 0) next(); else back();
  }, { passive: true });

  /* follow the device until the user chooses */
  if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', function () { if (S.themeAuto) { S.theme = deviceTheme(); render(); } });
  // coming back from the Google page (back button / closing the Google tab): never leave the button stuck in "loading"
  window.addEventListener('pageshow', function (e) { if (S.busy) { S.busy = false; render(); } if (e.persisted && S.live) { try { history.replaceState(null, '', location.pathname); } catch (x) { /* */ } } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.busy === 'google') setTimeout(function () { if (S.busy === 'google') { S.busy = false; render(); } }, 1500); });
  window.addEventListener('languagechange', function () { if (S.langAuto) { S.lang = deviceLang(); render(); } });
  window.addEventListener('hashchange', function () { var m = location.hash === '#signup' ? 'signup' : 'login'; if (m !== S.mode && !S.done) { S.mode = m; S.err = {}; S.open = null; render('#title'); } });

  /* Live backend (Stage 4.1): Google-only sign-in; a valid session goes straight into the app. */
  if (window.PH_API) {
    var err0 = new URLSearchParams(location.search).get('error');
    window.PH_API.detect().then(function (live) {
      if (!live) return;
      S.live = true;
      return window.PH_API.me().then(function (u) {
        if (u) { location.replace('index.html#home'); return; }
        // opened inside Telegram: the signed launch data signs a linked account in without any step
        var init = null; try { init = new URLSearchParams(sessionStorage.getItem('ph.tginit') || '').get('tgWebAppData'); sessionStorage.removeItem('ph.tginit'); } catch (x) { /* */ }
        if (init && window.PH_TGAPP) {
          S.busy = 'tg'; render();
          return window.PH_API.call('/api/auth/telegram/webapp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init_data: init }) }).then(function (r) {
            S.busy = false;
            if (r.ok && r.data && r.data.status === 'signed_in') { location.replace('index.html#home'); return; }
            if (r.data && r.data.status === 'not_linked') say('k-sky', 'tg', L('أهلاً بك! أنشئ حسابك برقم هاتفك عبر تيليجرام بضغطة.', 'Welcome! Create your account with your phone via Telegram in one tap.'), 5000);
            render();
          });
        }
        if (err0 === 'closed') S.refused = true;   // shown inside the card, not as an error toast
        else if (err0) say('k-red', 'warn', window.PH_API.errorText(err0, S.lang));
        if (err0) try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* old browsers */ }
        render();
      });
    }).catch(function () { /* stay on the preview screen */ });
  }
  render();
})();
