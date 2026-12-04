# Staged cases covering Case Files: Pharmacology topics 20–38 (original wording).

case("cf.benzodiazepine-od", 30, "Benzodiazepine overdose", "التسمم بالبنزوديازيبينات",
     "toxicology", "السموم والطوارئ", 3, 2, ["CFP|Case 20", "KAT|Ch 22", "BNF|Flumazenil"],
     "A 22-year-old woman is brought in drowsy after taking about 30 lorazepam 1 mg tablets 2 hours ago. She rouses to voice, protects her airway, and is haemodynamically stable. She has a history of epilepsy and takes regular benzodiazepines.",
     vitals=[["GCS", "11/15", True], ["RR", "12/min"], ["BP", "112/70 mmHg"]],
     steps=[
         step("الآلية", 4, "How do benzodiazepines act?", [
             ("Bind the α/γ interface of GABA-A receptors and increase the FREQUENCY of Cl⁻ channel opening", "Correct. Barbiturates increase the DURATION of opening and can open the channel directly at high doses."),
             ("Increase the duration of Cl⁻ channel opening", "Barbiturates."),
             ("Block NMDA receptors", "Ketamine."),
             ("Inhibit GABA transaminase", "Vigabatrin.")], ref="KAT|Ch 22"),
         step("الفلومازينيل", 4, "Should flumazenil be given?", [
             ("No — supportive care is usually enough; flumazenil can precipitate seizures in benzodiazepine-dependent or epileptic patients (and with TCA co-ingestion)", "Correct."),
             ("Yes — always give flumazenil to every benzodiazepine overdose", "Risky in dependence/epilepsy."),
             ("Give naloxone instead", "Naloxone reverses opioids."),
             ("Give activated charcoal at 2 h even though she is drowsy", "Charcoal is risky with reduced consciousness and of limited benefit after 1 h.")], ref="BNF|Flumazenil"),
         step("المقارنة", 4, "Which benzodiazepine facts are correct? (Select ALL that apply.)", [
             ("Pure benzodiazepine overdose rarely causes fatal respiratory depression unless combined with alcohol/opioids", "Correct."),
             ("Lorazepam, oxazepam and temazepam are glucuronidated (no active metabolites) — preferred in liver disease and the elderly", "Correct. 'LOT'."),
             ("Diazepam has active metabolites and a long half-life", "Correct."),
             ("Flumazenil's effect lasts longer than most benzodiazepines", "Incorrect. Flumazenil is short-acting; re-sedation can occur."),
             ("Benzodiazepines are first-line long-term antidepressants", "Incorrect.")], multi=3, ref="KAT|Ch 22")],
     summary=["Benzodiazepines ↑ frequency of GABA-A Cl⁻ channel opening; barbiturates ↑ duration.",
              "Overdose: supportive care; flumazenil only in selected cases (risk of seizures).",
              "LOT (lorazepam, oxazepam, temazepam) — no active metabolites; safer in liver disease/elderly."])

case("cf.local-anaesthetic", 31, "Lidocaine for a digital nerve block", "الليدوكائين للتخدير الموضعي للإصبع",
     "anaesthesia", "التخدير", 3, 1, ["CFP|Case 21", "KAT|Ch 26", "BNF|Lidocaine hydrochloride"],
     "A 30-year-old woman (60 kg) needs drainage of an infected ingrown toenail. A ring block with lidocaine is planned. The site is red and swollen.",
     steps=[
         step("الآلية", 4, "How do local anaesthetics block conduction?", [
             ("The un-ionized form crosses the membrane; the ionized form blocks voltage-gated Na⁺ channels from inside the axon", "Correct. Use-dependent block."),
             ("They block K⁺ channels", "No."),
             ("They activate GABA receptors", "No."),
             ("They block acetylcholine release", "Botulinum toxin.")], ref="KAT|Ch 26"),
         step("الالتهاب", 4, "Why is the block less effective in infected, inflamed tissue?", [
             ("Acidic tissue pH increases the ionized fraction of the weak-base anaesthetic, so less crosses the nerve membrane", "Correct."),
             ("Bacteria metabolize lidocaine", "No."),
             ("Inflammation increases protein binding", "Not the main reason."),
             ("Lidocaine is an acid", "Local anaesthetics are weak bases (pKa ~7.7–9).")], ref="KAT|Ch 26"),
         step("الأدرينالين", 4, "Which statements about adding adrenaline are correct? (Select ALL that apply.)", [
             ("It causes vasoconstriction, prolonging the block and reducing systemic absorption/toxicity", "Correct."),
             ("It raises the maximum lidocaine dose from ~3 mg/kg to ~7 mg/kg", "Correct."),
             ("It has traditionally been avoided in digital/ring blocks of fingers, toes, penis", "Correct. Risk of ischaemia (modern evidence suggests low risk, but follow local policy)."),
             ("It converts lidocaine into an ester", "Incorrect."),
             ("It shortens the block", "Incorrect.")], multi=3, ref="BNF|Lidocaine hydrochloride")],
     summary=["Local anaesthetics: weak bases; block Na⁺ channels from inside; small, myelinated pain fibres blocked first.",
              "Amides (lidocaine, bupivacaine — liver) vs esters (procaine, tetracaine, cocaine — plasma esterases, PABA allergy).",
              "Toxicity: CNS (tingling, tinnitus, seizures) then cardiovascular collapse (bupivacaine) — treat with lipid emulsion."])

case("cf.inhalation-anaesthetic", 32, "Choosing an inhalational anaesthetic", "اختيار المخدر الاستنشاقي",
     "anaesthesia", "التخدير", 4, 2, ["CFP|Case 22", "KAT|Ch 25"],
     "A 35-year-old man is to have a hernia repair under general anaesthesia. His mother developed severe hepatitis after repeated halothane anaesthetics years ago.",
     steps=[
         step("MAC", 4, "What does a LOW minimum alveolar concentration (MAC) indicate?", [
             ("High potency — a low alveolar concentration prevents movement in 50% of patients", "Correct. Potency correlates with lipid (oil:gas) solubility."),
             ("Low potency", "Reversed."),
             ("Fast induction", "Speed depends on blood:gas solubility."),
             ("High hepatotoxicity", "Unrelated.")], ref="KAT|Ch 25"),
         step("سرعة التحريض", 4, "Which property gives the fastest induction and recovery?", [
             ("Low blood:gas partition coefficient (e.g. desflurane, nitrous oxide, sevoflurane)", "Correct. Low solubility → alveolar and brain tension rise quickly."),
             ("High blood:gas partition coefficient", "Slow (e.g. halothane)."),
             ("High oil:gas coefficient", "That gives potency."),
             ("High molecular weight", "Not the determinant.")], ref="KAT|Ch 25"),
         step("الاختيار", 4, "Which statements are correct? (Select ALL that apply.)", [
             ("Halothane can cause immune-mediated hepatitis, especially after repeated exposure", "Correct."),
             ("Sevoflurane is non-irritant and suitable for inhalational induction", "Correct. Desflurane is pungent and irritates airways."),
             ("Nitrous oxide has a high MAC (~104%) so cannot be used alone for surgical anaesthesia", "Correct."),
             ("Volatile agents do not trigger malignant hyperthermia", "Incorrect."),
             ("Halothane sensitizes the myocardium to catecholamines less than other agents", "Incorrect. Halothane sensitizes the most.")], multi=3, ref="KAT|Ch 25")],
     summary=["Potency ∝ oil:gas solubility (low MAC); speed ∝ low blood:gas solubility.",
              "Halothane: hepatitis, arrhythmias; desflurane: airway irritation; sevoflurane: smooth induction; N₂O: weak, analgesic, diffuses into air spaces.",
              "All volatiles trigger malignant hyperthermia."])

case("cf.alcohol-withdrawal", 33, "Acute alcohol withdrawal", "انسحاب الكحول الحاد",
     "toxicology", "الإدمان والسموم", 4, 2, ["CFP|Case 23", "KAT|Ch 23", "BNF|Alcohol dependence"],
     "A 50-year-old man admitted for a fracture becomes tremulous, sweaty, anxious and tachycardic 36 hours after his last drink. He drinks about 20 units daily. He is malnourished.",
     vitals=[["HR", "124/min", True], ["BP", "162/96 mmHg", True], ["Temp", "37.9 °C"]],
     steps=[
         step("العلاج", 4, "Which treatment prevents progression to seizures and delirium tremens?", [
             ("A reducing-dose benzodiazepine regimen (e.g. chlordiazepoxide), adjusted to symptoms", "Correct. Cross-tolerance at GABA-A receptors."),
             ("Haloperidol alone", "Lowers seizure threshold; not first-line."),
             ("Disulfiram", "For maintaining abstinence, never in withdrawal."),
             ("No treatment — withdrawal is never dangerous", "Alcohol withdrawal can be fatal.")], ref="BNF|Alcohol dependence"),
         step("الثيامين", 4, "Why must IV thiamine (Pabrinex) be given before glucose?", [
             ("To prevent/treat Wernicke encephalopathy (confusion, ataxia, ophthalmoplegia); glucose loads can precipitate it in thiamine deficiency", "Correct."),
             ("To prevent hypoglycaemia", "Thiamine does not raise glucose."),
             ("To speed alcohol metabolism", "No."),
             ("To treat withdrawal seizures", "No.")], ref="BNF|Alcohol dependence"),
         step("الوقاية من الانتكاس", 4, "Which drugs help maintain abstinence, with correct mechanisms? (Select ALL that apply.)", [
             ("Acamprosate — modulates glutamate (NMDA) transmission, reduces craving", "Correct."),
             ("Naltrexone — opioid antagonist, reduces reward from drinking", "Correct."),
             ("Disulfiram — inhibits aldehyde dehydrogenase; acetaldehyde accumulates if alcohol is drunk", "Correct."),
             ("Flumazenil — reduces craving", "Incorrect."),
             ("Metronidazole — first-line aversive therapy", "Incorrect. It causes a disulfiram-like reaction but is not used for this.")], multi=3, ref="KAT|Ch 23")],
     summary=["Alcohol withdrawal: 6–24 h tremor; 12–48 h seizures; 48–72 h delirium tremens.",
              "Benzodiazepines (chlordiazepoxide; lorazepam in liver failure) + parenteral thiamine.",
              "Relapse prevention: acamprosate, naltrexone, disulfiram (needs commitment; reaction with any alcohol)."])

case("cf.antihistamines", 34, "Sedating vs non-sedating antihistamines", "مضادات الهيستامين المنومة وغير المنومة",
     "respiratory", "الحساسية والتنفس", 3, 1, ["CFP|Case 24", "KAT|Ch 16", "BNF|Antihistamines"],
     "An 8-year-old girl with seasonal allergic rhinitis takes diphenhydramine and has become drowsy at school with poor concentration. Her mother asks for an alternative.",
     steps=[
         step("الآلية", 4, "Why does diphenhydramine cause sedation?", [
             ("First-generation H₁ antagonists are lipophilic, cross the BBB and block central H₁ (and muscarinic) receptors", "Correct."),
             ("It is an H₂ antagonist", "No."),
             ("It stimulates GABA-B receptors", "No."),
             ("It lowers blood glucose", "No.")], ref="KAT|Ch 16"),
         step("البديل", 4, "Which is the best alternative for daytime use?", [
             ("A second-generation antihistamine such as cetirizine, loratadine or fexofenadine", "Correct. Poor CNS penetration (P-gp substrates/less lipophilic)."),
             ("Promethazine", "Strongly sedating."),
             ("Chlorphenamine at night only and nothing by day", "Leaves daytime symptoms untreated."),
             ("Cimetidine", "H₂ antagonist — no effect on rhinitis.")], ref="BNF|Antihistamines"),
         step("الآثار", 4, "Which effects are characteristic of first-generation antihistamines? (Select ALL that apply.)", [
             ("Dry mouth, urinary retention, blurred vision (antimuscarinic)", "Correct."),
             ("Anti-emetic/anti-motion-sickness action (e.g. promethazine, cyclizine)", "Correct."),
             ("Paradoxical excitation in young children", "Correct."),
             ("Bronchoconstriction", "Incorrect."),
             ("Increased gastric acid secretion", "Incorrect.")], multi=3, ref="KAT|Ch 16")],
     summary=["H₁ antagonists: 1st generation sedating & antimuscarinic; 2nd generation non-sedating.",
              "Uses: allergy, urticaria, motion sickness (cyclizine, promethazine), insomnia (OTC).",
              "Fexofenadine: active metabolite of terfenadine without QT risk; reduce cetirizine dose in renal impairment."])

case("cf.migraine", 35, "Triptans for acute migraine", "التريبتانات لنوبة الشقيقة",
     "neurology", "الأعصاب", 4, 2, ["CFP|Case 25", "KAT|Ch 16", "BNF|Migraine"],
     "A 40-year-old woman has throbbing unilateral headaches with nausea and photophobia, 3–4 times a month, lasting a day. Ibuprofen helps only partly. She has no cardiovascular disease.",
     steps=[
         step("الآلية", 4, "How does sumatriptan relieve migraine?", [
             ("5-HT₁B/1D agonist — cranial vasoconstriction and inhibition of trigeminal CGRP release", "Correct."),
             ("5-HT₃ antagonist", "Ondansetron."),
             ("5-HT₂ antagonist", "Pizotifen, cyproheptadine."),
             ("D₂ antagonist", "Metoclopramide, used as an adjunct for nausea.")], ref="KAT|Ch 16"),
         step("الموانع", 4, "In which situations are triptans contraindicated? (Select ALL that apply.)", [
             ("Ischaemic heart disease or previous MI", "Correct. Coronary vasoconstriction."),
             ("Uncontrolled hypertension", "Correct."),
             ("Peripheral vascular disease or previous stroke", "Correct."),
             ("Mild asthma", "Incorrect."),
             ("Taking paracetamol", "Incorrect.")], multi=3, ref="BNF|Migraine"),
         step("الوقاية", 4, "Her attacks become frequent. Which preventive drug is appropriate?", [
             ("Propranolol (or topiramate/amitriptyline)", "Correct. Avoid topiramate in pregnancy and with hormonal contraception concerns."),
             ("Daily sumatriptan", "Causes medication-overuse headache."),
             ("Ergotamine daily", "Ergotism and overuse headache."),
             ("Codeine daily", "Medication-overuse headache.")], ref="BNF|Migraine")],
     summary=["Acute: NSAID/paracetamol ± antiemetic; triptan (take at onset of headache).",
              "Triptans contraindicated in coronary/cerebrovascular disease and uncontrolled hypertension; caution with SSRIs.",
              "Prophylaxis: propranolol, topiramate, amitriptyline; CGRP monoclonals in refractory cases."])

case("cf.pph-ergot", 36, "Postpartum haemorrhage: uterotonics", "نزف ما بعد الولادة: مقويات الرحم",
     "obstetrics", "النسائية والتوليد", 4, 2, ["CFP|Case 26, 27", "KAT|Ch 16, 18", "BNF|Obstetrics"],
     "A 24-year-old woman has heavy bleeding 20 minutes after a vaginal delivery. The uterus is soft and boggy (atony). She has pre-eclampsia (BP 162/104 mmHg) and asthma.",
     steps=[
         step("الخط الأول", 4, "What is the first-line uterotonic drug?", [
             ("Oxytocin (IV/IM) with uterine massage", "Correct."),
             ("Ergometrine IM", "Contraindicated in hypertension/pre-eclampsia (vasoconstriction)."),
             ("Carboprost IM", "Second-line; contraindicated in asthma."),
             ("Terbutaline", "A tocolytic — relaxes the uterus.")], ref="BNF|Obstetrics"),
         step("موانع", 4, "Which drugs should be AVOIDED in her? (Select ALL that apply.)", [
             ("Ergometrine/methylergometrine — causes vasoconstriction and hypertension", "Correct."),
             ("Carboprost (PGF₂α analogue) — causes bronchospasm in asthma", "Correct."),
             ("Syntometrine (oxytocin + ergometrine)", "Correct. Contains ergometrine."),
             ("Tranexamic acid", "Incorrect. Antifibrinolytic recommended in PPH."),
             ("Misoprostol", "Incorrect. A PGE₁ analogue that can be used (rectal/sublingual); does not cause bronchospasm.")], multi=3, ref="BNF|Obstetrics"),
         step("البروستاغلاندينات", 4, "Which prostaglandin analogue is matched with its correct use?", [
             ("Misoprostol (PGE₁) — prevention of NSAID-induced ulcers and obstetric uses", "Correct."),
             ("Latanoprost (PGF₂α) — patent ductus closure", "Latanoprost treats glaucoma; ductus closure uses indometacin/ibuprofen."),
             ("Alprostadil (PGE₁) — closes the ductus arteriosus", "Alprostadil KEEPS the ductus open."),
             ("Epoprostenol (PGI₂) — causes bronchospasm", "It is a vasodilator for pulmonary hypertension.")], ref="KAT|Ch 18")],
     summary=["PPH (atony): oxytocin → ergometrine (not in hypertension) → carboprost (not in asthma) → misoprostol; tranexamic acid.",
              "Ergot alkaloids: vasoconstriction (ergotism), contraindicated with CYP3A4 inhibitors.",
              "Prostaglandin uses: misoprostol (ulcer, labour), alprostadil (ductus, ED), latanoprost (glaucoma), epoprostenol (PAH)."])

case("cf.nsaid-dysmenorrhoea", 37, "NSAIDs for primary dysmenorrhoea", "مضادات الالتهاب لعسر الطمث الأولي",
     "musculoskeletal", "الألم والالتهاب", 3, 1, ["CFP|Case 28", "KAT|Ch 36", "BNF|NSAIDs"],
     "A 16-year-old girl has cramping lower abdominal pain on the first two days of each period, sometimes missing school. Examination is normal. Diclofenac is suggested.",
     steps=[
         step("الآلية", 4, "Why are NSAIDs effective in dysmenorrhoea?", [
             ("They inhibit COX, reducing uterine prostaglandin (PGF₂α) production that causes contractions and pain", "Correct."),
             ("They block uterine oxytocin receptors", "Atosiban."),
             ("They are opioid agonists", "No."),
             ("They inhibit ovulation", "Combined oral contraceptives do.")], ref="KAT|Ch 36"),
         step("التوقيت", 4, "What is the best timing?", [
             ("Start at the onset of bleeding/pain (or the day before) and take regularly with food for 2–3 days", "Correct."),
             ("Only once the pain is severe", "Less effective."),
             ("Daily all month", "Unnecessary exposure."),
             ("On an empty stomach for speed", "GI irritation.")], ref="BNF|NSAIDs"),
         step("السلامة", 4, "Which NSAID cautions are correct? (Select ALL that apply.)", [
             ("GI ulceration/bleeding risk (COX-1 inhibition reduces protective PGs)", "Correct."),
             ("Can worsen asthma in aspirin-sensitive patients", "Correct."),
             ("Reduce renal blood flow — AKI risk with ACE inhibitors and diuretics ('triple whammy')", "Correct."),
             ("Safe in the third trimester of pregnancy", "Incorrect. Premature ductus closure, oligohydramnios."),
             ("Selective COX-2 inhibitors have no cardiovascular risk", "Incorrect. They increase thrombotic risk.")], multi=3, ref="BNF|NSAIDs")],
     summary=["NSAIDs inhibit COX-1/COX-2 → ↓ prostaglandins.",
              "Dysmenorrhoea: NSAID (mefenamic acid, ibuprofen, naproxen) ± hormonal contraception.",
              "Risks: GI bleeding, renal impairment, asthma, CV events, third trimester."])

case("cf.allopurinol", 38, "Allopurinol for recurrent gout", "الألوبيورينول للنقرس المتكرر",
     "musculoskeletal", "العضلات والمفاصل", 4, 2, ["CFP|Case 29", "KAT|Ch 36", "BNF|Allopurinol"],
     "A 58-year-old man has recurrent gout (4 attacks/year) and a tophus on the ear. Serum urate 0.54 mmol/L, eGFR 55. He also takes azathioprine for Crohn disease.",
     steps=[
         step("الآلية", 4, "How does allopurinol work?", [
             ("Allopurinol and its metabolite oxypurinol inhibit xanthine oxidase, reducing uric acid production", "Correct."),
             ("Increases renal urate excretion", "Uricosurics."),
             ("Inhibits neutrophil migration", "Colchicine."),
             ("Converts urate to allantoin", "Rasburicase.")], ref="KAT|Ch 36"),
         step("التداخل الخطير", 4, "Which interaction is most dangerous here?", [
             ("Azathioprine/mercaptopurine — xanthine oxidase metabolizes them; allopurinol raises levels → severe myelosuppression (reduce dose to ~25% or avoid)", "Correct."),
             ("Paracetamol", "No interaction."),
             ("Omeprazole", "No significant interaction."),
             ("Amlodipine", "No.")], ref="BNF|Allopurinol"),
         step("البدء", 4, "Which statements about starting allopurinol are correct? (Select ALL that apply.)", [
             ("Start low (100 mg daily, lower in renal impairment) and titrate to urate < 0.36 mmol/L (< 0.30 with tophi)", "Correct."),
             ("Give colchicine or an NSAID prophylaxis for up to 6 months when starting", "Correct."),
             ("Stop if a rash develops — risk of SJS/TEN/DRESS (HLA-B*5801)", "Correct."),
             ("Start during the acute attack to abort it", "Incorrect. (If already taking it, continue during an attack.)"),
             ("It is stopped once the urate is normal", "Incorrect. Long-term therapy.")], multi=3, ref="BNF|Allopurinol")],
     summary=["Allopurinol/febuxostat: xanthine-oxidase inhibitors for urate lowering (treat-to-target).",
              "Major interaction: azathioprine/mercaptopurine.",
              "Acute gout: NSAID, colchicine or steroid; colchicine toxicity → diarrhoea."])
