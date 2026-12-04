"""Compact authoring → app JSON.

Authoring files live in qbank/authoring/*.py and call the helpers below.
In every question/step the CORRECT option is written FIRST (build.py shuffles
deterministically). For select-all questions pass multi=N: the first N options
are the correct ones.

    chapter("pharmacology", "03-cardiovascular", "CVX")          # id prefix
    topic("local-anaesthetics", "Local anaesthetics")            # adds topic if new
    q("diuretics", 2, "Stem?", [("Right", "why"), ("Wrong", "why"), ...],
      pearl="...", ref="KAT|Ch 15", multi=0, keep=False)

    case("cf.anaphylaxis", 11, "Title", "عنوان", "system", "النظام", 3, 2,
         refs=[...], text="...", vitals=[...], labs=[...], meds=[...], figures=[...],
         steps=[step("عنوان", 4, "Q?", [(opt, why), ...], ref="...", teach=None,
                     reveal=None, multi=0)], summary=[...])

Run:  python3 qbank/tools/author.py   (idempotent: regenerated items are replaced)
"""
import json, re, glob, os, runpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
_ch = {}          # (subject, file) -> {"prefix":..., "topics":[...], "qs":[...]}
_cur = None
_cases = []


def chapter(subject, file, prefix):
    global _cur
    _cur = _ch.setdefault((subject, file), {"prefix": prefix, "topics": [], "qs": []})


def topic(tid, title):
    _cur["topics"].append({"id": tid, "title": title})


def _opts(opts, multi):
    o = [t for t, _ in opts]
    r = [("Correct. " if i < max(multi, 1) and not w.startswith(("Correct", "Incorrect")) else
          ("Incorrect. " if multi and i >= multi and not w.startswith(("Correct", "Incorrect")) else "")) + w
         for i, (_, w) in enumerate(opts)]
    ans = list(range(multi)) if multi else 0
    return o, r, ans


def q(tp, level, stem, opts, pearl=None, ref=None, multi=0, keep=False):
    o, r, ans = _opts(opts, multi)
    d = {"id": f"{_cur['prefix']}-{len(_cur['qs']) + 1:02d}", "topic": tp, "level": level, "q": stem,
         "options": o, "answer": ans, "rationale": r}
    if pearl: d["pearl"] = pearl
    if ref: d["ref"] = ref
    if keep: d["keepOrder"] = True
    _cur["qs"].append(d)


def step(title_ar, points, stem, opts, ref=None, teach=None, reveal=None, multi=0, keep=False):
    o, r, ans = _opts(opts, multi)
    d = {"title_ar": title_ar, "points": points, "q": stem, "options": o, "answer": ans, "rationale": r}
    if ref: d["ref"] = ref
    if teach: d["teach"] = teach
    if reveal: d["reveal"] = reveal if isinstance(reveal, dict) else {"text": reveal}
    if keep: d["keepOrder"] = True
    return d


def case(cid, order, title, title_ar, system, system_ar, stage, level, refs, text,
         steps, summary, vitals=None, labs=None, meds=None, figures=None):
    pres = {"text": text}
    if vitals: pres["vitals"] = vitals
    if labs: pres["labs"] = labs
    if meds: pres["meds"] = meds
    if figures: pres["figures"] = figures
    for i, s in enumerate(steps):
        s["id"] = f"s{i + 1}"
    _cases.append({"id": cid, "order": order, "title": title, "title_ar": title_ar, "system": system,
                   "system_ar": system_ar, "stage": stage, "level": level, "refs": refs,
                   "presentation": pres, "steps": [{"id": s.pop("id"), **s} for s in steps], "summary": summary})


def main():
    g = {k: v for k, v in globals().items() if k in ("chapter", "topic", "q", "step", "case")}
    for f in sorted(glob.glob(os.path.join(ROOT, "authoring", "*.py"))):
        runpy.run_path(f, init_globals=g)
    for (subject, file), c in _ch.items():
        path = os.path.join(DATA, "mcq", subject, file + ".json")
        d = json.load(open(path, encoding="utf-8"))
        have = {t["id"] for t in d["topics"]}
        d["topics"] += [t for t in c["topics"] if t["id"] not in have]
        d["questions"] = [x for x in d["questions"] if not x["id"].startswith(c["prefix"] + "-")] + c["qs"]
        json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"{file}: +{len(c['qs'])} → {len(d['questions'])}")
    for k in _cases:
        slug = re.sub(r"[^a-z0-9]+", "-", k["id"].split(".", 1)[-1])
        path = os.path.join(DATA, "cases", f"{k['order']:02d}-{slug}.json")
        json.dump(k, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if _cases:
        print(f"cases written: {len(_cases)}")


if __name__ == "__main__":
    main()
