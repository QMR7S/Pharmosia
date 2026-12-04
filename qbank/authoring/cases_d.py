# Staged cases: Case Files topics 39–56 (original wording).

case("cf.leuprolide", 48, "GnRH agonist for metastatic prostate cancer", "ناهض GnRH لسرطان البروستات المنتشر",
     "oncology", "الأورام والغدد", 4, 2, ["CFP|Case 39", "KAT|Ch 37", "BNF|Leuprorelin acetate"],
     "A 67-year-old man with metastatic prostate cancer (painful spinal metastases) is to start depot leuprorelin.",
     steps=[
         step("الآلية", 4, "How does a continuously given GnRH agonist reduce testosterone?", [
             ("Continuous (non-pulsatile) stimulation down-regulates pituitary GnRH receptors → ↓ LH/FSH → castrate testosterone", "Correct. Pulsatile GnRH would stimulate gonadotrophins (used in infertility)."),
             ("Blocks androgen receptors", "Bicalutamide/enzalutamide."),
             ("Inhibits 5α-reductase", "Finasteride."),
             ("Inhibits CYP17", "Abiraterone.")], ref="KAT|Ch 37"),
         step("التوهج", 4, "What is the 'flare' and how is it prevented?", [
             ("An initial LH/testosterone surge in the first 1–2 weeks can worsen bone pain/cord compression; give an anti-androgen (e.g. bicalutamide) starting before and for ~3 weeks after", "Correct."),
             ("A skin reaction at the injection site; prevent with ice", "No."),
             ("Hypoglycaemia; prevent with glucose", "No."),
             ("Hot flushes; prevent with testosterone", "Testosterone would feed the cancer.")], ref="BNF|Leuprorelin acetate"),
         step("الآثار", 4, "Which long-term effects of androgen deprivation are expected? (Select ALL that apply.)", [
             ("Hot flushes and loss of libido/erectile dysfunction", "Correct."),
             ("Osteoporosis — consider bone protection", "Correct."),
             ("Metabolic syndrome, weight gain and increased CV risk", "Correct."),
             ("Polycythaemia", "Incorrect. Anaemia is more typical."),
             ("Gynaecomastia never occurs", "Incorrect. It can occur.")], multi=3, ref="KAT|Ch 37")],
     summary=["Continuous GnRH agonists (leuprorelin, goserelin) → chemical castration; pulsatile GnRH stimulates.",
              "Flare: cover with an anti-androgen; GnRH antagonists (degarelix) have no flare.",
              "Other uses: endometriosis, fibroids, precocious puberty, breast cancer."])

case("cf.clomiphene", 49, "Clomifene for anovulatory infertility", "الكلوميفين لعقم عدم الإباضة",
     "endocrine", "الغدد والتناسل", 4, 2, ["CFP|Case 40", "KAT|Ch 40", "BNF|Clomifene citrate"],
     "A 28-year-old woman has irregular cycles and anovulation confirmed by low mid-luteal progesterone. Her husband's semen analysis is normal and tubes are patent.",
     steps=[
         step("الآلية", 4, "How does clomifene induce ovulation?", [
             ("Selective oestrogen-receptor modulator that blocks hypothalamic oestrogen feedback → ↑ GnRH → ↑ FSH/LH → follicle development", "Correct."),
             ("Direct FSH agonist", "Recombinant FSH."),
             ("Aromatase inhibitor", "Letrozole (also used off-label for ovulation induction)."),
             ("Progesterone antagonist", "Mifepristone.")], ref="KAT|Ch 40"),
         step("المخاطر", 4, "Which risks must she be counselled about? (Select ALL that apply.)", [
             ("Multiple pregnancy", "Correct."),
             ("Ovarian hyperstimulation syndrome", "Correct. Ultrasound monitoring is advised at least in the first cycle."),
             ("Visual disturbances — stop and seek review", "Correct."),
             ("Permanent infertility", "Incorrect."),
             ("Severe hypoglycaemia", "Incorrect.")], multi=3, ref="BNF|Clomifene citrate"),
         step("المدة", 4, "Which statement about the course of treatment is correct?", [
             ("Usually 50 mg daily for 5 days early in the cycle (from day 2), for up to 6 cycles", "Correct. Longer use may increase ovarian cancer risk."),
             ("Daily continuously for 2 years", "No."),
             ("A single injection", "Oral."),
             ("Started only after a positive pregnancy test", "No.")], ref="BNF|Clomifene citrate")],
     summary=["Clomifene: SERM antagonizing hypothalamic oestrogen feedback → ↑ FSH/LH.",
              "Risks: multiple pregnancy, OHSS, visual symptoms, hot flushes; ≤ 6 cycles.",
              "Letrozole (aromatase inhibitor) is an alternative, especially in PCOS."])

case("cf.cushing", 50, "Cushing syndrome and glucocorticoid pharmacology", "متلازمة كوشينغ وفارماكولوجيا الستيرويدات السكرية",
     "endocrine", "الغدد الصم", 4, 2, ["CFP|Case 41", "KAT|Ch 39", "BNF|Corticosteroids"],
     "A 45-year-old man has central obesity, purple striae, proximal myopathy, easy bruising, hypertension and hyperglycaemia. Investigations confirm an ACTH-secreting pituitary adenoma (Cushing disease).",
     steps=[
         step("الفسيولوجيا", 4, "Which statement about the HPA axis is correct?", [
             ("ACTH stimulates adrenal cortisol synthesis; cortisol feeds back to suppress CRH and ACTH", "Correct."),
             ("Aldosterone secretion depends mainly on ACTH", "Mainly angiotensin II and K⁺."),
             ("Cortisol stimulates ACTH release", "It suppresses it."),
             ("Dexamethasone cannot suppress normal ACTH", "Low-dose dexamethasone suppresses normal cortisol.")], ref="KAT|Ch 39"),
         step("الأدوية", 4, "If surgery is delayed, which drugs reduce cortisol synthesis? (Select ALL that apply.)", [
             ("Metyrapone (11β-hydroxylase inhibitor)", "Correct."),
             ("Ketoconazole/osilodrostat (steroidogenesis inhibitors)", "Correct."),
             ("Mifepristone blocks glucocorticoid receptors (alternative mechanism)", "Correct (receptor antagonism rather than synthesis inhibition)."),
             ("Fludrocortisone", "Incorrect. A mineralocorticoid agonist."),
             ("Prednisolone", "Incorrect. Adds glucocorticoid.")], multi=3, ref="KAT|Ch 39"),
         step("الستيرويد الخارجي", 4, "Exogenous steroid therapy causes the same picture. Which advice is correct when a patient has taken prednisolone 20 mg daily for 3 months?", [
             ("Do not stop abruptly — taper; carry a steroid card; increase dose during intercurrent illness ('sick-day rules')", "Correct. HPA suppression → risk of adrenal crisis."),
             ("Stop immediately when symptoms improve", "Risk of adrenal crisis."),
             ("Take it at bedtime to mimic the circadian rhythm", "Morning dosing mimics the natural peak and reduces suppression."),
             ("No bone protection is ever needed", "Consider bisphosphonate if ≥ 3 months (esp. ≥ 65 y or high risk).")], ref="BNF|Corticosteroids")],
     summary=["Cushing: excess glucocorticoid (exogenous most common).",
              "Steroidogenesis inhibitors: metyrapone, ketoconazole, osilodrostat; mifepristone blocks receptors.",
              "Long-term steroids: taper, steroid card, sick-day rules, bone protection, monitor glucose/BP."])

case("cf.levothyroxine", 51, "Hypothyroidism and levothyroxine", "قصور الغدة الدرقية والليفوثيروكسين",
     "endocrine", "الغدد الصم", 3, 1, ["CFP|Case 42", "KAT|Ch 38", "BNF|Levothyroxine sodium"],
     "A 44-year-old woman has fatigue, weight gain, cold intolerance and constipation. TSH 18 mU/L, free T4 low. She takes calcium carbonate and ferrous sulfate. Levothyroxine is started.",
     labs=[["TSH", "18 mU/L", "0.4–4.0", "H"], ["Free T4", "7 pmol/L", "10–22", "L"]],
     steps=[
         step("الجرعة", 4, "How should therapy be started and monitored?", [
             ("Start ~1.6 µg/kg/day in a healthy younger adult (25–50 µg in elderly/IHD), check TSH 6–8 weeks after each change", "Correct. T4 half-life ≈ 7 days; steady state in ~6 weeks."),
             ("Check TSH after 3 days", "Too early."),
             ("Start at full dose in a patient with angina", "Risk of precipitating ischaemia."),
             ("Adjust dose by symptoms only", "TSH guides therapy.")], ref="BNF|Levothyroxine sodium"),
         step("الامتصاص", 4, "Which counselling points about absorption are correct? (Select ALL that apply.)", [
             ("Take on an empty stomach, 30–60 minutes before breakfast", "Correct."),
             ("Separate from calcium and iron by at least 4 hours", "Correct. They bind levothyroxine."),
             ("PPIs and coffee can reduce absorption", "Correct."),
             ("Take with milk to protect the stomach", "Incorrect."),
             ("Double the dose if she feels tired", "Incorrect.")], multi=3, ref="BNF|Levothyroxine sodium"),
         step("الإفراط", 4, "Which findings suggest over-replacement?", [
             ("Suppressed TSH with palpitations, tremor, weight loss — risk of AF and osteoporosis", "Correct."),
             ("High TSH and weight gain", "Under-replacement."),
             ("Bradycardia and constipation", "Under-replacement."),
             ("Low free T4", "Under-replacement.")], ref="KAT|Ch 38")],
     summary=["Levothyroxine (T4) is converted to active T3 peripherally; long half-life.",
              "Empty stomach; separate from Ca, Fe, PPIs; TSH 6–8 weeks after changes.",
              "Enzyme inducers and pregnancy increase requirements (increase dose by ~25–30% in pregnancy)."])

case("cf.dka", 52, "Diabetic ketoacidosis in a child", "الحماض الكيتوني السكري لدى طفل",
     "endocrine", "الغدد الصم", 5, 3, ["CFP|Case 43", "KAT|Ch 41", "BNFC|Diabetic ketoacidosis"],
     "A 12-year-old (40 kg) presents with 2 weeks of polyuria, polydipsia and weight loss, now vomiting with abdominal pain and deep sighing respirations.",
     vitals=[["HR", "128/min", True], ["RR", "30/min (Kussmaul)", True]],
     labs=[["Glucose", "28 mmol/L", "4–7", "H"], ["pH", "7.08", "7.35–7.45", "L"], ["Bicarbonate", "7 mmol/L", "22–29", "L"], ["Ketones (blood)", "5.8 mmol/L", "<0.6", "H"], ["Potassium", "5.4 mmol/L", "3.5–5.5", ""]],
     steps=[
         step("الأولوية", 4, "What is the correct order of initial management?", [
             ("Cautious IV 0.9% saline rehydration, then fixed-rate IV insulin infusion (0.05–0.1 unit/kg/h) started 1–2 h after fluids in children, with K⁺ added to fluids", "Correct (paediatric DKA guidance)."),
             ("IV insulin bolus immediately before fluids", "Bolus insulin increases cerebral oedema risk in children."),
             ("IV sodium bicarbonate first", "Not routine; may worsen outcomes."),
             ("Subcutaneous long-acting insulin only", "Not for DKA.")], ref="BNFC|Diabetic ketoacidosis"),
         step("البوتاسيوم", 4, "Why must potassium be added even though K⁺ is 5.4 mmol/L?", [
             ("Total body K⁺ is depleted; insulin drives K⁺ into cells and levels fall rapidly", "Correct."),
             ("Potassium lowers glucose", "No."),
             ("The lab value is falsely high from haemolysis only", "Not the reason."),
             ("Potassium prevents cerebral oedema", "No.")], ref="KAT|Ch 41"),
         step("المضاعفات", 4, "Which signs suggest cerebral oedema during treatment? (Select ALL that apply.)", [
             ("Headache and falling level of consciousness", "Correct."),
             ("Bradycardia with rising BP", "Correct."),
             ("Irritability, vomiting, abnormal pupils", "Correct. Treat with mannitol or hypertonic saline."),
             ("Gradual fall of glucose by 3 mmol/L/h", "Incorrect. That is an appropriate rate."),
             ("Improving pH", "Incorrect.")], multi=3, ref="BNFC|Diabetic ketoacidosis")],
     summary=["DKA: hyperglycaemia + ketonaemia + acidosis (pH < 7.3 or HCO₃⁻ < 15).",
              "Fluids → fixed-rate insulin (no bolus in children) → add K⁺ → add glucose when < 14 mmol/L.",
              "Watch for cerebral oedema, hypokalaemia, hypoglycaemia."])

case("cf.osteoporosis", 53, "Postmenopausal osteoporosis and alendronate", "هشاشة العظام بعد سن اليأس والأليندرونات",
     "endocrine", "العظام والكالسيوم", 4, 1, ["CFP|Case 44", "KAT|Ch 42", "BNF|Alendronic acid"],
     "A 66-year-old woman had a wrist fracture after a minor fall. DXA T-score −2.9 at the hip. Calcium and vitamin D are adequate. Alendronic acid 70 mg weekly is prescribed.",
     steps=[
         step("الآلية", 4, "How do bisphosphonates work?", [
             ("Bind hydroxyapatite and inhibit osteoclast-mediated bone resorption (nitrogen-containing ones inhibit farnesyl pyrophosphate synthase)", "Correct."),
             ("Stimulate osteoblasts directly", "Teriparatide (intermittent PTH analogue) is anabolic."),
             ("Act as oestrogen receptor agonists in bone", "Raloxifene (SERM)."),
             ("Inhibit RANKL", "Denosumab.")], ref="KAT|Ch 42"),
         step("طريقة الأخذ", 4, "Which instructions are correct? (Select ALL that apply.)", [
             ("Swallow whole with a full glass of plain water on an empty stomach, 30 min before food/other drugs", "Correct."),
             ("Stay upright (sitting or standing) for at least 30 minutes", "Correct. Prevents oesophagitis/ulcers."),
             ("Report jaw pain or dental problems; maintain dental hygiene", "Correct. Osteonecrosis of the jaw."),
             ("Take with milk or orange juice", "Incorrect. Calcium and food abolish absorption."),
             ("Lie down after the dose", "Incorrect.")], multi=3, ref="BNF|Alendronic acid"),
         step("المضاعفات", 4, "After several years she develops thigh pain. What should be considered?", [
             ("Atypical femoral fracture — assess and consider a drug holiday", "Correct. Review after 5 years of oral therapy."),
             ("Hypercalcaemia", "Bisphosphonates lower calcium."),
             ("Gout", "Unrelated."),
             ("Statin myopathy only", "Must exclude atypical fracture.")], ref="BNF|Alendronic acid")],
     summary=["Bisphosphonates inhibit osteoclasts; strict administration rules.",
              "Rare: osteonecrosis of the jaw, atypical femoral fracture; review at 5 years.",
              "Alternatives: denosumab (RANKL mAb), raloxifene, teriparatide/romosozumab (anabolic)."])

case("cf.pcos", 54, "Polycystic ovary syndrome", "متلازمة تكيس المبايض",
     "endocrine", "الغدد والتناسل", 4, 2, ["CFP|Case 45", "KAT|Ch 40", "BNF|Polycystic ovary syndrome"],
     "A 22-year-old woman with obesity (BMI 33) has hirsutism, acne and cycles every 2–3 months. Ultrasound shows polycystic ovaries. She does not want pregnancy now.",
     steps=[
         step("التحكم بالدورة", 4, "Which first-line option regulates cycles and improves hirsutism, and protects the endometrium?", [
             ("A combined oral contraceptive (lowers ovarian androgens, raises SHBG)", "Correct. Co-cyprindiol for severe acne/hirsutism, with VTE caution."),
             ("Clomifene", "For ovulation induction when pregnancy is desired."),
             ("Testosterone gel", "Would worsen hyperandrogenism."),
             ("Levothyroxine", "Not indicated.")], ref="BNF|Polycystic ovary syndrome"),
         step("الميتفورمين", 4, "Which statements about metformin in PCOS are correct? (Select ALL that apply.)", [
             ("Improves insulin resistance and may help weight and cycle regularity", "Correct."),
             ("Lifestyle change and weight loss are the foundation of treatment", "Correct."),
             ("GI upset is common — titrate slowly with food", "Correct."),
             ("It causes hypoglycaemia in non-diabetic women", "Incorrect. Metformin alone does not cause hypoglycaemia."),
             ("It is a strong anti-androgen", "Incorrect.")], multi=3, ref="KAT|Ch 41"),
         step("الشعر", 4, "Which drug is a topical option for facial hirsutism?", [
             ("Eflornithine cream (inhibits ornithine decarboxylase in hair follicles)", "Correct."),
             ("Minoxidil", "Causes hair growth."),
             ("Topical testosterone", "No."),
             ("Topical corticosteroid", "No.")], ref="BNF|Polycystic ovary syndrome")],
     summary=["PCOS: hyperandrogenism, oligo-ovulation, polycystic ovaries; insulin resistance.",
              "COC for cycles/hirsutism; metformin + lifestyle for metabolic features; letrozole/clomifene for fertility.",
              "Anti-androgens (spironolactone, cyproterone) need contraception — feminize a male fetus."])

case("cf.coamoxiclav", 55, "Co-amoxiclav for pneumonia", "الكو-أموكسيكلاف لعلاج ذات الرئة",
     "infection", "الأمراض المعدية", 4, 2, ["CFP|Case 46", "KAT|Ch 43", "BNF|Co-amoxiclav"],
     "A 48-year-old man with COPD has community-acquired pneumonia. Sputum grows β-lactamase-producing Haemophilus influenzae. He is switched to co-amoxiclav.",
     steps=[
         step("الكلافيولانات", 4, "Why is clavulanic acid added?", [
             ("It irreversibly inhibits many β-lactamases, protecting amoxicillin", "Correct. It has little antibacterial activity itself."),
             ("It inhibits protein synthesis", "No."),
             ("It slows renal excretion of amoxicillin", "Probenecid does that."),
             ("It is active against MRSA", "No — MRSA has altered PBP2a.")], ref="KAT|Ch 43"),
         step("الآلية", 4, "How do β-lactams kill bacteria?", [
             ("Bind penicillin-binding proteins (transpeptidases), blocking peptidoglycan cross-linking → autolysis", "Correct. Bactericidal; time-dependent killing."),
             ("Bind D-Ala-D-Ala directly", "Vancomycin."),
             ("Inhibit DNA gyrase", "Fluoroquinolones."),
             ("Bind 50S ribosome", "Macrolides.")], ref="KAT|Ch 43"),
         step("آثار جانبية", 4, "Which adverse effects are associated with co-amoxiclav? (Select ALL that apply.)", [
             ("Cholestatic jaundice (more than with amoxicillin alone)", "Correct."),
             ("Diarrhoea and C. difficile infection", "Correct."),
             ("Hypersensitivity, including anaphylaxis", "Correct."),
             ("Red man syndrome", "Incorrect. Vancomycin."),
             ("Tendon rupture", "Incorrect. Fluoroquinolones.")], multi=3, ref="BNF|Co-amoxiclav")],
     summary=["β-lactams inhibit PBPs; resistance by β-lactamases, altered PBPs (MRSA, penicillin-resistant pneumococcus), porins.",
              "Inhibitors: clavulanate, tazobactam, sulbactam, avibactam.",
              "Co-amoxiclav: cholestatic jaundice, C. difficile."])

case("cf.shingles", 56, "Herpes zoster and aciclovir", "الحزام الناري والأسيكلوفير",
     "infection", "الأمراض المعدية", 4, 2, ["CFP|Case 47", "KAT|Ch 49", "BNF|Herpes zoster"],
     "A 58-year-old man has a painful vesicular rash in a band over the right T6 dermatome, started 36 hours ago. eGFR 42.",
     steps=[
         step("الآلية", 4, "How does aciclovir act selectively on infected cells?", [
             ("Viral thymidine kinase phosphorylates it; cellular kinases form aciclovir triphosphate, which inhibits viral DNA polymerase and terminates the chain", "Correct."),
             ("Inhibits neuraminidase", "Oseltamivir."),
             ("Blocks viral uncoating (M2)", "Amantadine."),
             ("Inhibits reverse transcriptase", "HIV NRTIs.")], ref="KAT|Ch 49"),
         step("الجرعة", 4, "Which statements are correct? (Select ALL that apply.)", [
             ("Start within 72 hours of rash onset (oral aciclovir 800 mg five times daily or valaciclovir/famciclovir for 7 days)", "Correct."),
             ("Reduce the dose in renal impairment and keep well hydrated", "Correct. Crystal nephropathy and neurotoxicity."),
             ("Valaciclovir is a prodrug with better oral bioavailability", "Correct."),
             ("Aciclovir eradicates latent virus from ganglia", "Incorrect. It does not eliminate latency."),
             ("Resistant HSV with thymidine-kinase deficiency responds to ganciclovir", "Incorrect. Use foscarnet (does not need TK).")], multi=3, ref="BNF|Herpes zoster"),
         step("الوقاية", 4, "What prevents shingles in older adults?", [
             ("Recombinant zoster vaccine (Shingrix)", "Correct."),
             ("Daily aciclovir in all over-50s", "Not recommended."),
             ("Varicella immunoglobulin for everyone", "Only for susceptible high-risk contacts."),
             ("Oseltamivir", "Influenza.")], ref="BNF|Herpes zoster")],
     summary=["Aciclovir: activated by viral TK → inhibits viral DNA polymerase.",
              "Ganciclovir for CMV (myelosuppression); foscarnet for TK-deficient resistant HSV (nephrotoxic, ↓Ca/Mg).",
              "Dose-adjust in renal impairment; hydrate."])

case("cf.tinea", 57, "Superficial fungal infections", "الالتهابات الفطرية السطحية",
     "infection", "الأمراض المعدية والجلد", 3, 1, ["CFP|Case 48", "KAT|Ch 48", "BNF|Fungal infections"],
     "A 4-year-old boy has an itchy, red, scaly annular patch with central clearing on his arm (tinea corporis). The family also asks about his grandmother's oral thrush from an inhaled steroid.",
     steps=[
         step("علاج الحلقة", 4, "Which topical treatment is appropriate for tinea corporis?", [
             ("A topical azole (clotrimazole, miconazole) or terbinafine cream for 2–4 weeks", "Correct."),
             ("Nystatin cream", "Nystatin is effective for Candida, NOT dermatophytes."),
             ("Topical hydrocortisone alone", "Steroid alone worsens fungal infection (tinea incognito)."),
             ("Topical antibiotic", "Not bacterial.")], ref="BNF|Fungal infections"),
         step("الآليات", 4, "Match each antifungal to its mechanism. Which are correct? (Select ALL that apply.)", [
             ("Polyenes (nystatin, amphotericin) bind ergosterol and form membrane pores", "Correct."),
             ("Azoles inhibit 14α-demethylase (lanosterol → ergosterol)", "Correct."),
             ("Terbinafine inhibits squalene epoxidase", "Correct."),
             ("Echinocandins inhibit ergosterol synthesis", "Incorrect. They inhibit β-1,3-glucan synthase (cell wall)."),
             ("Griseofulvin inhibits squalene epoxidase", "Incorrect. It disrupts microtubules (mitotic spindle).")], multi=3, ref="KAT|Ch 48"),
         step("الفموي", 4, "When is oral antifungal therapy needed for dermatophytes?", [
             ("Scalp (tinea capitis) and nail infections — e.g. terbinafine; topical agents do not penetrate", "Correct."),
             ("Every small body patch", "Topical is sufficient."),
             ("Never in children", "Tinea capitis needs oral therapy."),
             ("Only for oral thrush", "Oral thrush uses nystatin/miconazole gel.")], ref="BNF|Fungal infections")],
     summary=["Dermatophytes: azoles or terbinafine topically; oral terbinafine/griseofulvin for scalp and nails.",
              "Nystatin: Candida only, not absorbed orally.",
              "Mechanisms: polyenes (ergosterol pores), azoles (14α-demethylase), allylamines (squalene epoxidase), echinocandins (glucan synthase)."])

case("cf.5fu", 58, "Topical fluorouracil and antimetabolites", "الفلورويوراسيل الموضعي ومضادات الاستقلاب",
     "oncology", "الأورام", 4, 2, ["CFP|Case 49", "KAT|Ch 54", "BNF|Fluorouracil"],
     "A 66-year-old man with multiple actinic keratoses on his scalp is prescribed fluorouracil 5% cream. His brother is receiving IV 5-FU for colorectal cancer.",
     steps=[
         step("الآلية", 4, "How does 5-FU work?", [
             ("Converted to FdUMP, which inhibits thymidylate synthase → thymidine-less death; also incorporated into RNA", "Correct."),
             ("Inhibits dihydrofolate reductase", "Methotrexate."),
             ("Alkylates DNA guanine N7", "Alkylating agents (cyclophosphamide)."),
             ("Inhibits topoisomerase II", "Etoposide, doxorubicin.")], ref="KAT|Ch 54"),
         step("الكريم", 4, "Which counselling about the cream is correct? (Select ALL that apply.)", [
             ("Expect redness, crusting and erosion — the treated area looks worse before it heals", "Correct."),
             ("Avoid sun exposure during treatment", "Correct."),
             ("Wash hands after application; avoid eyes and mucous membranes", "Correct."),
             ("Apply to the whole body daily", "Incorrect."),
             ("Stop at the first sign of redness", "Incorrect. Redness is expected.")], multi=3, ref="BNF|Fluorouracil"),
         step("الجهازي", 4, "Which gene deficiency causes severe toxicity with systemic 5-FU/capecitabine?", [
             ("Dihydropyrimidine dehydrogenase (DPD) — test before treatment", "Correct."),
             ("TPMT", "Azathioprine/mercaptopurine."),
             ("G6PD", "Oxidant drugs (primaquine, rasburicase)."),
             ("CYP2C19", "Clopidogrel.")], ref="BNF|Fluorouracil")],
     summary=["5-FU: thymidylate synthase inhibitor (S-phase); leucovorin enhances effect; capecitabine is the oral prodrug.",
              "Test DPD before systemic fluoropyrimidines.",
              "Systemic toxicity: mucositis, diarrhoea, myelosuppression, hand–foot syndrome."])

case("cf.paclitaxel", 59, "Taxanes and plant alkaloids", "التاكسانات وقلويدات النبات",
     "oncology", "الأورام", 4, 2, ["CFP|Case 50", "KAT|Ch 54", "BNF|Paclitaxel"],
     "A 60-year-old woman with recurrent ovarian cancer is to receive paclitaxel with carboplatin.",
     steps=[
         step("الآلية", 4, "How does paclitaxel kill cells?", [
             ("Stabilizes microtubules (prevents depolymerization) → mitotic arrest in M phase", "Correct."),
             ("Prevents microtubule polymerization", "Vinca alkaloids (vincristine, vinblastine)."),
             ("Inhibits topoisomerase I", "Irinotecan, topotecan."),
             ("Cross-links DNA", "Platinum agents.")], ref="KAT|Ch 54"),
         step("التحضير", 4, "Which premedication is given to prevent hypersensitivity reactions (vehicle Cremophor)?", [
             ("Dexamethasone + an H₁ antagonist (chlorphenamine) + an H₂ antagonist", "Correct."),
             ("Naloxone", "No."),
             ("Mesna", "For ifosfamide/cyclophosphamide bladder toxicity."),
             ("Leucovorin", "Methotrexate rescue.")], ref="BNF|Paclitaxel"),
         step("السمّيات", 4, "Match the toxicity correctly. (Select ALL that apply.)", [
             ("Paclitaxel — peripheral neuropathy, neutropenia, alopecia", "Correct."),
             ("Vincristine — neurotoxicity (fatal if given intrathecally)", "Correct."),
             ("Cisplatin — nephrotoxicity and ototoxicity", "Correct."),
             ("Bleomycin — haemorrhagic cystitis", "Incorrect. Bleomycin → pulmonary fibrosis; cyclophosphamide → cystitis."),
             ("Doxorubicin — pulmonary fibrosis", "Incorrect. Doxorubicin → cardiotoxicity.")], multi=3, ref="KAT|Ch 54")],
     summary=["Taxanes stabilize, vinca alkaloids destabilize microtubules (M phase).",
              "Paclitaxel: premedicate (steroid + H₁ + H₂); neuropathy.",
              "Classic toxicities: doxorubicin–heart, bleomycin–lung, cisplatin–kidney/ear, cyclophosphamide–bladder, vincristine–nerves."])

case("cf.tamoxifen", 60, "Tamoxifen in ER-positive breast cancer", "التاموكسيفين في سرطان الثدي الإيجابي لمستقبلات الإستروجين",
     "oncology", "الأورام", 4, 2, ["CFP|Case 51", "KAT|Ch 40, 54", "BNF|Tamoxifen"],
     "A 45-year-old premenopausal woman with ER-positive breast cancer begins adjuvant tamoxifen after surgery. She takes paroxetine for hot flushes and depression.",
     steps=[
         step("الآلية", 4, "Tamoxifen is a SERM. Which tissue effects are correct?", [
             ("Antagonist in breast; partial agonist in endometrium and bone", "Correct. Hence endometrial cancer risk and bone preservation in postmenopausal women."),
             ("Agonist in breast; antagonist in bone", "Reversed."),
             ("Pure antagonist everywhere", "That is fulvestrant (SERD)."),
             ("Aromatase inhibitor", "Letrozole/anastrozole — for postmenopausal women.")], ref="KAT|Ch 40"),
         step("التداخل", 4, "Why should paroxetine be changed?", [
             ("Paroxetine strongly inhibits CYP2D6, reducing conversion of tamoxifen to its active metabolite endoxifen", "Correct. Prefer venlafaxine or citalopram."),
             ("Paroxetine increases tamoxifen toxicity", "It reduces efficacy."),
             ("Paroxetine causes endometrial cancer", "No."),
             ("No interaction exists", "Clinically relevant interaction.")], ref="BNF|Tamoxifen"),
         step("المخاطر", 4, "Which risks should she be warned about? (Select ALL that apply.)", [
             ("Venous thromboembolism", "Correct."),
             ("Endometrial cancer — report abnormal vaginal bleeding", "Correct."),
             ("Hot flushes", "Correct."),
             ("Osteoporosis in postmenopausal women as its main toxicity", "Incorrect. Aromatase inhibitors cause bone loss; tamoxifen preserves bone after menopause."),
             ("Hyperkalaemia", "Incorrect.")], multi=3, ref="BNF|Tamoxifen")],
     summary=["Tamoxifen (SERM): breast antagonist, endometrial/bone agonist; active metabolite via CYP2D6.",
              "Risks: VTE, endometrial cancer, hot flushes; avoid strong CYP2D6 inhibitors.",
              "Aromatase inhibitors (postmenopausal): arthralgia, osteoporosis."])

case("cf.methanol", 61, "Methanol poisoning", "التسمم بالميثانول",
     "toxicology", "السموم والطوارئ", 4, 3, ["CFP|Case 52", "KAT|Ch 23, 58", "BNF|Poisoning"],
     "A 22-year-old man drank homemade spirit 18 hours ago. He now has blurred 'snowfield' vision, abdominal pain and rapid breathing.",
     labs=[["pH", "7.05", "7.35–7.45", "L"], ["Anion gap", "28 mmol/L", "8–16", "H"], ["Osmolal gap", "35 mOsm/kg", "<10", "H"]],
     steps=[
         step("الآلية", 4, "Why is methanol toxic?", [
             ("Alcohol dehydrogenase converts it to formaldehyde then formic acid, causing acidosis and optic nerve damage", "Correct."),
             ("Methanol itself directly blinds", "The metabolites are toxic."),
             ("It is converted to oxalate", "Ethylene glycol → oxalate (renal failure, hypocalcaemia)."),
             ("It blocks cytochrome oxidase like cyanide", "Formic acid inhibits cytochrome oxidase, but via metabolism.")], ref="KAT|Ch 23"),
         step("الترياق", 4, "Which treatments are appropriate? (Select ALL that apply.)", [
             ("Fomepizole (or IV ethanol) — competitive inhibition of alcohol dehydrogenase", "Correct."),
             ("Haemodialysis — removes methanol and formate, corrects acidosis", "Correct."),
             ("Folinic acid — enhances formate metabolism", "Correct."),
             ("Disulfiram", "Incorrect."),
             ("Naloxone", "Incorrect.")], multi=3, ref="BNF|Poisoning"),
         step("الإيثانول", 4, "Why does IV ethanol work as an antidote?", [
             ("Ethanol has a much higher affinity for alcohol dehydrogenase and competitively blocks methanol metabolism", "Correct."),
             ("It increases renal methanol excretion", "No."),
             ("It neutralizes formic acid", "No."),
             ("It induces CYP2E1 to clear methanol", "No.")], ref="KAT|Ch 23")],
     summary=["Toxic alcohols: high anion gap + osmolal gap acidosis.",
              "Methanol → formic acid (blindness); ethylene glycol → oxalate (renal failure, hypocalcaemia).",
              "Fomepizole/ethanol, haemodialysis; folinic acid (methanol), thiamine/pyridoxine (ethylene glycol)."])

case("cf.lead", 62, "Lead poisoning in a child", "التسمم بالرصاص لدى طفل",
     "toxicology", "السموم والطوارئ", 4, 2, ["CFP|Case 53", "KAT|Ch 57", "BNF|Poisoning"],
     "A 5-year-old boy living in an old house with peeling paint has abdominal pain, constipation, irritability and anaemia. Blood shows basophilic stippling and a high lead level.",
     steps=[
         step("الآلية", 4, "Why does lead cause anaemia?", [
             ("Inhibits δ-aminolaevulinic acid dehydratase and ferrochelatase in haem synthesis (↑ protoporphyrin)", "Correct."),
             ("Causes B₁₂ malabsorption", "No."),
             ("Haemolysis by oxidant stress only", "Not the main mechanism."),
             ("Bone-marrow aplasia", "No.")], ref="KAT|Ch 57"),
         step("المخلبات", 4, "Which chelators are used for lead? (Select ALL that apply.)", [
             ("Succimer (DMSA) — oral, for moderate levels", "Correct."),
             ("Dimercaprol (BAL) followed by sodium calcium edetate — for encephalopathy/very high levels", "Correct."),
             ("Removal from the source of exposure", "Correct."),
             ("Deferoxamine", "Incorrect. Iron."),
             ("Penicillamine as first choice for acute encephalopathy", "Incorrect.")], multi=3, ref="KAT|Ch 57"),
         step("المطابقة", 4, "Match the poison and the chelator/antidote. Which pairing is correct?", [
             ("Iron — desferrioxamine; copper (Wilson) — penicillamine/trientine; arsenic/mercury — dimercaprol", "Correct."),
             ("Iron — EDTA", "Desferrioxamine."),
             ("Lead — desferrioxamine", "No."),
             ("Mercury — fomepizole", "No.")], ref="KAT|Ch 57")],
     summary=["Lead: anaemia (basophilic stippling), abdominal colic, neuropathy (wrist drop), encephalopathy in children.",
              "Chelation: succimer; BAL + CaNa₂EDTA when severe; remove exposure.",
              "Never use Na₂EDTA (hypocalcaemia) — use calcium disodium EDTA."])

case("cf.contraception", 63, "Choosing long-acting reversible contraception", "اختيار وسيلة منع حمل طويلة المفعول",
     "obstetrics", "النسائية", 4, 2, ["CFP|Case 54", "KAT|Ch 40", "BNF|Contraceptives, hormonal"],
     "A 25-year-old woman wants reliable long-term but reversible contraception. She has migraine with aura and takes carbamazepine for epilepsy.",
     steps=[
         step("موانع الحبوب المركبة", 4, "Why is the combined pill unsuitable for her?", [
             ("Migraine with aura raises stroke risk with oestrogen (UKMEC 4), and carbamazepine induces enzymes that reduce efficacy", "Correct."),
             ("Combined pills cause epilepsy", "No."),
             ("She is too young", "No."),
             ("It is not reversible", "It is.")], ref="BNF|Contraceptives, hormonal"),
         step("الأفضل", 4, "Which methods are reliable despite carbamazepine? (Select ALL that apply.)", [
             ("Copper IUD", "Correct. Non-hormonal."),
             ("Levonorgestrel IUS", "Correct. Local action, not affected by enzyme inducers."),
             ("Medroxyprogesterone acetate injection", "Correct. Not significantly affected by inducers."),
             ("Progestogen-only implant", "Incorrect. Efficacy reduced by enzyme inducers."),
             ("Progestogen-only pill", "Incorrect. Reduced efficacy.")], multi=3, ref="BNF|Contraceptives, hormonal"),
         step("الطوارئ", 4, "She later needs emergency contraception while still on carbamazepine. What is preferred?", [
             ("Copper IUD (most effective); if hormonal, levonorgestrel 3 mg (double dose)", "Correct. Ulipristal is not recommended with inducers."),
             ("Ulipristal at normal dose", "Reduced efficacy with enzyme inducers."),
             ("Nothing is effective", "Copper IUD works."),
             ("A single combined pill", "Not a valid method.")], ref="BNF|Contraceptives, hormonal")],
     summary=["UKMEC: migraine with aura = 4 for combined hormonal contraception.",
              "Enzyme inducers reduce pills, patch, ring and implant efficacy; IUD/IUS and DMPA are unaffected.",
              "Emergency: Cu-IUD best; LNG 3 mg with inducers; ulipristal not with inducers."])

case("cf.incontinence", 64, "Urge incontinence and overactive bladder", "سلس البول الإلحاحي وفرط نشاط المثانة",
     "urology", "المسالك البولية", 4, 2, ["CFP|Case 55", "KAT|Ch 8", "BNF|Urinary frequency, enuresis, and incontinence"],
     "A 72-year-old woman has sudden urgency and leaks before reaching the toilet, with frequency and nocturia. Bladder training has helped only partially. She has mild cognitive impairment and constipation.",
     steps=[
         step("الآلية", 4, "How do antimuscarinics (e.g. oxybutynin, solifenacin) help?", [
             ("Block M₃ receptors on the detrusor, reducing involuntary contractions", "Correct."),
             ("Contract the urethral sphincter via α₁", "α-agonists."),
             ("Stimulate β₃ receptors", "Mirabegron."),
             ("Increase urine production", "No.")], ref="KAT|Ch 8"),
         step("الاختيار لها", 4, "Given her cognitive impairment, which is the best choice?", [
             ("Mirabegron (β₃ agonist) — avoids anticholinergic cognitive burden (check BP)", "Correct."),
             ("Oxybutynin — highest anticholinergic burden", "Crosses the BBB; worsens cognition in the elderly."),
             ("Bethanechol", "Muscarinic agonist — for urinary retention."),
             ("Tamsulosin", "For male LUTS from BPH.")], ref="BNF|Urinary frequency, enuresis, and incontinence"),
         step("الأنواع", 4, "Which statements about incontinence types are correct? (Select ALL that apply.)", [
             ("Stress incontinence — first-line pelvic floor muscle training; duloxetine is a second-line drug option", "Correct."),
             ("Overflow incontinence may be worsened by antimuscarinics", "Correct."),
             ("Desmopressin can reduce nocturia/nocturnal enuresis but risks hyponatraemia", "Correct."),
             ("Antimuscarinics are safe in angle-closure glaucoma", "Incorrect."),
             ("Diuretics improve urge incontinence", "Incorrect.")], multi=3, ref="BNF|Urinary frequency, enuresis, and incontinence")],
     summary=["Urge/OAB: bladder training → antimuscarinic or mirabegron; botulinum toxin for refractory cases.",
              "Prefer low-CNS-penetration options in the elderly (trospium, mirabegron).",
              "Stress: pelvic floor training; overflow: treat cause (avoid antimuscarinics)."])

case("cf.obesity", 65, "Pharmacotherapy for obesity", "العلاج الدوائي للسمنة",
     "endocrine", "الغدد والاستقلاب", 4, 2, ["CFP|Case 56", "BNF|Obesity"],
     "A 35-year-old woman with BMI 32 and a strong family history of type 2 diabetes asks about weight-loss medicines after 6 months of diet and exercise with little effect.",
     steps=[
         step("الأورليستات", 4, "How does orlistat work?", [
             ("Inhibits gastric and pancreatic lipases, reducing absorption of dietary fat by ~30%", "Correct."),
             ("Suppresses appetite centrally", "No."),
             ("Increases thermogenesis", "No."),
             ("Is a GLP-1 agonist", "Semaglutide/liraglutide.")], ref="BNF|Obesity"),
         step("آثار الأورليستات", 4, "Which counselling points for orlistat are correct? (Select ALL that apply.)", [
             ("Oily, urgent stools and flatulence — worse with high-fat meals", "Correct."),
             ("Can reduce absorption of fat-soluble vitamins — consider a multivitamin at bedtime", "Correct."),
             ("Can reduce efficacy of oral contraceptives if severe diarrhoea occurs, and affect levothyroxine/ciclosporin", "Correct."),
             ("Take once daily on an empty stomach regardless of meals", "Incorrect. With (or up to 1 h after) each main meal containing fat."),
             ("It causes hypoglycaemia", "Incorrect.")], multi=3, ref="BNF|Obesity"),
         step("GLP-1", 4, "Which statement about GLP-1 receptor agonists for weight loss is correct?", [
             ("They slow gastric emptying and reduce appetite; GI effects common; risk of pancreatitis and gallbladder disease; avoid in pregnancy", "Correct."),
             ("They are taken as daily tablets with no GI effects", "Most are injections; GI effects are common."),
             ("They work by blocking intestinal lipase", "No."),
             ("They are safe and recommended in pregnancy", "Avoid in pregnancy.")], ref="BNF|Obesity")],
     summary=["Obesity drugs adjunct to lifestyle: orlistat, GLP-1 RAs (liraglutide, semaglutide), tirzepatide.",
              "Orlistat: steatorrhoea, ↓ fat-soluble vitamins; interacts with levothyroxine, ciclosporin, amiodarone.",
              "Withdrawn agents (sibutramine, rimonabant) illustrate CV/psychiatric risks."])
