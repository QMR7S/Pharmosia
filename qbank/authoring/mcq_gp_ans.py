# MCQs extending General Principles and Autonomic chapters (coverage map: Lippincott Q&A ch 1–2).

chapter("pharmacology", "01-general-principles", "GPX")
q("absorption", 1, "Which route gives 100% bioavailability by definition?", [
    ("Intravenous", "All the dose enters the systemic circulation."),
    ("Oral", "Subject to incomplete absorption and first-pass metabolism."),
    ("Intramuscular", "Usually high but not by definition 100%."),
    ("Transdermal", "Slow and incomplete.")], ref="KAT|Ch 3")
q("absorption", 1, "A drug avoids hepatic first-pass metabolism when given by which route?", [
    ("Sublingual", "Venous drainage from the mouth bypasses the portal circulation (e.g. glyceryl trinitrate)."),
    ("Oral tablet swallowed", "Absorbed into the portal vein."),
    ("Oral solution", "Still portal."),
    ("Enteric-coated tablet", "Still portal; coating only protects from gastric acid.")], ref="KAT|Ch 3")
q("absorption", 2, "100 mg of a drug is given orally and 60 mg reaches the systemic circulation unchanged. Its oral bioavailability (F) is:", [
    ("60%", "F = amount reaching systemic circulation ÷ dose = 60/100."),
    ("40%", "That is the fraction lost."),
    ("100%", "Only IV."),
    ("Cannot be calculated", "It can — F is a simple ratio.")], keep=False, ref="KAT|Ch 3")
q("absorption", 2, "Why are enteric-coated tablets used?", [
    ("To protect acid-labile drugs from gastric acid or protect the stomach from irritant drugs; the coat dissolves at the higher pH of the duodenum", "Correct."),
    ("To make the drug act faster", "Enteric coating delays absorption."),
    ("To allow crushing", "Coated tablets should not be crushed."),
    ("To increase first-pass metabolism", "No.")], ref="KAT|Ch 3")
q("distribution", 2, "A single 100 mg dose produces an initial plasma concentration of 20 mg/L. What is the apparent volume of distribution?", [
    ("5 L", "Vd = dose ÷ C₀ = 100 mg ÷ 20 mg/L."),
    ("0.2 L", "Inverted."),
    ("20 L", "No."),
    ("2,000 L", "Units error.")], keep=True, ref="KAT|Ch 3")
q("distribution", 2, "A drug has a volume of distribution of 4 L in a 70-kg adult. Where is it mainly confined?", [
    ("Plasma (highly protein-bound or very large molecule, e.g. heparin)", "Plasma volume ≈ 3–4 L."),
    ("Total body water", "≈ 42 L."),
    ("Extracellular fluid", "≈ 14 L."),
    ("Extensively bound in tissues", "Vd would be much larger than total body water.")], ref="KAT|Ch 3")
q("distribution", 2, "The short duration of action of a single IV dose of thiopental is mainly due to:", [
    ("Redistribution from brain to muscle and fat", "Highly lipid-soluble: rapid brain entry then redistribution."),
    ("Rapid hepatic metabolism", "Metabolism is slow; this explains accumulation after repeated doses."),
    ("Rapid renal excretion", "No."),
    ("Binding to plasma esterases", "No.")], ref="KAT|Ch 25")
q("distribution", 2, "What is the role of P-glycoprotein (ABCB1) in drug disposition?", [
    ("An efflux pump that limits intestinal absorption and brain entry and pumps drugs into bile and urine", "Inhibitors (verapamil, amiodarone, clarithromycin) raise digoxin and dabigatran levels."),
    ("It carries drugs from gut lumen into blood", "It pumps OUT of cells."),
    ("It metabolizes drugs by oxidation", "That is CYP450."),
    ("It is a plasma binding protein", "Albumin/α₁-acid glycoprotein.")], ref="KAT|Ch 4")
q("metabolism", 1, "Phase I drug metabolism reactions are mainly:", [
    ("Oxidation, reduction and hydrolysis", "Often by CYP450 enzymes in the smooth endoplasmic reticulum."),
    ("Glucuronidation", "Phase II conjugation."),
    ("Sulfation", "Phase II."),
    ("Acetylation", "Phase II.")], ref="KAT|Ch 4")
q("metabolism", 2, "Which CYP isoform metabolizes the largest share of clinically used drugs?", [
    ("CYP3A4", "≈ 50% of drugs; inhibited by clarithromycin, ketoconazole, grapefruit; induced by rifampicin, carbamazepine, St John's wort."),
    ("CYP1A2", "Theophylline, caffeine, clozapine."),
    ("CYP2E1", "Ethanol, paracetamol (toxic pathway)."),
    ("CYP2D6", "≈ 20–25% (codeine, many antidepressants/β-blockers).")], ref="KAT|Ch 4")
q("metabolism", 2, "Neonates develop 'grey baby syndrome' with chloramphenicol mainly because of:", [
    ("Immature glucuronidation (UGT) capacity", "Chloramphenicol accumulates → cardiovascular collapse."),
    ("Excess acetylation", "No."),
    ("High renal clearance", "Neonatal renal function is immature."),
    ("High plasma albumin", "No.")], ref="KAT|Ch 4")
q("metabolism", 3, "Chronic heavy alcohol use increases the risk of paracetamol hepatotoxicity because:", [
    ("CYP2E1 is induced and glutathione stores are depleted, increasing and failing to detoxify NAPQI", "Correct."),
    ("Alcohol inhibits paracetamol absorption", "No."),
    ("Alcohol increases glucuronidation", "Not the mechanism."),
    ("Alcohol blocks renal excretion of paracetamol", "No.")], ref="KAT|Ch 4")
q("elimination", 2, "A drug has a half-life of 12 h. Given regularly, approximately when is steady state reached?", [
    ("About 48–60 h (4–5 half-lives)", "Steady state depends only on half-life, not dose or interval."),
    ("12 h", "One half-life → 50%."),
    ("24 h", "75%."),
    ("1 week", "Too long.")], keep=False, ref="KAT|Ch 3")
q("elimination", 2, "Which dosing method keeps plasma concentration most constant over a 2-week admission?", [
    ("Continuous IV infusion", "No peaks and troughs once at steady state."),
    ("Once-weekly IV injection", "Large fluctuations."),
    ("Twice-weekly injection", "Fluctuations."),
    ("Single daily injection", "Peaks and troughs.")], ref="KAT|Ch 3")
q("elimination", 2, "Steady-state concentration of a drug at a fixed infusion rate is determined by:", [
    ("Infusion rate ÷ clearance (Css = R/CL)", "Clearance alone (with F for oral) determines average Css."),
    ("Volume of distribution only", "Vd affects time course and loading dose."),
    ("Half-life only", "Half-life determines TIME to steady state."),
    ("Protein binding only", "Indirectly through clearance.")], ref="KAT|Ch 3")
q("elimination", 2, "A loading dose is calculated from:", [
    ("Target concentration × volume of distribution (÷ F if oral)", "Loading dose = Cp × Vd / F."),
    ("Target concentration × clearance", "That gives the maintenance rate."),
    ("Half-life × dose", "No."),
    ("Clearance ÷ Vd", "That is the elimination rate constant k.")], ref="KAT|Ch 3")
q("elimination", 2, "In aspirin overdose, alkalinizing the urine increases salicylate excretion because:", [
    ("Salicylic acid (weak acid) becomes ionized in alkaline urine and is 'trapped' — less tubular reabsorption", "Ion trapping."),
    ("Bicarbonate increases glomerular filtration", "No."),
    ("Alkalinization increases protein binding", "No."),
    ("Bicarbonate is a salicylate antidote that binds it", "No.")], ref="KAT|Ch 3")
q("elimination", 2, "A weak base with pKa 7.0 is at pH 7.0. What fraction is ionized?", [
    ("50%", "When pH = pKa, ionized = un-ionized."),
    ("10%", "That is at pH 8.0 for a base."),
    ("90%", "That is at pH 6.0 for a base."),
    ("99%", "pH 5.0 for a base.")], keep=False, ref="KAT|Ch 1")
q("receptors", 1, "Which receptor type acts fastest (milliseconds)?", [
    ("Ligand-gated ion channel (e.g. nicotinic, GABA-A)", "Direct channel opening."),
    ("G-protein-coupled receptor", "Seconds."),
    ("Tyrosine-kinase receptor", "Minutes."),
    ("Nuclear receptor", "Hours (gene transcription).")], ref="KAT|Ch 2")
q("receptors", 2, "Which receptor class do steroid and thyroid hormones act on?", [
    ("Intracellular (nuclear) receptors that regulate gene transcription", "Slow onset, persistent effects."),
    ("Ligand-gated ion channels", "No."),
    ("Tyrosine-kinase receptors", "Insulin and growth factors."),
    ("Gs-coupled receptors", "β-agonists.")], ref="KAT|Ch 2")
q("receptors", 2, "Protamine reverses heparin by which type of antagonism?", [
    ("Chemical antagonism — it binds heparin directly to form an inactive complex", "Correct."),
    ("Competitive receptor antagonism", "No receptor involved."),
    ("Physiological antagonism", "Opposing effects through different receptors (e.g. adrenaline vs histamine)."),
    ("Pharmacokinetic antagonism", "Altering absorption/metabolism.")], ref="KAT|Ch 2")
q("receptors", 2, "Adrenaline reversing histamine-induced bronchospasm is an example of:", [
    ("Physiological (functional) antagonism", "Opposite effects via different receptors."),
    ("Competitive antagonism", "They act on different receptors."),
    ("Chemical antagonism", "No binding between them."),
    ("Irreversible antagonism", "No.")], ref="KAT|Ch 2")
q("receptors", 2, "Rapidly diminishing response to repeated doses over minutes (e.g. ephedrine, nitrates) is called:", [
    ("Tachyphylaxis", "Acute tolerance (e.g. depletion of transmitter stores)."),
    ("Idiosyncrasy", "Unusual genetically determined reaction."),
    ("Supersensitivity", "Opposite."),
    ("Addiction", "Behavioural.")], ref="KAT|Ch 2")
q("dose-response", 2, "Drug A has a lower EC₅₀ than drug B but the same maximal effect. Therefore drug A is:", [
    ("More potent, equally efficacious", "Potency = position on the dose axis; efficacy = Emax."),
    ("More efficacious", "Emax is the same."),
    ("Less potent", "Lower EC₅₀ = more potent."),
    ("A partial agonist", "Same Emax as B.")], ref="KAT|Ch 2")
q("dose-response", 2, "A competitive antagonist added to an agonist produces which change on the log dose–response curve?", [
    ("Parallel rightward shift with the same maximum", "Surmountable: ↑ EC₅₀, Emax unchanged."),
    ("Reduced maximum with no shift", "Non-competitive/irreversible."),
    ("Leftward shift", "Potentiation."),
    ("No change", "No.")], ref="KAT|Ch 2")
q("dose-response", 2, "A competitive enzyme inhibitor affects Michaelis–Menten parameters by:", [
    ("Increasing Km with no change in Vmax", "Overcome by more substrate."),
    ("Decreasing Vmax with no change in Km", "Non-competitive inhibition."),
    ("Decreasing both", "Uncompetitive."),
    ("Increasing Vmax", "No.")], ref="KAT|Ch 2")
q("dose-response", 1, "The therapeutic index is defined as:", [
    ("TD₅₀ ÷ ED₅₀ (or LD₅₀ ÷ ED₅₀ in animals)", "A large value means a wide safety margin."),
    ("ED₅₀ ÷ TD₅₀", "Inverted."),
    ("Emax ÷ EC₅₀", "No."),
    ("Dose ÷ clearance", "No.")], ref="KAT|Ch 2")
q("dose-response", 2, "Which drug pair is an example of synergism (effect greater than the sum)?", [
    ("Trimethoprim + sulfamethoxazole (sequential folate blockade)", "Correct."),
    ("Two short-acting β₂ agonists", "Additive."),
    ("Naloxone + morphine", "Antagonism."),
    ("Heparin + protamine", "Chemical antagonism.")], ref="KAT|Ch 2")
q("pharmacogenetics", 2, "A patient develops prolonged apnoea after succinylcholine. The most likely cause is:", [
    ("Genetic pseudocholinesterase (butyrylcholinesterase) deficiency", "Succinylcholine is normally hydrolysed in minutes."),
    ("CYP2D6 poor metabolism", "Not involved."),
    ("Slow acetylation", "Isoniazid/hydralazine."),
    ("G6PD deficiency", "Haemolysis.")], ref="KAT|Ch 5")
q("pharmacogenetics", 2, "Which drug is most associated with haemolysis in G6PD deficiency?", [
    ("Primaquine", "Also dapsone, rasburicase, nitrofurantoin, sulfonamides."),
    ("Paracetamol in normal doses", "Generally safe."),
    ("Amoxicillin", "No."),
    ("Metformin", "No.")], ref="KAT|Ch 5")
q("pharmacogenetics", 3, "Which drug is CONTRAINDICATED in pregnancy because it is a known teratogen (formerly FDA category X)?", [
    ("Isotretinoin", "Severe craniofacial, cardiac and CNS malformations — pregnancy prevention programme."),
    ("Paracetamol", "Considered safe."),
    ("Penicillin", "Safe."),
    ("Insulin", "Safe and preferred.")], ref="KAT|Ch 59")
q("pharmacogenetics", 2, "When is the embryo most sensitive to structural teratogenic damage?", [
    ("Organogenesis — about days 18–55 after conception (weeks 3–8)", "Before this: 'all-or-none' effect."),
    ("First 2 weeks after conception", "All-or-none period."),
    ("Third trimester", "Functional, not major structural, effects."),
    ("During labour", "No.")], ref="KAT|Ch 59")

chapter("pharmacology", "02-autonomic", "ANSX")
q("cholinergic", 1, "Which neurotransmitter is released by ALL preganglionic autonomic neurons?", [
    ("Acetylcholine (acting on nicotinic N_{N} receptors)", "Both sympathetic and parasympathetic ganglia."),
    ("Noradrenaline", "Most postganglionic sympathetic neurons."),
    ("Dopamine", "Renal vasculature."),
    ("Adrenaline", "Adrenal medulla hormone.")], ref="KAT|Ch 6")
q("cholinergic", 2, "Sympathetic postganglionic fibres to sweat glands release which transmitter?", [
    ("Acetylcholine acting on muscarinic receptors", "Exception to the rule."),
    ("Noradrenaline acting on α₁", "No."),
    ("Adrenaline", "No."),
    ("Dopamine", "No.")], ref="KAT|Ch 6")
q("cholinergic", 2, "Bethanechol is used for postoperative urinary retention because it:", [
    ("Is a muscarinic agonist resistant to cholinesterase, contracting the detrusor", "No nicotinic action."),
    ("Blocks α₁ receptors", "Tamsulosin."),
    ("Is a cholinesterase inhibitor", "Neostigmine."),
    ("Relaxes the detrusor", "Opposite.")], ref="KAT|Ch 7")
q("cholinergic", 2, "Pilocarpine lowers intraocular pressure in angle-closure glaucoma by:", [
    ("Contracting the ciliary muscle and constricting the pupil (miosis), opening the trabecular meshwork", "Muscarinic agonist."),
    ("Reducing aqueous production", "β-blockers, carbonic anhydrase inhibitors."),
    ("Increasing uveoscleral outflow", "Prostaglandin analogues."),
    ("Dilating the pupil", "Mydriasis worsens angle closure.")], ref="KAT|Ch 7")
q("cholinergic", 2, "Which drug treats central anticholinergic toxicity because it is a tertiary amine that crosses the BBB?", [
    ("Physostigmine", "Neostigmine and pyridostigmine are quaternary and do not."),
    ("Neostigmine", "Quaternary."),
    ("Pyridostigmine", "Quaternary."),
    ("Edrophonium", "Quaternary, very short-acting.")], ref="KAT|Ch 7")
q("cholinergic", 2, "Rivastigmine and donepezil are used in Alzheimer disease because they:", [
    ("Inhibit acetylcholinesterase in the brain, increasing cortical ACh", "Modest symptomatic benefit; memantine is an NMDA antagonist."),
    ("Block muscarinic receptors", "Would worsen cognition."),
    ("Increase dopamine", "No."),
    ("Remove amyloid plaques", "Monoclonal antibodies (lecanemab) target amyloid.")], ref="KAT|Ch 7")
q("cholinergic", 3, "In organophosphate poisoning, pralidoxime must be given early because:", [
    ("It reactivates acetylcholinesterase only before 'ageing' of the phosphorylated enzyme", "Atropine treats muscarinic effects; pralidoxime helps nicotinic weakness."),
    ("It is a muscarinic antagonist", "That is atropine."),
    ("It increases ACh synthesis", "No."),
    ("It is metabolized slowly", "No.")], ref="KAT|Ch 7")
q("anticholinergic", 2, "Which antimuscarinic is used topically in eye examinations for short mydriasis and cycloplegia?", [
    ("Tropicamide or cyclopentolate", "Atropine lasts 7–10 days."),
    ("Pilocarpine", "Causes miosis."),
    ("Timolol", "β-blocker for glaucoma."),
    ("Phenylephrine alone", "Mydriasis without cycloplegia.")], ref="KAT|Ch 8")
q("anticholinergic", 2, "An inhaled antimuscarinic used for COPD maintenance is:", [
    ("Tiotropium", "Long-acting M₃ blocker; ipratropium is short-acting."),
    ("Salmeterol", "LABA."),
    ("Montelukast", "LTRA."),
    ("Theophylline", "PDE inhibitor/adenosine antagonist.")], ref="KAT|Ch 20")
q("anticholinergic", 2, "Which finding distinguishes anticholinergic toxicity from sympathomimetic toxicity?", [
    ("Dry, hot skin (no sweating) — sympathomimetics cause sweating", "'Dry as a bone, red as a beet, hot as a hare, blind as a bat, mad as a hatter'."),
    ("Mydriasis", "Both."),
    ("Tachycardia", "Both."),
    ("Agitation", "Both.")], ref="KAT|Ch 8")
q("nmj", 2, "Succinylcholine causes paralysis by:", [
    ("Persistent depolarization of the motor end plate (phase I block) — fasciculations then flaccid paralysis", "Not reversed (worsened) by neostigmine in phase I."),
    ("Competitive blockade of nicotinic receptors", "Non-depolarizing agents (rocuronium)."),
    ("Blocking ACh release", "Botulinum toxin."),
    ("Blocking Ca²⁺ release from the SR", "Dantrolene.")], ref="KAT|Ch 27")
q("nmj", 2, "Which adverse effect of succinylcholine is dangerous in burns, crush injuries and denervation?", [
    ("Hyperkalaemia from extrajunctional receptor proliferation", "Can cause cardiac arrest."),
    ("Hypoglycaemia", "No."),
    ("Bronchodilation", "No."),
    ("Hypocalcaemia", "No.")], ref="KAT|Ch 27")
q("nmj", 2, "Sugammadex reverses rocuronium by:", [
    ("Encapsulating (chelating) the steroidal relaxant molecule", "Rapid reversal without muscarinic effects."),
    ("Inhibiting acetylcholinesterase", "Neostigmine (given with glycopyrronium)."),
    ("Blocking nicotinic receptors", "No."),
    ("Enhancing rocuronium metabolism", "No.")], ref="KAT|Ch 27")
q("nmj", 2, "Botulinum toxin causes paralysis by:", [
    ("Cleaving SNARE proteins, preventing ACh vesicle release", "Used therapeutically for dystonia, spasticity, hyperhidrosis."),
    ("Blocking nicotinic receptors", "No."),
    ("Inhibiting choline uptake", "Hemicholinium."),
    ("Inhibiting ACh storage in vesicles", "Vesamicol.")], ref="KAT|Ch 6")
q("nmj", 2, "Which centrally acting skeletal muscle relaxant is a GABA-B agonist used for spasticity?", [
    ("Baclofen", "Abrupt withdrawal → seizures/hallucinations."),
    ("Dantrolene", "Acts peripherally on RyR1."),
    ("Tizanidine", "α₂ agonist."),
    ("Diazepam", "GABA-A modulator.")], ref="KAT|Ch 27")
q("adrenergic", 2, "Which receptor mediates adrenaline-induced hepatic glycogenolysis and hyperglycaemia?", [
    ("β₂ (and α₁)", "Increases glucose output."),
    ("M₂", "No."),
    ("D₁", "No."),
    ("H₁", "No.")], ref="KAT|Ch 9")
q("adrenergic", 2, "Dobutamine is used in cardiogenic shock mainly because it:", [
    ("Is a β₁ agonist increasing contractility with little vasoconstriction", "Inotrope."),
    ("Is a pure α₁ agonist", "Phenylephrine."),
    ("Is a D₂ agonist", "No."),
    ("Blocks β₁ receptors", "No.")], ref="KAT|Ch 9")
q("adrenergic", 2, "Clonidine lowers blood pressure by:", [
    ("Stimulating central α₂ receptors, reducing sympathetic outflow", "Abrupt withdrawal → rebound hypertension."),
    ("Blocking α₁ receptors", "Prazosin."),
    ("Blocking β₁ receptors", "No."),
    ("Depleting noradrenaline stores", "Reserpine.")], ref="KAT|Ch 11")
q("adrenergic", 2, "Reserpine reduces sympathetic activity by:", [
    ("Irreversibly blocking VMAT, depleting vesicular noradrenaline, dopamine and serotonin", "Can cause depression."),
    ("Blocking noradrenaline reuptake", "Cocaine/TCAs."),
    ("Inhibiting tyrosine hydroxylase", "Metirosine."),
    ("Blocking α₂", "Yohimbine.")], ref="KAT|Ch 6")
q("adrenergic", 1, "The rate-limiting enzyme in catecholamine synthesis is:", [
    ("Tyrosine hydroxylase", "Tyrosine → DOPA."),
    ("DOPA decarboxylase", "Not rate-limiting."),
    ("Dopamine β-hydroxylase", "Not rate-limiting."),
    ("Phenylethanolamine N-methyltransferase", "Converts NA to adrenaline in adrenal medulla.")], ref="KAT|Ch 6")
q("adrenergic", 2, "Cocaine and tricyclic antidepressants potentiate noradrenaline by:", [
    ("Blocking the noradrenaline reuptake transporter (NET, uptake 1)", "Cocaine also blocks DAT and SERT."),
    ("Inhibiting MAO", "MAOIs."),
    ("Stimulating NA release", "Amphetamine/tyramine."),
    ("Blocking α₂ receptors", "No.")], ref="KAT|Ch 6")
q("adrenergic", 2, "Atomoxetine is used in ADHD as a:", [
    ("Selective noradrenaline reuptake inhibitor (non-stimulant)", "Low abuse potential; monitor for suicidal ideation."),
    ("Dopamine-releasing stimulant", "Amphetamines."),
    ("MAO inhibitor", "No."),
    ("α₂ antagonist", "Guanfacine is an α₂ AGONIST also used in ADHD.")], ref="KAT|Ch 9")
q("adrenergic-blockers", 2, "Tamsulosin relieves BPH symptoms by:", [
    ("Selective α₁A blockade relaxing prostatic and bladder-neck smooth muscle", "Floppy iris syndrome in cataract surgery; first-dose hypotension."),
    ("Inhibiting 5α-reductase", "Finasteride."),
    ("Blocking M₃ receptors", "No."),
    ("Stimulating β₃", "Mirabegron.")], ref="KAT|Ch 10")
q("adrenergic-blockers", 2, "Phenoxybenzamine is used before surgery for phaeochromocytoma because it:", [
    ("Irreversibly blocks α receptors, preventing hypertensive crises (β-blocker added only after α-blockade)", "β-blocker first would leave unopposed α vasoconstriction."),
    ("Inhibits catecholamine synthesis only", "Metirosine."),
    ("Is a selective β₁ blocker", "No."),
    ("Is a reversible α₂ agonist", "No.")], ref="KAT|Ch 10")
q("adrenergic-blockers", 2, "Which β-blocker has intrinsic sympathomimetic activity (partial agonist)?", [
    ("Pindolol", "Less bradycardia; avoided after MI."),
    ("Atenolol", "No ISA."),
    ("Propranolol", "No ISA."),
    ("Bisoprolol", "No ISA.")], ref="KAT|Ch 10")
q("adrenergic-blockers", 2, "Which β-blocker also releases nitric oxide (vasodilating)?", [
    ("Nebivolol", "Highly β₁ selective + NO-mediated vasodilation."),
    ("Nadolol", "Non-selective, renal excretion, long half-life."),
    ("Esmolol", "Ultra-short-acting IV."),
    ("Sotalol", "Also class III.")], ref="KAT|Ch 10")
q("ans-eye", 2, "Timolol eye drops lower intraocular pressure by:", [
    ("Reducing aqueous humour production by the ciliary epithelium", "Systemic absorption can cause bronchospasm/bradycardia."),
    ("Increasing trabecular outflow", "Pilocarpine."),
    ("Increasing uveoscleral outflow", "Latanoprost."),
    ("Constricting the pupil", "Pilocarpine.")], ref="KAT|Ch 10")
q("ans-eye", 2, "Latanoprost eye drops can cause which characteristic adverse effect?", [
    ("Permanent darkening of the iris and lengthening of eyelashes", "PGF₂α analogue increasing uveoscleral outflow."),
    ("Bronchospasm", "Timolol."),
    ("Miosis", "Pilocarpine."),
    ("Metabolic acidosis", "Systemic acetazolamide.")], ref="KAT|Ch 10")
q("ans-eye", 2, "Brimonidine lowers IOP as a/an:", [
    ("α₂ agonist (reduces aqueous production and increases uveoscleral outflow)", "Avoid in young children (CNS depression)."),
    ("α₁ antagonist", "No."),
    ("Muscarinic antagonist", "No."),
    ("Carbonic anhydrase inhibitor", "Dorzolamide, brinzolamide.")], ref="KAT|Ch 10")
