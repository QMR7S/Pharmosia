/* Pharmosia — lecture questions.
   Question model (written by the instructor in the studio, or sample data here):
     { id, k: 'mcq' | 'multi' | 'sa', q, desc?, o?: [..], a?: [correct indices], why?, model? (short answer), stats?: [answers per option] }
   Text fields are either a plain string (instructor-written) or an [arabic, english] pair (samples). */
'use strict';
window.PH_LECTURE = (function () {
  var TYPES = [
    ['mcq', ['اختيار من متعدد', 'Multiple choice'], 'quiz', 'MCQ', 'k-indigo'],
    ['multi', ['إجابات متعددة', 'Multiple answers'], 'cards', 'MA', 'k-gold'],
    ['sa', ['إجابة قصيرة', 'Short answer'], 'edit', 'S.A', 'k-mint']
  ];
  var PHARM = [
    { id: 'p1', k: 'mcq', q: ['أيّ مما يلي يصف الحرائك الدوائية (Pharmacokinetics)؟', 'Which best describes pharmacokinetics?'],
      o: [['ما يفعله الدواء بالجسم', 'What the drug does to the body'], ['ما يفعله الجسم بالدواء', 'What the body does to the drug'], ['آلية ارتباط الدواء بالمستقبل', 'How a drug binds its receptor'], ['الآثار الجانبية فقط', 'Side effects only']], a: [1],
      why: ['الحرائك الدوائية = الامتصاص والتوزيع والاستقلاب والإطراح (ADME)، أي ما يفعله الجسم بالدواء.', 'Pharmacokinetics = absorption, distribution, metabolism and excretion (ADME) — what the body does to the drug.'], stats: [38, 212, 41, 9] },
    { id: 'p2', k: 'multi', q: ['أيّ العوامل التالية تزيد امتصاص الدواء الفموي؟ (اختر كل ما ينطبق)', 'Which factors increase oral drug absorption? (select all that apply)'],
      o: [['الذوبانية الجيدة في الدهون', 'Good lipid solubility'], ['مساحة سطح امتصاص كبيرة', 'A large absorptive surface'], ['الاستقلاب الكبدي الأول المرتفع', 'High first-pass metabolism'], ['تدفق دم جيد لموضع الامتصاص', 'Good blood flow to the site']], a: [0, 1, 3],
      why: ['الذوبانية في الدهون والمساحة الكبيرة وتدفق الدم تزيد الامتصاص. أما الاستقلاب الأول فيقلّل التوافر الحيوي ولا يزيد الامتصاص.', 'Lipid solubility, a large surface and good blood flow increase absorption. First-pass metabolism lowers bioavailability instead.'], stats: [176, 158, 47, 131] },
    { id: 'p3', k: 'mcq', desc: ['امرأة عمرها 68 سنة تتناول الوارفارين، بدأت حديثاً بمضاد حيوي، وظهرت لديها كدمات ونزف لثة. INR = 5.8.', 'A 68-year-old woman on warfarin recently started an antibiotic and now has bruising and gum bleeding. INR = 5.8.'],
      q: ['ما التفسير الأرجح لارتفاع INR؟', 'What most likely raised the INR?'],
      o: [['تداخل دوائي يثبّط استقلاب الوارفارين', 'An interaction inhibiting warfarin metabolism'], ['نقص الجرعة', 'Under-dosing'], ['زيادة فيتامين K في الغذاء', 'More dietary vitamin K'], ['خطأ مخبري دائماً', 'Always a lab error']], a: [0],
      why: ['بعض المضادات الحيوية تثبّط إنزيمات CYP فيرتفع مستوى الوارفارين. يُوقف مؤقتاً ويُقيَّم النزف ويُعطى فيتامين K حسب الحالة.', 'Some antibiotics inhibit CYP enzymes and raise warfarin levels. Hold it, assess the bleeding and give vitamin K as needed.'], stats: [189, 22, 31, 8] },
    { id: 'p4', k: 'sa', q: ['اكتب تعريفاً مختصراً لعمر النصف (t½).', 'Give a short definition of half-life (t½).'],
      model: ['الزمن اللازم لانخفاض تركيز الدواء في البلازما إلى النصف.', 'The time needed for the plasma drug concentration to fall by half.'],
      why: ['بعد 4–5 أعمار نصف يصل الدواء إلى الحالة المستقرة أو يُطرح تقريباً بالكامل.', 'After 4–5 half-lives a drug reaches steady state, or is almost fully eliminated.'], stats: [164, 58] }
  ];
  var GENERIC = [
    { id: 'g1', k: 'mcq', q: ['ما الهدف الأساسي لهذه المحاضرة؟', 'What is the main goal of this lecture?'], o: [['بناء الأساس للمفاهيم القادمة', 'Build the base for upcoming concepts'], ['مراجعة الامتحان النهائي', 'Review the final exam'], ['حل أسئلة الوزاري فقط', 'Ministerial questions only'], ['لا شيء مما سبق', 'None of these']], a: [0],
      why: ['المحاضرات الأولى تبني الأساس الذي تعتمد عليه بقية المواضيع.', 'Early lectures build the base the later topics rely on.'], stats: [120, 14, 9, 6] },
    { id: 'g2', k: 'multi', q: ['أيّ العادات التالية تحسّن التذكّر بعد المحاضرة؟', 'Which habits improve recall after a lecture?'], o: [['المراجعة في اليوم نفسه', 'Same-day review'], ['حل أسئلة قصيرة', 'Answering short questions'], ['تأجيل المراجعة للأسبوع الأخير', 'Leaving review to the last week']], a: [0, 1],
      why: ['المراجعة المبكرة والاسترجاع النشط يقوّيان الذاكرة طويلة الأمد.', 'Early review and active recall strengthen long-term memory.'], stats: [98, 87, 12] },
    { id: 'g3', k: 'sa', q: ['اكتب أهم فكرة خرجت بها من هذه المحاضرة.', 'Write the key idea you took from this lecture.'], model: ['قارن إجابتك بملخص الأستاذ في ملف المحاضرة.', 'Compare your answer with the instructor’s summary in the lecture file.'], stats: [70, 21] }
  ];
  /* questions for one lesson: the instructor's own, otherwise samples; filtered by the allowed types */
  function forLesson(c, key, allowed, lesson) {
    /* a server lesson (live mode) only ever shows its own questions — never the sample bank */
    if (lesson && lesson.lid) return (lesson.qs || []).filter(function (x) { return !allowed || !allowed.length || allowed.indexOf(x.k) >= 0; });
    var own = lesson && lesson.qs && lesson.qs.length ? lesson.qs : null;
    var base = own || (c && (c.disc === 'pharm' || c.disc === 'med') ? PHARM : GENERIC);
    var ok = allowed && allowed.length ? allowed : TYPES.map(function (t) { return t[0]; });
    return base.filter(function (x) { return ok.indexOf(x.k) >= 0; });
  }
  function type(k) { return TYPES.find(function (t) { return t[0] === k; }) || TYPES[0]; }
  /* is the student's answer right? (short answers are self-checked) */
  function check(q, picked) {
    if (q.k === 'sa') return null;
    var a = (q.a || []).slice().sort().join(','), p = (picked || []).slice().sort().join(',');
    return a === p;
  }
  return { TYPES: TYPES, forLesson: forLesson, type: type, check: check };
})();
