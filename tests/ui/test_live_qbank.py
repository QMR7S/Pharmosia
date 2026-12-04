"""Live mode: question bank stage 1. The owner (verified admin session) adds a pharmacy subject, a set with a
true/false and a multiple-choice question, publishes it; a student practises (graded and stored on the server),
gets a mistake into the review, saves and reports a question, sits the timed exam; the owner sees the report and
fixes the question; a curriculum change marks the set "previous curriculum"."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def as_user(b, errs, base, uid, to, w=390, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'{base}/__test/login?u={uid}&to={to}'); await pg.wait_for_timeout(2300)
    return pg
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        # 0 — before anything is published the student sees a clear empty state (no demo data, no demo note)
        st = await as_user(b, errs, base, 's1', 'qbank')
        main = await st.locator('main').inner_text()
        c.ok('Pharmacy questions are being added' in main, f'empty live bank: {main[:200]!r}')
        c.eq(await st.locator('[data-key=demo-note]').count(), 0, 'no preview note in live mode')
        await st.context.close()
        # 1 — the owner authors
        ow = await as_user(b, errs, base, 'rev', 'qbadmin', w=1366)
        await ow.click('[data-act=qa-snew]'); await ow.click('[data-act=qa-sstage][data-v="3"]')
        await ow.click('[data-act=qa-sug][data-v=Pharmacology]'); await ow.fill('#qa-scur', '2025-2026')
        await ow.click('label:has([data-qa-sc=ministerial]) .box'); await ow.click('[data-act=qa-ssave]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT field,stage,name,curriculum,ministerial FROM qb_subjects"), [{'field': 'pharm', 'stage': 3, 'name': 'Pharmacology', 'curriculum': '2025-2026', 'ministerial': 1}], 'subject saved')
        await ow.click('[data-act=qa-setnew]'); await ow.fill('#qa-ntitle', 'Autonomic drugs'); await ow.click('[data-act=qa-nsave]'); await ow.wait_for_timeout(1500)
        c.ok(await ow.locator('#qa-qstem').count() == 1, 'new set opens straight on a question form')
        await ow.fill('#qa-qstem', 'Atropine is a muscarinic antagonist'); await ow.click('[data-act=qa-qkind][data-v=tf]')
        await ow.click('[data-act=qa-qans][data-v="0"]'); await ow.fill('#qa-qwhy', 'It blocks M receptors.')
        await ow.click('[data-act=qa-qsave][data-v=more]'); await ow.wait_for_timeout(1000)
        await ow.click('[data-act=qa-qkind][data-v=single]')
        await ow.fill('#qa-qstem', 'Drug of choice in anaphylaxis?')
        for k, o in enumerate(['Adrenaline', 'Atropine', 'Salbutamol']): await ow.fill(f'#qa-o{k}', o)
        await ow.click('[data-act=qa-qrm][data-v="3"]')
        await ow.click('[data-act=qa-qsave]'); await ow.wait_for_timeout(600)
        c.ok('Mark the right answer' in await ow.locator('main').inner_text(), 'missing right answer is explained')
        await ow.click('[data-act=qa-qans][data-v="0"]'); await ow.fill('#qa-qref', 'Katzung ch.9'); await ow.click('[data-act=qa-qsave]'); await ow.wait_for_timeout(1000)
        rows = sql(base, "SELECT kind,options,answer,reference FROM qb_questions ORDER BY position")
        c.eq([(r['kind'], json.loads(r['options']), json.loads(r['answer'])) for r in rows], [('tf', ['True', 'False'], [0]), ('single', ['Adrenaline', 'Atropine', 'Salbutamol'], [0])], 'questions saved')
        await ow.click('[data-act=qa-status][data-v=published]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT status FROM qb_sets")[0]['status'], 'published', 'set published')
        await ow.screenshot(path='/tmp/qa-owner.png', full_page=True)
        await ow.context.close()
        # 2 — the student practises
        st = await as_user(b, errs, base, 's1', 'qbank')
        c.ok('Autonomic drugs' in await st.locator('main').inner_text(), 'published set listed')
        await st.screenshot(path='/tmp/qb-list.png', full_page=True)
        await st.click('a[href^="#practice-"]'); await st.wait_for_timeout(1200)
        await st.click('[data-act=answer][data-v="1"]'); await st.wait_for_timeout(300)        # wrong (False)
        c.ok('It blocks M receptors.' in await st.locator('main').inner_text(), 'explanation shown')
        await st.click('[data-act=qmark]'); await st.wait_for_timeout(500)
        await st.click('[data-act=next-q]'); await st.wait_for_timeout(400)
        await st.click('[data-act=answer][data-v="0"]'); await st.wait_for_timeout(300)        # right
        c.ok('Katzung ch.9' in await st.locator('main').inner_text(), 'reference shown')
        await st.click('[data-act=dd][data-v^="rep-"]'); await st.click('[data-act=qreport][data-v$="|unclear"]'); await st.wait_for_timeout(700)
        await st.click('[data-act=next-q]'); await st.wait_for_timeout(5000)   # finishing flushes answers + practice attempt
        prog = sql(base, "SELECT tries,correct,box,marked FROM qb_progress WHERE user_id='s1' ORDER BY correct")
        c.eq([(r['tries'], r['correct'], r['box'], r['marked']) for r in prog], [(1, 0, 0, 1), (1, 1, None, 0)], 'answers graded and stored on the server')
        c.eq(sql(base, "SELECT mode,score,total FROM qb_attempts"), [{'mode': 'practice', 'score': 1, 'total': 2}], 'practice attempt recorded')
        c.eq(sql(base, "SELECT reason,status FROM qb_reports"), [{'reason': 'unclear', 'status': 'open'}], 'report stored')
        # reload: stats and the mistakes review come back from the server, not from localStorage
        await st.goto(base + '/app/index.html#qbank'); await st.reload(); await st.wait_for_timeout(2200)
        txt = await st.locator('[data-key=qs]').inner_text()
        c.ok('2' in txt and '50%' in txt, f'stats from the server: {txt!r}')
        c.eq(await st.evaluate("localStorage.getItem('ph.qb')"), None, 'nothing kept in localStorage')
        await st.click('a[href="#practice-saved"]'); await st.wait_for_timeout(1500)
        c.ok('Atropine is a muscarinic antagonist' in await st.locator('main').inner_text(), 'saved question loads by id')
        # exam
        await st.goto(base + '/app/index.html#qbank'); await st.wait_for_timeout(1200)
        await st.click('a[href^="#exam-"]'); await st.wait_for_timeout(1000)
        await st.click('[data-act=ex-pick][data-v="0"]'); await st.click('[data-act=ex-go][data-v="1"]'); await st.click('[data-act=ex-pick][data-v="0"]')
        await st.click('[data-act=ex-confirm]'); await st.click('[data-act=ex-submit]'); await st.wait_for_timeout(1500)
        c.eq(sql(base, "SELECT mode,score,total FROM qb_attempts WHERE mode='exam'"), [{'mode': 'exam', 'score': 2, 'total': 2}], 'exam graded by the server')
        c.eq(sql(base, "SELECT box FROM qb_progress WHERE user_id='s1' AND correct=1 ORDER BY tries DESC LIMIT 1")[0]['box'], 1, 'a right answer moves the mistake on in the review')
        await st.context.close()
        # 3 — the owner fixes the reported question, then changes the curriculum
        ow = await as_user(b, errs, base, 'rev', 'qbadmin', w=1366)
        c.ok('Student reports' in await ow.locator('main').inner_text(), 'report reaches the owner')
        await ow.click('[data-act=qa-openq]'); await ow.wait_for_timeout(1500)
        await ow.fill('#qa-qstem', 'Atropine is a competitive muscarinic antagonist'); await ow.click('[data-act=qa-qsave]'); await ow.wait_for_timeout(1000)
        c.eq(sql(base, "SELECT status FROM qb_reports")[0]['status'], 'fixed', 'editing from the report closes it')
        await ow.click('[data-act=qa-back]'); await ow.wait_for_timeout(1200)
        await ow.click('[data-act=qa-sedit]'); await ow.fill('#qa-scur', '2026-2027'); await ow.wait_for_timeout(200)
        await ow.click('[data-act=qa-sstage][data-v="3"]')   # re-render shows the warning
        c.ok('previous curriculum' in await ow.locator('main').inner_text(), 'curriculum change is explained before saving')
        await ow.click('[data-act=qa-ssave]'); await ow.wait_for_timeout(1200)
        c.ok('Prev. curriculum' in await ow.locator('main').inner_text(), 'set flagged as previous curriculum')
        await ow.context.close()
        st = await as_user(b, errs, base, 's1', 'qbank', loc='ar')
        await st.click('[data-act=qtype][data-v=general]'); await st.wait_for_timeout(300)
        c.ok('منهج سابق' in await st.locator('main').inner_text(), 'student sees the previous-curriculum badge (Arabic)')
        await st.screenshot(path='/tmp/qb-ar.png', full_page=True)
        await st.context.close()
        # 4 — the owner imports the prepared bank in one click, locks one chapter and issues a code
        ow = await as_user(b, errs, base, 'rev', 'qbadmin', w=1366)
        await ow.click('[data-act=qa-import][data-v="0"]')
        for _ in range(60):
            await ow.wait_for_timeout(1000)
            if sql(base, "SELECT count(*) n FROM audit_events WHERE action='qbank_imported'")[0]['n']: break
        nq = sql(base, "SELECT count(*) n FROM qb_questions WHERE id LIKE 'q\\_%' ESCAPE '\\'")[0]['n']
        c.ok(nq > 600, f'prepared bank imported ({nq} questions)')
        c.eq(sql(base, "SELECT count(*) n FROM qb_sets WHERE id LIKE 'set\\_%' ESCAPE '\\' AND status<>'published'")[0]['n'], 0, 'imported sets published')
        await ow.wait_for_timeout(1500)
        await ow.click('[data-act=qa-lock][data-v=set_pcol_general]'); await ow.wait_for_timeout(800)
        c.eq(sql(base, "SELECT free FROM qb_sets WHERE id='set_pcol_general'")[0]['free'], 0, 'one chapter locked')
        await ow.fill('#qa-price', '15,000 IQD — lifetime'); await ow.click('[data-act=qa-psave]'); await ow.wait_for_timeout(800)
        await ow.click('[data-act=qa-issue]'); await ow.wait_for_timeout(1000)
        code = (await ow.locator('.qa-code').first.inner_text()).strip()
        c.ok(code.startswith('PQB-'), f'code shown once: {code}')
        await ow.screenshot(path='/tmp/qa-owner2.png', full_page=True)
        await ow.context.close()
        # 5 — the student: a staged case with labs, a figure and points; then the locked chapter opens with the code
        st = await as_user(b, errs, base, 's9', 'practice-set_case_af-new')
        await st.wait_for_timeout(1500)
        main = await st.locator('main').inner_text()
        c.ok('Mrs H.' in main and await st.locator('.qlabs .ql.hi').count() > 0, 'case presentation with flagged labs')
        c.ok(await st.evaluate("[...document.querySelectorAll('.qfig img')].some(i=>i.complete&&i.naturalWidth>0)"), 'ECG figure loads')
        await st.click('.answers .ans >> nth=0'); await st.wait_for_timeout(300)
        if await st.locator('[data-act=answer-check]').count(): await st.click('[data-act=answer-check]'); await st.wait_for_timeout(300)
        c.ok(await st.locator('.explain').count() == 1, 'step graded with explanation')
        await st.screenshot(path='/tmp/qb-case.png', full_page=True)
        await st.goto(base + '/app/index.html#qbank'); await st.wait_for_timeout(1500)
        c.ok('15,000 IQD' in await st.locator('[data-key=qb-sub]').inner_text(), 'subscription box with the price')
        await st.fill('#qb-code', code.lower()); await st.click('[data-act=qb-redeem]'); await st.wait_for_timeout(2000)
        c.eq(sql(base, "SELECT count(*) n FROM qb_access WHERE user_id='s9'")[0]['n'], 1, 'code redeemed')
        c.eq(await st.locator('[data-key=qb-sub]').count(), 0, 'locked chapter open after the code')
        await st.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
