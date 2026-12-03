/* Design-system v2 gallery (design.html): every component in every state, both themes. */
'use strict';
(function () {
  var DS = window.PH_DS, ic = DS.ic;
  var html = document.documentElement;
  function get(k) { try { return localStorage.getItem('ph.' + k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem('ph.' + k, v); } catch (e) { /* unavailable */ } }
  html.dataset.theme = get('theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  var G = '<svg class="ds-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" stroke="none" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.6z"/><path fill="#34A853" stroke="none" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22z"/><path fill="#FBBC05" stroke="none" d="M6.2 13.6a6 6 0 0 1 0-3.8V7.1H2.7a10 10 0 0 0 0 9.8z"/><path fill="#EA4335" stroke="none" d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.7 7.1l3.5 2.7C7 7.8 9.3 6 12 6z"/></svg>';
  var fwd = ic('chevr', 's dir'), back = ic('arrow', 's dir');

  function sec(id, n, title, sub, body) { return '<section class="ds-glass ds-gal-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h2 id="' + id + '-h">' + n + ' · ' + title + '</h2><p>' + sub + '</p>' + body + '</section>'; }
  function pill(k, i, t) { return '<span class="ds-pill ' + k + '"><span class="d">' + ic(i) + '</span>' + t + '</span>'; }

  var S = [
    ['rules', 'المبادئ', 'القواعد التي يُبنى عليها كل شيء', '<ul class="ds-gal-check">' + [
      'شاشة واحدة = مهمة واحدة، وزر رئيسي واحد فقط.',
      'التوهّج للحالة والإجراء الرئيسي فقط — ليس للزينة.',
      'المسافات تفصل بين الأشياء بدل الإطارات الكثيرة (شبكة 4px).',
      'كل هدف لمس 44×44 على الأقل، وإطار تركيز واضح للوحة المفاتيح.',
      'الاتجاه من اليمين لليسار ثابت في اللغتين؛ أسهم الاتجاه فقط تنعكس.',
      'القوائم تنفتح تحت زرها داخل الصفحة — لا نوافذ منبثقة في وسط الشاشة.',
      'كل نص على خلفيته بتباين 4.5:1 على الأقل في الوضعين.',
      'يحترم «تقليل الحركة» و«تقليل الشفافية» في إعدادات الجهاز.'].map(function (t) { return '<li>' + ic('checkc', 's') + t + '</li>'; }).join('') + '</ul>'],
    ['colors', 'الألوان', 'ألوان الهوية ثابتة، وكل حالة لها لون واحد عبر المنصة', '<div class="ds-gal-sws">' + [
      ['sw-bg', 'الخلفية', '--ds-bg'], ['sw-s2', 'السطح', '--ds-surface-2'], ['sw-ink', 'النص', '--ds-ink'], ['sw-ink2', 'نص ثانوي', '--ds-ink-2'],
      ['sw-acc', 'الإجراء الرئيسي', '--ds-mint'], ['sw-teal', 'الهوية', '--ds-teal'], ['sw-gold', 'مميّز / مدفوع', '--ds-gold'],
      ['sw-ok', 'نجاح · مكتمل', '--ds-ok'], ['sw-info', 'معلومة · قيد العمل', '--ds-info'], ['sw-warn', 'تنبيه · مراجعة', '--ds-warn'], ['sw-dng', 'خطر · متوقف', '--ds-danger'], ['sw-live', 'مباشر · اتصال', '--ds-live']
    ].map(function (c) { return '<div class="ds-gal-sw"><i class="' + c[0] + '"></i><span><b>' + c[1] + '</b><br><code>' + c[2] + '</code></span></div>'; }).join('') + '</div>'],
    ['type', 'الخطوط', 'Tajawal للنص العربي، Inter للأرقام — ثمانية أحجام فقط', '<div class="ds-gal-type">' + [
      ['36', 'ds-t36 ds-b', 'عنوان كبير'], ['28', 'ds-t28 ds-b', 'أهلاً بعودتك'], ['22', 'ds-t22 ds-b', 'عنوان الشاشة'], ['18', 'ds-t18 ds-b', 'عنوان بطاقة'],
      ['16', 'ds-t16', 'نص أساسي يُقرأ براحة على الهاتف'], ['14', 'ds-t14 ds-m', 'نص ثانوي وتفاصيل'], ['13', 'ds-t13 ds-m3', 'تسميات وتواريخ'], ['12 أرقام', 'ds-t28 ds-num', '12 · 67% · 14:32']
    ].map(function (r) { return '<div><code>' + r[0] + '</code><span class="' + r[1] + '">' + r[2] + '</span></div>'; }).join('') + '</div>'],
    ['buttons', 'الأزرار', 'حبّة بدائرة أيقونة. اضغط «إرسال» لترى حالة التنفيذ', '<div class="ds-col">' +
      '<div class="ds-row ds-wrap"><button type="button" class="ds-btn primary">اشترك الآن<span class="o">' + fwd + '</span></button><button type="button" class="ds-btn secondary">معاينة مجانية<span class="o">' + ic('play', 's') + '</span></button><button type="button" class="ds-btn primary" data-demo="busy">' + ic('send', 's') + 'إرسال</button><button type="button" class="ds-btn danger">' + ic('trash', 's') + 'حذف</button><button type="button" class="ds-btn ghost">عرض الكل</button></div>' +
      '<div class="ds-row ds-wrap"><button type="button" class="ds-btn primary sm">' + ic('key', 's') + 'فعّل الكود</button><button type="button" class="ds-btn secondary sm">' + ic('share', 's') + 'مشاركة</button><button type="button" class="ds-btn primary sm" disabled>' + ic('lock', 's') + 'معطّل</button><button type="button" class="ds-btn primary sm" aria-busy="true"><span class="ds-spin"></span>جارٍ…</button></div>' +
      '<div class="ds-row ds-wrap"><button type="button" class="ds-icbtn" aria-label="الإشعارات">' + ic('bell', 's') + '<span class="ds-dot"></span></button><button type="button" class="ds-icbtn accent" aria-label="إضافة">' + ic('plus', 's') + '</button><button type="button" class="ds-icbtn on" aria-label="المزيد">' + ic('dots', 's') + '</button><button type="button" class="ds-icbtn" aria-label="رجوع">' + back + '</button></div>' +
      '<div class="ds-gal-demo"><button type="button" class="ds-btn secondary full has-o"><span class="ds-row">' + G + 'المتابعة بحساب Google</span><span class="o">' + fwd + '</span></button></div></div>'],
    ['pills', 'شارات الحالة', 'أيقونة في دائرة + لون ثابت لكل معنى', '<div class="ds-row ds-wrap">' +
      pill('info', 'half', 'قيد الدراسة') + pill('live', 'plus', 'للمراجعة') + pill('warn', 'review', 'قيد المراجعة') + pill('ok', 'check', 'مكتمل') + pill('danger', 'x', 'لم يبدأ') +
      pill('warn', 'refresh', 'أُرجع للتعديل') + pill('danger', 'lock', 'موقوف') + pill('info', 'pause', 'معلّق') + pill('', 'archive', 'مؤرشف') + pill('live', 'live', 'مباشر الآن') + pill('accent', 'shield', 'أستاذ معتمد') +
      '<span class="ds-badge">7</span></div>'],
    ['alerts', 'التنبيهات', 'المعنى من لون الحافة، والكلمة المهمة بخط عريض', '<div class="ds-col">' +
      '<div class="ds-alert danger" role="alert"><span><b>تحذير:</b> حذف الكورس <b>لا يمكن التراجع عنه</b>. ستُحذف كل الدروس والأسئلة المرتبطة.</span></div>' +
      '<div class="ds-alert ok" role="status"><span><b>تم بنجاح:</b> أُرسل الكورس للمراجعة، وتصلك النتيجة خلال 48 ساعة.</span></div>' +
      '<div class="ds-alert warn"><span><b>انتبه:</b> تغيّر سعر الكورس — المشتركون الحاليون لا يتأثرون.</span></div>' +
      '<div class="ds-alert info"><span><b>معلومة:</b> الحذف مجدول بعد 24 ساعة، ويمكنك إلغاؤه من الإعدادات.</span></div></div>'],
    ['fields', 'الحقول', 'التحقق أثناء الكتابة والرسالة تحت الحقل نفسه — جرّب حقل الكود ورمز التحقق', '<div class="ds-gal-grid">' +
      '<div class="ds-field"><label class="ds-label" for="g-name">الاسم الكامل</label><div class="ds-input">' + ic('user', 's') + '<input id="g-name" autocomplete="name" placeholder="مثال: سارة علي"></div><span class="ds-hint">كما سيظهر على الشهادة</span></div>' +
      '<div class="ds-field"><label class="ds-label" for="g-phone">رقم الهاتف</label><div class="ds-input">' + ic('phone', 's') + '<input id="g-phone" class="ds-num" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="+964 7xx xxx xxxx"></div><span class="ds-hint">نرسل رمزاً من 6 أرقام</span></div>' +
      '<div class="ds-field"><label class="ds-label" for="g-code">كود التفعيل</label><div class="ds-input" id="g-code-box">' + ic('key', 's') + '<input id="g-code" class="ds-num" dir="ltr" autocomplete="off" spellcheck="false" placeholder="الصق الكود هنا"></div><span class="ds-hint" id="g-code-h" aria-live="polite">الكود 43 حرفاً — انسخه كاملاً من رسالة الأستاذ</span></div>' +
      '<div class="ds-field"><label class="ds-label" for="g-bio">النبذة <small>(اختياري)</small></label><div class="ds-input"><textarea id="g-bio" rows="2" maxlength="500" placeholder="عرّف بنفسك في سطرين"></textarea></div><span class="ds-hint ds-num" id="g-bio-c">0 / 500</span></div>' +
      '<div class="ds-field"><span class="ds-label" id="g-otp-l">رمز التحقق</span><div class="ds-otp" role="group" aria-labelledby="g-otp-l">' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<input inputmode="numeric" maxlength="1" autocomplete="' + (i === 1 ? 'one-time-code' : 'off') + '" aria-label="الرقم ' + i + '" data-otp="' + i + '">'; }).join('') + '</div><span class="ds-hint" id="g-otp-h" aria-live="polite">الإدخال ينتقل تلقائياً للخانة التالية</span></div>' +
      '<div class="ds-field"><label class="ds-label" for="g-search">بحث</label><div class="ds-input pill">' + ic('search', 's') + '<input id="g-search" type="search" placeholder="ابحث عن درس أو أستاذ…"></div></div></div>'],
    ['toggles', 'المفاتيح والاختيارات', 'مفتاح، اختيار من متعدد، ورقائق', '<div class="ds-gal-grid"><div>' +
      '<label class="ds-setrow"><span class="ds-grow"><b class="ds-t14">الأسئلة التي أخطأت فيها فقط</b></span><span class="ds-switch"><input type="checkbox" checked><span class="tr"></span></span></label>' +
      '<label class="ds-setrow"><span class="ds-grow"><b class="ds-t14">عالية الأهمية فقط</b></span><span class="ds-switch"><input type="checkbox"><span class="tr"></span></span></label>' +
      '<label class="ds-setrow"><span class="ds-grow"><b class="ds-t14">إشعارات البث المباشر</b></span><span class="ds-switch"><input type="checkbox" checked><span class="tr"></span></span></label></div><div class="ds-col">' +
      '<div class="ds-seg" role="group" aria-label="الوضع"><button type="button" aria-pressed="true" data-seg>وضع الدراسة</button><button type="button" aria-pressed="false" data-seg>وضع الامتحان</button></div>' +
      '<div class="ds-row ds-wrap" role="group" aria-label="عدد الأسئلة">' + ['10', '20', '40', 'مخصص'].map(function (t, i) { return '<button type="button" class="ds-chip" data-chip aria-pressed="' + (i === 1) + '">' + t + '</button>'; }).join('') + '</div></div></div>'],
    ['progress', 'التقدّم والحالة', 'حلقات وكبسولات (من تصميمك)، أشرطة، شرطات، وهيكل تحميل', '<div class="ds-gal-grid"><div class="ds-col">' +
      [['', 67, '67%', 'المضادات الحيوية — 1', false], ['info', 85, '85%', 'ملخص أدوية القلب', false], ['live spin', 0, 'جارٍ الاتصال', 'التحقق من الشبكة', true], ['ok', 100, 'جاهز', 'متاح دون إنترنت', true], ['danger', 40, 'توقف', 'سيستأنف تلقائياً', true]].map(function (c) {
        return '<div class="ds-cap"><span class="ds-ring ' + c[0] + '" data-p="' + c[1] + '">' + (c[1] === 100 ? '<span class="ds-ok-mark">' + ic('check', 's') + '</span>' : '') + '</span><span class="ds-grow"><span class="v' + (c[4] ? ' word' : '') + '">' + c[2] + '</span><span class="ds-t13 ds-m">' + c[3] + '</span></span></div>';
      }).join('') + '</div><div class="ds-col">' +
      '<span class="ds-t13 ds-m">تقدّم الكورس (يمتلئ من اليمين)</span><div class="ds-bar"><i data-w="62"></i></div>' +
      '<span class="ds-t13 ds-m">شريط الفيديو (يبقى من اليسار كأي مشغّل)</span><div class="ds-bar media"><i data-w="38"></i></div>' +
      '<span class="ds-t13 ds-m">خطوات قصيرة</span><div class="ds-dash"><i class="on"></i><i class="on"></i><i></i><i></i></div>' +
      '<span class="ds-t13 ds-m">هيكل تحميل</span><div class="ds-row"><span class="ds-skel ds-sk-box"></span><span class="ds-col ds-grow"><span class="ds-skel ds-sk-l1"></span><span class="ds-skel ds-sk-l2"></span></span></div></div></div>'],
    ['steps', 'الخطوات', 'أفقية لرفع الدرس، وعمودية لإنشاء جلسة أسئلة', '<div class="ds-gal-grid"><div class="ds-col">' +
      '<div class="ds-hsteps" aria-label="الخطوة 2 من 4"><span class="n done">' + ic('check', 's') + '</span><span class="ln done"></span><span class="n cur">2</span><span class="ln"></span><span class="n">3</span><span class="ln"></span><span class="n">4</span></div>' +
      '<div class="ds-row ds-t12 ds-m ds-gal-steplbl"><span>المعلومات</span><b class="ds-gal-cur">الفيديو</b><span>الملفات</span><span>المراجعة</span></div></div>' +
      '<div class="ds-vsteps">' + [['done', ic('check', 's'), 'المواد', 'المضادات الحيوية، أدوية القلب'], ['done', ic('check', 's'), 'المصدر', 'وزاري 2019–2024 + أسئلة الأستاذ'], ['cur', '3', 'عدد الأسئلة', '20 سؤالاً'], ['next', '4', 'الوضع', 'دراسة أو امتحان']].map(function (s) {
        return '<div class="ds-vstep ' + s[0] + '"><span class="n">' + s[1] + '</span><div class="bd"><b class="ds-t14">' + s[2] + '</b><span class="ds-t13 ds-m ds-gal-block">' + s[3] + '</span></div></div>';
      }).join('') + '</div></div>'],
    ['options', 'الخيارات والبطاقات', 'خيارات قابلة للاختيار، أدوات الرئيسية، والبطاقة الرئيسية', '<div class="ds-gal-grid"><div class="ds-col" role="group" aria-label="الهدف">' +
      [['', 'cal', 'الامتحانات النهائية', 'خطة حتى موعد الامتحان'], ['warn', 'star', 'الامتحان الوزاري', 'أسئلة السنوات وامتحانات موقوتة'], ['info', 'book', 'فهم المواد أولاً بأول', 'دروس المرحلة الحالية']].map(function (o, i) {
        return '<button type="button" class="ds-opt" data-opt aria-pressed="' + (i === 0) + '"><span class="ds-ico ' + o[0] + '">' + ic(o[1]) + '</span><span class="t"><b>' + o[2] + '</b><span>' + o[3] + '</span></span><span class="go">' + fwd + '</span></button>';
      }).join('') + '</div><div class="ds-col">' +
      '<div class="ds-hero"><small>امتحان علم الأدوية</small><div class="ds-hero-cd"><b class="ds-num">12</b><span class="ds-t16 ds-b">يوماً متبقياً</span></div><small>خطة اليوم: درسان + 20 سؤالاً</small><div class="ds-gal-mt"><button type="button" class="ds-btn light sm">ابدأ خطة اليوم ' + fwd + '</button></div></div>' +
      '<div class="ds-tiles">' + [['', 'video', 'الدروس'], ['info', 'quiz', 'بنك الأسئلة'], ['live', 'cards', 'البطاقات'], ['warn', 'file', 'الملخصات']].map(function (t) { return '<button type="button" class="ds-tile"><span class="ds-ico ' + t[0] + '">' + ic(t[1]) + '</span>' + t[2] + '</button>'; }).join('') + '</div></div></div>'],
    ['menus', 'القوائم المضمّنة', 'تنفتح تحت زرها مباشرة وتُغلق بالنقر خارجها أو Esc — جرّبها', '<div class="ds-row ds-wrap ds-gal-menus">' +
      '<div class="ds-menuwrap"><button type="button" class="ds-icbtn" aria-haspopup="menu" aria-expanded="false" aria-controls="g-m1" aria-label="إجراءات الكورس">' + ic('dots', 's') + '</button>' +
      '<div class="ds-menu" id="g-m1" role="menu" hidden><div class="quick"><button type="button" role="menuitem" aria-label="نسخ">' + ic('copy', 's') + '</button><button type="button" role="menuitem" aria-label="تثبيت">' + ic('pin', 's') + '</button><button type="button" role="menuitem" aria-label="قفل">' + ic('lock', 's') + '</button></div>' +
      [['معاينة كطالب', 'eye', ''], ['نقل إلى أكاديمية', 'layers', ''], ['مشاركة الرابط', 'share', ''], ['أرشفة', 'archive', 'danger']].map(function (m) { return '<button type="button" class="item ' + m[2] + '" role="menuitem">' + m[0] + ic(m[1], 's') + '</button>'; }).join('') + '</div></div>' +
      '<div class="ds-menuwrap"><button type="button" class="ds-btn primary sm" aria-haspopup="menu" aria-expanded="false" aria-controls="g-m2">' + ic('plus', 's') + 'إضافة درس</button>' +
      '<div class="ds-menu" id="g-m2" role="menu" hidden>' + [['درس فيديو', 'video'], ['ملف PDF', 'file'], ['اختبار قصير', 'quiz'], ['بث مباشر مجدول', 'live']].map(function (m) { return '<button type="button" class="item" role="menuitem">' + m[0] + ic(m[1], 's') + '</button>'; }).join('') + '</div></div></div>'],
    ['nav', 'التنقل', 'شريط سفلي بزر + مركزي للهاتف، وقائمة جانبية تنطوي للحاسوب', '<div class="ds-gal-side"><div class="ds-gal-phone"><nav class="ds-tabbar" aria-label="التنقل الرئيسي">' +
      '<a href="#nav" aria-current="page">' + ic('home') + 'الرئيسية</a><a href="#nav">' + ic('compass') + 'استكشف</a><button type="button" class="ds-fab" aria-label="إجراء سريع">' + ic('plus') + '</button><a href="#nav">' + ic('book') + 'كورساتي</a><a href="#nav">' + ic('user') + 'حسابي</a></nav></div>' +
      '<nav class="ds-side" id="g-side" aria-label="القائمة الجانبية"><button type="button" class="ds-icbtn" id="g-side-t" aria-expanded="true" aria-label="طيّ القائمة">' + ic('sidebar', 's') + '</button><span class="grp">الاستوديو</span>' +
      [['home', 'لوحتي', false, ''], ['layers', 'كورساتي', true, ''], ['users', 'الطلاب', false, ''], ['key', 'الأكواد', false, ''], ['msg', 'أسئلة الطلاب', false, '5']].map(function (a) { return '<a href="#nav"' + (a[2] ? ' aria-current="page"' : '') + ' aria-label="' + a[1] + '">' + ic(a[0], 's') + '<span class="lbl ds-grow">' + a[1] + '</span>' + (a[3] ? '<span class="ds-badge">' + a[3] + '</span>' : '') + '</a>'; }).join('') +
      '<span class="grp">عام</span><a href="#nav" aria-label="الإعدادات">' + ic('settings', 's') + '<span class="lbl">الإعدادات</span></a><a href="#nav" aria-label="خروج">' + ic('logout', 's') + '<span class="lbl">خروج</span></a></nav></div>'],
    ['empty', 'الحالات الفارغة', 'ماذا حدث + ماذا تفعل + زر يحل المشكلة', '<div class="ds-gal-grid">' +
      '<div class="ds-empty"><span class="ds-ico">' + ic('book', 'l') + '</span><b>لا كورسات بعد</b><span class="ds-t14 ds-m">ابدأ بكورس من تخصصك — كثير منها فيه دروس مجانية.</span><button type="button" class="ds-btn primary sm">' + ic('compass', 's') + 'استكشف الكورسات</button></div>' +
      '<div class="ds-empty"><span class="ds-ico danger">' + ic('warn', 'l') + '</span><b>تعذّر التحميل</b><span class="ds-t14 ds-m">الاتصال ضعيف. لم يضع شيء من تقدّمك.</span><button type="button" class="ds-btn secondary sm">' + ic('refresh', 's') + 'أعد المحاولة</button></div></div>']
  ];

  document.getElementById('ds-root').innerHTML =
    '<div class="ds-gal"><nav class="ds-gal-nav" aria-label="أقسام الدليل"><div class="ds-gal-brand"><span class="ds-logo">P</span>فارموسيا</div><div class="ds-gal-sub">دليل التصميم v2 · الخطوة 1</div>' +
    S.map(function (s, i) { return '<a href="#' + s[0] + '"><b>' + (i + 1) + '</b>' + s[1] + '</a>'; }).join('') + '</nav>' +
    '<main class="ds-gal-main"><div class="ds-gal-top"><div class="ds-grow"><h1>دليل التصميم v2</h1><p>كل مكوّن بكل حالاته، في الوضعين — الأساس الذي تُبنى عليه الشاشات القادمة</p></div>' +
    '<button type="button" class="ds-btn secondary sm" id="g-theme">' + ic('moon', 's') + '<span></span></button></div>' +
    S.map(function (s, i) { return sec(s[0], i + 1, s[1], s[2], s[3]); }).join('') + '</main></div>';
  DS.apply(document);

  var tb = document.getElementById('g-theme');
  function themeLabel() { tb.lastChild.textContent = html.dataset.theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'; }
  themeLabel();
  tb.addEventListener('click', function () { html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark'; set('theme', html.dataset.theme); themeLabel(); DS.haptic(); });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-seg],[data-chip],[data-opt],[data-demo],#g-side-t');
    if (!t) return;
    if (t.id === 'g-side-t') { var sd = document.getElementById('g-side'), mini = sd.classList.toggle('mini'); t.setAttribute('aria-expanded', String(!mini)); t.setAttribute('aria-label', mini ? 'توسيع القائمة' : 'طيّ القائمة'); return; }
    if (t.hasAttribute('data-demo')) { t.setAttribute('aria-busy', 'true'); var old = t.innerHTML; t.innerHTML = '<span class="ds-spin"></span>جارٍ الإرسال…'; setTimeout(function () { t.removeAttribute('aria-busy'); t.innerHTML = old; DS.haptic('ok'); }, 1400); return; }
    var grp = t.parentNode, attr = t.hasAttribute('data-seg') ? 'data-seg' : t.hasAttribute('data-chip') ? 'data-chip' : 'data-opt';
    grp.querySelectorAll('[' + attr + ']').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
    DS.haptic();
  });

  // code field: live length check (account-bound codes are 43 URL-safe characters)
  var code = document.getElementById('g-code'), box = document.getElementById('g-code-box'), hint = document.getElementById('g-code-h');
  code.addEventListener('input', function () {
    var v = code.value.trim(), ok = /^[A-Za-z0-9_-]{43}$/.test(v);
    box.classList.toggle('err', !!v && !ok);
    hint.className = 'ds-hint' + (!v ? '' : ok ? ' ok' : ' err');
    hint.textContent = !v ? 'الكود 43 حرفاً — انسخه كاملاً من رسالة الأستاذ' : ok ? 'الطول صحيح — جاهز للتفعيل' : 'الكود ناقص أو فيه رموز غير صحيحة (' + v.length + ' من 43)';
  });
  var bio = document.getElementById('g-bio'), bc = document.getElementById('g-bio-c');
  bio.addEventListener('input', function () { bc.textContent = bio.value.length + ' / 500'; });
  // OTP: digits only, auto-advance, backspace goes back, paste fills all
  var otp = Array.prototype.slice.call(document.querySelectorAll('[data-otp]')), oh = document.getElementById('g-otp-h');
  otp.forEach(function (el, i) {
    el.addEventListener('input', function () {
      var d = el.value.replace(/\D/g, '');
      if (d.length > 1) { d.split('').slice(0, 6 - i).forEach(function (c, k) { otp[i + k].value = c; }); (otp[Math.min(5, i + d.length)] || el).focus(); }
      else { el.value = d; if (d && otp[i + 1]) otp[i + 1].focus(); }
      var full = otp.every(function (o) { return o.value; });
      oh.className = 'ds-hint' + (full ? ' ok' : ''); oh.textContent = full ? 'اكتمل الرمز' : 'الإدخال ينتقل تلقائياً للخانة التالية';
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !el.value && otp[i - 1]) otp[i - 1].focus(); });
  });
})();
