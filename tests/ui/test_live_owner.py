"""Live mode (I4b): the owner's platform pages through the real Control (session + admin MFA) and their effect:
notice banner, targeted announcements (incl. the important pop-up), a university suggested by a student and
added by the owner, a course report answered by the owner, the assistant limit."""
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
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        # 1 — a student suggests a university (with search in the long list) and reports the course
        st = await as_user(b, errs, base, 's1', 'account')
        await st.click('[data-act=dd][data-v=a-uni]'); await st.wait_for_timeout(300)
        n_all = await st.locator('[data-dd=a-uni].opt').count()
        await st.fill('#uni-q', 'Basra'); await st.wait_for_timeout(500)
        n_q = await st.locator('[data-dd=a-uni].opt').count()
        c.ok(0 < n_q < n_all, f'university search filters the list ({n_q}/{n_all})')
        await st.click('[data-act=us-open]'); await st.fill('#us-name', 'Hilla University College'); await st.fill('#us-gov', 'Babil')
        await st.click('[data-act=us-kind][data-v=priv]'); await st.click('[data-act=us-send]'); await st.wait_for_timeout(1000)
        c.eq(sql(base, "SELECT name,kind,status FROM university_requests WHERE user_id='s1'"), [{'name': 'Hilla University College', 'kind': 'priv', 'status': 'open'}], 'suggestion saved in D1')
        c.ok('under review' in await st.locator('.uni-sug').inner_text(), 'student sees the suggestion is under review')
        await st.goto(base + '/app/index.html#course-c1'); await st.wait_for_timeout(700)
        await st.click('[data-act=dd][data-v=c-report]'); await st.click('[data-act=rp-reason] >> nth=1'); await st.click('[data-act=rp-send]'); await st.wait_for_timeout(800)
        await st.context.close()
        # 2 — the owner (verified admin session) works through the new pages
        ow = await as_user(b, errs, base, 'rev', 'home', w=1366)
        txt = await ow.locator('[data-key=lp-home]').inner_text()
        c.ok('Open course reports' in txt and 'Suggested universities' in txt, 'dashboard shows what needs attention')
        await ow.goto(base + '/app/index.html#platform'); await ow.wait_for_timeout(1200)
        await ow.fill('#lp-text', 'Maintenance tonight from 12 to 1 AM.'); await ow.click('label:has([data-lp-sw=notice_on]) .tr'); await ow.wait_for_timeout(900)
        await ow.click('[data-act=lp-ai][data-v="10"]'); await ow.wait_for_timeout(900)
        await ow.click('label:has([data-lp-sw=instructor_applications]) .tr'); await ow.wait_for_timeout(900)
        s = sql(base, "SELECT notice_on,notice_text,ai_daily_limit,instructor_applications,version FROM platform_settings")[0]
        c.eq((s['notice_on'], s['notice_text'], s['ai_daily_limit'], s['instructor_applications'], s['version']), (1, 'Maintenance tonight from 12 to 1 AM.', 10, 0, 4), 'settings saved with versions')
        c.eq(sql(base, "SELECT count(*) n FROM platform_setting_changes WHERE mfa_id='test-mfa'")[0]['n'], 3, 'each change logged with the MFA session')
        await ow.screenshot(path='/tmp/lp-platform.png', full_page=True)
        await ow.goto(base + '/app/index.html#announce'); await ow.wait_for_timeout(1200)
        await ow.fill('#lp-bt', 'Exam timetable'); await ow.fill('#lp-bx', 'The mid-term timetable is on the course page.')
        await ow.click('[data-act=lp-bset][data-k=field][data-v=pharm]'); await ow.click('[data-act=lp-bset][data-k=priority][data-v=important]')
        await ow.click('[data-act=lp-bsure]'); await ow.click('[data-act=lp-bsend]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT audience,field,priority,mfa_id FROM announcements"), [{'audience': 'student', 'field': 'pharm', 'priority': 'important', 'mfa_id': 'test-mfa'}], 'announcement saved')
        await ow.goto(base + '/app/index.html#unis'); await ow.wait_for_timeout(1200)
        await ow.click('[data-act=lp-umode][data-v$=":add"]'); await ow.fill('[data-lp-uni$=":ar"]', 'كلية الحلة الجامعة'); await ow.click('[data-act=lp-uadd]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT name_ar,name_en,kind FROM universities"), [{'name_ar': 'كلية الحلة الجامعة', 'name_en': 'Hilla University College', 'kind': 'priv'}], 'university added')
        await ow.goto(base + '/app/index.html#reports'); await ow.wait_for_timeout(1200)
        c.ok('Leaked exam questions' in await ow.locator('main').inner_text(), 'report listed with its reason')
        await ow.click('[data-act=lp-rmode]'); await ow.fill('[data-lp-txt^=r]', 'Reviewed with the instructor; lecture 4 was replaced.'); await ow.click('[data-act=lp-rdo]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT status FROM course_reports"), [{'status': 'resolved'}], 'report resolved')
        await ow.screenshot(path='/tmp/lp-reports.png', full_page=True)
        await ow.context.close()
        # 3 — the student sees the banner, the important announcement, the new university and the reply
        sql(base, "INSERT INTO user_profiles(user_id,field) VALUES ('s1','pharm') ON CONFLICT(user_id) DO UPDATE SET field='pharm'")   # test-only server
        st = await as_user(b, errs, base, 's1', 'home')
        c.ok('Maintenance tonight' in await st.locator('.maint').inner_text(), 'notice banner for the student')
        c.ok(await st.locator('.tst:has-text("Exam timetable")').count() == 1, 'important announcement pops up for a pharmacy student')
        c.eq(await st.evaluate("PH_ASSIST_STATS().limit"), 10, 'assistant limit from the server')
        await st.evaluate("document.querySelectorAll('.tst').forEach(t => t.remove())")   # toasts may sit over the banner on a phone
        await st.click('[data-act=maint-x]'); await st.wait_for_timeout(300); c.eq(await st.locator('.maint').count(), 0, 'student can close the banner')
        c.ok(await st.evaluate("REF.universities.some(u => u.name[0] === 'كلية الحلة الجامعة')"), 'added university in the list')
        await st.goto(base + '/app/index.html#notifications'); await st.wait_for_timeout(800)
        nt = await st.locator('main').inner_text()
        c.ok('Exam timetable' in nt and 'replaced' in nt and 'university was added' in nt.lower(), f'report reply + university decision in notifications: {nt[:300]!r}')
        await st.screenshot(path='/tmp/lp-student.png')
        await st.context.close()
        # 4 — the instructor: no field-targeted student announcement, banner shown, new applications closed on the server
        te = await as_user(b, errs, base, 'teacher', 'notifications', w=1366)
        c.ok('Exam timetable' not in await te.locator('main').inner_text(), 'student announcement not sent to instructors')
        c.eq(await te.locator('.maint').count(), 1, 'banner for the instructor')
        await te.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
