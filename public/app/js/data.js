/* Pharmosia — illustrative prototype data.
   Every person, course, review and number below is SAMPLE content for the
   interface only. Nothing here is a real instructor, enrollment or payment.
   Text pairs are [arabic, english]. Contact handles are placeholders. */
'use strict';
window.DB = (function () {
  var disciplines = window.REF.disciplines;

  var doctors = [
    { id: 'd1', name: ['د. سارة الكاظمي', 'Dr. Sara Al-Kadhimi'], initials: 'سك', g: '', title: ['مدرّسة الأدوية السريرية', 'Lecturer, clinical pharmacology'], deg: ['دكتوراه في علم الأدوية', 'PhD, Pharmacology'], disc: 'pharm', uni: 'uob', years: 9,
      bio: ['أدرّس علم الأدوية وعلاج الأمراض لطلبة الصيدلة والطب منذ تسع سنوات. أبني كل كورس على حالات سريرية حقيقية وأسئلة امتحانات سابقة، مع ملخصات قابلة للطباعة وجلسة مراجعة أسبوعية.', 'I have taught pharmacology and therapeutics to pharmacy and medical students for nine years. Every course is built on real clinical cases and past exam questions, with printable summaries and a weekly review session.'],
      channel: { type: 'telegram', handle: '@sample_dr_sara' }, response: ['خلال ساعتين', 'within 2 hours'], hours: ['السبت–الخميس · ٤–٩ مساءً', 'Sat–Thu · 4–9 pm'],
      rating: 4.9, reviews: 312, students: 1840, courses: ['c1', 'c2', 'c8'], joined: '2026-02', cover: 'cv-indigo', langs: ['العربية، الإنكليزية', 'Arabic, English'],
      creds: [['عضو هيئة تدريس — كلية الصيدلة', 'Faculty member — College of Pharmacy'], ['بورد في الصيدلة السريرية', 'Clinical pharmacy board'], ['أكثر من ٤٠ ورقة مراجعة امتحانية', '40+ exam review papers']],
      terms: [['الاشتراك شخصي لحساب واحد، وأي مشاركة للكود تلغي الوصول.', 'One account per subscription; sharing the code cancels access.'], ['لا استرداد بعد مشاهدة أكثر من محاضرتين.', 'No refund after more than two lectures are watched.'], ['يُفعَّل الكود خلال ٢٤ ساعة من تأكيد الدفع.', 'Codes are issued within 24 h of payment confirmation.']] },
    { id: 'd2', name: ['د. علي الربيعي', 'Dr. Ali Al-Rubaie'], initials: 'عر', g: 'g2', title: ['اختصاص الأمراض الباطنية', 'Internal medicine specialist'], deg: ['بورد عربي — الباطنية', 'Arab Board, Internal Medicine'], disc: 'med', uni: 'mus', years: 12,
      bio: ['اختصاص أمراض باطنية ومدرّب سريري. كورساتي مركّزة على الفحص السريري، قراءة التحاليل وتخطيط القلب، والتحضير للامتحانات النهائية والبورد.', 'Internal medicine specialist and clinical tutor. My courses focus on clinical examination, reading labs and ECGs, and preparing for finals and board exams.'],
      channel: { type: 'whatsapp', handle: '+964 770 000 0000' }, response: ['خلال ٦ ساعات', 'within 6 hours'], hours: ['الأحد–الخميس · ٦–١٠ مساءً', 'Sun–Thu · 6–10 pm'],
      rating: 4.8, reviews: 527, students: 3120, courses: ['c3', 'c4'], joined: '2026-01', cover: 'cv-mint', langs: ['العربية، الإنكليزية', 'Arabic, English'],
      creds: [['مدرّب سريري في مستشفى تعليمي', 'Clinical tutor, teaching hospital'], ['خبرة ١٢ سنة', '12 years of experience']],
      terms: [['يُرسل الطالب صورة وصل الدفع مع اسم المستخدم في فارموسيا.', 'Send the payment receipt together with your Pharmosia username.'], ['مدة الوصول حتى نهاية السنة الدراسية.', 'Access lasts until the end of the academic year.']] },
    { id: 'd3', name: ['د. نور الحسيني', 'Dr. Noor Al-Husseini'], initials: 'نح', g: 'g4', title: ['مدرّسة جراحة الفم والأسنان', 'Lecturer, oral surgery'], deg: ['ماجستير جراحة الفم', 'MSc, Oral surgery'], disc: 'dent', uni: 'kufa', years: 7,
      bio: ['أشرح جراحة الفم والتشريح التطبيقي بأسلوب مرئي مع فيديوهات حالات وملفات رسم مبسطة.', 'I teach oral surgery and applied anatomy visually, with case videos and simplified diagram files.'],
      channel: { type: 'telegram', handle: '@sample_dr_noor' }, response: ['خلال ٣ ساعات', 'within 3 hours'], hours: ['يومياً · ٥–٩ مساءً', 'Daily · 5–9 pm'],
      rating: 4.7, reviews: 141, students: 760, courses: ['c5'], joined: '2026-03', cover: 'cv-rose', langs: ['العربية', 'Arabic'],
      creds: [['عضو هيئة تدريس — كلية طب الأسنان', 'Faculty member — College of Dentistry']], terms: [['الكود صالح لجهازين كحد أقصى.', 'Valid on up to two devices.']] },
    { id: 'd4', name: ['م. حيدر الجبوري', 'Eng. Haider Al-Jubouri'], initials: 'حج', g: 'g3', title: ['مدرّس هندسة البرمجيات', 'Software engineering lecturer'], deg: ['ماجستير علوم الحاسوب', 'MSc, Computer science'], disc: 'cs', uni: 'uot', years: 8,
      bio: ['أدرّس هياكل البيانات والخوارزميات وتطوير الويب بمشاريع عملية تُسلَّم أسبوعياً.', 'I teach data structures, algorithms and web development through weekly hands-on projects.'],
      channel: { type: 'telegram', handle: '@sample_haider' }, response: ['خلال ساعة', 'within 1 hour'], hours: ['يومياً · ٧–١١ مساءً', 'Daily · 7–11 pm'],
      rating: 4.9, reviews: 208, students: 1290, courses: ['c6', 'c9'], joined: '2026-02', cover: 'cv-slate', langs: ['العربية، الإنكليزية', 'Arabic, English'],
      creds: [['مطوّر برمجيات بخبرة صناعية', 'Industry software developer']], terms: [['يشمل الاشتراك مراجعة مشروعين.', 'Includes review of two projects.']] },
    { id: 'd5', name: ['د. زينب العبيدي', 'Dr. Zainab Al-Obaidi'], initials: 'زع', g: 'g5', title: ['مدرّسة تمريض الحالات الحرجة', 'Lecturer, critical care nursing'], deg: ['دكتوراه تمريض', 'PhD, Nursing'], disc: 'nurs', uni: 'babylon', years: 10,
      bio: ['تمريض الحالات الحرجة والإسعافات المتقدمة، بمحاكاة حالات وبروتوكولات معتمدة.', 'Critical care and advanced emergency nursing, taught through case simulations and standard protocols.'],
      channel: { type: 'whatsapp', handle: '+964 780 000 0000' }, response: ['خلال ٤ ساعات', 'within 4 hours'], hours: ['السبت–الأربعاء · ٤–٨ مساءً', 'Sat–Wed · 4–8 pm'],
      rating: 4.8, reviews: 96, students: 540, courses: ['c7'], joined: '2026-04', cover: 'cv-green', langs: ['العربية', 'Arabic'],
      creds: [['مدرّبة في وحدة العناية المركزة', 'ICU clinical instructor']], terms: [['الاشتراك غير قابل للتحويل لطالب آخر.', 'Subscriptions cannot be transferred.']] },
    { id: 'd6', name: ['د. مصطفى الشمري', 'Dr. Mustafa Al-Shammari'], initials: 'مش', g: 'g2', title: ['مدرّس القانون المدني', 'Lecturer, civil law'], deg: ['دكتوراه في القانون الخاص', 'PhD, Private law'], disc: 'law', uni: 'mosul', years: 11,
      bio: ['شرح القانون المدني العراقي مع قرارات قضائية وأسئلة وزارية محلولة.', 'Iraqi civil law explained with court decisions and solved ministerial questions.'],
      channel: { type: 'telegram', handle: '@sample_dr_mustafa' }, response: ['خلال يوم', 'within a day'], hours: ['الأحد–الخميس · ٥–٨ مساءً', 'Sun–Thu · 5–8 pm'],
      rating: 4.6, reviews: 74, students: 410, courses: ['c10'], joined: '2026-05', cover: 'cv-gold', langs: ['العربية', 'Arabic'],
      creds: [['محاضر في كلية القانون', 'Lecturer, College of Law']], terms: [['يتم التفعيل بعد التحقق من الدفع.', 'Activation after payment is verified.']] }
  ];

  function sec(t, items) { return { t: t, l: items }; }
  function L(t, k, d, p) { return { t: t, k: k, d: d, p: !!p }; }
  /* a lesson whose video is a YouTube link (played inside the platform with the same tools) */
  function YT(t, id, d) { return { t: t, k: 'video', d: d, p: true, src: { kind: 'yt', url: 'https://www.youtube.com/watch?v=' + id } }; }
  var curricula = {
    c1: [
      sec(['المقدمة ومبادئ علم الأدوية', 'Introduction & principles'], [L(['ما الذي ستتعلمه في هذا الكورس', 'What you will learn'], 'video', '06:20', 1), Object.assign(L(['الحرائك الدوائية: الامتصاص والتوزيع', 'Pharmacokinetics: absorption & distribution'], 'video', '28:40', 1), { ch: [{ s: 0, t: ['مقدمة', 'Introduction'] }, { s: 250, t: ['طرق الامتصاص', 'Routes of absorption'] }, { s: 690, t: ['التوافر الحيوي', 'Bioavailability'] }, { s: 1185, t: ['التوزيع وحجم التوزيع', 'Distribution & Vd'] }, { s: 1500, t: ['ملخص وأسئلة', 'Summary & questions'] }] }), L(['ملخص قابل للطباعة', 'Printable summary'], 'file', 'PDF · 12 ص'), L(['اختبار قصير ١', 'Quiz 1'], 'quiz', '10 أسئلة'), YT(['عيّنة: فيديو يوتيوب يُشغَّل داخل المنصة', 'Sample: a YouTube video playing in-app'], 'M7lc1UVf-VE', '04:00')]),
      sec(['أدوية الجهاز العصبي الذاتي', 'Autonomic drugs'], [L(['محفزات ومثبطات الكولين', 'Cholinergic agonists & antagonists'], 'video', '34:10'), L(['الأدرينالية وحاصرات بيتا', 'Adrenergics & beta-blockers'], 'video', '31:05'), L(['حالات سريرية محلولة', 'Solved clinical cases'], 'file', 'PDF · 18 ص'), L(['اختبار قصير ٢', 'Quiz 2'], 'quiz', '15 سؤال')]),
      sec(['أدوية القلب والأوعية', 'Cardiovascular drugs'], [L(['خافضات الضغط', 'Antihypertensives'], 'video', '41:22'), L(['مضادات التخثر', 'Anticoagulants'], 'video', '29:48'), L(['جدول مقارنة الأدوية', 'Drug comparison table'], 'file', 'PDF · 4 ص')]),
      sec(['المراجعة النهائية', 'Final review'], [L(['أسئلة سنوات سابقة', 'Past exam questions'], 'quiz', '60 سؤال'), L(['جلسة مراجعة مباشرة', 'Live review session'], 'video', '1:10:00')])
    ]
  };
  function genericCurriculum() {
    return [
      sec(['المقدمة والأساسيات', 'Introduction & foundations'], [L(['تعريف بالكورس وطريقة الدراسة', 'Course overview & study plan'], 'video', '07:30', 1), L(['المفاهيم الأساسية', 'Core concepts'], 'video', '24:10', 1), L(['ملف الملخص', 'Summary file'], 'file', 'PDF · 10 ص')]),
      sec(['الوحدة الأولى', 'Unit 1'], [L(['المحاضرة ١', 'Lecture 1'], 'video', '32:00'), L(['المحاضرة ٢', 'Lecture 2'], 'video', '29:15'), L(['اختبار الوحدة', 'Unit quiz'], 'quiz', '12 سؤال')]),
      sec(['الوحدة الثانية', 'Unit 2'], [L(['المحاضرة ٣', 'Lecture 3'], 'video', '35:40'), L(['تطبيقات وحالات', 'Applications & cases'], 'file', 'PDF · 16 ص'), L(['ملاحظات مكتوبة', 'Written notes'], 'text', '8 دقائق قراءة')]),
      sec(['المراجعة والامتحان التجريبي', 'Review & mock exam'], [L(['مراجعة شاملة', 'Full review'], 'video', '55:00'), L(['امتحان تجريبي', 'Mock exam'], 'quiz', '50 سؤال')])
    ];
  }

  var courses = [
    { id: 'c1', t: ['علم الأدوية ١ — الشامل للمرحلة الثالثة', 'Pharmacology I — complete, 3rd year'], doc: 'd1', disc: 'pharm', stage: 2, price: 35000, access: 240, lessons: 42, hours: 26, files: 18, quizzes: 9, rating: 4.9, rc: 214, students: 980, level: ['متوسط', 'Intermediate'], cover: 'cv-indigo', badge: 'best', updated: '2026-11', live: true },
    { id: 'c2', t: ['الصيدلة السريرية: حالات وأسئلة', 'Clinical pharmacy: cases & questions'], doc: 'd1', disc: 'pharm', stage: 4, price: 30000, access: 180, lessons: 28, hours: 17, files: 12, quizzes: 7, rating: 4.8, rc: 88, students: 520, level: ['متقدم', 'Advanced'], cover: 'cv-sky', badge: 'new', updated: '2026-11' },
    { id: 'c3', t: ['الباطنية: الفحص السريري خطوة بخطوة', 'Internal medicine: clinical exam step by step'], doc: 'd2', disc: 'med', stage: 4, price: 45000, access: 300, lessons: 56, hours: 38, files: 22, quizzes: 12, rating: 4.9, rc: 301, students: 1650, level: ['متوسط', 'Intermediate'], cover: 'cv-mint', badge: 'best', updated: '2026-10', live: true },
    { id: 'c4', t: ['تخطيط القلب ECG للمبتدئين', 'ECG for beginners'], doc: 'd2', disc: 'med', stage: 3, price: 0, access: 365, lessons: 14, hours: 6, files: 5, quizzes: 3, rating: 4.7, rc: 226, students: 1470, level: ['مبتدئ', 'Beginner'], cover: 'cv-rose', badge: 'free', updated: '2026-09' },
    { id: 'c5', t: ['جراحة الفم والتشريح التطبيقي', 'Oral surgery & applied anatomy'], doc: 'd3', disc: 'dent', stage: 3, price: 40000, access: 240, lessons: 36, hours: 22, files: 15, quizzes: 8, rating: 4.7, rc: 141, students: 760, level: ['متوسط', 'Intermediate'], cover: 'cv-gold', badge: 'new', updated: '2026-11' },
    { id: 'c6', t: ['هياكل البيانات والخوارزميات بلغة C++', 'Data structures & algorithms in C++'], doc: 'd4', disc: 'cs', stage: 1, price: 25000, access: 365, lessons: 48, hours: 30, files: 20, quizzes: 10, rating: 4.9, rc: 158, students: 870, level: ['متوسط', 'Intermediate'], cover: 'cv-slate', badge: 'best', updated: '2026-11' },
    { id: 'c7', t: ['تمريض الحالات الحرجة والعناية المركزة', 'Critical care & ICU nursing'], doc: 'd5', disc: 'nurs', stage: 3, price: 20000, access: 180, lessons: 30, hours: 18, files: 14, quizzes: 6, rating: 4.8, rc: 96, students: 540, level: ['متقدم', 'Advanced'], cover: 'cv-green', updated: '2026-10' },
    { id: 'c8', t: ['الكيمياء الصيدلانية — مراجعة نهائية', 'Pharmaceutical chemistry — final review'], doc: 'd1', disc: 'pharm', stage: 3, price: 15000, access: 90, lessons: 12, hours: 8, files: 6, quizzes: 4, rating: 4.8, rc: 10, students: 340, level: ['مراجعة', 'Review'], cover: 'cv-indigo', updated: '2026-11' },
    { id: 'c9', t: ['تطوير الويب: من الصفر إلى مشروع كامل', 'Web development: zero to full project'], doc: 'd4', disc: 'cs', stage: 2, price: 30000, access: 365, lessons: 40, hours: 28, files: 10, quizzes: 6, rating: 4.9, rc: 50, students: 420, level: ['مبتدئ', 'Beginner'], cover: 'cv-sky', badge: 'new', updated: '2026-11' },
    { id: 'c10', t: ['القانون المدني — الالتزامات', 'Civil law — obligations'], doc: 'd6', disc: 'law', stage: 1, price: 18000, access: 240, lessons: 24, hours: 15, files: 16, quizzes: 5, rating: 4.6, rc: 74, students: 410, level: ['متوسط', 'Intermediate'], cover: 'cv-gold', updated: '2026-10' }
  ];
  courses.forEach(function (c) {
    c.curr = curricula[c.id] || genericCurriculum();
    /* lesson tools the instructor controls (sample: c2 hides comments and allows MCQ + cases only) */
    c.tools = c.id === 'c2' ? { files: true, notes: true, qa: false, quiz: true, download: false, qtypes: ['mcq', 'multi'] } : { files: true, notes: true, qa: true, quiz: true, download: true, qtypes: ['mcq', 'multi', 'sa'] };
    c.outcomes = [['فهم المادة بعمق مع ربطها بالتطبيق العملي', 'Deep understanding linked to practice'], ['حل أسئلة السنوات السابقة بثقة', 'Solve past exam questions confidently'], ['ملخصات جاهزة للمراجعة قبل الامتحان', 'Ready summaries for pre-exam review'], ['متابعة مباشرة مع الأستاذ عبر قناة الكورس', 'Direct follow-up with the instructor via the course channel']];
    c.reqs = [['حساب فارموسيا موثّق', 'A verified Pharmosia account'], ['معرفة أساسية بمواد المرحلة السابقة', 'Basic knowledge of the previous year'], ['اتصال إنترنت لمشاهدة المحاضرات', 'Internet connection for streaming']];
  });

  var reviews = [
    { by: ['حسين م.', 'Hussein M.'], av: 'حم', g: 'g2', stars: 5, when: ['قبل ٣ أيام', '3 days ago'], c: 'c1', txt: ['شرح منظم جداً والملخصات أنقذتني قبل الامتحان. أنصح به بشدة.', 'Very organized and the summaries saved me before the exam. Highly recommended.'], reply: ['شكراً حسين، بالتوفيق في النهائي!', 'Thanks Hussein, good luck in finals!'] },
    { by: ['مريم ع.', 'Maryam A.'], av: 'مع', g: 'g4', stars: 5, when: ['قبل أسبوع', '1 week ago'], c: 'c1', txt: ['الحالات السريرية ممتازة وربطت المعلومة بالتطبيق.', 'Excellent clinical cases that connect theory to practice.'] },
    { by: ['أحمد ك.', 'Ahmed K.'], av: 'أك', g: 'g3', stars: 4, when: ['قبل أسبوعين', '2 weeks ago'], c: 'c3', txt: ['محتوى قوي، أتمنى زيادة فيديوهات الفحص العملي.', 'Strong content; I would like more practical exam videos.'], reply: ['ملاحظة مهمة، أضفنا ٤ فيديوهات جديدة هذا الأسبوع.', 'Great point — we added 4 new videos this week.'] },
    { by: ['فاطمة ح.', 'Fatima H.'], av: 'فح', g: 'g5', stars: 5, when: ['قبل شهر', '1 month ago'], c: 'c6', txt: ['أفضل شرح للخوارزميات بالعربي، والمشاريع الأسبوعية فرقت كثيراً.', 'Best algorithms explanation in Arabic; weekly projects made a big difference.'] }
  ];

  var live = [
    { slot: 'morning', when: ['الصباح · ٩:٠٠', 'Morning · 9:00'], t: ['مراجعة أدوية القلب', 'Cardio drugs review'], doc: 'd1', k: 'k-sky', icon: 'sunrise' },
    { slot: 'midday', when: ['الظهيرة · ١:٣٠', 'Midday · 1:30'], t: ['حالات ECG تفاعلية', 'Interactive ECG cases'], doc: 'd2', k: 'k-gold', icon: 'sun' },
    { slot: 'evening', when: ['المساء · ٨:٠٠', 'Evening · 8:00'], t: ['حل أسئلة الخوارزميات', 'Algorithms Q&A'], doc: 'd4', k: 'k-mint', icon: 'moon' }
  ];

  var notifications = [
    { k: 'k-mint', icon: 'checkc', t: ['تم تفعيل كورس علم الأدوية ١', 'Pharmacology I activated'], s: ['يمكنك البدء بالمشاهدة الآن', 'You can start watching now'], when: ['قبل ساعة', '1 h ago'], unread: true, link: '#course-c1' },
    { k: 'k-sky', icon: 'live', t: ['جلسة مباشرة اليوم ٨:٠٠ مساءً', 'Live session today 8:00 pm'], s: ['د. سارة الكاظمي · مراجعة أدوية القلب', 'Dr. Sara · cardio drugs review'], when: ['قبل ٣ ساعات', '3 h ago'], unread: true, link: '#home' },
    { k: 'k-gold', icon: 'file', t: ['ملف جديد في الوحدة الثانية', 'New file in Unit 2'], s: ['جدول مقارنة الأدوية · PDF', 'Drug comparison table · PDF'], when: ['أمس', 'Yesterday'], link: '#course-c1' },
    { k: 'k-rose', icon: 'clock', t: ['اشتراكك ينتهي خلال ١٤ يوماً', 'Subscription ends in 14 days'], s: ['الكيمياء الصيدلانية — مراجعة نهائية', 'Pharm. chemistry — final review'], when: ['قبل يومين', '2 days ago'], link: '#my' }
  ];

  return { disciplines: disciplines, universities: window.REF.universities, stages: window.REF.stages, doctors: doctors, courses: courses, reviews: reviews, live: live, notifications: notifications };
})();
