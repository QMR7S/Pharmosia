# Staged cases covering the Case Files: Pharmacology topics 1–19 (original wording).
R = "CFP|Case {}"

case("cf.anaphylaxis", 11, "Anaphylaxis after an IM penicillin injection", "صدمة تأقية بعد حقنة بنسلين عضلية",
     "autonomic", "الجهاز العصبي الذاتي", 3, 1, ["CFP|Case 1", "BNF|Anaphylaxis", "KAT|Ch 9"],
     "A 12-year-old girl (38 kg) with streptococcal pharyngitis receives IM benzathine penicillin. Five minutes later she becomes breathless and wheezy, her lips swell, and she says she feels faint.",
     vitals=[["HR", "136/min", True], ["BP", "72/40 mmHg", True], ["RR", "32/min", True], ["SpO₂", "88% (air)", True]],
     steps=[
         step("الدواء الأول", 4, "What is the immediate first-line drug and route?", [
             ("IM adrenaline (epinephrine) 1:1000 into the anterolateral thigh — 300 micrograms (0.3 mL) for age 6–12 years, repeat after 5 minutes if no improvement", "Adrenaline is the only first-line drug in anaphylaxis; IM thigh absorption is fast and safe."),
             ("IV chlorphenamine 10 mg", "Antihistamines are adjuncts for skin symptoms only — they do not treat airway oedema or shock."),
             ("IV hydrocortisone 100 mg", "Steroids act over hours; they are no longer routinely recommended in the acute phase."),
             ("Nebulized salbutamol alone", "Salbutamol helps wheeze but does not treat hypotension or laryngeal oedema.")], ref="BNF|Anaphylaxis"),
         step("المستقبلات", 4, "Which receptor effects of adrenaline reverse her problems? (Select ALL that apply.)", [
             ("α₁ — vasoconstriction raises BP and reduces mucosal oedema", "Correct."),
             ("β₂ — bronchial smooth-muscle relaxation", "Correct."),
             ("β₂ — stabilizes mast cells and reduces further mediator release", "Correct. β₂ raises cAMP in mast cells."),
             ("M₃ — bronchodilation", "Incorrect. M₃ stimulation causes bronchoconstriction; adrenaline does not act on muscarinic receptors."),
             ("α₂ — increased noradrenaline release", "Incorrect. Presynaptic α₂ stimulation DEcreases noradrenaline release.")], multi=3, ref="KAT|Ch 9",
             reveal="She recovers after two IM doses and IV fluids. Her mother asks whether she can ever have penicillin again."),
         step("بعد الحادثة", 4, "What is the correct advice?", [
             ("Record a penicillin anaphylaxis allergy, avoid all penicillins, refer to an allergy clinic and supply/teach an adrenaline auto-injector", "Correct. Observe for biphasic reactions (often 6–12 h) before discharge."),
             ("She can take oral amoxicillin next time because only injections cause anaphylaxis", "Oral penicillins can also cause anaphylaxis."),
             ("Cefalosporins are absolutely safe in all penicillin-allergic patients", "Cross-reactivity is low (<1–2% with later generations) but cephalosporins with similar side chains should be avoided after anaphylaxis unless specialist-advised."),
             ("No action is needed — anaphylaxis never recurs", "Re-exposure can produce a more severe reaction.")], ref="BNF|Anaphylaxis")],
     summary=["Anaphylaxis: IM adrenaline 1:1000 (adult 500 µg, 6–12 y 300 µg, <6 y 150 µg), repeat every 5 min if needed.",
              "α₁ → vasoconstriction; β₁ → inotropy; β₂ → bronchodilation and mast-cell stabilization.",
              "Antihistamines and steroids are second-line; observe for biphasic reaction; refer and provide an auto-injector."])

case("cf.myasthenia", 12, "Myasthenia gravis treated with pyridostigmine", "الوهن العضلي الوبيل والعلاج بالبيريدوستيغمين",
     "autonomic", "الجهاز العصبي الذاتي", 3, 2, ["CFP|Case 2", "KAT|Ch 7", "BNF|Pyridostigmine bromide"],
     "A 25-year-old woman has 3 months of drooping eyelids and double vision that worsen towards evening, and difficulty chewing at the end of meals. Acetylcholine-receptor antibodies are positive. Pyridostigmine is started.",
     steps=[
         step("الآلية", 4, "How does pyridostigmine improve her weakness?", [
             ("Reversibly inhibits acetylcholinesterase, increasing ACh at the nicotinic (Nм) receptors of the neuromuscular junction", "Correct. More ACh competes with the reduced number of functional receptors."),
             ("Directly stimulates nicotinic receptors", "That is the action of direct agonists (e.g. nicotine, succinylcholine), not pyridostigmine."),
             ("Removes the autoantibodies", "Plasma exchange or immunoglobulin do that; immunosuppressants reduce antibody production."),
             ("Increases ACh synthesis", "No — it slows ACh breakdown.")], ref="KAT|Ch 7"),
         step("آثار جانبية", 4, "Which adverse effects are expected from its muscarinic actions? (Select ALL that apply.)", [
             ("Abdominal cramps and diarrhoea", "Correct."),
             ("Increased salivation and sweating", "Correct."),
             ("Bradycardia", "Correct."),
             ("Mydriasis and dry mouth", "Incorrect. These are anticholinergic effects — the opposite."),
             ("Urinary retention", "Incorrect. Cholinergic stimulation promotes bladder emptying.")], multi=3, ref="BNF|Pyridostigmine bromide",
             reveal="Weeks later she takes extra tablets and develops worsening weakness, fasciculations, sweating and excess secretions."),
         step("أزمة كولينية", 4, "What is happening and how is it distinguished from a myasthenic crisis?", [
             ("Cholinergic crisis from excess anticholinesterase (depolarizing block + muscarinic signs); withhold pyridostigmine, support breathing, give atropine for muscarinic effects", "Correct. Edrophonium testing was historically used: weakness improves in myasthenic crisis but worsens in cholinergic crisis."),
             ("Myasthenic crisis — double the pyridostigmine dose", "Muscarinic signs and fasciculations point to excess drug; more drug would worsen it."),
             ("Botulism — give antitoxin", "No exposure history; picture fits drug excess."),
             ("Hypokalaemia — give potassium", "Does not explain the cholinergic signs.")], ref="KAT|Ch 7")],
     summary=["Myasthenia gravis: autoantibodies against nicotinic ACh receptors.",
              "Pyridostigmine (oral, long-acting) for symptoms; neostigmine also reverses non-depolarizing blockers; edrophonium very short-acting (diagnostic).",
              "Excess → cholinergic crisis (SLUDGE + bradycardia + weakness); atropine counters muscarinic but not nicotinic effects."])

case("cf.scopolamine", 13, "Motion-sickness prophylaxis with transdermal hyoscine", "الوقاية من دوار الحركة بلصقة الهيوسين",
     "autonomic", "الجهاز العصبي الذاتي", 3, 1, ["CFP|Case 3", "KAT|Ch 8", "BNF|Hyoscine hydrobromide"],
     "A 53-year-old woman going on a sea cruise asks for something to prevent motion sickness. She has well-controlled hypertension only. A hyoscine (scopolamine) 1 mg/72 h patch is recommended.",
     steps=[
         step("الآلية", 4, "How does hyoscine prevent motion sickness?", [
             ("Blocks central muscarinic receptors in the vestibular pathway/vomiting centre", "Correct. It is the most effective drug for prophylaxis of motion sickness."),
             ("Blocks 5-HT₃ receptors in the chemoreceptor trigger zone", "Ondansetron is poorly effective in motion sickness."),
             ("Blocks D₂ receptors", "Dopamine antagonists (metoclopramide) are weak in motion sickness."),
             ("Stimulates β₂ receptors", "Unrelated.")], ref="KAT|Ch 8"),
         step("الاستخدام", 4, "Which counselling is correct?", [
             ("Apply behind the ear 5–6 hours before travel; wash hands after handling; replace after 72 hours", "Correct. Touching the eye after handling the patch causes unilateral mydriasis and blurred vision."),
             ("Apply only after vomiting starts", "Prophylaxis must start before exposure."),
             ("Apply over the heart for faster absorption", "The post-auricular skin is used because of high permeability."),
             ("Cut the patch in half for a stronger effect", "Patches must not be cut.")], ref="BNF|Hyoscine hydrobromide"),
         step("التحذيرات", 4, "In which patients should hyoscine be avoided or used with great caution? (Select ALL that apply.)", [
             ("Angle-closure glaucoma", "Correct. Mydriasis can precipitate acute angle closure."),
             ("Prostatic hypertrophy with urinary retention", "Correct."),
             ("Elderly people prone to confusion", "Correct. Central antimuscarinic effects cause confusion and hallucinations."),
             ("Bradycardia from vagal over-activity", "Incorrect. Antimuscarinics INCREASE heart rate."),
             ("Asthma", "Incorrect. Antimuscarinics are bronchodilators, not contraindicated in asthma.")], multi=3, ref="BNF|Hyoscine hydrobromide")],
     summary=["Hyoscine: centrally acting antimuscarinic, best prophylactic for motion sickness; patch 1 mg/72 h behind the ear.",
              "Antimuscarinic effects: dry mouth, blurred vision, mydriasis, tachycardia, urinary retention, constipation, confusion.",
              "Avoid in angle-closure glaucoma, urinary retention, and use cautiously in the elderly."])

case("cf.malignant-hyperthermia", 14, "Malignant hyperthermia during anaesthesia", "فرط الحرارة الخبيث أثناء التخدير",
     "anaesthesia", "التخدير والعضلات الهيكلية", 3, 2, ["CFP|Case 4", "KAT|Ch 27", "BNF|Dantrolene sodium"],
     "A 25-year-old man undergoing knee surgery is induced with propofol and intubated after succinylcholine; anaesthesia is maintained with sevoflurane. Within 20 minutes he develops masseter and generalized rigidity, tachycardia, rising end-tidal CO₂ and a temperature of 40.2 °C.",
     vitals=[["HR", "148/min", True], ["Temp", "40.2 °C", True], ["EtCO₂", "9.1 kPa", True]],
     labs=[["Potassium", "6.2 mmol/L", "3.5–5.0", "H"], ["Creatine kinase", "8,400 U/L", "<200", "H"], ["pH", "7.12", "7.35–7.45", "L"]],
     steps=[
         step("التشخيص", 4, "What is the mechanism of this reaction?", [
             ("Genetic ryanodine receptor (RyR1) defect → uncontrolled Ca²⁺ release from the sarcoplasmic reticulum triggered by volatile agents/succinylcholine", "Correct. Hypermetabolism: rigidity, hypercapnia, hyperthermia, acidosis, hyperkalaemia, rhabdomyolysis."),
             ("Dopamine D₂ blockade in the hypothalamus", "That is neuroleptic malignant syndrome."),
             ("Excess serotonin activity", "Serotonin syndrome follows serotonergic drugs."),
             ("Sepsis from the surgical site", "Too rapid and with rigidity and rising EtCO₂ — classic MH.")], ref="KAT|Ch 27"),
         step("العلاج", 5, "Which actions are required immediately? (Select ALL that apply.)", [
             ("Stop the volatile agent and succinylcholine; hyperventilate with 100% oxygen", "Correct."),
             ("Give IV dantrolene 2.5 mg/kg, repeated until signs settle", "Correct. Dantrolene blocks RyR1 Ca²⁺ release."),
             ("Active cooling and treatment of hyperkalaemia and acidosis", "Correct."),
             ("Give more succinylcholine to relax the jaw", "Incorrect. It is a trigger."),
             ("Give paracetamol alone for the fever", "Incorrect. Fever is from muscle hypermetabolism, not a hypothalamic set-point change.")], multi=3, ref="BNF|Dantrolene sodium"),
         step("للمستقبل", 3, "What advice follows recovery?", [
             ("Label as MH-susceptible; future anaesthetics must be trigger-free (e.g. propofol TIVA, non-depolarizing relaxants); screen first-degree relatives", "Correct. Autosomal dominant inheritance."),
             ("Avoid all local anaesthetics", "Local anaesthetics are safe in MH."),
             ("He can have sevoflurane if pre-treated with paracetamol", "Volatile agents remain triggers."),
             ("No further action needed", "Relatives share the risk.")], ref="KAT|Ch 27")],
     summary=["MH triggers: volatile anaesthetics and succinylcholine; RyR1 mutation.",
              "Signs: rising EtCO₂ (earliest), rigidity, tachycardia, hyperthermia, hyperkalaemia, acidosis, ↑CK.",
              "Dantrolene 2.5 mg/kg IV; stop triggers; cool; treat K⁺ and acidosis; trigger-free anaesthesia in future."])

case("cf.septic-shock", 15, "Vasopressor choice in septic shock", "اختيار رافع الضغط في الصدمة الإنتانية",
     "autonomic", "الجهاز العصبي الذاتي", 4, 2, ["CFP|Case 5", "KAT|Ch 9", "BNF|Noradrenaline/norepinephrine"],
     "A 65-year-old woman with urosepsis remains hypotensive (MAP 55 mmHg) with poor urine output despite 30 mL/kg IV crystalloid and antibiotics.",
     vitals=[["BP", "78/42 mmHg", True], ["HR", "118/min", True], ["Urine", "10 mL/h", True]],
     labs=[["Lactate", "4.8 mmol/L", "<2", "H"]],
     steps=[
         step("رافع الضغط", 4, "Which vasopressor is first-line?", [
             ("Noradrenaline (norepinephrine) infusion targeting MAP ≥ 65 mmHg", "Correct. Mainly α₁ (vasoconstriction) with some β₁ — first choice in septic shock (Surviving Sepsis)."),
             ("Isoprenaline", "Pure β agonist — vasodilates and worsens hypotension."),
             ("Phenylephrine as first choice", "Pure α₁ agonist; may cause reflex bradycardia and reduced cardiac output; not first-line."),
             ("Low-dose dopamine for 'renal protection'", "Renal-dose dopamine does not protect the kidney and causes arrhythmias.")], ref="KAT|Ch 9"),
         step("الدوبامين", 4, "Match dopamine's dose-dependent receptor effects. Which is correct?", [
             ("Low dose D₁ (renal/mesenteric vasodilation) → medium β₁ (inotropy) → high α₁ (vasoconstriction)", "Correct."),
             ("Low dose α₁ → high D₁", "Reversed."),
             ("Dopamine acts only on D₂ receptors", "Peripheral effects are D₁, β₁ and α₁."),
             ("Dopamine is a pure β₂ agonist", "No.")], ref="KAT|Ch 9"),
         step("الإعطاء", 4, "Which point about giving noradrenaline is correct?", [
             ("Give through a central line where possible; extravasation causes tissue necrosis — infiltrate with phentolamine if it occurs", "Correct. Phentolamine (α-blocker) reverses local vasoconstriction."),
             ("Give as an IM injection", "It is a continuous IV infusion."),
             ("It cannot be combined with vasopressin", "Vasopressin is added to reduce noradrenaline dose."),
             ("Mix in sodium bicarbonate", "Catecholamines are inactivated in alkaline solutions.")], ref="BNF|Noradrenaline/norepinephrine")],
     summary=["Septic shock: fluids + antibiotics; noradrenaline first-line vasopressor (MAP ≥ 65).",
              "Dopamine: D₁ → β₁ → α₁ with rising dose; dobutamine β₁ inotrope for low cardiac output.",
              "Extravasation of catecholamines → phentolamine."])

case("cf.beta-blocker-mi", 16, "Beta-blocker after myocardial infarction", "حاصرات بيتا بعد الاحتشاء القلبي",
     "cardiology", "القلب والأوعية الدموية", 3, 2, ["CFP|Case 6", "KAT|Ch 10", "BNF|Metoprolol tartrate"],
     "A 70-year-old man with hypertension is recovering from an anterior STEMI treated with primary PCI. LVEF 45%. He also has COPD (non-reversible, no asthma) and type 2 diabetes on insulin. Metoprolol is to be started.",
     vitals=[["HR", "92/min"], ["BP", "138/84 mmHg"]],
     steps=[
         step("الفائدة", 4, "Why is a β-blocker given after MI?", [
             ("It reduces heart rate, contractility and oxygen demand, prevents arrhythmias and reduces mortality and reinfarction", "Correct."),
             ("It dissolves the coronary thrombus", "That is fibrinolysis."),
             ("It raises HDL cholesterol", "No."),
             ("It causes coronary vasodilation via β₂ stimulation", "β-blockers do not stimulate β₂.")], ref="KAT|Ch 10"),
         step("الانتقائية", 4, "Why is a β₁-selective agent (metoprolol, bisoprolol) chosen for him?", [
             ("Less β₂ blockade → less bronchospasm risk in COPD and less masking/prolonging of hypoglycaemia", "Correct. Selectivity is relative and lost at high doses."),
             ("Selective drugs have intrinsic sympathomimetic activity", "ISA belongs to pindolol/acebutolol, which are avoided after MI."),
             ("Selective drugs do not lower heart rate", "They do — through β₁ blockade."),
             ("Selective drugs are α-blockers too", "Carvedilol and labetalol block α₁ as well.")], ref="KAT|Ch 10"),
         step("التثقيف", 4, "Which counselling points are correct? (Select ALL that apply.)", [
             ("Do not stop suddenly — rebound tachycardia/angina", "Correct."),
             ("Tremor and palpitations of hypoglycaemia may be masked; sweating persists", "Correct."),
             ("Fatigue, cold extremities and vivid dreams can occur", "Correct."),
             ("It will cure his diabetes", "Incorrect."),
             ("Take two doses if one is missed", "Incorrect.")], multi=3, ref="BNF|Metoprolol tartrate")],
     summary=["β-blockers after MI reduce mortality; titrate to HR ~60.",
              "β₁-selective: atenolol, bisoprolol, metoprolol, nebivolol; non-selective: propranolol, nadolol, timolol; α+β: carvedilol, labetalol.",
              "Avoid in asthma; mask hypoglycaemia; never stop abruptly."])

case("cf.furosemide-po", 17, "Acute pulmonary oedema treated with IV furosemide", "الوذمة الرئوية الحادة والعلاج بالفيوروسيميد الوريدي",
     "cardiology", "القلب والكلى", 3, 2, ["CFP|Case 7", "KAT|Ch 15", "BNF|Furosemide"],
     "A 64-year-old woman with ischaemic cardiomyopathy presents with severe breathlessness, orthopnoea and bilateral crackles. CXR shows pulmonary oedema. IV furosemide 40 mg is given.",
     vitals=[["SpO₂", "86% (air)", True], ["RR", "30/min", True], ["BP", "156/90 mmHg"]],
     labs=[["Potassium", "3.8 mmol/L", "3.5–5.0", ""], ["Creatinine", "102 micromol/L", "45–90", "H"]],
     steps=[
         step("سرعة المفعول", 4, "Why does she feel better within minutes, before significant diuresis?", [
             ("IV furosemide causes venodilation (prostaglandin-mediated), reducing preload", "Correct. Diuresis follows within ~30 min."),
             ("It is a positive inotrope", "Furosemide has no inotropic effect."),
             ("It bronchodilates", "No."),
             ("It blocks β₁ receptors", "No.")], ref="KAT|Ch 15"),
         step("المراقبة", 4, "Which adverse effects must be monitored with repeated loop-diuretic dosing? (Select ALL that apply.)", [
             ("Hypokalaemia and hypomagnesaemia", "Correct."),
             ("Volume depletion, hypotension and pre-renal AKI", "Correct."),
             ("Ototoxicity with rapid high IV doses (worse with aminoglycosides)", "Correct."),
             ("Hypercalcaemia", "Incorrect. Loop diuretics INCREASE calcium excretion (thiazides retain calcium)."),
             ("Hypouricaemia", "Incorrect. Loop diuretics cause hyperuricaemia and can precipitate gout.")], multi=3, ref="BNF|Furosemide"),
         step("المقاومة", 4, "Despite escalating furosemide her oedema persists. What is the rational next step?", [
             ("Add a thiazide (e.g. metolazone) for sequential nephron blockade, with close K⁺/Na⁺/creatinine monitoring", "Correct. Distal Na⁺ reabsorption increases when loop flow rises."),
             ("Add acetazolamide as monotherapy", "Weak diuretic; not appropriate alone."),
             ("Switch to spironolactone alone", "Spironolactone is weak as monotherapy in acute oedema (useful for HFrEF prognosis)."),
             ("Stop all diuretics", "She remains overloaded.")], ref="KAT|Ch 15")],
     summary=["Loop diuretics block NKCC2 in the thick ascending limb; IV dose also venodilates.",
              "Adverse: ↓K⁺, ↓Mg²⁺, ↓Ca²⁺, hyperuricaemia, ototoxicity, volume depletion.",
              "Diuretic resistance → add a thiazide (sequential nephron blockade)."])

case("cf.probenecid", 18, "Probenecid for recurrent gout", "البروبينسيد للنقرس المتكرر",
     "musculoskeletal", "العضلات والمفاصل", 4, 2, ["CFP|Case 8", "KAT|Ch 36", "BNF|Gout"],
     "A 50-year-old man has three gout attacks a year. His urate is high and 24-hour urinary urate excretion is low (an 'under-excretor'). He is intolerant of allopurinol (rash). Probenecid is considered.",
     labs=[["Serum urate", "0.56 mmol/L", "<0.36 (target)", "H"], ["eGFR", "82 mL/min/1.73 m²", ">60", ""]],
     steps=[
         step("الآلية", 4, "How does probenecid lower serum urate?", [
             ("Inhibits URAT1/OAT-mediated reabsorption of urate in the proximal tubule (uricosuric)", "Correct."),
             ("Inhibits xanthine oxidase", "That is allopurinol/febuxostat."),
             ("Converts urate to allantoin", "That is rasburicase/pegloticase."),
             ("Inhibits neutrophil microtubules", "That is colchicine.")], ref="KAT|Ch 36"),
         step("الاحتياطات", 4, "Which precautions apply to probenecid? (Select ALL that apply.)", [
             ("Drink ≥ 2 L of fluid daily and consider urinary alkalinization to prevent urate stones", "Correct."),
             ("Ineffective in significant renal impairment", "Correct."),
             ("Do not start during an acute attack; give colchicine/NSAID prophylaxis when starting", "Correct. Urate shifts can trigger flares."),
             ("Low-dose aspirin enhances its effect", "Incorrect. Salicylates antagonize uricosuric action."),
             ("It is the drug of choice for urate over-producers with kidney stones", "Incorrect. Over-producers/stone formers need xanthine-oxidase inhibitors.")], multi=3, ref="BNF|Gout"),
         step("التداخلات", 4, "Probenecid reduces the renal tubular secretion of which drug — a property once used therapeutically?", [
             ("Penicillin — raising and prolonging its plasma levels", "Correct. Also methotrexate (toxicity risk) and some cephalosporins."),
             ("Digoxin", "Not the classic interaction."),
             ("Lithium", "Lithium is affected by thiazides/NSAIDs/ACE inhibitors."),
             ("Warfarin", "Not the classic interaction.")], ref="KAT|Ch 36")],
     summary=["Uricosurics (probenecid, sulfinpyrazone) block proximal urate reabsorption; need good renal function and fluids.",
              "Allopurinol/febuxostat: xanthine-oxidase inhibitors; start after the flare with prophylaxis; target urate < 0.36 mmol/L.",
              "Probenecid ↓ tubular secretion of penicillin and methotrexate; aspirin antagonizes uricosuric effect."])

case("cf.ace-cough", 19, "ACE-inhibitor cough: switching to an ARB", "سعال مثبطات ACE والتحويل إلى ARB",
     "cardiology", "القلب والأوعية الدموية", 3, 1, ["CFP|Case 9", "KAT|Ch 11", "BNF|Losartan potassium"],
     "A 72-year-old man with hypertension and heart failure (LVEF 35%) has a persistent dry tickly cough 2 months after starting lisinopril. Chest examination and X-ray are normal.",
     steps=[
         step("السبب", 4, "What causes the cough?", [
             ("ACE inhibition reduces breakdown of bradykinin and substance P in the airways", "Correct. ACE = kininase II."),
             ("Direct β₂-receptor blockade", "ACE inhibitors do not affect β receptors."),
             ("Angiotensin II accumulation", "Angiotensin II formation is reduced."),
             ("Hyperkalaemia", "Not a cause of cough.")], ref="KAT|Ch 11"),
         step("البديل", 4, "What is the most appropriate change?", [
             ("Switch to an angiotensin-receptor blocker such as losartan or candesartan", "Correct. ARBs block AT₁ receptors without increasing bradykinin; cough is rare."),
             ("Add codeine linctus and continue lisinopril", "Treats the symptom, not the cause."),
             ("Switch to another ACE inhibitor", "Cough is a class effect."),
             ("Stop RAAS blockade altogether", "He needs RAAS inhibition for HFrEF.")], ref="BNF|Losartan potassium"),
         step("المراقبة", 4, "Which monitoring and precautions apply to the ARB? (Select ALL that apply.)", [
             ("Check potassium and creatinine 1–2 weeks after starting and after dose changes", "Correct."),
             ("Contraindicated in pregnancy (fetotoxic in 2nd/3rd trimester)", "Correct."),
             ("Avoid combining an ACE inhibitor with an ARB", "Correct. Dual blockade raises AKI and hyperkalaemia risk without benefit."),
             ("Angioedema is impossible with ARBs", "Incorrect. It is rare but reported."),
             ("Potassium supplements are routinely needed", "Incorrect. ARBs tend to raise potassium.")], multi=3, ref="BNF|Losartan potassium")],
     summary=["ACE inhibitors: ↓ Ang II and ↑ bradykinin → cough (10%), angioedema.",
              "ARBs block AT₁: same indications, rarely cough; same K⁺/renal/pregnancy cautions.",
              "Never ACE inhibitor + ARB together; sacubitril/valsartan needs a 36-h ACE-inhibitor washout."])

case("cf.digoxin-hf", 20, "Digoxin in heart failure with AF", "الديجوكسين في قصور القلب مع الرجفان الأذيني",
     "cardiology", "القلب والأوعية الدموية", 3, 2, ["CFP|Case 10", "KAT|Ch 13", "BNF|Digoxin"],
     "A 69-year-old man with HFrEF (LVEF 25%), hypertension and diabetes remains symptomatic despite optimized ACE inhibitor, β-blocker, MRA and SGLT2 inhibitor. He is in AF with a ventricular rate of 110/min. Digoxin is added.",
     steps=[
         step("الآلية", 4, "How does digoxin increase contractility?", [
             ("Inhibits Na⁺/K⁺-ATPase → ↑ intracellular Na⁺ → less Ca²⁺ extrusion by Na⁺/Ca²⁺ exchanger → ↑ SR Ca²⁺ stores", "Correct."),
             ("Stimulates β₁ receptors", "That is dobutamine."),
             ("Inhibits phosphodiesterase-3", "That is milrinone."),
             ("Opens L-type calcium channels directly", "No.")], ref="KAT|Ch 13"),
         step("ضبط النبض", 4, "Why does digoxin slow the ventricular rate in AF?", [
             ("Increases vagal tone and slows AV-node conduction", "Correct. Less effective during exercise when sympathetic tone dominates."),
             ("Blocks sodium channels in the ventricle", "Class I effect — not digoxin."),
             ("Converts AF to sinus rhythm", "Digoxin does not cardiovert."),
             ("Blocks β₁ receptors", "No.")], ref="KAT|Ch 13"),
         step("الفائدة السريرية", 4, "What does digoxin achieve in HFrEF?", [
             ("Reduces symptoms and hospital admissions, without reducing mortality", "Correct (DIG trial)."),
             ("Reduces mortality like β-blockers", "No mortality benefit."),
             ("Reverses cardiac remodelling", "No."),
             ("Is first-line before ACE inhibitors", "It is add-on therapy.")], ref="KAT|Ch 13")],
     summary=["Digoxin: Na⁺/K⁺-ATPase inhibitor; positive inotrope, negative chronotrope (vagal).",
              "HFrEF: reduces hospitalization, not mortality; useful in AF + HF.",
              "Narrow therapeutic index: toxicity ↑ with hypokalaemia, renal impairment, amiodarone, verapamil."])

case("cf.lidocaine-vt", 21, "Ventricular tachycardia after MI", "تسرع القلب البطيني بعد الاحتشاء",
     "cardiology", "القلب والأوعية الدموية", 4, 2, ["CFP|Case 11", "KAT|Ch 14", "BNF|Arrhythmias"],
     "A 62-year-old man, 2 days after an MI, develops sustained monomorphic VT at 180/min. He is conscious with BP 112/70 mmHg. Potassium is 3.3 mmol/L.",
     steps=[
         step("الدواء", 4, "Amiodarone is first-line for stable VT; lidocaine is an alternative. How does lidocaine work?", [
             ("Class IB — blocks inactivated Na⁺ channels with fast kinetics, acting mainly on ischaemic/depolarized ventricular tissue", "Correct. Shortens APD; little effect on normal tissue or atria."),
             ("Class III — blocks K⁺ channels", "That is amiodarone/sotalol."),
             ("Class IV — blocks Ca²⁺ channels", "Verapamil — contraindicated in VT."),
             ("Class II — β-blockade", "No.")], ref="KAT|Ch 14"),
         step("العوامل المساعدة", 4, "Which simple correction reduces recurrence?", [
             ("Correct potassium (target ~4.5 mmol/L) and magnesium", "Correct."),
             ("Give IV calcium chloride routinely", "Not indicated."),
             ("Give furosemide", "Would worsen hypokalaemia."),
             ("Give salbutamol", "Lowers K⁺ further.")], ref="BNF|Arrhythmias"),
         step("الأمان", 4, "Which adverse effects are associated with lidocaine toxicity? (Select ALL that apply.)", [
             ("Perioral numbness, tinnitus, confusion", "Correct."),
             ("Seizures", "Correct."),
             ("Bradycardia/hypotension at high levels", "Correct."),
             ("Pulmonary fibrosis", "Incorrect — amiodarone."),
             ("Cinchonism", "Incorrect — quinidine.")], multi=3, ref="KAT|Ch 14")],
     summary=["Unstable VT → DC cardioversion; stable VT → amiodarone (lidocaine alternative).",
              "Vaughan Williams: I Na⁺ (IA quinidine/procainamide, IB lidocaine/mexiletine, IC flecainide), II β-blockers, III K⁺ (amiodarone, sotalol, dofetilide), IV non-DHP CCB.",
              "Lidocaine toxicity: CNS (numbness → seizures) and cardiac depression; hepatic clearance."])

case("cf.thiazide-htn", 22, "Thiazide diuretic for hypertension", "مدرات الثيازيد لارتفاع الضغط",
     "cardiology", "القلب والأوعية الدموية", 3, 1, ["CFP|Case 12", "KAT|Ch 11, 15", "BNF|Hypertension"],
     "A 50-year-old Black African man has clinic BP 162/98 mmHg on two occasions, confirmed by home readings. He has no diabetes or kidney disease. Indapamide is started.",
     steps=[
         step("الآلية", 4, "Where and how do thiazides act?", [
             ("Block the Na⁺/Cl⁻ cotransporter (NCC) in the distal convoluted tubule", "Correct. Long-term BP lowering is via reduced peripheral resistance."),
             ("Block NKCC2 in the loop of Henle", "Loop diuretics."),
             ("Antagonize aldosterone in the collecting duct", "Spironolactone/eplerenone."),
             ("Inhibit carbonic anhydrase", "Acetazolamide.")], ref="KAT|Ch 15"),
         step("الآثار الأيضية", 4, "Which metabolic effects are typical of thiazides? (Select ALL that apply.)", [
             ("Hypokalaemia and hyponatraemia", "Correct."),
             ("Hyperuricaemia (may precipitate gout)", "Correct."),
             ("Hyperglycaemia and raised lipids", "Correct."),
             ("Hypocalcaemia", "Incorrect. Thiazides REDUCE calcium excretion — hypercalcaemia; useful in calcium stones."),
             ("Metabolic acidosis", "Incorrect. Hypokalaemic metabolic alkalosis.")], multi=3, ref="KAT|Ch 15"),
         step("الاختيار", 4, "Why was a thiazide-like diuretic or CCB chosen as first-line for him?", [
             ("In people of Black African/Caribbean origin, CCBs or thiazide-like diuretics lower BP more effectively than ACE inhibitors alone", "Correct (NICE)."),
             ("ACE inhibitors are contraindicated in men", "False."),
             ("Thiazides work only in Black patients", "False."),
             ("Thiazides are preferred when eGFR < 30", "Thiazides lose efficacy at low GFR (except metolazone).")], ref="BNF|Hypertension")],
     summary=["Thiazides block NCC in the DCT; indapamide/chlortalidone are thiazide-like.",
              "Adverse: ↓K⁺, ↓Na⁺, ↓Mg²⁺, ↑Ca²⁺, ↑urate, ↑glucose, ↑lipids, erectile dysfunction.",
              "Uses: hypertension, oedema, calcium stones, nephrogenic diabetes insipidus."])

case("cf.statin", 23, "Starting a statin in a high-risk patient", "بدء الستاتين لمريض عالي الخطورة",
     "cardiology", "القلب والأوعية الدموية", 3, 2, ["CFP|Case 13", "KAT|Ch 35", "BNF|Atorvastatin"],
     "A 60-year-old man with hypertension and type 2 diabetes has a 10-year cardiovascular risk of 22%. LDL is 4.1 mmol/L. He takes amlodipine and metformin. Atorvastatin 20 mg is started.",
     steps=[
         step("الآلية", 4, "How do statins lower LDL cholesterol?", [
             ("Inhibit HMG-CoA reductase → ↓ hepatic cholesterol → up-regulation of hepatic LDL receptors → ↑ LDL clearance", "Correct."),
             ("Inhibit intestinal cholesterol absorption (NPC1L1)", "Ezetimibe."),
             ("Bind bile acids in the gut", "Colestyramine."),
             ("Activate PPAR-α", "Fibrates.")], ref="KAT|Ch 35"),
         step("السلامة", 4, "Which statin safety points are correct? (Select ALL that apply.)", [
             ("Report unexplained muscle pain/weakness — check CK (risk of myopathy/rhabdomyolysis)", "Correct."),
             ("Check ALT at baseline and within 3 months", "Correct."),
             ("Risk of myopathy increases with CYP3A4 inhibitors (clarithromycin) and gemfibrozil", "Correct."),
             ("Statins are safe in pregnancy", "Incorrect. Contraindicated in pregnancy."),
             ("Statins cause hypoglycaemia", "Incorrect. They slightly increase diabetes risk.")], multi=3, ref="BNF|Atorvastatin"),
         step("التوقيت", 4, "Which statement about dosing time is correct?", [
             ("Simvastatin (short half-life) is best taken at night; atorvastatin and rosuvastatin can be taken at any time", "Correct. Cholesterol synthesis peaks at night."),
             ("All statins must be taken in the morning", "No."),
             ("Statins must be taken with grapefruit juice", "Grapefruit inhibits CYP3A4 and raises simvastatin/atorvastatin levels."),
             ("Atorvastatin must be taken on alternate days", "No.")], ref="KAT|Ch 35")],
     summary=["Statins inhibit HMG-CoA reductase; ↑ LDL receptors; also pleiotropic plaque stabilization.",
              "Myopathy risk ↑ with CYP3A4 inhibitors, fibrates (gemfibrozil), hypothyroidism, renal impairment.",
              "Contraindicated in pregnancy; simvastatin at night."])

case("cf.haloperidol", 24, "Acute psychosis treated with haloperidol", "الذهان الحاد والعلاج بالهالوبيريدول",
     "psychiatry", "الطب النفسي", 4, 2, ["CFP|Case 14", "KAT|Ch 29", "BNF|Haloperidol"],
     "A 19-year-old man with a first episode of schizophrenia (auditory hallucinations, persecutory delusions) is given haloperidol. Two days later he develops a fixed upward gaze and painful neck twisting.",
     steps=[
         step("الآلية", 4, "How does haloperidol reduce positive symptoms?", [
             ("D₂-receptor blockade in the mesolimbic pathway", "Correct."),
             ("5-HT₂A agonism", "Atypicals are 5-HT₂A ANTagonists."),
             ("GABA-A potentiation", "Benzodiazepines."),
             ("Dopamine reuptake inhibition", "Would worsen psychosis.")], ref="KAT|Ch 29"),
         step("العرض الجديد", 4, "What is the reaction and its treatment?", [
             ("Acute dystonia (nigrostriatal D₂ block) — IM/IV procyclidine or benztropine", "Correct. Oculogyric crisis and torticollis."),
             ("Tardive dyskinesia — increase haloperidol", "TD is late and involves orofacial movements."),
             ("Neuroleptic malignant syndrome — dantrolene", "NMS has fever, rigidity, autonomic instability and high CK."),
             ("Seizure — give phenytoin", "Not a seizure.")], ref="BNF|Haloperidol"),
         step("المضاعفات", 4, "Which statements about antipsychotic adverse effects are correct? (Select ALL that apply.)", [
             ("Hyperprolactinaemia (tuberoinfundibular D₂ block) → galactorrhoea, amenorrhoea", "Correct."),
             ("QT prolongation — check ECG with haloperidol", "Correct."),
             ("Akathisia — motor restlessness", "Correct."),
             ("Clozapine is free of serious haematological effects", "Incorrect. Clozapine causes agranulocytosis — mandatory blood monitoring."),
             ("Tardive dyskinesia improves with anticholinergics", "Incorrect. Anticholinergics may worsen TD.")], multi=3, ref="KAT|Ch 29")],
     summary=["Typical antipsychotics: D₂ blockade; EPS (dystonia, akathisia, parkinsonism, TD), ↑ prolactin.",
              "Atypicals: D₂ + 5-HT₂A; more metabolic effects (olanzapine, clozapine).",
              "NMS: fever, rigidity, autonomic instability, ↑CK — stop drug, dantrolene/bromocriptine."])

case("cf.fluoxetine", 25, "Major depression treated with fluoxetine", "الاكتئاب الشديد والعلاج بالفلوكستين",
     "psychiatry", "الطب النفسي", 4, 2, ["CFP|Case 15", "KAT|Ch 30", "BNF|Fluoxetine"],
     "A 30-year-old woman has 2 months of low mood, anhedonia, poor sleep and poor concentration. She has no suicidal plans. She takes sumatriptan for migraine occasionally. Fluoxetine 20 mg is started.",
     steps=[
         step("التوقعات", 4, "What should she be told about onset of benefit?", [
             ("Improvement usually starts after 2–4 weeks; continue for at least 6 months after remission", "Correct."),
             ("Mood improves within hours", "No."),
             ("Stop as soon as she feels better", "Risk of relapse."),
             ("If no effect in 3 days, double the dose", "Too early.")], ref="BNF|Fluoxetine"),
         step("المتلازمة السيروتونينية", 4, "Which combination raises the risk of serotonin syndrome most?", [
             ("Fluoxetine with an MAO inhibitor (e.g. phenelzine, selegiline, linezolid)", "Correct. Wait 5 weeks after fluoxetine before an MAOI (long half-life of norfluoxetine)."),
             ("Fluoxetine with paracetamol", "Safe."),
             ("Fluoxetine with omeprazole", "No serotonergic interaction."),
             ("Fluoxetine with amoxicillin", "No.")], ref="KAT|Ch 30"),
         step("آثار جانبية", 4, "Which adverse effects are typical of SSRIs? (Select ALL that apply.)", [
             ("Nausea and GI upset early in treatment", "Correct."),
             ("Sexual dysfunction (delayed orgasm/ejaculation)", "Correct."),
             ("Hyponatraemia (SIADH), especially in the elderly", "Correct."),
             ("Marked anticholinergic effects like TCAs", "Incorrect. SSRIs have minimal anticholinergic activity."),
             ("Fatal cardiotoxicity in small overdose like TCAs", "Incorrect. SSRIs are relatively safe in overdose.")], multi=3, ref="BNF|Fluoxetine")],
     summary=["SSRIs inhibit SERT; delay of 2–4 weeks; increased suicidal thoughts early in young people — monitor.",
              "Serotonin syndrome: agitation, hyperthermia, clonus, hyperreflexia — avoid MAOIs, linezolid, tramadol, triptans with caution.",
              "Fluoxetine is a potent CYP2D6 inhibitor with a long half-life."])

case("cf.lithium", 26, "Lithium for bipolar disorder", "الليثيوم للاضطراب ثنائي القطب",
     "psychiatry", "الطب النفسي", 4, 2, ["CFP|Case 16", "KAT|Ch 29", "BNF|Lithium carbonate"],
     "A 29-year-old man with bipolar I disorder is stabilized on lithium carbonate. Three months later his GP starts bendroflumethiazide and ibuprofen. He presents with coarse tremor, vomiting, ataxia and confusion.",
     labs=[["Lithium (12 h)", "2.1 mmol/L", "0.4–1.0", "H"], ["Sodium", "131 mmol/L", "135–145", "L"], ["Creatinine", "128 micromol/L", "60–110", "H"]],
     steps=[
         step("السبب", 4, "Why did his lithium level rise?", [
             ("Thiazide and NSAID both reduce renal lithium clearance (thiazide-induced Na⁺ depletion increases proximal Li⁺ reabsorption)", "Correct. ACE inhibitors/ARBs do the same."),
             ("Lithium is hepatically metabolized and ibuprofen inhibits CYP2C9", "Lithium is not metabolized; it is renally excreted."),
             ("High sodium intake", "High sodium INCREASES lithium excretion."),
             ("Lithium accumulates in fat", "No.")], ref="BNF|Lithium carbonate"),
         step("المراقبة", 4, "Which long-term monitoring is required for lithium? (Select ALL that apply.)", [
             ("Serum lithium 12 h post-dose, every 3 months once stable", "Correct."),
             ("Thyroid function (hypothyroidism)", "Correct."),
             ("Renal function (nephrogenic diabetes insipidus, CKD)", "Correct."),
             ("Liver biopsy yearly", "Incorrect."),
             ("Platelet count weekly", "Incorrect.")], multi=3, ref="BNF|Lithium carbonate"),
         step("التدبير", 4, "Management now?", [
             ("Stop lithium, thiazide and NSAID; IV fluids; check levels; haemodialysis if severe (neurological signs, renal failure)", "Correct. Lithium is dialysable; activated charcoal does not bind it."),
             ("Activated charcoal", "Does not adsorb lithium."),
             ("Continue lithium at a lower dose and add furosemide", "Diuretics worsen retention."),
             ("Give naloxone", "Irrelevant.")], ref="BNF|Lithium carbonate")],
     summary=["Lithium: narrow index (0.4–1.0 mmol/L); renal excretion parallels sodium.",
              "↑ levels: thiazides, NSAIDs, ACE inhibitors/ARBs, dehydration, low salt.",
              "Adverse: tremor, polyuria (nephrogenic DI), hypothyroidism, weight gain; teratogenic (Ebstein anomaly)."])

case("cf.parkinson", 27, "Levodopa–carbidopa for Parkinson disease", "الليفودوبا والكاربيدوبا لمرض باركنسون",
     "neurology", "الأعصاب", 4, 2, ["CFP|Case 17", "KAT|Ch 28", "BNF|Co-careldopa"],
     "A 66-year-old man has a resting pill-rolling tremor of the right hand, bradykinesia and cogwheel rigidity. Idiopathic Parkinson disease is diagnosed and co-careldopa (levodopa/carbidopa) is started.",
     steps=[
         step("الكاربيدوبا", 4, "Why is carbidopa added?", [
             ("Inhibits peripheral dopa decarboxylase (does not cross the BBB), so more levodopa reaches the brain and peripheral nausea/hypotension fall", "Correct."),
             ("Inhibits central COMT", "Entacapone inhibits peripheral COMT; tolcapone also central."),
             ("It is a dopamine agonist", "No."),
             ("It inhibits MAO-B", "Selegiline/rasagiline.")], ref="KAT|Ch 28"),
         step("التداخلات", 4, "Which interactions or advice are correct? (Select ALL that apply.)", [
             ("Avoid metoclopramide and typical antipsychotics (D₂ blockers worsen parkinsonism)", "Correct. Domperidone is used for nausea as it does not cross the BBB."),
             ("High-protein meals can reduce levodopa absorption/brain uptake", "Correct. Large neutral amino acids compete for transport."),
             ("Non-selective MAO inhibitors can cause hypertensive crisis", "Correct."),
             ("Pyridoxine enhances levodopa when given with carbidopa", "Incorrect. Pyridoxine reduces levodopa effect only WITHOUT a decarboxylase inhibitor."),
             ("Stop suddenly if nausea occurs", "Incorrect. Abrupt withdrawal risks a NMS-like syndrome.")], multi=3, ref="BNF|Co-careldopa"),
         step("المضاعفات طويلة المدى", 4, "After 5 years he has 'wearing-off' and dyskinesias. Which option helps wearing-off?", [
             ("Add a COMT inhibitor (entacapone) or MAO-B inhibitor, or give smaller more frequent doses", "Correct."),
             ("Add haloperidol", "Worsens parkinsonism."),
             ("Stop levodopa permanently", "He needs symptomatic therapy."),
             ("Add vitamin B6", "No benefit.")], ref="KAT|Ch 28")],
     summary=["PD: loss of nigrostriatal dopamine; levodopa + peripheral decarboxylase inhibitor (carbidopa/benserazide).",
              "Others: dopamine agonists (pramipexole, ropinirole — impulse control disorders), MAO-B inhibitors, COMT inhibitors, amantadine, antimuscarinics for tremor.",
              "Avoid D₂ antagonists (metoclopramide, haloperidol); domperidone for nausea."])

case("cf.phenytoin", 28, "Status epilepticus and phenytoin", "الحالة الصرعية والفينيتوين",
     "neurology", "الأعصاب", 4, 2, ["CFP|Case 18", "KAT|Ch 24", "BNF|Status epilepticus"],
     "An 18-year-old man (70 kg) has a generalized tonic–clonic seizure lasting 7 minutes that does not stop. IV access is available.",
     steps=[
         step("الخط الأول", 4, "What is the first-line drug?", [
             ("IV lorazepam 4 mg (repeat once after 5–10 min if needed)", "Correct. Buccal midazolam or rectal diazepam if no IV access."),
             ("IV phenytoin first", "Second-line after a benzodiazepine."),
             ("Oral carbamazepine", "Not for status."),
             ("IM haloperidol", "Lowers seizure threshold.")], ref="BNF|Status epilepticus"),
         step("الفينيتوين الوريدي", 4, "Seizures continue; phenytoin 20 mg/kg IV is given. Which precautions apply? (Select ALL that apply.)", [
             ("Rate ≤ 50 mg/min with ECG and BP monitoring (arrhythmia, hypotension)", "Correct."),
             ("Give in sodium chloride 0.9% only — it precipitates in glucose", "Correct."),
             ("Watch for extravasation (purple glove syndrome)", "Correct."),
             ("Give IM for faster effect", "Incorrect. IM phenytoin is erratic and painful."),
             ("No monitoring is needed", "Incorrect.")], multi=3, ref="BNF|Phenytoin"),
         step("الحرائك", 4, "Why can a small phenytoin dose increase cause a large rise in level?", [
             ("Saturable (zero-order, Michaelis–Menten) metabolism within the therapeutic range", "Correct."),
             ("It is renally excreted unchanged", "It is hepatically metabolized (CYP2C9/2C19)."),
             ("It has a very large volume of distribution", "Not the reason."),
             ("It is a prodrug", "Fosphenytoin is the prodrug.")], ref="KAT|Ch 24")],
     summary=["Status: benzodiazepine → (levetiracetam/valproate/phenytoin) → anaesthesia.",
              "Phenytoin: Na⁺-channel blocker; zero-order kinetics; enzyme inducer; highly protein-bound (correct for low albumin).",
              "Adverse: gingival hyperplasia, hirsutism, nystagmus/ataxia, teratogenic (fetal hydantoin), SJS (HLA-B*1502)."])

case("cf.opioid-od", 29, "Opioid overdose", "التسمم بالأفيونات",
     "toxicology", "السموم والطوارئ", 3, 1, ["CFP|Case 19", "KAT|Ch 31", "BNF|Naloxone hydrochloride"],
     "An 18-year-old man is found unresponsive with pinpoint pupils, RR 5/min and needle marks on both arms.",
     vitals=[["RR", "5/min", True], ["SpO₂", "78%", True], ["GCS", "6/15", True]],
     steps=[
         step("الترياق", 4, "What is the antidote and its mechanism?", [
             ("Naloxone — competitive μ-opioid receptor antagonist; IV 400 micrograms, repeat (or titrate 100–200 µg increments in dependence)", "Correct. Support ventilation first (bag-valve-mask)."),
             ("Flumazenil", "Benzodiazepine antagonist."),
             ("Atropine", "For organophosphate/bradycardia."),
             ("Physostigmine", "For anticholinergic toxicity.")], ref="BNF|Naloxone hydrochloride"),
         step("المتابعة", 4, "He wakes, then becomes drowsy again 45 minutes later. Why?", [
             ("Naloxone's duration (~1 h) is shorter than that of many opioids (e.g. methadone) — repeat doses or an infusion", "Correct."),
             ("Naloxone overdose", "Naloxone has no sedative effect."),
             ("Allergy to naloxone", "No."),
             ("A new head injury is the only possibility", "Re-sedation from the opioid is most likely.")], ref="KAT|Ch 31"),
         step("الانسحاب", 4, "Which features suggest precipitated opioid withdrawal after naloxone? (Select ALL that apply.)", [
             ("Yawning, rhinorrhoea, lacrimation", "Correct."),
             ("Mydriasis and piloerection", "Correct."),
             ("Agitation, vomiting, diarrhoea, abdominal cramps", "Correct."),
             ("Pinpoint pupils", "Incorrect — sign of opioid excess."),
             ("Respiratory depression", "Incorrect — opioid excess.")], multi=3, ref="KAT|Ch 31")],
     summary=["Opioid toxidrome: coma, miosis, respiratory depression.",
              "Naloxone short-acting — watch for re-sedation; naltrexone is the oral long-acting antagonist.",
              "Withdrawal: mydriasis, rhinorrhoea, yawning, piloerection, diarrhoea, agitation — unpleasant but rarely life-threatening."])
