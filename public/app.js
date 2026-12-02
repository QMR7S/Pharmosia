/* Pharmosia website — UI layer (v4.0). No dependencies, CSP-safe (no inline styles/scripts). */
(() => {
  'use strict';
  const PLATFORM = 'https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev';
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    clear() { try { ['pharmosia-lang', 'pharmosia-theme'].forEach(k => localStorage.removeItem(k)); } catch {} }
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls = '') => `<svg class="i ${cls}"><use href="#i-${id}"/></svg>`;

  /* ---------- Shared app object (used by install.js) ---------- */
  const P = window.Pharmosia = {
    lang: 'ar',
    tr: (ar, en) => (P.lang === 'en' ? en : ar),
    haptic(ms = 8) { if (!reduced && navigator.vibrate) try { navigator.vibrate(ms); } catch {} },
    toast, icon, esc, store, PLATFORM,
    onLang: []
  };

  /* ---------- Theme ---------- */
  const themeBtn = $('#themeBtn');
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(t) {
    root.dataset.theme = t;
    $$('meta[name=theme-color]').forEach(m => m.setAttribute('content', t === 'dark' ? '#06080f' : '#eef1f7'));
  }
  applyTheme(store.get('pharmosia-theme') || (sysDark.matches ? 'dark' : 'light'));
  sysDark.addEventListener?.('change', e => { if (!store.get('pharmosia-theme')) applyTheme(e.matches ? 'dark' : 'light'); });
  themeBtn.addEventListener('click', () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t); store.set('pharmosia-theme', t); P.haptic();
  });

  /* ---------- Language (static text carries data-en; Arabic is cached on first switch) ---------- */
  function applyLang(lang) {
    P.lang = lang;
    root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-en]').forEach(el => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML;
      el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.ar;
    });
    $$('[data-en-aria]').forEach(el => {
      if (el.dataset.arAria === undefined) el.dataset.arAria = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', lang === 'en' ? el.dataset.enAria : el.dataset.arAria);
    });
    $$('[data-en-ph]').forEach(el => {
      if (el.dataset.arPh === undefined) el.dataset.arPh = el.placeholder;
      el.placeholder = lang === 'en' ? el.dataset.enPh : el.dataset.arPh;
    });
    $$('[data-en-alt]').forEach(el => {
      if (el.dataset.arAlt === undefined) el.dataset.arAlt = el.alt;
      el.alt = lang === 'en' ? el.dataset.enAlt : el.dataset.arAlt;
    });
    document.title = lang === 'en' ? 'Pharmosia — Your learning space' : 'Pharmosia | فارموسيا — مساحتك التعليمية';
    $$('.dd[data-dd=select]').forEach(syncSelectLabel);
    const langDD = $('.dd[data-name=lang]');
    setSelected(langDD, lang);
    $('.dd-label', langDD).textContent = lang === 'en' ? 'EN' : 'عربي';
    P.onLang.forEach(fn => fn(lang));
    renderJourney(); renderGuides(); renderFaq(); renderPolicy(); renderFeature(feature, false);
  }

  /* ---------- Dropdowns (menus + selects) ---------- */
  let openDD = null;
  function closeDD(dd, focusTrigger = false) {
    if (!dd) return;
    const menu = $('.dd-menu', dd), trig = $('.dd-trigger', dd);
    trig.setAttribute('aria-expanded', 'false');
    if (reduced) menu.hidden = true;
    else { menu.classList.add('closing'); setTimeout(() => { menu.hidden = true; menu.classList.remove('closing'); }, 150); }
    if (focusTrigger) trig.focus();
    if (openDD === dd) openDD = null;
  }
  function openMenu(dd) {
    if (openDD && openDD !== dd) closeDD(openDD);
    const menu = $('.dd-menu', dd), trig = $('.dd-trigger', dd);
    menu.classList.remove('closing'); menu.hidden = false;
    trig.setAttribute('aria-expanded', 'true');
    openDD = dd; P.haptic(6);
    // flip upward if not enough room below
    const r = trig.getBoundingClientRect();
    if (!dd.hasAttribute('data-up')) dd.toggleAttribute('data-autoup', false);
    const below = innerHeight - r.bottom, need = Math.min(menu.scrollHeight, 460) + 16;
    if (!dd.hasAttribute('data-up') && below < need && r.top > need) { dd.setAttribute('data-up', ''); dd.dataset.autoup = '1'; }
    else if (dd.dataset.autoup && below >= need) { dd.removeAttribute('data-up'); delete dd.dataset.autoup; }
    const sel = $('[aria-selected=true]', menu) || $('a,button', menu);
    requestAnimationFrame(() => sel && sel.focus({ preventScroll: true }));
  }
  function items(dd) { return $$('.dd-menu > a, .dd-menu > button', dd); }
  function setSelected(dd, value) {
    items(dd).forEach(b => b.setAttribute('aria-selected', String(b.dataset.value === String(value))));
    dd.dataset.value = value;
    syncSelectLabel(dd);
  }
  function syncSelectLabel(dd) {
    const label = $('.dd-label', dd), sel = $('[aria-selected=true]', dd);
    if (label && sel && dd.dataset.name !== 'lang') label.textContent = ($('span', sel) || sel).textContent;
  }
  const selectHandlers = {};
  $$('.dd').forEach(dd => {
    const trig = $('.dd-trigger', dd);
    if (dd.dataset.dd === 'select' && !dd.dataset.value) dd.dataset.value = ($('[aria-selected=true]', dd) || {}).dataset?.value ?? '';
    trig.addEventListener('click', e => { e.stopPropagation(); trig.getAttribute('aria-expanded') === 'true' ? closeDD(dd) : openMenu(dd); });
    trig.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(dd); } });
    $('.dd-menu', dd).addEventListener('click', e => {
      const it = e.target.closest('a,button'); if (!it) return;
      if (dd.dataset.dd === 'select') {
        setSelected(dd, it.dataset.value);
        (selectHandlers[dd.dataset.name] || []).forEach(fn => fn(it.dataset.value));
      }
      P.haptic(10);
      closeDD(dd, dd.dataset.dd === 'select');
    });
    $('.dd-menu', dd).addEventListener('keydown', e => {
      const list = items(dd), i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Tab') closeDD(dd);
    });
  });
  const onSelect = (name, fn) => (selectHandlers[name] ||= []).push(fn);
  const selectDD = (name, value) => { const dd = $(`.dd[data-name="${name}"]`); setSelected(dd, value); };
  document.addEventListener('click', e => { if (openDD && !openDD.contains(e.target)) closeDD(openDD); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openDD) closeDD(openDD, true); });
  addEventListener('resize', () => openDD && closeDD(openDD));

  onSelect('lang', v => { store.set('pharmosia-lang', v); applyLang(v); });

  /* ---------- Press feedback: ripple + haptic on every button ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn'); if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`);
    b.style.setProperty('--y', `${e.clientY - r.top}px`);
    b.classList.remove('rip'); void b.offsetWidth; b.classList.add('rip');
    P.haptic(8);
  }, { passive: true });

  /* ---------- Header: scroll progress, hide on scroll down, scroll-spy ---------- */
  const fill = $('#scrollFill'), topbar = $('#topbar'), toTop = $('#toTop');
  let lastY = scrollY, ticking = false;
  function onScroll() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    fill.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    const down = y > lastY + 4, up = y < lastY - 4;
    if (down && y > 160 && !openDD) topbar.classList.add('hide');
    else if (up || y < 80) topbar.classList.remove('hide');
    toTop.classList.toggle('show', y > 900);
    lastY = y; ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  const spyLinks = $$('.desk-nav a');
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) spyLinks.forEach(a => a.classList.toggle('on', a.dataset.spy === en.target.id)); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => spy.observe(s));

  /* Reveal on scroll */
  if (!reduced && 'IntersectionObserver' in window) {
    const rv = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); rv.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.sectionhead, .showcase, .iconstudio, .tl, .journey, .panel, .soc, .appcard').forEach(el => { el.classList.add('reveal'); rv.observe(el); });
  }

  /* Hero icon tilt follows pointer / device motion */
  const heroIcon = $('#heroIcon');
  if (!reduced && heroIcon) {
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const rx = (e.clientY / innerHeight - .5) * -10, ry = (e.clientX / innerWidth - .5) * 14;
      heroIcon.style.setProperty('--rx', `${rx.toFixed(2)}deg`); heroIcon.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    }, { passive: true });
  }

  /* ---------- Showcase carousel: swipe, arrows, dropdown, keyboard all in sync ---------- */
  const track = $('#track'), slides = $$('.slide', track), dots = $$('#dots i');
  let slide = 0;
  function markSlide(i) {
    slide = i;
    slides.forEach((s, k) => s.classList.toggle('on', k === i));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    $('#slideNow').textContent = String(i + 1).padStart(2, '0');
    selectDD('slide', i);
    $$('.val[data-val]', slides[i]).forEach(c => c.style.strokeDasharray = `${c.dataset.val} 100`);
  }
  function goSlide(i) {
    i = (i + slides.length) % slides.length;
    slides[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
    markSlide(i); P.haptic(6);
  }
  const so = new IntersectionObserver(es => {
    es.forEach(en => { if (en.isIntersecting && en.intersectionRatio > .6) { const i = +en.target.dataset.i; if (i !== slide) { markSlide(i); P.haptic(4); } } });
  }, { root: track, threshold: [.6] });
  slides.forEach(s => so.observe(s));
  $('#slidePrev').addEventListener('click', () => goSlide(slide - 1));
  $('#slideNext').addEventListener('click', () => goSlide(slide + 1));
  onSelect('slide', v => goSlide(+v));
  track.addEventListener('keydown', e => {
    const fwd = root.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight', back = root.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd) { e.preventDefault(); goSlide(slide + 1); }
    if (e.key === back) { e.preventDefault(); goSlide(slide - 1); }
  });
  slides.forEach(s => s.addEventListener('click', () => { if (+s.dataset.i !== slide) goSlide(+s.dataset.i); }));
  markSlide(0);

  /* ---------- Features ---------- */
  const FEATURES = [
    ['compass', 'violet', ['الاكتشاف', 'Discover'], ['ابحث عن الكورسات وتصفّحها حسب التخصص، مع عرض منظّم وواضح لكل محتوى.', 'Search and browse courses by discipline with a clear, organised layout.']],
    ['play', 'cyan', ['المحاضرات', 'Lectures'], ['محاضرات مرتبة في فصول، تتابع من حيث توقفت على أي جهاز.', 'Lectures organised in chapters — resume where you stopped, on any device.']],
    ['key', 'amber', ['التفعيل بالكود', 'Code activation'], ['فعّل الكورس بكود تحصل عليه من مصدره المعتمد، داخل حسابك المعتمد.', 'Activate a course with a code from its approved source, inside your approved account.']],
    ['chart', 'mint', ['متابعة التقدّم', 'Progress tracking'], ['نسب إنجاز واضحة لكل كورس تساعدك على الاستمرار.', 'Clear completion rates for every course help you keep going.']],
    ['download', 'cyan', ['تثبيت مباشر', 'Direct install'], ['ثبّت فارموسيا كتطبيق على هاتفك أو حاسوبك، مع عدّاد تنزيل حقيقي ويعمل دون اتصال.', 'Install Pharmosia as an app on your phone or computer, with a real download meter and offline support.']],
    ['globe', 'violet', ['عربي وإنجليزي', 'Arabic & English'], ['واجهة كاملة باللغتين مع دعم الاتجاه من اليمين لليسار.', 'A full interface in both languages with right-to-left support.']],
    ['shield', 'mint', ['الأمان والخصوصية', 'Security & privacy'], ['دخول للحسابات المعتمدة فقط، واتصال مشفّر، وبيانات أقل قدر ممكن.', 'Approved accounts only, encrypted connections and minimal data.']],
    ['support', 'rose', ['دعم مباشر', 'Direct support'], ['فريق الدعم متاح عبر تيليجرام @Farmosia للإجابة عن استفساراتك.', 'Support is available on Telegram @Farmosia to answer your questions.']]
  ];
  let feature = 0;
  const tiles = $$('#tiles .tile'), td = $('#tileDetail');
  function renderFeature(i, animate = true) {
    feature = i; const f = FEATURES[i];
    tiles.forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    const ico = $('#tdIco'); ico.className = `tile-ico big t-${f[1]}`; ico.innerHTML = icon(f[0]);
    $('#tdTitle').textContent = P.tr(...f[2]); $('#tdText').textContent = P.tr(...f[3]);
    if (animate) { td.classList.remove('swap'); void td.offsetWidth; td.classList.add('swap'); }
  }
  tiles.forEach((t, i) => t.addEventListener('click', () => { renderFeature(i); P.haptic(8); }));
  $('#tiles').addEventListener('keydown', e => {
    const n = { ArrowRight: root.dir === 'rtl' ? -1 : 1, ArrowLeft: root.dir === 'rtl' ? 1 : -1 }[e.key];
    if (n) { e.preventDefault(); const i = (feature + n + tiles.length) % tiles.length; renderFeature(i); tiles[i].focus(); }
  });

  /* ---------- Journeys ---------- */
  const JOURNEYS = [
    [['إنشاء حساب معتمد', 'Approved account', 'الدخول وفق سياسة الحسابات المعتمدة.', 'Access follows the approved account policy.'],
     ['استكشاف التخصص', 'Explore disciplines', 'تعرّف على المجالات المتاحة في المنصة.', 'Explore the academic areas available on the platform.'],
     ['اختيار الكورس', 'Choose a course', 'اختر من الكورسات المتاحة فعلياً.', 'Choose from the courses that are actually available.'],
     ['الحصول على الكود', 'Obtain a code', 'اتبع إرشادات الكورس للحصول على كود التفعيل.', 'Follow the course instructions to obtain the activation code.'],
     ['بدء التعلّم', 'Start learning', 'بعد التفعيل المعتمد، ابدأ التعلّم وتابع تقدّمك.', 'After approved activation, start learning and track your progress.']],
    [['طلب الانضمام', 'Apply to join', 'تعرّف على شروط انضمام الأساتذة المعتمدة.', 'Review the approved requirements for instructors.'],
     ['إعداد المعلومات', 'Prepare information', 'جهّز المعلومات المطلوبة للمراجعة.', 'Prepare the information required for review.'],
     ['المراجعة والتواصل', 'Review and contact', 'تواصل عبر قناة الدعم المعتمدة @Farmosia.', 'Contact the approved support channel @Farmosia.'],
     ['تفعيل الحساب', 'Account activation', 'يُفعَّل الحساب بعد الموافقة وفق السياسة المعتمدة.', 'Your account is activated after approval, per the approved policy.'],
     ['إعداد المحتوى', 'Prepare content', 'ابدأ إعداد المحتوى بعد الحصول على الصلاحية.', 'Start preparing content once access is granted.']]
  ];
  let role = 0, step = 0;
  const stepper = $('#stepper');
  function renderJourney() {
    const list = JOURNEYS[role];
    stepper.innerHTML = list.map((s, i) => {
      const st = i < step ? 'done' : i === step ? 'now' : '';
      return `<li class="${st}" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}><span class="st-num">${i < step ? icon('check') : i + 1}</span><div class="st-card"><b>${esc(P.tr(s[0], s[1]))}</b><p>${esc(P.tr(s[2], s[3]))}</p></div></li>`;
    }).join('');
    $('#stepCount').textContent = `${step + 1} / ${list.length}`;
    $('#stepPrev').disabled = step === 0;
    $('#stepNext span').textContent = step === list.length - 1 ? P.tr('من البداية', 'Start over') : P.tr('التالي', 'Next');
  }
  stepper.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { step = +li.dataset.step; renderJourney(); P.haptic(8); } });
  $('#stepPrev').addEventListener('click', () => { if (step > 0) { step--; renderJourney(); } });
  $('#stepNext').addEventListener('click', () => { step = step >= JOURNEYS[role].length - 1 ? 0 : step + 1; renderJourney(); });
  onSelect('role', v => { role = +v; step = 0; renderJourney(); });

  /* ---------- Activation + install guides ---------- */
  const ACT = {
    student: [['احصل على كود الكورس من الجهة المعتمدة.', 'Obtain the course code from the approved source.'],
      ['افتح حسابك المعتمد في المنصة واتبع خطوات التفعيل.', 'Open your approved account and follow the activation steps.'],
      ['أدخل الكود وتحقق من حالة الوصول قبل البدء.', 'Enter the code and check your access status before starting.']],
    instructor: [['تواصل مع الدعم @Farmosia لطلب الانضمام.', 'Contact support @Farmosia to request joining.'],
      ['أكمل المراجعة وفق سياسة الأساتذة المعتمدة.', 'Complete the review under the approved instructor policy.'],
      ['بعد الموافقة تحصل على صلاحية إدارة المحتوى.', 'After approval you receive content management access.']]
  };
  const DEV = {
    android: [['اضغط «تثبيت التطبيق» في هذه الصفحة.', 'Tap “Install app” on this page.'],
      ['انتظر اكتمال التنزيل والتحقق في نافذة التثبيت.', 'Wait for download and verification to finish in the install window.'],
      ['اضغط «إضافة إلى الشاشة الرئيسية» وافتح فارموسيا من أيقونتها.', 'Tap “Add to Home Screen” and open Pharmosia from its icon.']],
    ios: [['افتح هذا الموقع في Safari واضغط «تثبيت التطبيق».', 'Open this site in Safari and tap “Install app”.'],
      ['بعد اكتمال التنزيل اضغط زر المشاركة في Safari.', 'When the download completes, tap Safari’s Share button.'],
      ['اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'Choose “Add to Home Screen”, then “Add”.']],
    desktop: [['افتح الموقع في Chrome أو Edge واضغط «تثبيت التطبيق».', 'Open the site in Chrome or Edge and click “Install app”.'],
      ['انتظر اكتمال التنزيل والتحقق.', 'Wait for the download and verification to finish.'],
      ['اضغط «تثبيت على الجهاز» وأكّد في نافذة المتصفح.', 'Click “Install on device” and confirm in the browser dialog.']]
  };
  const ua = navigator.userAgent;
  const device = /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
  P.device = device;
  let actRole = 'student', dev = device;
  selectDD('device', dev);
  const steps = (el, list) => { el.innerHTML = list.map(s => `<li>${esc(P.tr(...s))}</li>`).join(''); };
  function renderGuides() { steps($('#actSteps'), ACT[actRole]); steps($('#devSteps'), DEV[dev]); }
  onSelect('actRole', v => { actRole = v; renderGuides(); });
  onSelect('device', v => { dev = v; renderGuides(); });

  /* ---------- FAQ ---------- */
  const FAQ = [
    ['access', ['هل التسجيل العام مفتوح؟', 'Is public registration open?'], ['حالياً الدخول متاح للحسابات المعتمدة فقط، وسيُعلن عن أي تغيير عبر القنوات الرسمية.', 'Currently access is for approved accounts only. Any change will be announced on the official channels.']],
    ['access', ['كيف أستخدم كود الكورس؟', 'How do I use a course code?'], ['احصل على الكود من الجهة المعتمدة، ثم افتح حسابك في المنصة واتبع خطوات التفعيل.', 'Get the code from the approved source, then open your account on the platform and follow the activation steps.']],
    ['access', ['كيف ينضم الأستاذ؟', 'How does an instructor join?'], ['راجع رحلة الأستاذ في هذه الصفحة، وتواصل مع الدعم @Farmosia لبدء المراجعة.', 'See the instructor journey on this page and contact support @Farmosia to start the review.']],
    ['install', ['كيف أثبت التطبيق؟', 'How do I install the app?'], ['اضغط «تثبيت التطبيق»، وانتظر اكتمال التنزيل والتحقق، ثم أضِفه إلى الشاشة الرئيسية. على iPhone استخدم زر المشاركة في Safari.', 'Tap “Install app”, wait for download and verification, then add it to your home screen. On iPhone use Safari’s Share button.']],
    ['install', ['هل نسبة التنزيل حقيقية؟', 'Is the download percentage real?'], ['نعم، النسبة محسوبة من حجم الملفات الفعلية التي ينزّلها جهازك ويخزّنها، وتشمل خطوة تحقق من سلامة كل ملف.', 'Yes. It is calculated from the actual bytes your device downloads and stores, followed by an integrity check of every file.']],
    ['install', ['هل يعمل التطبيق بدون إنترنت؟', 'Does the app work offline?'], ['بعد التثبيت يفتح الموقع ومحتواه التعريفي دون اتصال. أما محتوى المنصة والحساب فيتطلب اتصالاً بالإنترنت.', 'After installing, the website and its information open offline. Platform content and your account need an internet connection.']],
    ['install', ['كيف أحذف التطبيق؟', 'How do I remove the app?'], ['احذف الأيقونة من الشاشة الرئيسية، ويمكنك حذف الملفات المحفوظة من قسم «هذا الموقع وخصوصيتك».', 'Remove the icon from your home screen; you can also delete saved files from the “This website & your privacy” section.']],
    ['support', ['أين أجد الدعم؟', 'Where can I get support?'], ['حساب التواصل والدعم الرسمي هو @Farmosia على تيليجرام.', 'The official support contact is @Farmosia on Telegram.']],
    ['support', ['ما هي القنوات الرسمية؟', 'What are the official channels?'], ['تيليجرام @Pharmosia، إنستغرام @Pharmosia.iq، يوتيوب @Pharmosia، والدعم @Farmosia.', 'Telegram @Pharmosia, Instagram @Pharmosia.iq, YouTube @Pharmosia, and support @Farmosia.']]
  ];
  let faqCat = 'all', faqQ = '';
  const faqList = $('#faqList');
  const hl = (text, q) => { const t = esc(text); if (!q) return t; const i = text.toLowerCase().indexOf(q); return i < 0 ? t : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length)); };
  function renderFaq() {
    const q = faqQ.trim().toLowerCase();
    const rows = FAQ.filter(f => (faqCat === 'all' || f[0] === faqCat) && (!q || (P.tr(...f[1]) + ' ' + P.tr(...f[2])).toLowerCase().includes(q)));
    faqList.innerHTML = rows.length ? rows.map(f => `<details><summary>${hl(P.tr(...f[1]), q)}${icon('chevron')}</summary><p>${hl(P.tr(...f[2]), q)}</p></details>`).join('')
      : `<p class="empty">${esc(P.tr('لا توجد أسئلة مطابقة. جرّب كلمة أخرى.', 'No matching questions. Try another word.'))}</p>`;
    $('#faqCount').textContent = P.tr(`${rows.length} سؤال`, `${rows.length} questions`);
  }
  $('#faqSearch').addEventListener('input', e => { faqQ = e.target.value; renderFaq(); });
  onSelect('faqCat', v => { faqCat = v; renderFaq(); });
  faqList.addEventListener('toggle', e => { if (e.target.open) { P.haptic(6); $$('details', faqList).forEach(d => d !== e.target && (d.open = false)); } }, true);

  /* ---------- Policies (summaries of scope; binding text lives on the platform) ---------- */
  const POLICIES = {
    privacy: [['سياسة الخصوصية', 'Privacy policy'], ['توضح كيف تتعامل المنصة مع بياناتك.', 'Explains how the platform handles your data.'],
      [['البيانات التي تُجمع ولماذا', 'What data is collected and why'], ['كيفية حماية البيانات وتخزينها', 'How data is protected and stored'], ['حقوقك في الوصول والتصحيح والحذف', 'Your rights to access, correct and delete'], ['التواصل بخصوص الخصوصية', 'Contact for privacy questions']]],
    terms: [['شروط الاستخدام', 'Terms of use'], ['القواعد التي تحكم استخدام المنصة والحسابات.', 'The rules that govern use of the platform and accounts.'],
      [['أهلية الحساب والحسابات المعتمدة', 'Account eligibility and approved accounts'], ['استخدام أكواد التفعيل', 'Use of activation codes'], ['الاستخدام المقبول وحقوق المحتوى', 'Acceptable use and content rights'], ['إيقاف الحساب والتعديلات على الشروط', 'Account suspension and changes to the terms']]],
    subscriptions: [['الاشتراكات', 'Subscriptions'], ['كيف تعمل الاشتراكات والتفعيل.', 'How subscriptions and activation work.'],
      [['مدة الوصول للكورس', 'Course access duration'], ['التفعيل ونقل الوصول', 'Activation and access transfer'], ['الحالات الخاصة والاستفسارات', 'Special cases and enquiries']]],
    'content-policy': [['سياسة المحتوى', 'Content policy'], ['معايير المحتوى المنشور على المنصة.', 'Standards for content published on the platform.'],
      [['جودة المحتوى ودقته', 'Content quality and accuracy'], ['حقوق الملكية الفكرية', 'Intellectual property rights'], ['الإبلاغ عن محتوى مخالف', 'Reporting violating content']]],
    'instructor-policy': [['سياسة الأساتذة', 'Instructor policy'], ['شروط انضمام الأساتذة ومسؤولياتهم.', 'Joining requirements and responsibilities for instructors.'],
      [['شروط الانضمام والمراجعة', 'Joining and review requirements'], ['مسؤوليات إعداد المحتوى', 'Content preparation responsibilities'], ['التواصل والدعم', 'Communication and support']]],
    accessibility: [['إمكانية الوصول', 'Accessibility'], ['التزامنا بأن تكون المنصة سهلة الاستخدام للجميع.', 'Our commitment to making the platform usable by everyone.'],
      [['دعم قارئات الشاشة ولوحة المفاتيح', 'Screen reader and keyboard support'], ['تباين الألوان وتقليل الحركة', 'Colour contrast and reduced motion'], ['الإبلاغ عن مشكلة وصول', 'Reporting an accessibility issue']]]
  };
  let policy = 'privacy';
  function renderPolicy() {
    const p = POLICIES[policy];
    $('#policyBody').innerHTML = `<h4>${esc(P.tr(...p[0]))}</h4><p>${esc(P.tr(...p[1]))}</p>
      <p class="eyebrow">${esc(P.tr('يغطي هذا المستند', 'This document covers'))}</p>
      <ul>${p[2].map(x => `<li>${esc(P.tr(...x))}</li>`).join('')}</ul>
      <a class="btn btn-mint block" href="${PLATFORM}/${policy}/" target="_blank" rel="noopener">${icon('book')}<span>${esc(P.tr('قراءة النص الكامل', 'Read the full text'))}</span></a>`;
  }
  onSelect('policy', v => { policy = v; renderPolicy(); });
  $$('[data-policy-link]').forEach(a => a.addEventListener('click', () => { policy = a.dataset.policyLink; selectDD('policy', policy); renderPolicy(); }));

  /* ---------- Clear saved data ---------- */
  $('#clearData').addEventListener('click', async () => {
    store.clear();
    try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('pharmosia-')).map(k => caches.delete(k))); } catch {}
    try { const regs = await navigator.serviceWorker?.getRegistrations(); await Promise.all((regs || []).map(r => r.unregister())); } catch {}
    toast(P.tr('تم حذف الملفات والتفضيلات المحفوظة.', 'Saved files and preferences were removed.'), 'ok', 'check');
    P.onCleared?.();
  });

  /* ---------- Share ---------- */
  $$('[data-share]').forEach(b => b.addEventListener('click', async () => {
    const data = { title: 'Pharmosia', text: P.tr('فارموسيا — مساحتك التعليمية', 'Pharmosia — your learning space'), url: new URL('./', location.href).href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast(P.tr('تم نسخ رابط الموقع.', 'Website link copied.'), 'ok', 'copy'); }
    } catch {}
  }));

  /* ---------- Toasts ---------- */
  function toast(msg, kind = 'info', ico = 'info', action) {
    const box = $('#toasts'), t = document.createElement('div');
    t.className = `toast t-${kind}`; t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    t.innerHTML = `${icon(ico)}<span>${esc(msg)}</span>`;
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.addEventListener('click', () => { action.run(); kill(); }); t.append(b); }
    box.append(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    setTimeout(kill, action ? 9000 : 3800);
    return t;
  }

  /* ---------- Connectivity ---------- */
  addEventListener('offline', () => toast(P.tr('أنت غير متصل — المحتوى المثبّت ما زال متاحاً.', 'You are offline — installed content is still available.'), 'warn', 'wifioff'));
  addEventListener('online', () => toast(P.tr('عاد الاتصال بالإنترنت.', 'Back online.'), 'ok', 'check'));

  /* In the installed app, open the platform in the system browser tab */
  $$('[data-platform]').forEach(a => a.href = `${PLATFORM}/app/`);

  /* App shortcut: /?go=platform opens the platform directly */
  if (new URLSearchParams(location.search).get('go') === 'platform') location.replace(`${PLATFORM}/app/`);

  /* ---------- Init ---------- */
  const initial = store.get('pharmosia-lang') || ((navigator.languages?.[0] || navigator.language || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  applyLang(initial);
})();
