"""Build src/qbank-bundle.mjs from content/qbank (MCQs, staged cases, figures) for the owner's one-click import.
Deterministic: ids come from the content ids, options are shuffled with a seed from the question id (except
keepOrder), so a rebuild never moves an answer. Validates everything; exits 1 on any error.
Usage: python3 scripts/build-qbank-bundle.py [--check]"""
import json, hashlib, random, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC, OUT = ROOT / 'content/qbank', ROOT / 'src/qbank-bundle.mjs'
CURRICULUM = '2025-2026'
errors = []
def J(p): return json.loads(p.read_text(encoding='utf-8'))
refs = J(SRC / 'data/refs.json')
figs = {p.stem: p.read_text(encoding='utf-8').strip() for p in sorted((SRC / 'figures').glob('*.svg'))}
def ref(r):
    if not r: return None
    k, _, rest = r.partition('|')
    if k not in refs: errors.append('unknown ref ' + r); return r
    return (refs[k] + (' — ' + rest if rest else ''))[:300]
def sid(s): return re.sub(r'[^A-Za-z0-9_-]', '_', s)[:120]
def shuffle(qid, options, answer, rationale, keep):
    idx = list(range(len(options)))
    if not keep: random.Random(int(hashlib.md5(qid.encode()).hexdigest(), 16)).shuffle(idx)
    ans = answer if isinstance(answer, list) else [answer]
    return [options[i] for i in idx], sorted(idx.index(a) for a in ans), ([rationale[i] for i in idx] if isinstance(rationale, list) and len(rationale) == len(options) else None)
def fig(f, where):
    if not f: return None
    if f.get('src') not in figs: errors.append(f'{where}: missing figure {f}'); return None
    return {'src': f['src'], 'caption': (f.get('caption') or '')[:300]}
def check_q(where, stem, options, answer):
    if not (1 <= len(stem) <= 2000): errors.append(where + ': stem length')
    if not (2 <= len(options) <= 6) or any(not o or len(o) > 500 for o in options): errors.append(where + ': options')
    if len(set(o.lower() for o in options)) != len(options): errors.append(where + ': duplicate options')
    if not answer or any(a < 0 or a >= len(options) for a in answer): errors.append(where + ': answer')
subjects = {s['id']: s for s in J(SRC / 'data/subjects.json')}
SUB = {'pharmacology': ('sub_pharmacology', 'Pharmacology — علم الأدوية', 3, 0), 'clinical': ('sub_clinical', 'Clinical Pharmacy & Therapeutics — الصيدلة السريرية', 5, 0), 'physical': ('sub_physical', 'Physical Pharmacy II — الصيدلانيات الفيزياوية', 2, 1), 'mansoura': ('sub_mansoura', 'Clinical Pharmacology (Mansoura) — الفارماكولوجي السريري', 4, 0)}
out = {'subjects': [{'id': v[0], 'name': v[1], 'stage': v[2], 'ministerial': v[3], 'curriculum': CURRICULUM, 'position': i} for i, v in enumerate(SUB.values())], 'sets': [], 'cases': [], 'questions': [], 'figures': {}}
used = set(); qids = set()
for key, s in subjects.items():
    for pos, ch in enumerate(s['chapters']):
        d = J(SRC / 'data/mcq' / key / (ch + '.json'))
        set_id = 'set_' + sid(d['id'])
        topics = {t['id']: t['title'] for t in d.get('topics', [])}
        levels = [q.get('level', 2) for q in d['questions']]
        out['sets'].append({'id': set_id, 'subject': SUB[key][0], 'title': (d.get('title_ar') or d['title'])[:120], 'description': d['title'][:1000], 'type': d.get('type', 'general'), 'level': max(1, min(3, round(sum(levels) / len(levels)))), 'position': pos})
        for qp, q in enumerate(d['questions']):
            qid = 'q_' + sid(q['id'])
            if qid in qids: errors.append('duplicate id ' + qid)
            qids.add(qid)
            o, a, rat = shuffle(q['id'], q['options'], q['answer'], q.get('rationale'), q.get('keepOrder') or d.get('keepOrder'))
            check_q(q['id'], q['q'], o, a)
            out['questions'].append({'id': qid, 'set': set_id, 'case': None, 'kind': 'multi' if len(a) > 1 else 'single', 'stem': q['q'], 'options': o, 'answer': a,
                'explanation': ('\n'.join(rat[i] for i in a) if rat else q.get('explain'))[:3000] if (rat or q.get('explain')) else None, 'rationale': rat, 'pearl': (q.get('pearl') or None), 'topic': topics.get(q.get('topic'), q.get('topic')),
                'level': q.get('level'), 'reference': ref(q.get('ref')), 'extra': None, 'position': qp})
for p in sorted((SRC / 'data/cases').glob('*.json')):
    c = J(p); set_id = 'set_' + sid(c['id']); case_id = 'case_' + sid(c['id']); pr = c['presentation']
    subj = SUB['clinical'][0] if c.get('stage', 5) >= 5 else SUB['pharmacology'][0]
    out['sets'].append({'id': set_id, 'subject': subj, 'title': (c.get('title_ar') or c['title'])[:120], 'description': (c['title'] + (' · ' + c['system_ar'] if c.get('system_ar') else ''))[:1000], 'type': 'cases', 'level': c.get('level', 2), 'position': c.get('order', 0)})
    pf = [x for x in (fig(f, c['id']) for f in pr.get('figures', [])) if x]
    for f in pf: used.add(f['src'])
    data = {'vitals': pr.get('vitals') or [], 'labs': pr.get('labs') or [], 'meds': pr.get('meds') or [], 'figures': pf, 'summary': c.get('summary') or [], 'system': c.get('system_ar') or c.get('system'), 'refs': [ref(r) for r in c.get('refs', [])], 'title_en': c['title']}
    if len(json.dumps(data, ensure_ascii=False)) > 30000: errors.append(c['id'] + ': case data too long')
    if len(pr['text']) > 4000: errors.append(c['id'] + ': presentation too long')
    out['cases'].append({'id': case_id, 'set': set_id, 'title': (c.get('title_ar') or c['title'])[:120], 'body': pr['text'], 'data': data})
    for sp, st in enumerate(c['steps']):
        qid = 'q_' + sid(c['id'] + '_' + st['id'])
        o, a, rat = shuffle(c['id'] + st['id'], st['options'], st['answer'], st.get('rationale'), st.get('keepOrder'))
        check_q(qid, st['q'], o, a)
        rv = st.get('reveal') or None
        if rv: rv = {'text': rv.get('text') or '', 'figures': [x for x in (fig(f, qid) for f in rv.get('figures', [])) if x]}; used.update(f['src'] for f in rv['figures'])
        sf = fig(st.get('figure'), qid) if st.get('figure') else None
        if sf: used.add(sf['src'])
        out['questions'].append({'id': qid, 'set': set_id, 'case': case_id, 'kind': 'multi' if len(a) > 1 else 'single', 'stem': st['q'], 'options': o, 'answer': a,
            'explanation': '\n'.join(rat[i] for i in a)[:3000] if rat else None, 'rationale': rat, 'pearl': st.get('teach') or None, 'topic': st.get('title_ar'), 'level': c.get('level'),
            'reference': ref(st.get('ref')), 'extra': {'title': st.get('title_ar'), 'points': st.get('points', 1), 'reveal': rv, 'figure': sf}, 'position': sp})
out['figures'] = {k: v for k, v in figs.items() if k in used}
for q in out['questions']:
    if q['pearl'] and len(q['pearl']) > 2000: errors.append(q['id'] + ': pearl too long')
    if len(json.dumps(q['options'], ensure_ascii=False)) > 6000: errors.append(q['id'] + ': options too long')
if errors:
    print('\n'.join(errors[:40])); sys.exit(1)
# parts keep each JSON.parse small at import time (the Worker's CPU budget)
parts = [{'subjects': out['subjects'], 'sets': out['sets'], 'figures': out['figures']}, {'cases': out['cases']}]
for i in range(0, len(out['questions']), 80): parts.append({'questions': out['questions'][i:i + 80]})
ver = hashlib.sha256(json.dumps(out, sort_keys=True).encode()).hexdigest()[:12]
stats = {'version': ver, 'subjects': len(out['subjects']), 'sets': len(out['sets']), 'cases': len(out['cases']), 'questions': len(out['questions']), 'mcq': sum(1 for q in out['questions'] if not q['case']), 'figures': len(out['figures']), 'parts': len(parts)}
js = '// Generated by scripts/build-qbank-bundle.py from content/qbank — do not edit by hand.\n'
js += 'export const QB_BUNDLE_INFO=' + json.dumps(stats) + ';\n'
js += 'const RAW=[' + ',\n'.join(json.dumps(json.dumps(p, ensure_ascii=False), ensure_ascii=False) for p in parts) + '];\n'
js += 'export function qbBundlePart(i){return Number.isInteger(i)&&i>=0&&i<RAW.length?JSON.parse(RAW[i]):null}\n'
if '--check' in sys.argv:
    cur = OUT.read_text(encoding='utf-8') if OUT.exists() else ''
    if cur != js: print('qbank bundle out of date: run python3 scripts/build-qbank-bundle.py'); sys.exit(1)
    print('qbank bundle up to date', stats); sys.exit(0)
OUT.write_text(js, encoding='utf-8'); print('wrote', OUT.relative_to(ROOT), stats, len(js) // 1024, 'KB')
