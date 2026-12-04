"""Live mode (I2b): the lecture page against the real lecture/learn modules on SQLite.
Answers are scored on the server and the correct answer is never sent before answering;
notes, Q&A, chapters and the resume point round-trip through the database."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def new_page(b, errs, w=390, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    return pg
async def tab(pg, v):
    await pg.click(f'[data-act=ltab][data-v={v}]'); await pg.wait_for_timeout(300)
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        pg = await new_page(b, errs)
        await pg.goto(base + '/__test/login?u=s1&to=lesson-c1-0-1'); await pg.wait_for_timeout(2200)
        await pg.wait_for_function("window.PH_LLEC && typeof PH_LLEC.state.l2 === 'object'"); await pg.wait_for_load_state('networkidle'); await pg.wait_for_timeout(300)
        st = await pg.evaluate("JSON.stringify(PH_LLEC.state['l2'])")
        c.ok(st and '"answer"' not in st and 'IV bypasses' not in st, 'no answers or explanations sent before answering')
        c.eq(await pg.locator('.lec-ch .lc').count(), 2, 'chapters from the server')
        c.ok('Which route' in await pg.locator('.lq-q').inner_text(), 'server questions shown (not the sample bank)')
        # mcq: wrong answer → server marks it, shows right one and class stats
        await pg.click('.lq-o >> nth=0'); await pg.click('[data-act=lq-submit]'); await pg.wait_for_timeout(700)
        c.eq(await pg.locator('.lq-o.right').count(), 1, 'correct option revealed after answering')
        c.ok('100%' in await pg.locator('.lq-o >> nth=0').inner_text(), 'class statistics from the server')
        c.ok('IV bypasses' in await pg.locator('.lq-why').inner_text(), 'explanation after answering')
        c.eq(sql(base, "SELECT correct FROM lesson_answers WHERE user_id='s1' AND question_id='q1'"), [{'correct': 0}], 'answer scored on the server')
        # multi: right
        await pg.click('[data-act=lq-go][data-v="1"]'); await pg.wait_for_timeout(300)
        await pg.click('.lq-o >> nth=0'); await pg.click('.lq-o >> nth=2'); await pg.click('[data-act=lq-submit]'); await pg.wait_for_timeout(700)
        c.eq(await pg.locator('.lq-res.ok').count(), 1, 'multi answer correct')
        # short answer + self-assessment
        await pg.click('[data-act=lq-go][data-v="1"]'); await pg.wait_for_timeout(300)
        await pg.fill('#lq-sa', 'Drug metabolism before reaching systemic circulation'); await pg.click('[data-act=lq-submit]'); await pg.wait_for_timeout(700)
        c.ok('systemic circulation' in await pg.locator('.lq-model').inner_text(), 'model answer after submitting')
        await pg.click('[data-act=lq-self][data-v="1"]'); await pg.wait_for_timeout(600)
        c.eq(sql(base, "SELECT correct FROM lesson_answers WHERE user_id='s1' AND question_id='q3'"), [{'correct': 1}], 'self-assessment saved')
        # notes
        await tab(pg, 'notes'); await pg.fill('#note-in', 'Vd = dose / plasma concentration'); await pg.click('[data-act=note-add]'); await pg.wait_for_timeout(600)
        c.eq(sql(base, "SELECT body FROM lesson_notes WHERE user_id='s1'"), [{'body': 'Vd = dose / plasma concentration'}], 'note saved in D1')
        # discussion as a feed: every subscriber sees the lesson's posts and replies, can reply and like
        await tab(pg, 'qa'); txt = await pg.locator('.fd').inner_text()
        c.ok('distribute into fat' in txt, 'own thread with the instructor reply')
        await pg.fill('#fd-new', 'Is Vd affected by protein binding?'); await pg.click('[data-act=fd-post]'); await pg.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT count(*) n FROM lesson_threads WHERE user_id='s1'")[0]['n'], 2, 'question posted to D1')
        await pg.click('[data-act=fd-like][data-k=t] >> nth=0'); await pg.wait_for_timeout(700)
        c.eq(sql(base, "SELECT count(*) n FROM lesson_likes WHERE user_id='s1'")[0]['n'], 1, 'like saved')
        tid = sql(base, "SELECT id FROM lesson_threads WHERE user_id!='s1' AND hidden_at IS NULL LIMIT 1")
        if tid:
            await pg.click(f"[data-act=fd-reply][data-v='{tid[0]['id']}'] >> nth=0"); await pg.wait_for_timeout(200)
            await pg.fill(f"#fd-r-{tid[0]['id']}", 'Same question here'); await pg.click(f"[data-act=fd-send][data-v='{tid[0]['id']}']"); await pg.wait_for_timeout(1000)
            c.eq(sql(base, f"SELECT count(*) n FROM lesson_replies WHERE user_id='s1' AND thread_id='{tid[0]['id']}'")[0]['n'], 1, 'a classmate replies to another student')
        # resume point: play, pause → saved
        await pg.click('[data-act=pl-toggle] >> nth=0'); await pg.wait_for_timeout(2500); await pg.click('[data-act=pl-toggle] >> nth=0'); await pg.wait_for_timeout(600)
        w = sql(base, "SELECT position_seconds p,slices FROM lesson_watch WHERE user_id='s1' AND lesson_id='l2'")
        c.ok(w and w[0]['p'] >= 1 and '1' in w[0]['slices'], f'resume point saved {w}')
        await pg.context.close()
        # fresh device: everything comes back from the server
        pg2 = await new_page(b, errs, w=1366)
        await pg2.goto(base + '/__test/login?u=s1&to=lesson-c1-0-1'); await pg2.wait_for_timeout(2200)
        c.eq(await pg2.locator('.lq-dots .ok').count() + await pg2.locator('.lq-dots .bad').count(), 2, 'other answers restored on a new device')
        c.eq(await pg2.locator('.lq-res.bad').count(), 1, 'current question shows the saved (wrong) answer')
        await tab(pg2, 'notes'); c.eq(await pg2.locator('.notes2 .nt').count(), 1, 'note restored')
        await pg2.click('.notes2 [data-act=note-del]'); await pg2.wait_for_timeout(600)
        c.eq(sql(base, "SELECT count(*) n FROM lesson_notes WHERE user_id='s1'")[0]['n'], 0, 'note deleted in D1')
        # another student: no access to the private lecture's questions
        await pg2.context.clear_cookies(); await pg2.evaluate('localStorage.clear()')
        await pg2.goto(base + '/__test/login?u=s2&to=lesson-c1-0-1'); await pg2.wait_for_timeout(2000)
        c.eq(await pg2.locator('.lq').count(), 0, 'unenrolled student sees no questions')
        await pg2.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
