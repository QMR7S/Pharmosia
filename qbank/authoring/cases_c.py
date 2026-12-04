# Staged cases: Case Files topics 30–38 (original wording).

case("cf.ra-methotrexate", 39, "Rheumatoid arthritis: methotrexate and steroids", "التهاب المفاصل الرثياني: الميثوتريكسات والستيرويدات",
     "musculoskeletal", "العضلات والمفاصل", 4, 2, ["CFP|Case 30", "KAT|Ch 36", "BNF|Methotrexate"],
     "A 40-year-old woman has worsening symmetrical small-joint polyarthritis with morning stiffness > 1 h. RF and anti-CCP positive. She is started on a short course of prednisolone and methotrexate 10 mg ONCE WEEKLY, increasing to 15–20 mg.",
     labs=[["CRP", "38 mg/L", "<5", "H"], ["ALT", "22 U/L", "<35", ""], ["eGFR", ">90", ">60", ""]],
     steps=[
         step("الجرعة", 4, "Which prescribing safeguard is MOST important for oral methotrexate?", [
             ("Once WEEKLY dosing on a named day, using one tablet strength (2.5 mg) — daily dosing has caused fatal toxicity", "Correct."),
             ("Take daily with meals", "Daily dosing is a known fatal error."),
             ("Take twice weekly with alcohol", "Alcohol increases hepatotoxicity."),
             ("Use 10 mg and 2.5 mg tablets together", "Mixing strengths causes confusion.")], ref="BNF|Methotrexate"),
         step("حمض الفوليك", 4, "Which supportive measures/monitoring are required? (Select ALL that apply.)", [
             ("Folic acid 5 mg once weekly on a different day — reduces mucositis, GI and hepatic toxicity", "Correct."),
             ("FBC, LFT, renal function every 1–2 weeks initially, then every 2–3 months", "Correct."),
             ("Report sore throat, fever, mouth ulcers, bruising, cough or breathlessness immediately", "Correct. Myelosuppression and pneumonitis."),
             ("Trimethoprim is a good choice for her UTIs", "Incorrect. Additive antifolate effect → pancytopenia."),
             ("Pregnancy is safe on methotrexate", "Incorrect. Teratogenic — effective contraception is needed; stop at least 6 months before conception in women (3 months in men, MHRA 2023).")], multi=3, ref="BNF|Methotrexate"),
         step("الآلية", 4, "How does low-dose methotrexate act in RA?", [
             ("Inhibits AICAR transformylase → increased extracellular adenosine (anti-inflammatory), plus dihydrofolate reductase inhibition", "Correct."),
             ("TNF-α neutralizing antibody", "Infliximab/adalimumab."),
             ("IL-6 receptor blocker", "Tocilizumab."),
             ("JAK inhibitor", "Tofacitinib/baricitinib.")], ref="KAT|Ch 36")],
     summary=["RA: start a csDMARD early (methotrexate first-line) with bridging steroid.",
              "Methotrexate once weekly + folic acid; monitor FBC/LFT/U&E; avoid trimethoprim/co-trimoxazole; teratogenic.",
              "Biologics: anti-TNF (screen for TB, hepatitis B), rituximab, abatacept, tocilizumab; JAK inhibitors."])

case("cf.cinv", 40, "Chemotherapy-induced nausea and vomiting", "الغثيان والتقيؤ المرتبط بالعلاج الكيميائي",
     "oncology", "الأورام", 4, 2, ["CFP|Case 31", "KAT|Ch 62", "BNF|Nausea and vomiting"],
     "A 67-year-old woman is about to receive highly emetogenic cisplatin-based chemotherapy. She vomited repeatedly with a previous course.",
     steps=[
         step("الخطة", 4, "Which prophylactic regimen is most appropriate for highly emetogenic chemotherapy?", [
             ("5-HT₃ antagonist (ondansetron) + dexamethasone + NK₁ antagonist (aprepitant) ± olanzapine", "Correct."),
             ("Metoclopramide alone when she vomits", "Inadequate and reactive."),
             ("Cyclizine alone", "Weak for chemotherapy."),
             ("Hyoscine patch alone", "For motion sickness.")], ref="BNF|Nausea and vomiting"),
         step("الآليات", 4, "Match the drug to its mechanism. Which is correct?", [
             ("Aprepitant blocks substance P at NK₁ receptors — particularly effective for delayed emesis", "Correct."),
             ("Ondansetron blocks D₂ receptors", "5-HT₃."),
             ("Metoclopramide blocks 5-HT₃ only", "Mainly D₂ (with 5-HT₄ agonism)."),
             ("Dexamethasone blocks muscarinic receptors", "Mechanism uncertain; not antimuscarinic.")], ref="KAT|Ch 62"),
         step("الآثار", 4, "Which adverse effects are linked correctly? (Select ALL that apply.)", [
             ("Ondansetron — constipation, headache, QT prolongation", "Correct."),
             ("Metoclopramide — acute dystonia, especially in young women", "Correct. Limit to 5 days."),
             ("Aprepitant — CYP3A4 interactions (e.g. reduces contraceptive efficacy)", "Correct."),
             ("Ondansetron — severe extrapyramidal reactions are its main problem", "Incorrect."),
             ("Dexamethasone — hypoglycaemia", "Incorrect. Hyperglycaemia.")], multi=3, ref="BNF|Nausea and vomiting")],
     summary=["CINV: acute (<24 h, 5-HT₃) and delayed (NK₁).",
              "HEC: 5-HT₃ antagonist + dexamethasone + NK₁ antagonist (± olanzapine).",
              "D₂ antagonists (metoclopramide, prochlorperazine) — EPS; domperidone does not cross BBB."])

case("cf.gastroparesis", 41, "Diabetic gastroparesis and prokinetics", "شلل المعدة السكري ومحركات الأمعاء",
     "gastroenterology", "الجهاز الهضمي", 4, 2, ["CFP|Case 32", "KAT|Ch 62", "BNF|Metoclopramide hydrochloride"],
     "A 58-year-old woman with long-standing type 1 diabetes has early satiety, bloating and vomiting of undigested food. A gastric emptying study confirms gastroparesis.",
     steps=[
         step("الآلية", 4, "How does metoclopramide speed gastric emptying?", [
             ("D₂ antagonism in the gut and 5-HT₄ agonism enhance ACh release from myenteric neurons; also central antiemetic D₂ block", "Correct."),
             ("It is a motilin agonist", "Erythromycin is."),
             ("It is a muscarinic antagonist", "Antimuscarinics slow the gut."),
             ("It is an opioid agonist", "Opioids slow the gut.")], ref="KAT|Ch 62"),
         step("السلامة", 4, "Which limitations apply to metoclopramide? (Select ALL that apply.)", [
             ("Maximum 5 days (EMA advice) because of neurological effects", "Correct."),
             ("Tardive dyskinesia with long-term use", "Correct."),
             ("Avoid in Parkinson disease", "Correct."),
             ("Safe in GI obstruction", "Incorrect. Contraindicated."),
             ("Lowers prolactin", "Incorrect. Raises prolactin.")], multi=3, ref="BNF|Metoclopramide hydrochloride"),
         step("البدائل", 4, "Which alternative prokinetic is matched with its key caution?", [
             ("Erythromycin (motilin agonist) — tachyphylaxis, QT prolongation and CYP3A4 inhibition", "Correct."),
             ("Domperidone — crosses the BBB causing frequent EPS", "Domperidone does NOT cross the BBB well; its caution is QT prolongation."),
             ("Loperamide — accelerates gastric emptying", "Slows gut transit."),
             ("Hyoscine butylbromide — prokinetic", "Antispasmodic.")], ref="KAT|Ch 62")],
     summary=["Prokinetics: metoclopramide (D₂ antagonist/5-HT₄ agonist), domperidone (peripheral D₂), erythromycin (motilin).",
              "Metoclopramide ≤ 5 days; EPS/TD; avoid in PD and obstruction.",
              "Optimize glycaemic control and small low-fat, low-fibre meals."])

case("cf.gallstones", 42, "Ursodeoxycholic acid for gallstones", "حمض الأورسوديوكسيكوليك لحصى المرارة",
     "gastroenterology", "الجهاز الهضمي", 4, 1, ["CFP|Case 33", "KAT|Ch 62", "BNF|Ursodeoxycholic acid"],
     "A 48-year-old woman with mild biliary colic has small radiolucent cholesterol stones in a functioning gallbladder. She declines surgery. Ursodeoxycholic acid is prescribed.",
     steps=[
         step("الآلية", 4, "How does ursodeoxycholic acid dissolve gallstones?", [
             ("Reduces biliary cholesterol secretion and saturation, allowing cholesterol stones to dissolve", "Correct."),
             ("Breaks down calcium bilirubinate pigment stones", "Pigment/calcified stones do not dissolve."),
             ("Increases gallbladder contraction to expel stones", "No."),
             ("Lyses stones with enzymes", "No.")], ref="KAT|Ch 62"),
         step("الاختيار", 4, "Which stones are suitable? (Select ALL that apply.)", [
             ("Small (< 15 mm) radiolucent cholesterol stones", "Correct."),
             ("Functioning gallbladder with patent cystic duct", "Correct."),
             ("Patient unwilling/unsuitable for surgery", "Correct."),
             ("Radio-opaque calcified stones", "Incorrect."),
             ("Pigment stones in haemolytic anaemia", "Incorrect.")], multi=3, ref="BNF|Ursodeoxycholic acid"),
         step("التثقيف", 4, "Which counselling is correct?", [
             ("Treatment takes months (often up to 2 years) with ultrasound monitoring; stones may recur after stopping", "Correct."),
             ("Stones dissolve within a week", "No."),
             ("Take with oestrogen-containing pills to speed effect", "Oestrogens increase biliary cholesterol."),
             ("Antacids containing aluminium improve absorption", "They bind bile acids and reduce absorption.")], ref="BNF|Ursodeoxycholic acid")],
     summary=["UDCA: ↓ cholesterol saturation of bile; for small radiolucent cholesterol stones; months–years.",
              "Also used in primary biliary cholangitis.",
              "Avoid with bile-acid sequestrants/antacids (separate doses) and oestrogens."])

case("cf.lactose", 43, "Lactose intolerance and enzyme replacement", "عدم تحمل اللاكتوز والتعويض الإنزيمي",
     "gastroenterology", "الجهاز الهضمي", 3, 1, ["CFP|Case 34", "BNF|Pancreatin"],
     "A 45-year-old woman gets bloating, cramps, flatulence and loose stools 1–2 hours after dairy products. She asks about lactase tablets. Her sister has cystic fibrosis and uses pancreatin.",
     steps=[
         step("السبب", 4, "What causes lactose intolerance?", [
             ("Deficiency of brush-border lactase — undigested lactose is fermented by colonic bacteria (gas) and causes osmotic diarrhoea", "Correct."),
             ("IgE-mediated milk protein allergy", "That is cow's milk allergy, not intolerance."),
             ("Pancreatic lipase deficiency", "Causes steatorrhoea."),
             ("Coeliac disease always", "Secondary lactase deficiency can follow mucosal disease, but not always.")], ref="CFP|Case 34"),
         step("اللاكتاز", 4, "How should lactase supplements be used?", [
             ("Taken with the first bite of dairy-containing food (or added to milk beforehand)", "Correct."),
             ("Once daily in the morning regardless of meals", "Must coincide with lactose intake."),
             ("After symptoms start", "Too late."),
             ("Only intravenously", "No.")], ref="CFP|Case 34"),
         step("البنكرياتين", 4, "Which counselling points about pancreatin (for cystic fibrosis) are correct? (Select ALL that apply.)", [
             ("Take with meals and snacks; swallow enteric-coated granules/capsules without chewing", "Correct."),
             ("Adjust dose to fat intake and stool quality", "Correct."),
             ("Very high doses have been associated with fibrosing colonopathy", "Correct."),
             ("Mix into hot food for better effect", "Incorrect. Heat inactivates enzymes."),
             ("Take on an empty stomach", "Incorrect.")], multi=3, ref="BNF|Pancreatin")],
     summary=["Lactose intolerance: lactase deficiency → osmotic diarrhoea and gas; reduce lactose or use lactase with dairy.",
              "Pancreatin: with food; not heated; dose by response; fibrosing colonopathy at very high doses."])

case("cf.gerd-ppi", 44, "GORD treated with a proton-pump inhibitor", "الارتجاع المعدي المريئي ومثبطات مضخة البروتون",
     "gastroenterology", "الجهاز الهضمي", 3, 1, ["CFP|Case 35", "KAT|Ch 62", "BNF|Omeprazole"],
     "A 48-year-old man has heartburn and acid regurgitation after meals and when lying down, 4–5 days a week. No alarm features. Omeprazole 20 mg is started.",
     steps=[
         step("الآلية", 4, "How do PPIs reduce acid?", [
             ("Prodrugs activated in the acidic canaliculus; irreversibly bind cysteines of the parietal-cell H⁺/K⁺-ATPase", "Correct."),
             ("Block H₂ receptors", "Famotidine, ranitidine."),
             ("Neutralize acid", "Antacids."),
             ("Block muscarinic M₁ receptors", "Pirenzepine.")], ref="KAT|Ch 62"),
         step("التوقيت", 4, "When should omeprazole be taken?", [
             ("30–60 minutes before breakfast — pumps are activated by food", "Correct."),
             ("At bedtime with antacids", "Less effective; antacids reduce activation."),
             ("Only when heartburn occurs", "PPIs need regular dosing for maximum effect."),
             ("Chewed with milk", "Enteric-coated: swallow whole.")], ref="BNF|Omeprazole"),
         step("الاستخدام الطويل", 4, "Which long-term PPI risks are recognized? (Select ALL that apply.)", [
             ("Hypomagnesaemia", "Correct."),
             ("C. difficile infection and enteric infections", "Correct."),
             ("Increased fracture risk and B₁₂ deficiency", "Correct."),
             ("Hyperkalaemia", "Incorrect."),
             ("Gastric hypoacidity improves iron absorption", "Incorrect. Iron absorption DEcreases.")], multi=3, ref="BNF|Omeprazole")],
     summary=["PPIs irreversibly inhibit H⁺/K⁺-ATPase; take before breakfast.",
              "Omeprazole/esomeprazole inhibit CYP2C19 — reduce clopidogrel activation.",
              "Long-term: ↓Mg²⁺, ↓B₁₂, fractures, C. difficile; step down to lowest effective dose."])

case("cf.ulcerative-colitis", 45, "Ulcerative colitis: aminosalicylates and steroids", "التهاب القولون التقرحي: الأمينوساليسيلات والستيرويدات",
     "gastroenterology", "الجهاز الهضمي", 4, 2, ["CFP|Case 36", "KAT|Ch 62", "BNF|Ulcerative colitis"],
     "A 22-year-old man has bloody diarrhoea 6 times a day for 3 weeks. Colonoscopy shows continuous left-sided colitis. He is given a short course of oral prednisolone and starts mesalazine.",
     steps=[
         step("السلفاسالازين", 4, "Sulfasalazine is an alternative. How does it reach the colon?", [
             ("An azo bond links 5-ASA to sulfapyridine; colonic bacteria cleave it, releasing 5-ASA locally", "Correct. Sulfapyridine causes most side effects (and is useful in RA)."),
             ("It is absorbed in the stomach and secreted into the colon", "No."),
             ("It is injected rectally only", "Oral."),
             ("It is a prodrug activated by the liver", "No.")], ref="KAT|Ch 62"),
         step("الآثار الجانبية", 4, "Which adverse effects are linked to sulfasalazine/5-ASA? (Select ALL that apply.)", [
             ("Blood dyscrasias — report sore throat, fever, bruising", "Correct."),
             ("Reversible oligospermia (sulfasalazine)", "Correct."),
             ("Orange discoloration of urine/tears (may stain contact lenses)", "Correct."),
             ("Ototoxicity", "Incorrect."),
             ("Hyperglycaemia", "Incorrect.")], multi=3, ref="BNF|Ulcerative colitis"),
         step("الشدة", 4, "He returns with 10 bloody stools/day, fever and tachycardia. What is the appropriate management?", [
             ("Admit for IV corticosteroids (hydrocortisone), VTE prophylaxis, and rescue ciclosporin/infliximab if no response", "Correct. Acute severe colitis (Truelove–Witts)."),
             ("Loperamide to reduce stool frequency", "Antimotility drugs risk toxic megacolon."),
             ("Increase mesalazine only", "Inadequate."),
             ("Oral antibiotics alone", "Not the treatment.")], ref="BNF|Ulcerative colitis")],
     summary=["UC: 5-ASA (mesalazine) for induction/maintenance; steroids for flares (not maintenance).",
              "Steroid-sparing: azathioprine (check TPMT), biologics (infliximab, vedolizumab).",
              "Avoid antimotility drugs and opioids in acute severe colitis."])

case("cf.paeds-asthma", 46, "Childhood asthma and reliever inhalers", "ربو الأطفال وبخاخات الإسعاف",
     "respiratory", "الجهاز التنفسي", 3, 1, ["CFP|Case 37", "KAT|Ch 20", "BNFC|Asthma"],
     "An 8-year-old boy has wheeze and cough with exercise and at night three times a week. He uses a salbutamol MDI with poor technique and no spacer.",
     steps=[
         step("الآلية", 4, "How does salbutamol relieve bronchospasm?", [
             ("β₂ agonist → ↑ cAMP in bronchial smooth muscle → relaxation", "Correct."),
             ("Blocks leukotriene receptors", "Montelukast."),
             ("Anti-inflammatory gene suppression", "Corticosteroids."),
             ("Blocks M₃ receptors", "Ipratropium/tiotropium.")], ref="KAT|Ch 20"),
         step("السيطرة", 4, "What is the most appropriate change?", [
             ("Add a regular low-dose inhaled corticosteroid, use a spacer, check inhaler technique", "Correct. Symptoms ≥ 3 times/week or night waking indicate need for preventer."),
             ("Add a long-acting β₂ agonist alone", "LABA monotherapy is unsafe in asthma."),
             ("Oral prednisolone daily", "Not for maintenance in mild asthma."),
             ("Stop salbutamol", "He needs a reliever.")], ref="BNFC|Asthma"),
         step("آثار الأدوية", 4, "Which adverse effects are linked correctly? (Select ALL that apply.)", [
             ("Salbutamol — tremor, tachycardia, hypokalaemia at high doses", "Correct."),
             ("Inhaled corticosteroid — oral candidiasis and hoarseness (rinse mouth)", "Correct."),
             ("Montelukast — neuropsychiatric effects (nightmares, mood changes)", "Correct."),
             ("Inhaled corticosteroids — severe hyperkalaemia", "Incorrect."),
             ("Salbutamol — bradycardia", "Incorrect.")], multi=3, ref="BNFC|Asthma")],
     summary=["SABA reliever; ICS is the cornerstone preventer; LABA never without ICS.",
              "Spacer and technique checks for children.",
              "Adverse: β₂ (tremor, tachycardia, ↓K⁺); ICS (thrush, dysphonia, growth velocity at high dose)."])

case("cf.rhinitis", 47, "Allergic rhinitis: nasal steroid plus antihistamine", "التهاب الأنف التحسسي: ستيرويد أنفي مع مضاد هيستامين",
     "respiratory", "الحساسية والتنفس", 3, 1, ["CFP|Case 38", "KAT|Ch 20", "BNF|Allergic rhinitis"],
     "A 32-year-old woman has sneezing, rhinorrhoea, nasal blockage and itchy eyes every spring despite cetirizine. She has been using an OTC xylometazoline spray for 3 weeks and now feels more congested.",
     steps=[
         step("الاحتقان", 4, "Why has her congestion worsened?", [
             ("Rebound congestion (rhinitis medicamentosa) from prolonged α-agonist decongestant use", "Correct. Limit to ~7 days."),
             ("Allergy to cetirizine", "Unlikely."),
             ("Sinus cancer", "No evidence."),
             ("The antihistamine dried her nose", "Not congestion.")], ref="BNF|Allergic rhinitis"),
         step("الأفضل", 4, "What is the most effective treatment for her persistent nasal symptoms?", [
             ("A regular intranasal corticosteroid (e.g. fluticasone/mometasone), started before the season", "Correct. Maximum effect after days to 2 weeks."),
             ("Oral pseudoephedrine long-term", "Systemic adverse effects; not for long-term use."),
             ("Oral prednisolone for the whole season", "Systemic steroids are reserved for short courses."),
             ("Antibiotics", "Not infective.")], ref="BNF|Allergic rhinitis"),
         step("السعال", 4, "Which cough/cold medicine facts are correct? (Select ALL that apply.)", [
             ("Dextromethorphan is a centrally acting antitussive (NMDA antagonist) — serotonin syndrome risk with MAOIs", "Correct."),
             ("Pseudoephedrine can raise BP and should be avoided with MAOIs", "Correct."),
             ("Codeine-containing cough medicines are not for children under 12 (CYP2D6 ultra-rapid metabolism)", "Correct."),
             ("Guaifenesin is a strong cough suppressant", "Incorrect. It is an expectorant."),
             ("Nasal decongestants are safe for 6 months continuously", "Incorrect.")], multi=3, ref="KAT|Ch 20")],
     summary=["Allergic rhinitis: intranasal steroid is most effective; add antihistamine for eye/itch symptoms.",
              "Decongestant sprays ≤ 7 days (rebound); oral sympathomimetics raise BP.",
              "Codeine not for < 12 years; dextromethorphan + MAOI → serotonin syndrome."])
