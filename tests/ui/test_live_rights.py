"""Live mode (I5): export from the server, scheduled deletion with a banner on every page, undo, instructor guard,
and the owner running a due deletion — against the real account/platform/Control modules."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def as_user(b, errs, base, uid, to, w=390, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500, accept_downloads=True)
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
        sql(base, "INSERT INTO lesson_notes(id,user_id,lesson_id,course_id,at_seconds,body) VALUES ('n1','s1','l2','c1',42,'Vd = dose / Cp')")
        st = await as_user(b, errs, base, 's1', 'settings')
        c.ok('server' in await st.locator('[data-key=data] .xs.muted').last.inner_text(), 'storage note explains data lives on the server')
        async with st.expect_download() as di: await st.click('[data-key=data] [data-act=ac-export]')
        d = await di.value; data = json.load(open(await d.path()))
        c.ok(data.get('account', [{}])[0].get('display_name') == 'Student One' and data['notes'][0]['body'] == 'Vd = dose / Cp', 'export comes from the server with notes')
        c.ok('token_hash' not in json.dumps(data) and 'provider_subject' not in json.dumps(data), 'no secrets in the export')
        await st.click('[data-act=dd][data-v=del]'); await st.fill('#del-in', 'DELETE'); await st.click('[data-act=ac-delete]'); await st.wait_for_timeout(1000)
        c.eq(sql(base, "SELECT count(*) n FROM account_deletions WHERE user_id='s1' AND cancelled_at IS NULL")[0]['n'], 1, 'deletion scheduled in D1')
        await st.goto(base + '/app/index.html#home'); await st.wait_for_timeout(600)
        c.eq(await st.locator('.del-banner').count(), 1, 'banner on every page while scheduled')
        await st.screenshot(path='/tmp/rights-banner.png')
        await st.context.close()
        # a fresh device still shows it (state from the server), and undo works from the banner
        st = await as_user(b, errs, base, 's1', 'my', w=1366)
        c.eq(await st.locator('.del-banner').count(), 1, 'banner restored from the server')
        await st.click('.del-banner [data-act=ac-undelete]'); await st.wait_for_timeout(900)
        c.ok(sql(base, "SELECT cancelled_at FROM account_deletions WHERE user_id='s1'")[0]['cancelled_at'] is not None, 'deletion cancelled in D1')
        c.eq(await st.locator('.del-banner').count(), 0, 'banner gone after undo')
        await st.context.close()
        # an instructor with courses is refused with a clear message
        te = await as_user(b, errs, base, 'teacher', 'settings', w=1366)
        await te.click('[data-act=dd][data-v=del]'); await te.fill('#del-in', 'DELETE'); await te.click('[data-act=ac-delete]'); await te.wait_for_timeout(900)
        c.ok(await te.locator('.tst:has-text("courses in the studio")').count() == 1, 'instructor with courses gets guidance')
        c.eq(sql(base, "SELECT count(*) n FROM account_deletions WHERE user_id='teacher'")[0]['n'], 0, 'no deletion for the instructor')
        await te.context.close()
        # s2 schedules; it becomes due; the owner runs it
        s2 = await as_user(b, errs, base, 's2', 'settings')
        await s2.click('[data-act=dd][data-v=del]'); await s2.fill('#del-in', 'DELETE'); await s2.click('[data-act=ac-delete]'); await s2.wait_for_timeout(900)
        await s2.context.close()
        sql(base, "UPDATE account_deletions SET requested_at=unixepoch()-20*86400,scheduled_for=unixepoch()-1 WHERE user_id='s2' AND cancelled_at IS NULL")
        ow = await as_user(b, errs, base, 'rev', 'platform', w=1366)
        c.ok('Student Two' in await ow.locator('[data-key=lp-dels]').inner_text(), 'owner sees the due deletion')
        await ow.click('[data-act=lp-delrun]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT status FROM users WHERE id='s2'"), [{'status': 'closed'}], 'account closed by the owner run')
        await ow.screenshot(path='/tmp/rights-owner.png', full_page=True)
        await ow.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
