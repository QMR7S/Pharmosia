/* Pharmosia official website v1.0 — UI layer. Dependency-free and CSP-safe (no inline scripts or styles). */
(() => {
  'use strict';
  const PLATFORM = '';   // the platform lives on this same site under /app/ (served by the platform Worker through _worker.js)
  const root = document.documentElement;
  const page = document.body.dataset.page || 'home';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls = '') => `<svg class="i ${cls}"><use href="#${id.includes('-') && id.startsWith('b-') ? id : 'i-' + id}"/></svg>`;

  /* Shared object used by install.js */
  const P = window.Pharmosia = {
    lang: 'ar', PLATFORM, store, esc, icon, toast,
    tr: (ar, en) => (P.lang === 'en' ? en : ar),
    haptic(p = 8) { if (!reduced && navigator.vibrate) try { navigator.vibrate(p); } catch {} },
    onLang: [], onCleared: null
  };

  /* ---------- Theme ---------- */
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(t) {
    root.dataset.theme = t;
    $('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#070d17' : '#f4f7fa');
  }
  applyTheme(store.get('pharmosia-theme') || (sysDark.matches ? 'dark' : 'light'));
  sysDark.addEventListener?.('change', e => { if (!store.get('pharmosia-theme')) applyTheme(e.matches ? 'dark' : 'light'); });
  $('#themeBtn')?.addEventListener('click', () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t); store.set('pharmosia-theme', t); P.haptic();
  });

  /* ---------- Language ---------- */
  function applyLang(lang) {
    P.lang = lang; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-en]').forEach(el => { if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML; el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.ar; });
    $$('[data-en-aria]').forEach(el => { if (el.dataset.arAria === undefined) el.dataset.arAria = el.getAttribute('aria-label') || ''; el.setAttribute('aria-label', lang === 'en' ? el.dataset.enAria : el.dataset.arAria); });
    $$('[data-en-ph]').forEach(el => { if (el.dataset.arPh === undefined) el.dataset.arPh = el.placeholder; el.placeholder = lang === 'en' ? el.dataset.enPh : el.dataset.arPh; });
    $$('[data-en-alt]').forEach(el => { if (el.dataset.arAlt === undefined) el.dataset.arAlt = el.alt; el.alt = lang === 'en' ? el.dataset.enAlt : el.dataset.arAlt; });
    $$('[data-follow-dir]').forEach(el => el.dir = root.dir); // header is always LTR; its menus follow the page language
    document.title = page === 'policies'
      ? P.tr('السياسات والشروط | Pharmosia فارموسيا', 'Policies & terms | Pharmosia')
      : P.tr('Pharmosia | فارموسيا — المعرفة بمنظور جديد', 'Pharmosia — Knowledge. Evolved.');
    const langDD = $('.dd[data-name=lang]');
    if (langDD) { setSelected(langDD, lang); $('#langLabel').textContent = lang === 'en' ? 'EN' : 'AR'; }
    $$('.dd[data-dd=select]').forEach(syncTrigger);
    P.onLang.forEach(fn => fn(lang));
  }

  /* ---------- Dropdown system ---------- */
  let openDD = null;
  const items = dd => $$('.dd-menu [role=option], .dd-menu [role=menuitem]', dd);
  function closeDD(dd, focus = false) {
    if (!dd) return;
    const menu = $('.dd-menu', dd), trig = $('.dd-trigger', dd);
    trig.setAttribute('aria-expanded', 'false');
    if (reduced) menu.hidden = true;
    else { menu.classList.add('closing'); setTimeout(() => { if (trig.getAttribute('aria-expanded') === 'false') menu.hidden = true; menu.classList.remove('closing'); }, 130); }
    if (focus) trig.focus({ preventScroll: true });
    if (openDD === dd) openDD = null;
  }
  function openMenu(dd) {
    if (openDD && openDD !== dd) closeDD(openDD);
    const menu = $('.dd-menu', dd), trig = $('.dd-trigger', dd);
    menu.classList.remove('closing'); menu.hidden = false;
    trig.setAttribute('aria-expanded', 'true');
    openDD = dd; P.haptic(6);
    if (!dd.hasAttribute('data-mega')) { // open upward when there is no room below
      const r = trig.getBoundingClientRect(), need = Math.min(menu.scrollHeight, 480) + 16;
      if (dd.dataset.autoup) { dd.removeAttribute('data-up'); delete dd.dataset.autoup; }
      if (!dd.hasAttribute('data-up') && innerHeight - r.bottom < need && r.top > need) { dd.setAttribute('data-up', ''); dd.dataset.autoup = '1'; }
    }
    const sel = $('[aria-selected=true]', menu) || items(dd)[0];
    requestAnimationFrame(() => sel?.focus({ preventScroll: true }));
  }
  function setSelected(dd, value) {
    if (!dd) return;
    items(dd).forEach(b => b.setAttribute('aria-selected', String(b.dataset.value === String(value))));
    dd.dataset.value = value; syncTrigger(dd);
  }
  function syncTrigger(dd) { // trigger shows the chosen option's title and icon
    const sel = $('[aria-selected=true]', dd); if (!sel || dd.dataset.name === 'lang') return;
    const label = $('.dd-label', dd), title = $('.opt-text b', sel);
    if (label && title) label.textContent = title.textContent;
    const from = $('.opt-ico', sel), to = $('.st-ico', dd);
    if (from && to) { to.className = 'st-ico ' + [...from.classList].filter(c => c.startsWith('t-')).join(' '); const u = $('use', from); if (u && $('use', to)) $('use', to).setAttribute('href', u.getAttribute('href')); }
  }
  const handlers = {};
  const onSelect = (name, fn) => (handlers[name] ||= []).push(fn);
  const selectDD = (name, v) => setSelected($(`.dd[data-name="${name}"]`), v);
  function wire(dd) {
    if (dd.dataset.wired) return; dd.dataset.wired = '1';
    const trig = $('.dd-trigger', dd), menu = $('.dd-menu', dd);
    if (dd.dataset.dd === 'select' && !dd.dataset.value) dd.dataset.value = $('[aria-selected=true]', dd)?.dataset.value ?? '';
    trig.addEventListener('click', e => { e.stopPropagation(); trig.getAttribute('aria-expanded') === 'true' ? closeDD(dd) : openMenu(dd); });
    trig.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(dd); } });
    menu.addEventListener('click', e => {
      const it = e.target.closest('[role=option],[role=menuitem]'); if (!it) return;
      if (dd.dataset.dd === 'select') { setSelected(dd, it.dataset.value); (handlers[dd.dataset.name] || []).forEach(fn => fn(it.dataset.value)); }
      P.haptic(10); closeDD(dd, dd.dataset.dd === 'select');
    });
    menu.addEventListener('keydown', e => {
      const list = items(dd), i = list.indexOf(document.activeElement);
      const k = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); list[(i + k + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list.at(-1).focus(); }
      else if (e.key === 'Tab') closeDD(dd);
    });
  }
  $$('.dd').forEach(wire);
  P.wireDD = wire;
  document.addEventListener('click', e => { if (openDD && !openDD.contains(e.target)) closeDD(openDD); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openDD) closeDD(openDD, true); });
  addEventListener('resize', () => { if (openDD && !openDD.hasAttribute('data-mega')) closeDD(openDD); });
  onSelect('lang', v => { store.set('pharmosia-lang', v); applyLang(v); });

  /* ---------- Press feedback ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn'); if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`); b.style.setProperty('--y', `${e.clientY - r.top}px`);
    b.classList.remove('rip'); void b.offsetWidth; b.classList.add('rip'); P.haptic(7);
  }, { passive: true });

  /* ---------- Scroll: progress bar, header, back-to-top, spy ---------- */
  const fill = $('#scrollFill'), topbar = $('#topbar'), toTop = $('#toTop');
  let lastY = scrollY, ticking = false, maxScroll = 1;
  const measureScroll = () => { maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
  measureScroll(); addEventListener('resize', measureScroll, { passive: true }); addEventListener('load', measureScroll);
  if ('ResizeObserver' in window) new ResizeObserver(measureScroll).observe(document.body);
  function onScroll() {
    const y = scrollY;
    fill && (fill.style.transform = `scaleX(${Math.min(1, y / maxScroll).toFixed(4)})`);
    if (y > lastY + 6 && y > 200 && !openDD) topbar.classList.add('hide');
    else if (y < lastY - 6 || y < 90) topbar.classList.remove('hide');
    toTop?.classList.toggle('show', y > 900);
    lastY = y; ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  toTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  // In-page links: close menus first, then scroll smoothly and move focus for accessibility
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1), t = id ? document.getElementById(id) : null; if (!t) return;
    e.preventDefault(); if (openDD) closeDD(openDD);
    topbar.classList.remove('hide');
    t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
  });
  const spyLinks = $$('.desk-nav a');
  if (spyLinks.length) {
    const spy = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) spyLinks.forEach(a => a.classList.toggle('on', a.dataset.spy === en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => spy.observe(s));
  }
  if (!reduced && 'IntersectionObserver' in window) {
    const rv = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); rv.unobserve(en.target); } }), { rootMargin: '0px 0px -6% 0px' });
    $$('.sectionhead, .showcase, .release, .tl, .journey, .guide, .feature-soc, .soc-row, .panel, .pcard, .status-grid, .doc').forEach(el => { el.classList.add('reveal'); rv.observe(el); });
  }

  /* ---------- Showcase ---------- */
  const track = $('#track');
  if (track) {
    const slides = $$('.slide', track), dots = $$('#dots i');
    $$('.anim-w').forEach(el => el.style.setProperty('--w', el.dataset.w + '%'));
    let slide = -1;
    const mark = i => {
      if (i === slide) return; slide = i;
      slides.forEach((s, k) => s.classList.toggle('on', k === i));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      $('#slideNow').textContent = String(i + 1).padStart(2, '0');
      selectDD('slide', i);
      $$('.ring .val[data-val]', track).forEach(c => c.style.strokeDasharray = '0 100');
      requestAnimationFrame(() => $$('.ring .val[data-val]', slides[i]).forEach(c => c.style.strokeDasharray = `${c.dataset.val} 100`));
    };
    const go = i => { i = (i + slides.length) % slides.length; slides[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest', inline: 'center' }); mark(i); P.haptic(5); };
    const so = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && en.intersectionRatio >= .6) mark(+en.target.dataset.i); }), { root: track, threshold: [.6] });
    slides.forEach(s => so.observe(s));
    $('#slidePrev').addEventListener('click', () => go(slide - 1));
    $('#slideNext').addEventListener('click', () => go(slide + 1));
    onSelect('slide', v => go(+v));
    track.addEventListener('keydown', e => {
      const f = root.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight', b = root.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === f) { e.preventDefault(); go(slide + 1); } else if (e.key === b) { e.preventDefault(); go(slide - 1); }
    });
    slides.forEach(s => s.addEventListener('click', () => { if (+s.dataset.i !== slide) go(+s.dataset.i); }));
    mark(0);
  }

  /* ---------- Features catalogue (status: live | soon | pending) ---------- */
  const CATS = [
    ['all', 'layers', 'emerald', ['كل المميزات', 'All features'], ['عرض كل شيء', 'Show everything']],
    ['learn', 'book', 'mint', ['التعلّم', 'Learning'], ['المحاضرات والمصادر والتقدّم', 'Lectures, resources, progress']],
    ['ai', 'sparkles', 'violet', ['المساعد الذكي', 'AI assistant'], ['شرح واختبار وقراءة ملفات', 'Explain, quiz, read files']],
    ['access', 'key', 'gold', ['الحساب والتفعيل', 'Account & activation'], ['الحسابات والأكواد والوصول', 'Accounts, codes, access']],
    ['teach', 'teach', 'violet', ['للأساتذة', 'For instructors'], ['النشر والإدارة والتحليلات', 'Publishing, management, analytics']],
    ['app', 'phone', 'cyan', ['التطبيق والتجربة', 'App & experience'], ['التثبيت واللغة والمظهر', 'Install, language, theme']],
    ['secure', 'shield', 'mint', ['الأمان والخصوصية', 'Security & privacy'], ['الحماية والبيانات', 'Protection and data']],
    ['support', 'support', 'rose', ['التواصل والدعم', 'Community & support'], ['القنوات والدعم', 'Channels and help']]
  ];
  const FEATURES = [
    ['learn', 'compass', 'live', ['اكتشاف الكورسات', 'Course discovery'], ['تصفّح الكورسات حسب التخصص والمرحلة مع عرض منظّم وواضح.', 'Browse courses by discipline and stage in a clear layout.']],
    ['learn', 'play', 'live', ['محاضرات منظّمة', 'Structured lectures'], ['محاضرات مرتبة في فصول ووحدات يسهل التنقل بينها.', 'Lectures arranged in chapters and units that are easy to navigate.']],
    ['learn', 'clock', 'live', ['المتابعة من حيث توقفت', 'Resume where you stopped'], ['يتذكّر التطبيق آخر محاضرة وموضع التوقف.', 'The app remembers your last lecture and position.']],
    ['learn', 'folder', 'live', ['الملفات والمصادر', 'Files & resources'], ['ملازم وملفات PDF ومصادر مرفقة بكل محاضرة.', 'Notes, PDFs and resources attached to each lecture.']],
    ['learn', 'analytics', 'live', ['متابعة التقدّم', 'Progress tracking'], ['نسب إنجاز لكل كورس ولكل وحدة.', 'Completion rates for every course and unit.']],
    ['learn', 'search', 'live', ['البحث', 'Search'], ['ابحث عن الكورسات والمحاضرات بسرعة.', 'Find courses and lectures quickly.']],
    ['learn', 'exam', 'live', ['أسئلة المحاضرة', 'Lecture questions'], ['أسئلة اختيار وإجابة قصيرة وحالات، والنتيجة والتوضيح بعد الإجابة.', 'Multiple choice, short answer and cases, with results and explanations after you answer.']],
    ['learn', 'notes', 'live', ['الملاحظات الشخصية', 'Personal notes'], ['دوّن ملاحظاتك مرتبطة بالمحاضرة.', 'Take notes linked to each lecture.']],
    ['ai', 'sparkles', 'live', ['مساعد دراسي ذكي', 'Smart study assistant'], ['يشرح ويلخّص ويختبرك من محاضراتك نفسها، بالعربية أو الإنجليزية.', 'Explains, summarises and quizzes you from your own lectures, in Arabic or English.']],
    ['ai', 'msg', 'live', ['محادثة صوتية', 'Voice chat'], ['تكلّم مع المساعد واسمع رده.', 'Talk to the assistant and hear its reply.']],
    ['ai', 'file', 'live', ['قراءة الصور والملفات', 'Reads images & files'], ['صوّر السبورة أو أرسل ملف PDF ليشرحه لك.', 'Snap the board or send a PDF to have it explained.']],
    ['ai', 'exam', 'live', ['بطاقات اختبار تفاعلية', 'Interactive quiz cards'], ['أسئلة يجيب عنها داخل المحادثة مع التوضيح بعد الإجابة.', 'Questions you answer right in the chat, explained afterwards.']],
    ['ai', 'cpu', 'live', ['نماذج احتياطية تلقائية', 'Automatic backup models'], ['إذا تعطّل نموذج ينتقل المساعد إلى نموذج آخر دون أن تلاحظ.', 'If a model is down, the assistant moves to another one without you noticing.']],
    ['access', 'login', 'live', ['إنشاء حساب بـ Google', 'Sign up with Google'], ['حساب بضغطة واحدة دون كلمة مرور جديدة؛ نأخذ الاسم والصورة فقط.', 'An account in one tap with no new password; we take only your name and photo.']],
    ['access', 'key', 'live', ['التفعيل بالكود', 'Code activation'], ['فعّل الكورس بكود من مصدره المعتمد خلال ثوانٍ.', 'Activate a course in seconds with a code from its approved source.']],
    ['access', 'check', 'live', ['حالة الوصول', 'Access status'], ['اعرف الكورسات المفعّلة ومدة الوصول لكل منها.', 'See your activated courses and each access period.']],
    ['access', 'monitor', 'live', ['أجهزة متعددة', 'Multiple devices'], ['تعلّم من الهاتف أو الحاسوب بالحساب نفسه.', 'Learn on phone or computer with the same account.']],
    ['teach', 'teach', 'live', ['انضمام الأساتذة بالمراجعة', 'Reviewed instructor onboarding'], ['يُعتمد الأستاذ بعد مراجعة الطلب والمؤهلات.', 'Instructors are approved after reviewing the application and qualifications.']],
    ['teach', 'layers', 'live', ['إدارة الكورسات والمحتوى', 'Course & content management'], ['إنشاء الكورسات وتنظيم الفصول ورفع المحتوى للمراجعة.', 'Create courses, organise chapters and submit content for review.']],
    ['teach', 'academy', 'soon', ['الأكاديميات الرقمية', 'Digital academies'], ['صفحة موحّدة تجمع كورسات الأستاذ أو الأكاديمية.', 'One page that gathers an instructor’s or academy’s courses.']],
    ['teach', 'analytics', 'soon', ['تحليلات للأستاذ', 'Instructor analytics'], ['إحصاءات التسجيل والتقدّم لكورساتك.', 'Enrolment and progress statistics for your courses.']],
    ['app', 'download', 'live', ['تثبيت مباشر', 'Direct install'], ['ثبّت التطبيق الرسمي مع قياس حقيقي للتنزيل والسلامة.', 'Install the official app with real download and integrity measurement.']],
    ['app', 'zap', 'live', ['افتتاحية وفتح فوري', 'Instant start'], ['افتتاحية متحركة، والتطبيق يفتح فوراً بعد أول مرة حتى دون اتصال.', 'An animated opening; after the first time the app opens instantly, even offline.']],
    ['app', 'notes', 'live', ['حفظ ما تكتبه', 'Keeps what you type'], ['ما تكتبه في الحقول يبقى محفوظاً إذا خرجت ثم رجعت.', 'What you type stays saved if you leave and come back.']],
    ['app', 'wifi', 'live', ['يعمل دون اتصال', 'Works offline'], ['الموقع والتعليمات متاحة بعد التثبيت حتى دون إنترنت.', 'The website and guides stay available offline after install.']],
    ['app', 'bell', 'live', ['إشعارات التحديث', 'Update notifications'], ['إشعار على جهازك عند التثبيت وعند صدور إصدار جديد.', 'A notification on your device on install and when a new version ships.']],
    ['app', 'globe', 'live', ['عربي وإنجليزي', 'Arabic & English'], ['واجهة كاملة باللغتين مع دعم الكتابة من اليمين لليسار.', 'A full interface in both languages with right-to-left support.']],
    ['app', 'moon', 'live', ['مظهر داكن وفاتح', 'Dark & light themes'], ['يتبع إعداد جهازك أو اختيارك.', 'Follows your device setting or your choice.']],
    ['app', 'eye', 'live', ['إمكانية الوصول', 'Accessibility'], ['تباين واضح، ودعم لوحة المفاتيح وقارئات الشاشة، وتقليل الحركة.', 'Clear contrast, keyboard and screen-reader support, reduced motion.']],
    ['secure', 'lock', 'live', ['اتصال مشفّر وجلسات آمنة', 'Encrypted connection & secure sessions'], ['كل الاتصالات عبر HTTPS مع جلسات دخول محمية.', 'All traffic over HTTPS with protected sign-in sessions.']],
    ['secure', 'shield', 'live', ['أقل قدر من البيانات', 'Minimal data'], ['نجمع ما يلزم لتقديم الخدمة فقط، ولا نبيع بياناتك.', 'We collect only what the service needs and never sell your data.']],
    ['secure', 'play', 'soon', ['فيديو محمي', 'Protected video'], ['بث مشفّر للمحاضرات بروابط مؤقتة.', 'Encrypted lecture streaming with short-lived links.']],
    ['secure', 'drop', 'soon', ['علامة مائية رادعة', 'Deterrent watermark'], ['علامة مائية مرتبطة بالحساب للحد من التسريب.', 'An account-linked watermark to discourage leaks.']],
    ['support', 'support', 'live', ['دعم مباشر', 'Direct support'], ['فريق الدعم على تيليجرام @Farmosia.', 'Our support team on Telegram @Farmosia.']],
    ['support', 'megaphone', 'live', ['قناة الإعلانات الرسمية', 'Official announcements'], ['الإعلانات والكورسات الجديدة على قناة @Pharmosia.', 'Announcements and new courses on the @Pharmosia channel.']],
    ['support', 'bot', 'soon', ['بوت وتطبيق مصغّر في تيليجرام', 'Telegram bot & Mini App'], ['إشعارات ووصول سريع للكورسات من داخل تيليجرام.', 'Notifications and quick course access inside Telegram.']],
    ['support', 'card', 'pending', ['الدفع الإلكتروني', 'Electronic payments'], ['يُفعّل فقط بعد الموافقات الرسمية من مزوّدي الدفع.', 'Enabled only after official approval from payment providers.']]
  ];
  const ST = { live: ['mint', ['متوفر', 'Available']], soon: ['violet', ['قريباً', 'Coming soon']], pending: ['gold', ['بانتظار الموافقة', 'Awaiting approval']] };
  const catColor = Object.fromEntries(CATS.map(c => [c[0], c[2]]));
  let featCat = 'all';
  function renderFeatMenu() {
    const m = $('#featMenu'); if (!m) return;
    m.innerHTML = CATS.map(c => {
      const n = c[0] === 'all' ? FEATURES.length : FEATURES.filter(f => f[0] === c[0]).length;
      return `<button type="button" role="option" data-value="${c[0]}" aria-selected="${c[0] === featCat}"><span class="opt-ico t-${c[2]}">${icon(c[1])}</span><span class="opt-text"><b>${esc(P.tr(...c[3]))}</b><small>${esc(P.tr(...c[4]))} · ${n}</small></span>${icon('check', 'opt-check')}</button>`;
    }).join('');
    syncTrigger(m.closest('.dd'));
  }
  function renderFeatures() {
    const g = $('#featGrid'); if (!g) return;
    const list = FEATURES.filter(f => featCat === 'all' || f[0] === featCat);
    let html = '';
    const cats = featCat === 'all' ? CATS.slice(1) : CATS.filter(c => c[0] === featCat);
    cats.forEach(c => {
      const fs = list.filter(f => f[0] === c[0]); if (!fs.length) return;
      if (featCat === 'all') html += `<p class="fcat">${icon(c[1])}${esc(P.tr(...c[3]))}</p>`;
      html += fs.map(f => `<article class="fcard plain"><div><div class="fhead"><b>${esc(P.tr(...f[3]))}</b><span class="pill pill-${ST[f[2]][0]} sm"><i class="dot"></i>${esc(P.tr(...ST[f[2]][1]))}</span></div><p>${esc(P.tr(...f[4]))}</p></div></article>`).join('');
    });
    g.innerHTML = html;
    $('#featCount').textContent = list.length;
  }
  onSelect('featCat', v => { featCat = v; renderFeatures(); });

  /* ---------- Journeys ---------- */
  const JOURNEYS = [
    [['الحصول على حساب معتمد', 'Get an approved account', 'الدخول متاح للحسابات المعتمدة وفق سياسة الحسابات.', 'Access is for approved accounts under the account policy.'],
     ['استكشاف التخصصات', 'Explore disciplines', 'تعرّف على المجالات والكورسات المتاحة فعلياً.', 'Explore the areas and courses actually available.'],
     ['اختيار الكورس', 'Choose a course', 'اطّلع على وصف الكورس ومدة الوصول قبل التفعيل.', 'Check the course description and access period before activating.'],
     ['الحصول على الكود وتفعيله', 'Get and activate the code', 'احصل على الكود من المصدر المعتمد وفعّله من حسابك.', 'Get the code from the approved source and activate it in your account.'],
     ['بدء التعلّم', 'Start learning', 'تابع المحاضرات والملفات وتقدّمك من أي جهاز.', 'Follow lectures, files and your progress on any device.']],
    [['طلب الانضمام', 'Apply to join', 'راسل الدعم @Farmosia وقدّم طلب الانضمام كأستاذ.', 'Message support @Farmosia to apply as an instructor.'],
     ['التحقق والمراجعة', 'Verification & review', 'نراجع الهوية والمؤهلات وخطة المحتوى.', 'We review identity, qualifications and the content plan.'],
     ['الاتفاق والاعتماد', 'Agreement & approval', 'توقيع الاتفاق المكتوب وتفعيل حساب الأستاذ.', 'Sign the written agreement and activate the instructor account.'],
     ['إعداد المحتوى', 'Prepare content', 'جهّز المحاضرات والملفات وفق معايير المحتوى.', 'Prepare lectures and files to the content standards.'],
     ['المراجعة والنشر', 'Review & publish', 'يُنشر الكورس بعد مراجعة الجودة.', 'The course is published after a quality review.']]
  ];
  let role = 0, step = 0;
  function renderJourney() {
    const st = $('#stepper'); if (!st) return;
    const list = JOURNEYS[role];
    st.innerHTML = list.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'now' : ''}" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}><span class="st-num">${i < step ? icon('check') : i + 1}</span><div class="st-card"><b>${esc(P.tr(s[0], s[1]))}</b><p>${esc(P.tr(s[2], s[3]))}</p></div></li>`).join('');
    $('#stepCount').textContent = `${step + 1} / ${list.length}`;
    $('#stepPrev').disabled = step === 0;
    $('#stepNextLabel').textContent = step === list.length - 1 ? P.tr('من البداية', 'Start over') : P.tr('التالي', 'Next');
  }
  $('#stepper')?.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { step = +li.dataset.step; renderJourney(); P.haptic(8); } });
  $('#stepPrev')?.addEventListener('click', () => { if (step > 0) { step--; renderJourney(); } });
  $('#stepNext')?.addEventListener('click', () => { step = step >= JOURNEYS[role].length - 1 ? 0 : step + 1; renderJourney(); });
  onSelect('role', v => { role = +v; step = 0; renderJourney(); });

  /* ---------- Guide center ---------- */
  const ua = navigator.userAgent;
  const device = /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
  P.device = device;
  P.browser = /SamsungBrowser/.test(ua) ? 'samsung' : /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /CriOS/.test(ua) ? 'chrome-ios' : /Chrome\//.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other';
  const K = (ic, ar, en) => `<span class="kbd">${ic ? icon(ic) : ''}${esc(P.tr(ar, en))}</span>`;
  const GUIDES = {
    install: {
      steps: () => ({
        android: [
          [P.tr('اضغط ', 'Tap ') + K('download', 'تثبيت التطبيق', 'Install app') + P.tr(' في هذه الصفحة.', ' on this page.'), P.tr('تظهر نافذة التثبيت مع فحص الجهاز وعدّاد التنزيل.', 'The install window opens with a device check and a download meter.')],
          [P.tr('انتظر حتى تكتمل المراحل الأربع.', 'Wait for all four stages to finish.'), P.tr('التحضير ← التنزيل ← التثبيت ← التحقق.', 'Prepare → Download → Install → Verify.')],
          [P.tr('اضغط ', 'Tap ') + K('plussq', 'إضافة إلى الشاشة الرئيسية', 'Add to Home Screen') + P.tr(' ثم «تثبيت».', ', then “Install”.'), P.tr('إن لم يظهر الزر: افتح قائمة المتصفح ', 'If the button does not appear: open the browser menu ') + K('dots', '⋮', '⋮') + P.tr(' واختر «تثبيت التطبيق».', ' and choose “Install app”.')],
          [P.tr('ستظهر أيقونة فارموسيا على الشاشة الرئيسية مع إشعار بالتثبيت.', 'The Pharmosia icon appears on your home screen with an install notification.'), '']
        ],
        ios: [
          [P.tr('افتح الموقع في Safari واضغط ', 'Open the site in Safari and tap ') + K('download', 'تثبيت التطبيق', 'Install app') + '.', P.tr('على iOS 16.4 أو أحدث يعمل أيضاً من Chrome.', 'On iOS 16.4 or later this also works from Chrome.')],
          [P.tr('بعد اكتمال التحقق اضغط زر المشاركة ', 'After verification, tap the Share button ') + K('iosshare', 'مشاركة', 'Share') + '.', ''],
          [P.tr('مرّر واختر ', 'Scroll and choose ') + K('plussq', 'إضافة إلى الشاشة الرئيسية', 'Add to Home Screen') + P.tr(' ثم «إضافة».', ', then “Add”.'), ''],
          [P.tr('افتح فارموسيا من الأيقونة؛ سيصلك إشعار ترحيب عند أول تشغيل إن سمحت بالإشعارات.', 'Open Pharmosia from its icon; you’ll get a welcome notification on first launch if you allowed notifications.'), '']
        ],
        desktop: [
          [P.tr('افتح الموقع في Chrome أو Edge واضغط ', 'Open the site in Chrome or Edge and click ') + K('download', 'تثبيت التطبيق', 'Install app') + '.', ''],
          [P.tr('انتظر اكتمال التنزيل والتحقق.', 'Wait for download and verification to finish.'), ''],
          [P.tr('اضغط ', 'Click ') + K('monitordown', 'تثبيت على الجهاز', 'Install on device') + P.tr(' وأكّد.', ' and confirm.'), P.tr('أو استخدم أيقونة التثبيت في شريط العنوان.', 'Or use the install icon in the address bar.')],
          [P.tr('يفتح فارموسيا في نافذة مستقلة ويظهر في قائمة التطبيقات.', 'Pharmosia opens in its own window and appears in your apps list.'), '']
        ]
      })[guideDevice],
      note: () => P.tr('لا يُثبَّت شيء من خارج المتصفح ولا يُطلب منك تنزيل ملف APK. التثبيت آمن ويمكن إزالته في أي وقت.', 'Nothing is installed outside your browser and no APK is required. Installation is safe and can be removed at any time.'),
      cta: () => `<button class="btn btn-cyan btn-lg block" type="button" data-install>${icon('download')}<span>${esc(P.tr('تثبيت التطبيق الآن', 'Install the app now'))}</span></button>`
    },
    account: {
      steps: () => [
        [P.tr('احصل على حساب معتمد عبر الجهة المعتمدة أو الدعم.', 'Get an approved account through the approved source or support.'), P.tr('التسجيل العام غير مفتوح حالياً.', 'Public registration is not open at the moment.')],
        [P.tr('اضغط «فتح المنصة» وسجّل الدخول ببيانات حسابك.', 'Tap “Open platform” and sign in with your account details.'), ''],
        [P.tr('لا تشارك بيانات الدخول، فالحساب شخصي ولشخص واحد.', 'Never share your sign-in details; an account is personal and for one person.'), ''],
        [P.tr('سجّل الخروج دائماً عند استخدام جهاز مشترك.', 'Always sign out on a shared device.'), '']
      ],
      note: () => P.tr('الدعم لن يطلب منك كلمة المرور أبداً.', 'Support will never ask for your password.'),
      cta: () => `<a class="btn btn-primary block" href="${PLATFORM}/app/" target="_blank" rel="noopener">${icon('login')}<span>${esc(P.tr('تسجيل الدخول للمنصة', 'Sign in to the platform'))}</span></a>`
    },
    activation: {
      steps: () => [
        [P.tr('احصل على كود الكورس من المصدر المعتمد فقط.', 'Get the course code from the approved source only.'), P.tr('الأكواد من مصادر غير معتمدة قد تكون ملغاة.', 'Codes from unapproved sources may be revoked.')],
        [P.tr('سجّل الدخول وافتح صفحة الكورس أو «تفعيل كورس».', 'Sign in and open the course page or “Activate a course”.'), ''],
        [P.tr('أدخل الكود كما هو، مع مراعاة الأحرف والأرقام.', 'Enter the code exactly as given, minding letters and numbers.'), ''],
        [P.tr('تحقق من ظهور الكورس في «كورساتي» ومدة الوصول.', 'Check that the course appears in “My courses” with its access period.'), '']
      ],
      note: () => P.tr('الكود يُفعَّل على حساب واحد فقط ولا يمكن نقله بعد التفعيل.', 'A code activates one account only and cannot be transferred after activation.'),
      cta: () => `<a class="btn btn-gold block" href="${PLATFORM}/app/" target="_blank" rel="noopener">${icon('key')}<span>${esc(P.tr('التفعيل داخل المنصة', 'Activate in the platform'))}</span></a>`
    },
    learning: {
      steps: () => [
        [P.tr('افتح «كورساتي» واختر الكورس.', 'Open “My courses” and choose the course.'), ''],
        [P.tr('ابدأ من المحاضرة الأولى أو تابع من حيث توقفت.', 'Start from the first lecture or continue where you left off.'), ''],
        [P.tr('حمّل الملازم والملفات المرفقة من صفحة المحاضرة.', 'Download notes and attached files from the lecture page.'), ''],
        [P.tr('راقب تقدّمك من صفحة «التقدّم».', 'Track your progress on the “Progress” page.'), '']
      ],
      note: () => P.tr('للحصول على أفضل تشغيل للفيديو استخدم اتصالاً مستقراً.', 'Use a stable connection for the best video playback.'),
      cta: () => `<a class="btn btn-primary block" href="${PLATFORM}/app/" target="_blank" rel="noopener">${icon('external')}<span>${esc(P.tr('فتح المنصة', 'Open the platform'))}</span></a>`
    },
    trouble: {
      steps: () => [
        [P.tr('زر «إضافة إلى الشاشة الرئيسية» لا يظهر', '“Add to Home Screen” button doesn’t appear'), P.tr('بعض المتصفحات تُظهره بعد تفاعل قصير مع الصفحة. استخدم قائمة المتصفح ⋮ ← «تثبيت التطبيق»، وعلى iPhone استخدم Safari.', 'Some browsers show it only after brief interaction. Use the browser menu ⋮ → “Install app”; on iPhone use Safari.')],
        [P.tr('الكود لا يعمل', 'The code doesn’t work'), P.tr('تأكد من كتابته كما هو وأنه لم يُستخدم سابقاً، ثم راسل الدعم مع صورة الكود وإثبات الحصول عليه.', 'Check it is typed exactly and unused, then message support with a photo of the code and proof of purchase.')],
        [P.tr('الفيديو لا يعمل أو يتقطّع', 'Video doesn’t play or stutters'), P.tr('تحقق من اتصالك في قسم «حالة النظام»، وأعد تحميل الصفحة.', 'Check your connection in “System status” and reload the page.')],
        [P.tr('التطبيق لا يعرض آخر تحديث', 'The app doesn’t show the latest update'), P.tr('اضغط «تحديث» في الإشعار، أو أغلق التطبيق وافتحه من جديد.', 'Tap “Update” in the notification, or close and reopen the app.')],
        [P.tr('أريد إزالة البيانات المحفوظة', 'I want to remove saved data'), P.tr('استخدم «حذف الملفات والتفضيلات المحفوظة» في قسم السياسات.', 'Use “Remove saved files & preferences” in the policies section.')]
      ],
      note: () => P.tr('ما زالت المشكلة قائمة؟ الدعم متاح على تيليجرام @Farmosia.', 'Still stuck? Support is on Telegram @Farmosia.'),
      cta: () => `<a class="btn btn-mint block" href="https://t.me/Farmosia" target="_blank" rel="noopener">${icon('support')}<span>${esc(P.tr('مراسلة الدعم', 'Message support'))}</span></a>`
    }
  };
  let guide = 'install', guideDevice = device;
  function renderGuide() {
    const ol = $('#guideSteps'); if (!ol) return;
    const g = GUIDES[guide];
    $('#deviceDD').hidden = guide !== 'install';
    ol.innerHTML = g.steps().map(s => `<li><span><b>${s[0]}</b>${s[1] ? `<small>${s[1]}</small>` : ''}</span></li>`).join('');
    const note = $('#guideNote');
    note.className = 'callout ' + (guide === 'trouble' ? 'c-rose' : guide === 'activation' ? 'c-gold' : '');
    note.innerHTML = `${icon('info')}<p>${esc(g.note())}</p>`;
    $('#guideCta').innerHTML = g.cta();
  }
  selectDD('device', guideDevice);
  onSelect('guide', v => { guide = v; renderGuide(); });
  onSelect('device', v => { guideDevice = v; renderGuide(); });

  /* ---------- FAQ ---------- */
  const FAQ = [
    ['access', ['هل التسجيل العام مفتوح؟', 'Is public registration open?'], ['حالياً الدخول متاح للحسابات المعتمدة فقط، وسيُعلن أي تغيير عبر القنوات الرسمية.', 'Currently access is for approved accounts only. Any change will be announced on the official channels.']],
    ['access', ['كيف أستخدم كود الكورس؟', 'How do I use a course code?'], ['سجّل الدخول، افتح «تفعيل كورس»، وأدخل الكود كما هو. راجع «مركز التعليمات» للخطوات المفصّلة.', 'Sign in, open “Activate a course”, and enter the code exactly. See the Guide center for detailed steps.']],
    ['access', ['هل يمكن نقل الكود إلى حساب آخر؟', 'Can a code be moved to another account?'], ['لا. يُفعَّل الكود على حساب واحد ولا يُنقل بعد التفعيل، والأكواد المشتركة أو المباعة من مصادر غير معتمدة قد تُلغى.', 'No. A code activates one account and cannot be moved afterwards; shared codes or codes sold by unapproved sources may be revoked.']],
    ['access', ['كيف ينضم الأستاذ؟', 'How does an instructor join?'], ['راسل الدعم @Farmosia لبدء المراجعة، وراجع «رحلة الأستاذ» و«سياسة الأساتذة».', 'Message support @Farmosia to start the review, and see the instructor journey and policy.']],
    ['install', ['كيف أثبت التطبيق؟', 'How do I install the app?'], ['اضغط «تثبيت التطبيق»، انتظر اكتمال المراحل الأربع، ثم «إضافة إلى الشاشة الرئيسية». على iPhone استخدم زر المشاركة في Safari.', 'Tap “Install app”, wait for the four stages, then “Add to Home Screen”. On iPhone use Safari’s Share button.']],
    ['install', ['هل نسبة التنزيل حقيقية؟', 'Is the download percentage real?'], ['نعم. تُحسب من البايتات الفعلية التي ينزّلها جهازك، ثم يُتحقق من كل ملف ببصمة SHA-256.', 'Yes. It is calculated from the actual bytes your device downloads, then each file is verified with a SHA-256 fingerprint.']],
    ['install', ['هل أحتاج ملف APK أو متجر تطبيقات؟', 'Do I need an APK or an app store?'], ['لا. التطبيق الرسمي تطبيق ويب يُثبَّت من المتصفح مباشرة دون ملفات خارجية.', 'No. The official app is a web app installed directly from your browser, with no external files.']],
    ['install', ['هل يعمل التطبيق دون إنترنت؟', 'Does the app work offline?'], ['بعد التثبيت يفتح الموقع والتعليمات دون اتصال. محتوى المنصة والحساب يتطلبان اتصالاً.', 'After installing, the website and guides open offline. Platform content and your account need a connection.']],
    ['install', ['كيف أحذف التطبيق؟', 'How do I remove the app?'], ['احذف الأيقونة من الشاشة الرئيسية كأي تطبيق، ويمكنك حذف الملفات من قسم «هذا الموقع وخصوصيتك».', 'Remove the icon like any app; you can also delete its files in “This website & your privacy”.']],
    ['privacy', ['هل يجمع الموقع بياناتي؟', 'Does the website collect my data?'], ['لا يستخدم الموقع الرسمي ملفات ارتباط أو أدوات تتبع، ولا يطلب أي بيانات شخصية.', 'The official website uses no cookies or tracking tools and asks for no personal data.']],
    ['privacy', ['كيف أطلب حذف بياناتي من المنصة؟', 'How do I request deletion of my platform data?'], ['راسل الدعم @Farmosia من الحساب المرتبط بطلبك، وسنرد خلال 30 يوماً كما في سياسة الخصوصية.', 'Message support @Farmosia from the account linked to your request; we respond within 30 days as set out in the privacy policy.']],
    ['support', ['أين أجد الدعم؟', 'Where can I get support?'], ['حساب الدعم الرسمي هو @Farmosia على تيليجرام.', 'The official support account is @Farmosia on Telegram.']],
    ['support', ['ما هي الحسابات الرسمية؟', 'What are the official accounts?'], ['تيليجرام @Pharmosia، الدعم @Farmosia، إنستغرام @Pharmosia.iq، ويوتيوب @Pharmosia. أي حساب آخر غير رسمي.', 'Telegram @Pharmosia, support @Farmosia, Instagram @Pharmosia.iq and YouTube @Pharmosia. Any other account is unofficial.']]
  ];
  let faqCat = 'all', faqQ = '';
  const hl = (t, q) => { const s = esc(t); if (!q) return s; const i = t.toLowerCase().indexOf(q); return i < 0 ? s : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
  function renderFaq() {
    const box = $('#faqList'); if (!box) return;
    const q = faqQ.trim().toLowerCase();
    const rows = FAQ.filter(f => (faqCat === 'all' || f[0] === faqCat) && (!q || (P.tr(...f[1]) + ' ' + P.tr(...f[2])).toLowerCase().includes(q)));
    box.innerHTML = rows.length ? rows.map(f => `<details><summary>${hl(P.tr(...f[1]), q)}${icon('chevron')}</summary><p>${hl(P.tr(...f[2]), q)}</p></details>`).join('')
      : `<p class="empty">${esc(P.tr('لا توجد أسئلة مطابقة. جرّب كلمة أخرى.', 'No matching questions. Try another word.'))}</p>`;
    $('#faqCount').textContent = P.tr(`${rows.length} سؤال`, `${rows.length} questions`);
  }
  $('#faqSearch')?.addEventListener('input', e => { faqQ = e.target.value; renderFaq(); });
  onSelect('faqCat', v => { faqCat = v; renderFaq(); });
  $('#faqList')?.addEventListener('toggle', e => { if (e.target.open) { P.haptic(6); $$('#faqList details').forEach(d => d !== e.target && (d.open = false)); } }, true);

  /* ---------- System status (real measurements) ---------- */
  const fmtB = b => b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(0)} MB` : `${Math.round(b / 1e3)} KB`;
  function setPill(k, state, value, ratio) {
    const el = $(`#statusGrid [data-k="${k}"]`); if (!el) return;
    el.dataset.s = state; $('b', el).textContent = value;
    $('.val', el).style.strokeDasharray = `${Math.max(0, Math.min(100, ratio * 100)).toFixed(1)} 100`;
  }
  async function measure() {
    if (!$('#statusGrid')) return;
    const t = new Date();
    // website round-trip (no cache)
    try {
      const t0 = performance.now(); const r = await fetch('install-manifest.json?ping=' + Date.now(), { cache: 'no-store' }); await r.arrayBuffer();
      const ms = Math.round(performance.now() - t0);
      setPill('site', ms < 400 ? 'ok' : ms < 1200 ? 'warn' : 'bad', `${ms} ms`, Math.max(.08, 1 - ms / 2000));
    } catch { setPill('site', 'bad', P.tr('غير متصل', 'Offline'), 0); }
    // platform: measured server-side by the site's /api/status function (Cloudflare Pages)
    try {
      const r = await fetch('api/status', { cache: 'no-store' });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw 0;
      const d = await r.json();
      setPill('platform', d.platform.ok ? (d.platform.ms < 1500 ? 'ok' : 'warn') : 'bad',
        d.platform.ok ? P.tr(`يعمل · ${d.platform.ms} ms`, `Up · ${d.platform.ms} ms`) : P.tr('متوقف', 'Down'), d.platform.ok ? Math.max(.1, 1 - d.platform.ms / 3000) : .05);
    } catch { setPill('platform', 'na', P.tr('يُقاس بعد النشر', 'Measured once deployed'), 0); }
    // your connection
    const c = navigator.connection;
    if (!navigator.onLine) setPill('net', 'bad', P.tr('غير متصل', 'Offline'), 0);
    else if (c && c.downlink) setPill('net', c.downlink >= 2 ? 'ok' : c.downlink >= .5 ? 'warn' : 'bad', `${c.effectiveType?.toUpperCase() || ''} · ${c.downlink} Mbps`.replace(/^ · /, ''), Math.min(1, c.downlink / 10));
    else setPill('net', 'ok', P.tr('متصل', 'Online'), .7);
    // storage
    try {
      const e = await navigator.storage.estimate(); const free = (e.quota || 0) - (e.usage || 0);
      setPill('storage', free > 50e6 ? 'ok' : free > 5e6 ? 'warn' : 'bad', fmtB(free), e.quota ? free / e.quota : 0);
    } catch { setPill('storage', 'na', P.tr('غير مدعوم', 'Not supported'), 0); }
    // app
    const inst = P.installState ? P.installState() : 'idle';
    const map = { installed: ['ok', P.tr('مثبّت', 'Installed'), 1], ready: ['ok', P.tr('الملفات جاهزة', 'Files ready'), .9], running: ['warn', P.tr('جارٍ التثبيت', 'Installing'), .5], idle: ['na', P.tr('غير مثبّت', 'Not installed'), .05], error: ['bad', P.tr('تعذّر التثبيت', 'Install failed'), .05], cancelled: ['warn', P.tr('متوقف مؤقتاً', 'Paused'), .4] };
    setPill('app', ...(map[inst] || map.idle));
    setPill('version', 'ok', P.version ? `v${P.version}` : 'v1.0', 1);
    $('#statusTime').textContent = P.tr(`آخر قياس: ${t.toLocaleTimeString('ar-IQ')}`, `Last measured: ${t.toLocaleTimeString('en-GB')}`);
  }
  let mTimer = 0; P.measure = () => { clearTimeout(mTimer); mTimer = setTimeout(measure, 800); }; // coalesce bursts of state changes
  $('#statusRefresh')?.addEventListener('click', () => { measure(); P.haptic(8); });
  if ($('#statusGrid')) {
    let timer = 0;
    const io = new IntersectionObserver(es => es.forEach(en => { clearInterval(timer); if (en.isIntersecting) { measure(); timer = setInterval(() => document.visibilityState === 'visible' && measure(), 60000); } }));
    io.observe($('#statusGrid'));
    addEventListener('online', measure); addEventListener('offline', measure);
  }

  /* ---------- Copy handles, share, clear data ---------- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); toast(P.tr(`تم نسخ ${b.dataset.copy}`, `${b.dataset.copy} copied`), 'ok', 'copy'); }
    catch { toast(b.dataset.copy, 'info', 'copy'); }
  });
  $$('[data-share]').forEach(b => b.addEventListener('click', async () => {
    const data = { title: 'Pharmosia — فارموسيا', text: P.tr('فارموسيا — المعرفة بمنظور جديد', 'Pharmosia — Knowledge. Evolved.'), url: new URL('./', location.href).href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); toast(P.tr('تم نسخ رابط الموقع.', 'Website link copied.'), 'ok', 'copy'); } } catch {}
  }));
  $('#clearData')?.addEventListener('click', async () => {
    ['pharmosia-lang', 'pharmosia-theme', 'pharmosia-welcomed'].forEach(store.del);
    try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('pharmosia-')).map(k => caches.delete(k))); } catch {}
    toast(P.tr('تم حذف الملفات والتفضيلات المحفوظة.', 'Saved files and preferences were removed.'), 'ok', 'check');
    P.onCleared?.(); measure();
  });

  /* ---------- Toasts ---------- */
  function toast(msg, kind = 'info', ico = 'info', action) {
    const box = $('#toasts'); if (!box) return;
    const t = document.createElement('div');
    t.className = `toast t-${kind}`; t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    t.innerHTML = `${icon(ico)}<span>${esc(msg)}</span>`;
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 250); };
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.addEventListener('click', () => { action.run(); kill(); }); t.append(b); }
    box.append(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(kill, action ? 10000 : 3800);
    return t;
  }
  addEventListener('offline', () => toast(P.tr('أنت غير متصل — المحتوى المثبّت ما زال متاحاً.', 'You are offline — installed content is still available.'), 'warn', 'wifioff'));
  addEventListener('online', () => toast(P.tr('عاد الاتصال بالإنترنت.', 'Back online.'), 'ok', 'wifi'));

  /* ---------- Policies page: document picker + scroll spy ---------- */
  if (page === 'policies') {
    const docs = $$('.doc');
    const pick = id => { const d = document.getElementById(id); if (d) { d.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); history.replaceState(null, '', '#' + id); } };
    onSelect('doc', pick);
    const sp = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) selectDD('doc', en.target.id); }), { rootMargin: '-30% 0px -60% 0px' });
    docs.forEach(d => sp.observe(d));
    if (location.hash) { const id = location.hash.slice(1); selectDD('doc', id); addEventListener('load', () => setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60)); }
  }

  /* App shortcut: ./?go=platform opens the platform directly */
  if (new URLSearchParams(location.search).get('go') === 'platform') location.replace(`${PLATFORM}/app/`);

  /* ---------- Init ---------- */
  P.onLang.push(() => { renderFeatMenu(); renderFeatures(); renderJourney(); renderGuide(); renderFaq(); P.measure(); });
  const initial = store.get('pharmosia-lang') || ((navigator.languages?.[0] || navigator.language || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  applyLang(initial);
})();

/* Android app card: the version and size of the APK on this website (/download/latest.json, written by the release build). */
(function () {
  var v = document.getElementById('apkVersion'), z = document.getElementById('apkSize');
  if (!v || !window.fetch) return;
  fetch('/download/latest.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j) return;
    if (j.versionName) v.textContent = j.versionName;
    if (j.size && z) z.textContent = (j.size / 1048576).toFixed(1) + ' MB';
  }).catch(function () { /* offline: keep the printed values */ });
})();
