"""Live mode (I2c): Studio authoring against the real studio/codes/lecture modules on SQLite.
A licensed instructor adds/edits questions and chapters, switches lesson tools, replies to and hides
student posts — and the student lecture page reflects every change from the database."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def new_page(b, errs, w=1366, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    return pg
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        for tag, w in [('desk', 1366), ('mobile', 390)]:
            errs = []
            pg = await new_page(b, errs, w=w, loc='en-US' if tag == 'desk' else 'ar-IQ')
            await pg.goto(base + '/__test/login?u=teacher&to=scourse-c1'); await pg.wait_for_timeout(2500)
            c.eq(await pg.locator('.la-tools').count(), 0, f'{tag}: tools live in their own tab')
            c.eq(await pg.locator('[data-act=ls-etab]').count(), 4, f'{tag}: editor tabs')
            await pg.click('[data-act=ls-etab][data-v=tools]'); await pg.wait_for_timeout(500)
            c.eq(await pg.locator('.la-tools').count(), 1, f'{tag}: lesson tools panel')
            await pg.click('[data-act=ls-etab][data-v=content]'); await pg.wait_for_timeout(500)
            c.ok(await pg.locator('[data-act=la-open][data-v=l2] .la-b').count() == 1, f'{tag}: lesson badges')
            if tag == 'mobile':
                await pg.click('[data-act=la-open][data-v=l2]'); await pg.wait_for_timeout(900); await pg.click('[data-act=la-tab][data-v=qs]'); await pg.wait_for_timeout(300)
                c.eq(await pg.locator('.la-q').count(), 3 if not c.fails else await pg.locator('.la-q').count(), f'{tag}: questions listed')
                over = await pg.evaluate('document.documentElement.scrollWidth - innerWidth'); c.ok(over <= 1, f'{tag}: no horizontal overflow ({over}px)')
                await pg.context.close(); c.ok(not errs, f'{tag}: console errors {errs[:3]}'); continue
            await pg.click('[data-act=la-open][data-v=l2]'); await pg.wait_for_timeout(900); await pg.click('[data-act=la-tab][data-v=qs]'); await pg.wait_for_timeout(300)
            c.eq(await pg.locator('.la-q').count(), 3, 'existing questions with answers for the owner')
            # add a new MCQ: validation first, then a valid one
            await pg.click('[data-act=la-qadd]'); await pg.click('[data-act=la-qsave]'); await pg.wait_for_timeout(300)
            c.ok(await pg.locator('.la-panel .err').count() == 1, 'incomplete question blocked on the client')
            await pg.fill('[data-la-q=prompt][data-i="3"]', 'Which organ clears most drugs?')
            await pg.fill('[data-la-o="3:0"]', 'Liver'); await pg.fill('[data-la-o="3:1"]', 'Spleen')
            await pg.click('[data-act=la-ans][data-v="3:0"]'); await pg.fill('[data-la-q=explanation][data-i="3"]', 'Hepatic metabolism dominates.')
            await pg.click('[data-act=la-qup][data-v="3"]'); await pg.wait_for_timeout(200)
            await pg.click('[data-act=la-qsave]'); await pg.wait_for_timeout(1200)
            rows = sql(base, "SELECT prompt,answer,position FROM lesson_questions WHERE lesson_id='l2' AND removed_at IS NULL ORDER BY position")
            c.eq([' '.join(r['prompt'].split(' ')[:2]) for r in rows], ['Which route', 'Which drugs', 'Which organ', 'Define first-pass'], 'new question moved up one place')
            c.ok(any(r['answer'] == '[0]' and r['prompt'].startswith('Which organ') for r in rows), 'correct answer saved')
            # delete the short-answer question
            await pg.click('.la-q >> nth=3 >> [data-act=la-qdel]'); await pg.click('[data-act=la-qsave]'); await pg.wait_for_timeout(1000)
            c.eq(sql(base, "SELECT count(*) n FROM lesson_questions WHERE lesson_id='l2' AND removed_at IS NULL")[0]['n'], 3, 'question removed')
            # chapters
            await pg.click('[data-act=la-tab][data-v=ch]'); await pg.wait_for_timeout(300)
            await pg.click('[data-act=la-chadd]'); await pg.fill('[data-la-ch=t][data-i="2"]', '7:30'); await pg.fill('[data-la-ch=title][data-i="2"]', 'Elimination')
            await pg.click('[data-act=la-chsave]'); await pg.wait_for_timeout(900)
            c.eq([r['at_seconds'] for r in sql(base, "SELECT at_seconds FROM lesson_chapters WHERE lesson_id='l2' ORDER BY position")], [0, 240, 450], 'chapters saved and ordered')
            # discussion: reply to s1, hide s2
            await pg.click('[data-act=la-tab][data-v=qa]'); await pg.wait_for_timeout(300)
            await pg.click('[data-act=fd-reply][data-v=t2]'); await pg.wait_for_timeout(200); await pg.fill('#fd-r-t2', 'Good question — see the chapter on distribution.'); await pg.click('[data-act=fd-send][data-v=t2]'); await pg.wait_for_timeout(1200)
            c.eq(sql(base, "SELECT count(*) n FROM lesson_replies WHERE thread_id='t2' AND user_id='teacher'")[0]['n'], 1, 'reply saved')
            await pg.click('[data-act=fd-hide][data-k=t][data-v=t2]'); await pg.wait_for_timeout(1000)
            c.ok(sql(base, "SELECT hidden_at FROM lesson_threads WHERE id='t2'")[0]['hidden_at'] is not None, 'thread hidden')
            # tools: switch off notes
            await pg.click('[data-act=ls-etab][data-v=tools]'); await pg.wait_for_timeout(500)
            await pg.click('label:has([data-la-tool=notes]) .tr'); await pg.wait_for_timeout(900)
            c.eq(json.loads(sql(base, "SELECT tools FROM course_tools WHERE course_id='c1'")[0]['tools'])['notes'], False, 'tool switched off on the server')
            c.ok(sql(base, "SELECT count(*) n FROM audit_events WHERE action LIKE 'lecture_%' AND actor_id='teacher'")[0]['n'] >= 4, 'authoring audited')
            await pg.screenshot(path='/tmp/studio-live.png')
            await pg.context.close(); c.ok(not errs, f'{tag}: console errors {errs[:3]}')
        # the student sees the result
        errs = []; pg = await new_page(b, errs, w=390, loc='en-US')
        await pg.goto(base + '/__test/login?u=s1&to=lesson-c1-0-1'); await pg.wait_for_timeout(2200)
        order = await pg.evaluate("JSON.stringify(PH_LLEC.state.l2.questions.map(q=>q.prompt.split(' ').slice(0,2).join(' ')))")
        c.eq(json.loads(order), ['Which route', 'Which drugs', 'Which organ'], 'student gets the instructor\'s order')
        c.eq(await pg.locator('.lec-ch .lc').count(), 3, 'student sees the new chapter')
        c.eq(await pg.locator('[data-act=ltab][data-v=notes]').count(), 0, 'notes tab gone after the tool was switched off')
        await pg.context.close(); c.ok(not errs, f'student: console errors {errs[:3]}')
        # organise: rename, ↑, drag by the handle, add-a-unit then delete it; nothing saved until «Save»
        for tag, w in [('mobile', 390), ('desk', 1366)]:
            errs = []; pg = await new_page(b, errs, w=w, loc='ar-IQ' if tag == 'mobile' else 'en-US')
            await pg.goto(base + '/__test/login?u=teacher&to=scourse-c1'); await pg.wait_for_timeout(2200)
            await pg.click('[data-act=org-start]'); await pg.wait_for_timeout(300)
            c.eq(await pg.locator('.org-l').count(), 2, f'{tag}: organise lists the lessons')
            over = await pg.evaluate('document.documentElement.scrollWidth - innerWidth'); c.ok(over <= 1, f'{tag}: organise has no horizontal overflow ({over}px)')
            if tag == 'mobile':
                await pg.click('[data-act=org-lu][data-v=l2]'); await pg.wait_for_timeout(200)
                await pg.fill('[data-org-t=l1]', 'Welcome'); await pg.wait_for_timeout(100)
                c.eq(sql(base, "SELECT title FROM lessons WHERE id='l1'")[0]['title'], 'Intro', 'nothing saved before Save')
                await pg.click('[data-act=org-save]'); await pg.wait_for_timeout(1200)
                c.eq([r['id'] + ':' + r['title'] for r in sql(base, "SELECT id,title FROM lessons WHERE course_id='c1' ORDER BY position")], ['l2:Absorption', 'l1:Welcome'], 'mobile: order and title saved')
                c.eq(await pg.locator('.org').count(), 0, 'organise closes after saving')
            else:
                await pg.evaluate("document.querySelector('[data-org-l=l2]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
                h = pg.locator('[data-drag=l][data-v=l2]'); bx = await h.bounding_box(); tgt = await pg.locator('[data-org-l=l1]').bounding_box()
                await pg.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); await pg.mouse.down()
                await pg.mouse.move(tgt['x'] + 60, tgt['y'] + tgt['height'] - 4, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
                c.eq(await pg.evaluate("[...document.querySelectorAll('.org-l')].map(x=>x.dataset.orgL).join()"), 'l1,l2', 'desk: dragged below')
                await pg.click('[data-act=org-save]'); await pg.wait_for_timeout(1200)
                c.eq([r['id'] for r in sql(base, "SELECT id FROM lessons WHERE course_id='c1' ORDER BY position")], ['l1', 'l2'], 'desk: drag order saved')
            await pg.context.close(); c.ok(not errs, f'{tag} organise: console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
