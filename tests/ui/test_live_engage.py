"""Live mode (I3b): subscription request → instructor accepts and issues a student-bound code → the student
activates with one tap; insights + reminders; course report; notifications — against the real modules."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def as_user(b, errs, base, uid, to, w=390, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'{base}/__test/login?u={uid}&to={to}'); await pg.wait_for_timeout(2300)
    return pg
async def join_tab(pg):
    t = pg.locator('[data-act=ctab][data-v=join]')
    if await t.count() and await t.first.is_visible(): await t.first.click(); await pg.wait_for_timeout(400)
    # batch 3: contact options and the in-app request appear once the terms are accepted (step 2)
    ag = pg.locator('.chk:has([data-sc-agree]) .box:visible')
    if await ag.count() and not await pg.locator('[data-sc-agree]').first.is_checked(): await ag.first.click(); await pg.wait_for_timeout(400)
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        # 1 — student 9 requests a subscription from the course page
        st = await as_user(b, errs, base, 's9', 'course-c1')
        await join_tab(st)
        c.eq(await st.locator('[data-act=req-send]:visible').count(), 1, 'request button on a server course')
        await st.click('[data-act=req-send]:visible'); await st.wait_for_timeout(900)
        c.eq(sql(base, "SELECT status FROM subscription_requests WHERE student_id='s9'"), [{'status': 'sent'}], 'request saved in D1')
        c.ok(await st.locator('.reqbox .rsteps:visible').count() == 1, 'request steps shown to the student')
        await st.context.close()
        # 2 — the instructor accepts with payment instructions, then issues the code
        te = await as_user(b, errs, base, 'teacher', 'subs', w=1366)
        c.eq(await te.locator('.le-card').count(), 1, 'instructor sees the request')
        await te.click('[data-act=le-mode][data-v$=":accept"]'); await te.fill('[data-le-txt]', 'Transfer 25,000 IQD via Zain Cash and send the receipt on Telegram.')
        await te.click('[data-act=le-accept]'); await te.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT status FROM subscription_requests WHERE student_id='s9'"), [{'status': 'accepted'}], 'accepted in D1')
        await te.click('[data-act=le-mode][data-v$=":issue"]'); await te.click('[data-act=le-dur][data-v$=":365"]'); await te.click('[data-act=le-issue]'); await te.wait_for_timeout(1500)
        row = sql(base, "SELECT r.status,a.recipient_id,a.duration_days FROM subscription_requests r JOIN access_codes a ON a.id=r.code_id WHERE r.student_id='s9'")
        c.eq(row, [{'status': 'issued', 'recipient_id': 's9', 'duration_days': 365}], 'code issued for this student and linked')
        await te.screenshot(path='/tmp/le-subs.png')
        await te.context.close()
        # 3 — the student sees the notifications and activates with one tap
        st = await as_user(b, errs, base, 's9', 'notifications')
        txt = await st.locator('main').inner_text()
        c.ok('accepted' in txt.lower() and 'ready' in txt.lower(), 'notifications for accepted + ready')
        await st.goto(base + '/app/index.html#course-c1'); await st.wait_for_timeout(800)
        await join_tab(st)
        await st.click('[data-act=req-activate]:visible'); await st.wait_for_timeout(2000)
        c.eq(sql(base, "SELECT status FROM subscription_requests WHERE student_id='s9'"), [{'status': 'activated'}], 'activated in D1')
        c.eq(sql(base, "SELECT count(*) n FROM enrollment_grants WHERE user_id='s9' AND course_id='c1' AND revoked_at IS NULL")[0]['n'], 1, 'grant created by the redemption trigger')
        c.eq(await st.evaluate('location.hash'), '#my', 'student lands on My courses')
        await st.screenshot(path='/tmp/le-my.png')
        await st.context.close()
        # 4 — insights and a reminder to students behind
        te = await as_user(b, errs, base, 'teacher', 'insights', w=1366)
        c.ok(await te.locator('.le-row:has-text("Student One")').count() >= 1, 'insights list enrolled students')
        await te.click('[data-act=le-selbehind]'); await te.fill('#le-nmsg', 'Lecture 2 questions are waiting for you.'); await te.click('[data-act=le-nudge]'); await te.wait_for_timeout(1200)
        n = sql(base, "SELECT count(*) n FROM user_notifications WHERE kind='nudge' AND actor_id='teacher'")[0]['n']
        c.ok(n >= 1, f'reminders saved ({n})')
        await te.screenshot(path='/tmp/le-insights.png')
        await te.goto(base + '/app/index.html#discuss'); await te.wait_for_timeout(1200)
        c.ok(await te.locator('a[href="#scourse-c1"]').count() == 1, 'student questions overview links to the course')
        await te.context.close()
        # 5 — the reminded student sees it; and reports the course
        st = await as_user(b, errs, base, 's1', 'notifications')
        c.ok('Lecture 2 questions' in await st.locator('main').inner_text(), 'reminder in the student’s notifications')
        await st.goto(base + '/app/index.html#course-c1'); await st.wait_for_timeout(800)
        await st.click('[data-act=dd][data-v=c-report]'); await st.wait_for_timeout(300)
        await st.click('[data-act=rp-reason] >> nth=2'); await st.click('[data-act=rp-send]'); await st.wait_for_timeout(900)
        c.eq(sql(base, "SELECT reason,status FROM course_reports WHERE user_id='s1'"), [{'reason': 2, 'status': 'open'}], 'report saved in D1')
        await st.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
