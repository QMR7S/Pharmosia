/* Pharmosia — question bank and assistant preview content.
   Questions are SAMPLE practice items written for the interface; "ministerial
   style" sets imitate the exam format and are not official ministry papers.
   Text pairs are [arabic, english]. */
'use strict';
window.LEARN = (function () {
  function Q(id, subj, q, opts, ans, why, lvl) { return { id: id, subj: subj, q: q, o: opts, a: ans, why: why, lvl: lvl || 1 }; }
  var PH = ['علم الأدوية', 'Pharmacology'], MED = ['الطب الباطني', 'Internal medicine'], PHY = ['الفسلجة', 'Physiology'], MIC = ['الأحياء المجهرية', 'Microbiology'];
  var questions = [
    Q('q1', PH, ['أيّ من الأدوية التالية حاصر بيتا غير انتقائي؟', 'Which of these is a non-selective beta blocker?'],
      [['بروبرانولول', 'Propranolol'], ['أتينولول', 'Atenolol'], ['ميتوبرولول', 'Metoprolol'], ['بيسوبرولول', 'Bisoprolol']], 0,
      ['البروبرانولول يحصر مستقبلات β1 وβ2 معاً، بينما الثلاثة الأخرى انتقائية لمستقبل β1 (القلب).', 'Propranolol blocks both β1 and β2; the other three are β1-selective (cardioselective).']),
    Q('q2', PH, ['ما الترياق المستخدم في التسمم بالباراسيتامول؟', 'What is the antidote for paracetamol overdose?'],
      [['النالوكسون', 'Naloxone'], ['N-أسيتيل سيستئين', 'N-acetylcysteine'], ['الفلومازينيل', 'Flumazenil'], ['الأتروبين', 'Atropine']], 1,
      ['N-أسيتيل سيستئين يعوّض الغلوتاثيون الذي يزيل السمّية عن المستقلب NAPQI. النالوكسون للأفيونات والفلومازينيل للبنزوديازيبينات.', 'N-acetylcysteine replenishes glutathione, which detoxifies the NAPQI metabolite. Naloxone is for opioids and flumazenil for benzodiazepines.']),
    Q('q3', PH, ['كيف يعمل الوارفارين؟', 'How does warfarin work?'],
      [['يثبّط الثرومبين مباشرة', 'Directly inhibits thrombin'], ['يثبّط إنزيم اختزال فيتامين K إيبوكسيد', 'Inhibits vitamin K epoxide reductase'], ['ينشّط مضاد الثرومبين III', 'Activates antithrombin III'], ['يثبّط تجمّع الصفائح', 'Inhibits platelet aggregation']], 1,
      ['بتثبيط VKORC1 يقلّ تكوين العوامل المعتمدة على فيتامين K: II وVII وIX وX. تنشيط مضاد الثرومبين III هو آلية الهيبارين.', 'By inhibiting VKORC1 it reduces vitamin K–dependent factors II, VII, IX and X. Activating antithrombin III is heparin’s mechanism.'], 2),
    Q('q4', PH, ['ما العلاج الأول للحساسية المفرطة (Anaphylaxis)؟', 'What is the first-line treatment for anaphylaxis?'],
      [['مضاد الهستامين وريدياً', 'IV antihistamine'], ['الأدرينالين في العضل', 'Intramuscular adrenaline (epinephrine)'], ['الهيدروكورتيزون', 'Hydrocortisone'], ['السالبيوتامول بالرذاذ', 'Nebulised salbutamol']], 1,
      ['الأدرينالين العضلي هو العلاج الأول المنقذ للحياة؛ مضادات الهستامين والستيرويدات علاج مساعد.', 'IM adrenaline is the first-line, life-saving treatment; antihistamines and steroids are adjuncts.']),
    Q('q5', PH, ['مريض يتناول مثبّط ACE وظهر لديه سعال جاف مزعج. ما البديل المناسب؟', 'A patient on an ACE inhibitor develops a troublesome dry cough. What is a suitable switch?'],
      [['حاصر مستقبلات الأنجيوتنسين (لوسارتان)', 'Angiotensin receptor blocker (losartan)'], ['مثبّط ACE آخر', 'A different ACE inhibitor'], ['إضافة شراب للسعال', 'Add a cough syrup'], ['إيقاف علاج الضغط', 'Stop antihypertensive treatment']], 0,
      ['السعال سببه تراكم البراديكينين مع مثبّطات ACE كصنف؛ حاصرات مستقبلات الأنجيوتنسين لا تسبّبه عادةً.', 'The cough comes from bradykinin build-up, a class effect of ACE inhibitors; ARBs usually don’t cause it.'], 2),
    Q('q6', MED, ['رجل عمره ٥٥ عاماً بألم صدري ضاغط لأكثر من ٢٠ دقيقة، وارتفاع ST في II وIII وaVF. أيّ شريان على الأرجح مسدود؟', 'A 55-year-old man has crushing chest pain for over 20 minutes with ST elevation in II, III and aVF. Which artery is most likely occluded?'],
      [['الشريان الأمامي النازل الأيسر', 'Left anterior descending'], ['الشريان التاجي الأيمن', 'Right coronary artery'], ['الشريان المنعطف الأيسر', 'Left circumflex'], ['الشريان الأبهر', 'Aorta']], 1,
      ['الاتجاهات II وIII وaVF تمثّل الجدار السفلي، ويغذّيه في أغلب الناس الشريان التاجي الأيمن.', 'Leads II, III and aVF show the inferior wall, supplied by the right coronary artery in most people.'], 2),
    Q('q7', MIC, ['ما أشيع مسبّب لذات الرئة المكتسبة من المجتمع لدى البالغين؟', 'What is the most common cause of community-acquired pneumonia in adults?'],
      [['المكوّرات العقدية الرئوية', 'Streptococcus pneumoniae'], ['الزائفة الزنجارية', 'Pseudomonas aeruginosa'], ['الإشريكية القولونية', 'Escherichia coli'], ['المكوّرات العنقودية الذهبية', 'Staphylococcus aureus']], 0,
      ['المكوّرات العقدية الرئوية هي المسبّب الأشيع؛ الزائفة أكثر ارتباطاً بالمستشفيات ونقص المناعة.', 'S. pneumoniae is the commonest cause; Pseudomonas is linked more to hospital settings and immunosuppression.']),
    Q('q8', PHY, ['ما المدى الطبيعي لنبض القلب للبالغ أثناء الراحة؟', 'What is the normal resting heart rate range for an adult?'],
      [['٤٠–٦٠ نبضة/دقيقة', '40–60 bpm'], ['٦٠–١٠٠ نبضة/دقيقة', '60–100 bpm'], ['١٠٠–١٤٠ نبضة/دقيقة', '100–140 bpm'], ['١٤٠–١٨٠ نبضة/دقيقة', '140–180 bpm']], 1,
      ['المدى الطبيعي ٦٠–١٠٠؛ أقل من ٦٠ بطء وأكثر من ١٠٠ تسرّع، مع استثناءات كالرياضيين.', '60–100 is normal; below 60 is bradycardia and above 100 tachycardia, with exceptions such as athletes.']),
    Q('q9', PHY, ['أين يقع منظّم ضربات القلب الطبيعي؟', 'Where is the heart’s natural pacemaker?'],
      [['العقدة الأذينية البطينية', 'Atrioventricular node'], ['العقدة الجيبية الأذينية', 'Sinoatrial node'], ['حزمة هيس', 'Bundle of His'], ['ألياف بركنجي', 'Purkinje fibres']], 1,
      ['العقدة الجيبية الأذينية في الأذين الأيمن تمتلك أعلى معدل إزالة استقطاب تلقائي، فتقود النظم.', 'The SA node in the right atrium has the fastest spontaneous depolarisation, so it sets the rhythm.']),
    Q('q10', MED, ['امرأة بعطش وتبوّل متكرر وفقدان وزن، وسكر عشوائي ٢٥٠ ملغ/دل مع أعراض. ماذا يعني ذلك؟', 'A woman has thirst, frequent urination and weight loss, with a random glucose of 250 mg/dL and symptoms. What does this indicate?'],
      [['يكفي لتشخيص السكري', 'Enough to diagnose diabetes'], ['طبيعي بعد الأكل', 'Normal after a meal'], ['يحتاج ٣ قراءات صيامية أولاً', 'Needs 3 fasting readings first'], ['يدل على نقص سكر', 'Indicates hypoglycaemia']], 0,
      ['سكر عشوائي ≥٢٠٠ ملغ/دل مع أعراض كلاسيكية يكفي لتشخيص السكري.', 'A random glucose ≥200 mg/dL with classic symptoms is enough to diagnose diabetes.'], 2)
  ];
  var sets = [
    { id: 'g-pharm1', type: 'general', disc: 'pharm', subj: PH, t: ['أساسيات علم الأدوية', 'Pharmacology essentials'], qs: ['q1', 'q2', 'q3', 'q4'], lvl: 1 },
    { id: 'g-phys1', type: 'general', disc: 'med', subj: PHY, t: ['الفسلجة القلبية', 'Cardiac physiology'], qs: ['q8', 'q9'], lvl: 1 },
    { id: 'g-micro1', type: 'general', disc: 'lab', subj: MIC, t: ['الأحياء المجهرية السريرية', 'Clinical microbiology'], qs: ['q7'], lvl: 1 },
    { id: 'm-2025', type: 'ministerial', disc: 'pharm', subj: PH, t: ['نموذج بأسلوب الوزاري — علم الأدوية', 'Ministerial-style paper — Pharmacology'], qs: ['q2', 'q3', 'q5', 'q1', 'q4'], lvl: 2, year: 2025 },
    { id: 'm-2024', type: 'ministerial', disc: 'med', subj: MED, t: ['نموذج بأسلوب الوزاري — الباطنية', 'Ministerial-style paper — Medicine'], qs: ['q6', 'q10', 'q8', 'q7'], lvl: 2, year: 2024 },
    { id: 'c-cardio', type: 'cases', disc: 'med', subj: MED, t: ['حالات قلبية', 'Cardiac cases'], qs: ['q6', 'q5'], lvl: 3 },
    { id: 'c-endo', type: 'cases', disc: 'med', subj: MED, t: ['حالات الغدد والسكري', 'Endocrine & diabetes cases'], qs: ['q10'], lvl: 2 },
    { id: 'c-emerg', type: 'cases', disc: 'pharm', subj: PH, t: ['حالات طوارئ دوائية', 'Drug emergency cases'], qs: ['q4', 'q2'], lvl: 3 }
  ];
  var prompts = [
    { k: 'explain', t: ['اشرح لي آلية عمل الوارفارين ببساطة', 'Explain how warfarin works, simply'],
      r: ['**الوارفارين** مضاد تخثّر يعمل بتثبيط إنزيم اختزال فيتامين K إيبوكسيد (VKORC1).\n\n• بدونه لا يُعاد تدوير فيتامين K، فيقلّ تكوين عوامل التخثّر II وVII وIX وX.\n• يُتابع أثره بفحص **INR**.\n• تأثيره يتأخر أياماً، ويتداخل مع أدوية وأطعمة كثيرة (مثل الخضار الورقية الغنية بفيتامين K).\n\nهل تريد أن أختبرك بسؤالين عنه؟', '**Warfarin** is an anticoagulant that inhibits vitamin K epoxide reductase (VKORC1).\n\n• Without it vitamin K isn’t recycled, so clotting factors II, VII, IX and X fall.\n• Its effect is monitored with the **INR**.\n• It takes days to work and interacts with many drugs and foods (e.g. vitamin K–rich leafy greens).\n\nShall I quiz you with two questions on it?'] },
    { k: 'summary', t: ['لخّص لي الحرائك الدوائية في نقاط', 'Summarise pharmacokinetics in bullet points'],
      r: ['**الحرائك الدوائية = ما يفعله الجسم بالدواء (ADME):**\n\n• **الامتصاص:** انتقال الدواء إلى الدم؛ يتأثر بطريق الإعطاء والذوبانية.\n• **التوزيع:** انتشاره في الأنسجة؛ يتأثر بالارتباط بالبروتين وحجم التوزيع.\n• **الاستقلاب:** غالباً في الكبد (إنزيمات CYP450).\n• **الإطراح:** غالباً عبر الكلى؛ يحدد عمر النصف.\n\nنصيحة: اربط كل مرحلة بمثال دواء من محاضرتك.', '**Pharmacokinetics = what the body does to the drug (ADME):**\n\n• **Absorption:** entry into the blood; depends on route and solubility.\n• **Distribution:** spread to tissues; depends on protein binding and volume of distribution.\n• **Metabolism:** mostly hepatic (CYP450 enzymes).\n• **Excretion:** mostly renal; sets the half-life.\n\nTip: link each step to a drug example from your lecture.'] },
    { k: 'quiz', t: ['اختبرني بسؤال في الصيدلة', 'Quiz me with a pharmacy question'],
      r: ['**سؤال:** ما الترياق المستخدم في التسمم بالباراسيتامول؟\n\nأ) النالوكسون\nب) N-أسيتيل سيستئين\nج) الفلومازينيل\n\nفكّر بالإجابة ثم افتح **بنك الأسئلة** لتتدرّب وتُحفظ نتيجتك في «تقدّمي».', '**Question:** What is the antidote for paracetamol overdose?\n\nA) Naloxone\nB) N-acetylcysteine\nC) Flumazenil\n\nThink it through, then open the **Question bank** to practise and save your score to My progress.'] },
    { k: 'plan', t: ['ضع لي خطة مراجعة لأسبوع الامتحان', 'Make me a revision plan for exam week'],
      r: ['**خطة ٧ أيام (ساعتان يومياً على الأقل):**\n\n• **اليوم ١–٢:** مراجعة الملخصات وتحديد الوحدات الأضعف من «تقدّمي».\n• **اليوم ٣–٤:** حل أسئلة الوحدات الضعيفة في بنك الأسئلة.\n• **اليوم ٥:** نموذج كامل بأسلوب الوزاري بوقت محدد.\n• **اليوم ٦:** مراجعة الأخطاء فقط.\n• **اليوم ٧:** راحة خفيفة ومراجعة سريعة.\n\nأستطيع في النسخة الحية بناء الخطة من تقدّمك الفعلي.', '**7-day plan (at least 2 hours a day):**\n\n• **Days 1–2:** review summaries and find your weakest units in My progress.\n• **Days 3–4:** practise those units in the Question bank.\n• **Day 5:** a full timed ministerial-style paper.\n• **Day 6:** review your mistakes only.\n• **Day 7:** light review and rest.\n\nIn the live app I can build this from your real progress.'] }
  ];
  return { questions: questions, sets: sets, prompts: prompts };
})();
