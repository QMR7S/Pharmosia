#!/usr/bin/env python3
"""Pharmosia Question Bank — validate the data and build the app.

Run:  python3 qbank/build.py            (validate + build)
      python3 qbank/build.py --check    (validate only)

Inputs
  qbank/data/refs.json                 reference keys -> full citation
  qbank/data/subjects.json             subjects and the order of their chapter files
  qbank/data/mcq/<subject>/<file>.json one chapter: topics + questions
  qbank/data/cases/<file>.json         one clinical case: presentation + staged steps
  qbank/figures/<name>.svg             figures referenced by questions and cases (python3 qbank/tools/figures.py)
Outputs
  qbank/dist/index.html                the whole app in one file (data, figures, fonts inlined)
  qbank/dist/qbank.json                every question and case in one machine-readable file (for search / AI use)
Any validation error stops the build (exit code 1)."""
import base64, collections, hashlib, json, pathlib, sys, datetime

ROOT = pathlib.Path(__file__).resolve().parent
DATA, FIG, SRC, DIST = ROOT / "data", ROOT / "figures", ROOT / "src", ROOT / "dist"
FONTS = ROOT.parent / "public" / "fonts"
errors, warnings = [], []


def err(where, msg): errors.append(f"{where}: {msg}")
def warn(where, msg): warnings.append(f"{where}: {msg}")
def jload(p):
    try: return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e: err(p.relative_to(ROOT), f"invalid JSON ({e})"); return None


refs = jload(DATA / "refs.json") or {}
subjects_cfg = jload(DATA / "subjects.json") or []
figures = {p.stem: p.read_text(encoding="utf-8").strip() for p in sorted(FIG.glob("*.svg"))}
seen_ids = {}


def check_ref(where, r):
    if not isinstance(r, str) or r.split("|")[0] not in refs: err(where, f"unknown reference {r!r}")


def check_fig(where, f):
    if f is None: return
    if not isinstance(f, dict) or f.get("src") not in figures: err(where, f"missing figure {f!r}")


def check_choice(where, item, need_ref=True):
    opts, ans, rat = item.get("options"), item.get("answer"), item.get("rationale")
    if not isinstance(opts, list) or not 3 <= len(opts) <= 6: err(where, "needs 3-6 options"); return
    if len({o.strip().lower() for o in opts}) != len(opts): err(where, "duplicate options")
    a = ans if isinstance(ans, list) else [ans]
    if not a or any(not isinstance(x, int) or not 0 <= x < len(opts) for x in a) or len(set(a)) != len(a): err(where, f"bad answer {ans!r}")
    if not isinstance(rat, list) or len(rat) != len(opts) or any(not str(x).strip() for x in rat): err(where, "rationale must explain every option")
    for o in opts:
        if o.strip().lower() in ("all of the above", "none of the above", "both a and b"): err(where, f"option {o!r} breaks when options are shuffled")
    if need_ref: check_ref(where, item.get("ref"))
    check_fig(where, item.get("figure"))


def uid(where, i):
    if not i: err(where, "missing id"); return
    if i in seen_ids: err(where, f"duplicate id {i} (also in {seen_ids[i]})")
    seen_ids[i] = where


subjects, answer_pos, answer_pos_cases = [], collections.Counter(), collections.Counter()
for s in subjects_cfg:
    chs = []
    for n, fname in enumerate(s["chapters"], 1):
        p = DATA / "mcq" / s["id"] / f"{fname}.json"
        if not p.exists(): err(s["id"], f"chapter file {fname}.json not found"); continue
        c = jload(p)
        if not c: continue
        where = f"{s['id']}/{fname}"
        for k in ("id", "title", "title_ar", "stage", "topics", "questions", "refs"):
            if k not in c: err(where, f"missing {k}")
        c["number"] = n
        uid(where, c.get("id"))
        tids = {t["id"] for t in c.get("topics", [])}
        used = collections.Counter()
        for r in c.get("refs", []): check_ref(where, r)
        for q in c.get("questions", []):
            w = f"{where}#{q.get('id')}"
            uid(w, q.get("id"))
            if q.get("topic") not in tids: err(w, f"unknown topic {q.get('topic')!r}")
            if q.get("level") not in (1, 2, 3): err(w, "level must be 1, 2 or 3")
            if not str(q.get("q", "")).strip(): err(w, "empty stem")
            n_err = len(errors)
            check_choice(w, q)
            if not q.get("keepOrder") and len(errors) == n_err:
                # stable, id-seeded permutation so the stored order never gives the answer away
                perm = sorted(range(len(q["options"])), key=lambda i: hashlib.sha256(f"{q['id']}:{i}".encode()).hexdigest())
                q["options"] = [q["options"][i] for i in perm]
                q["rationale"] = [q["rationale"][i] for i in perm]
                q["answer"] = sorted(perm.index(a) for a in q["answer"]) if isinstance(q["answer"], list) else perm.index(q["answer"])
            used[q.get("topic")] += 1
            if isinstance(q.get("answer"), int): answer_pos[q["answer"]] += 1
        for t in tids - set(used): warn(where, f"topic {t} has no questions")
        chs.append(c)
    subjects.append({k: s[k] for k in ("id", "title", "title_ar", "desc_ar")} | {"chapters": chs})

# one Arabic heading per body system, so the cases page groups cleanly
SYSTEMS = {"autonomic": "الجهاز العصبي الذاتي", "anaesthesia": "التخدير", "cardiology": "القلب والأوعية الدموية",
           "respiratory": "الجهاز التنفسي والحساسية", "gastroenterology": "الجهاز الهضمي", "endocrine": "الغدد الصم والاستقلاب",
           "endocrinology": "الغدد الصم والاستقلاب", "neurology": "الأعصاب", "psychiatry": "الطب النفسي",
           "infection": "الأمراض المعدية", "musculoskeletal": "العضلات والمفاصل والألم", "oncology": "الأورام",
           "obstetrics": "النسائية والتوليد", "urology": "الكلى والمسالك البولية", "toxicology": "السموم والطوارئ",
           "paediatrics": "طب الأطفال"}
cases = []
for p in sorted((DATA / "cases").glob("*.json")):
    k = jload(p)
    if not k: continue
    if k.get("system") == "endocrinology": k["system"] = "endocrine"
    k["system_ar"] = SYSTEMS.get(k.get("system"), k.get("system_ar"))
    where = f"case/{p.stem}"
    for f in ("id", "title", "title_ar", "system", "system_ar", "stage", "level", "presentation", "steps", "summary", "refs"):
        if f not in k: err(where, f"missing {f}")
    uid(where, k.get("id"))
    for r in k.get("refs", []): check_ref(where, r)
    for f in k.get("presentation", {}).get("figures", []): check_fig(where, f)
    for lab in k.get("presentation", {}).get("labs", []) or []:
        if len(lab) < 3 or (len(lab) > 3 and lab[3] not in ("", "H", "L")): err(where, f"bad lab row {lab}")
    for st in k.get("steps", []):
        w = f"{where}#{st.get('id')}"
        if not st.get("id"): err(w, "step id missing")
        if not isinstance(st.get("points"), (int, float)) or st["points"] <= 0: err(w, "points must be > 0")
        n_err = len(errors)
        check_choice(w, st, need_ref=False)
        if not st.get("keepOrder") and len(errors) == n_err:
            perm = sorted(range(len(st["options"])), key=lambda i: hashlib.sha256(f"{k['id']}/{st['id']}:{i}".encode()).hexdigest())
            st["options"] = [st["options"][i] for i in perm]
            st["rationale"] = [st["rationale"][i] for i in perm]
            st["answer"] = sorted(perm.index(a) for a in st["answer"]) if isinstance(st["answer"], list) else perm.index(st["answer"])
            if isinstance(st["answer"], int): answer_pos_cases[st["answer"]] += 1
        if st.get("ref"): check_ref(w, st["ref"])
        for f in (st.get("reveal") or {}).get("figures", []): check_fig(w, f)
        st["ans"] = st["answer"] if isinstance(st.get("answer"), list) else [st.get("answer")]
    cases.append(k)
cases.sort(key=lambda k: (k.get("order", 99), k["id"]))

nq = sum(len(c["questions"]) for s in subjects for c in s["chapters"])
print(f"subjects {len(subjects)} · chapters {sum(len(s['chapters']) for s in subjects)} · questions {nq} · cases {len(cases)} · figures {len(figures)}")
print("correct-answer position — questions:", dict(sorted(answer_pos.items())), "· case steps:", dict(sorted(answer_pos_cases.items())))
for w in warnings: print("warning:", w)
if errors:
    for e in errors: print("ERROR:", e)
    print(f"{len(errors)} error(s); nothing built."); sys.exit(1)
if "--check" in sys.argv: print("data valid."); sys.exit(0)

used_figs = set()
def collect(o):
    if isinstance(o, dict):
        if "src" in o and o["src"] in figures: used_figs.add(o["src"])
        for v in o.values(): collect(v)
    elif isinstance(o, list):
        for v in o: collect(v)
collect(subjects); collect(cases)
payload = {"version": datetime.date.today().isoformat(), "refs": refs, "subjects": subjects, "cases": cases,
           "figures": {k: v for k, v in figures.items() if k in used_figs}}
blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

def font(name, family, weight):
    f = FONTS / name
    if not f.exists(): return ""
    return f'@font-face{{font-family:"{family}";src:url(data:font/woff2;base64,{base64.b64encode(f.read_bytes()).decode()}) format("woff2");font-weight:{weight};font-display:swap}}'
fonts = font("tajawal-400.woff2", "Tajawal", "400") + font("tajawal-700.woff2", "Tajawal", "500 700") + font("tajawal-800.woff2", "Tajawal", "800 900") + font("inter.woff2", "Inter", "100 900")

html = (SRC / "template.html").read_text(encoding="utf-8")
html = html.replace("/*fonts*/", fonts).replace("/*css*/", (SRC / "app.css").read_text(encoding="utf-8"))
html = html.replace("/*data*/", blob).replace("/*js*/", (SRC / "app.js").read_text(encoding="utf-8"))
DIST.mkdir(exist_ok=True)
(DIST / "index.html").write_text(html, encoding="utf-8")

export = {"version": payload["version"], "references": refs, "subjects": [], "cases": []}
for s in subjects:
    export["subjects"].append({"id": s["id"], "title": s["title"], "chapters": [
        {"id": c["id"], "number": c["number"], "title": c["title"], "title_ar": c["title_ar"], "stage": c["stage"], "references": c["refs"],
         "topics": [t | {"questions": [{k: q[k] for k in q if k not in ("figure",)} for q in c["questions"] if q["topic"] == t["id"]]} for t in c["topics"]]}
        for c in s["chapters"]]})
export["cases"] = [{k: v for k, v in c.items() if k != "order"} for c in cases]
for c in export["cases"]:
    for st in c["steps"]: st.pop("ans", None)
(DIST / "qbank.json").write_text(json.dumps(export, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"built dist/index.html ({len(html.encode()) // 1024} KB) and dist/qbank.json")
