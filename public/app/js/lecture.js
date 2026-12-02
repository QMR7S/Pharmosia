/* Pharmosia — lecture questions (sample data for the preview).
   Instructors choose which question types appear under each lesson:
   mcq (multiple choice) · tf (true / false) · short (short answer, self-checked)
   · case (a clinical case with follow-up questions). Text pairs are [arabic, english]. */
'use strict';
window.PH_LECTURE = (function () {
  var TYPES = [
    ['mcq', ['اختيار من متعدد', 'Multiple choice'], 'quiz'],
    ['tf', ['صح أم خطأ', 'True / false'], 'checkc'],
    ['short', ['إجابة قصيرة', 'Short answer'], 'edit'],
    ['case', ['حالة سريرية', 'Clinical case'], 'stethoscope']
  ];
  var PHARM = [
    { k: 'mcq', q: ['أيّ مما يلي يصف الحرائك الدوائية (Pharmacokinetics)؟', 'Which best describes pharmacokinetics?'],
      o: [['ما يفعله الدواء بالجسم', 'What the drug does to the body'], ['ما يفعله الجسم بالدواء', 'What the body does to the drug'], ['آلية ارتباط الدواء بالمستقبل', 'How a drug binds its receptor'], ['الآثار الجانبية فقط', 'Side effects only']], a: 1,
      why: ['الحرائك الدوائية = الامتصاص والتوزيع والاستقلاب والإطراح، أي ما يفعله الجسم بالدواء.', 'Pharmacokinetics = absorption, distribution, metabolism and excretion — what the body does to the drug.'] },
    { k: 'tf', q: ['الأدوية الذوّابة في الدهون تعبر الحاجز الدموي الدماغي بسهولة أكبر.', 'Lipid-soluble drugs cross the blood–brain barrier more easily.'], a: true,
      why: ['صحيح — الذوبانية في الدهون تسهّل العبور عبر الأغشية الخلوية.', 'True — lipid solubility eases passage across cell membranes.'] },
    { k: 'mcq', q: ['ما الذي يقلّل التوافر الحيوي الفموي لدواء ما؟', 'What reduces the oral bioavailability of a drug?'],
      o: [['الاستقلاب الكبدي الأول (First-pass)', 'Hepatic first-pass metabolism'], ['الحقن الوريدي', 'IV injection'], ['زيادة الجرعة', 'A higher dose'], ['ارتفاع الألبومين', 'High albumin']], a: 0,
      why: ['الدواء الفموي يمر بالكبد قبل الدورة الدموية العامة فيُستقلب جزء منه.', 'Oral drugs pass the liver before reaching the circulation, so part is metabolised first.'] },
    { k: 'short', q: ['اكتب تعريفاً مختصراً لعمر النصف (t½).', 'Give a short definition of half-life (t½).'],
      model: ['الزمن اللازم لانخفاض تركيز الدواء في البلازما إلى النصف.', 'The time needed for the plasma drug concentration to fall by half.'] },
    { k: 'case', stem: ['امرأة عمرها 68 سنة تتناول الوارفارين، بدأت حديثاً بمضاد حيوي، وظهرت لديها كدمات ونزف لثة. INR = 5.8.', 'A 68-year-old woman on warfarin recently started an antibiotic and now has bruising and gum bleeding. INR = 5.8.'],
      sub: [
        { q: ['ما التفسير الأرجح لارتفاع INR؟', 'What most likely raised the INR?'], o: [['تداخل دوائي يثبّط استقلاب الوارفارين', 'An interaction inhibiting warfarin metabolism'], ['نقص الجرعة', 'Under-dosing'], ['زيادة فيتامين K في الغذاء', 'More dietary vitamin K'], ['خطأ مخبري دائماً', 'Always a lab error']], a: 0 },
        { q: ['ما الخطوة الأولى المناسبة؟', 'What is the appropriate first step?'], o: [['إيقاف الوارفارين مؤقتاً وتقييم النزف', 'Hold warfarin and assess the bleeding'], ['مضاعفة الجرعة', 'Double the dose'], ['إضافة أسبرين', 'Add aspirin'], ['لا شيء', 'Nothing']], a: 0 }
      ],
      why: ['بعض المضادات الحيوية تثبّط إنزيمات CYP فيرتفع مستوى الوارفارين. يُوقف مؤقتاً ويُعطى فيتامين K حسب شدة النزف وقيمة INR.', 'Some antibiotics inhibit CYP enzymes and raise warfarin levels. Hold it and give vitamin K depending on bleeding and INR.'] }
  ];
  var GENERIC = [
    { k: 'mcq', q: ['ما الهدف الأساسي لهذه المحاضرة؟', 'What is the main goal of this lecture?'], o: [['بناء الأساس للمفاهيم القادمة', 'Build the base for upcoming concepts'], ['مراجعة الامتحان النهائي', 'Review the final exam'], ['حل أسئلة الوزاري فقط', 'Ministerial questions only'], ['لا شيء مما سبق', 'None of these']], a: 0,
      why: ['المحاضرات الأولى تبني الأساس الذي تعتمد عليه بقية الوحدات.', 'Early lectures build the base the later units rely on.'] },
    { k: 'tf', q: ['مراجعة الملاحظات بعد المحاضرة مباشرة تحسّن التذكّر.', 'Reviewing notes right after a lecture improves recall.'], a: true,
      why: ['صحيح — المراجعة المبكرة تقوّي الذاكرة طويلة الأمد.', 'True — early review strengthens long-term memory.'] },
    { k: 'short', q: ['اكتب أهم فكرة خرجت بها من هذه المحاضرة.', 'Write the key idea you took from this lecture.'], model: ['قارن إجابتك بملخص الأستاذ في ملفات المحاضرة.', 'Compare your answer with the instructor’s summary in the lecture files.'] }
  ];
  function forLesson(c, key, allowed) {
    var base = c && (c.disc === 'pharm' || c.disc === 'med') ? PHARM : GENERIC;
    var ok = allowed && allowed.length ? allowed : TYPES.map(function (t) { return t[0]; });
    return base.filter(function (x) { return ok.indexOf(x.k) >= 0; });
  }
  return { TYPES: TYPES, forLesson: forLesson };
})();
