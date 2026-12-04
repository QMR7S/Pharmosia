"""Live mode (I1): the interface against the real account + learn Worker modules on SQLite.
Profile edits, synced preferences and notification read state must reach the database and come
back on a fresh device (empty browser storage)."""
import asyncio, json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def sql(base, q):
    with urllib.request.urlopen(base + '/__test/sql?q=' + urllib.parse.quote(q)) as r: return json.load(r)['rows']
async def new_page(b, errs, base, w=390, loc='ar-IQ'):
    ctx = await b.new_context(viewport={'width': w, 'height': 860}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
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
        errs = []
        pg = await new_page(b, errs, base)
        await pg.goto(base + '/__test/login?u=s1&to=account'); await pg.wait_for_timeout(1500)
        c.eq(await pg.evaluate("JSON.parse(localStorage.getItem('ph.user')).live"), True, 'app runs in live mode')
        c.ok('Student One' in await pg.locator('[data-key=prof] h2').inner_text(), 'name comes from the server')
        # edit profile → server
        await pg.fill('#a-name', 'Ali Hasan'); await pg.fill('#a-ph', '770 123 4567'); await pg.fill('#a-col', 'College of Pharmacy')
        await pg.click('[data-act=edit-save]'); await pg.wait_for_timeout(800)
        row = sql(base, "SELECT u.display_name n,p.phone,p.college FROM users u JOIN user_profiles p ON p.user_id=u.id WHERE u.id='s1'")
        c.eq(row and (row[0]['n'], row[0]['phone'], row[0]['college']), ('Ali Hasan', '7701234567', 'College of Pharmacy'), 'profile saved in D1')
        c.eq(sql(base, "SELECT count(*) n FROM user_profiles WHERE user_id='s2' AND (college IS NOT NULL OR phone IS NOT NULL)")[0]['n'], 0, 'other accounts untouched')
        # preferences → server
        await pg.goto(base + '/app/index.html#settings'); await pg.wait_for_timeout(700)
        await pg.click('[data-act=ac-set][data-k=playSpeed][data-v="1.5"]'); await pg.click('[data-act=ac-set][data-k=goal][data-v="360"]')
        await pg.click('[data-key=look] [data-act=lang][data-v=en]'); await pg.wait_for_timeout(1600)
        pr = json.loads(sql(base, "SELECT prefs FROM user_preferences WHERE user_id='s1'")[0]['prefs'])
        c.eq((pr.get('playSpeed'), pr.get('goal'), pr.get('lang')), (1.5, 360, 'en'), 'preferences saved in D1')
        c.eq(sql(base, "SELECT locale FROM users WHERE id='s1'")[0]['locale'], 'en', 'account locale follows the app language')
        # notifications read → server
        await pg.goto(base + '/app/index.html#notifications'); await pg.wait_for_timeout(700)
        if await pg.locator('[data-act=readall]').count(): await pg.click('[data-act=readall]'); await pg.wait_for_timeout(700)
        n_read = sql(base, "SELECT count(*) n FROM notification_reads WHERE user_id='s1'")[0]['n']
        c.ok(n_read >= 1, f'read state saved in D1 ({n_read})')
        await pg.context.close()
        # a fresh device: empty storage, same account
        pg2 = await new_page(b, errs, base, w=1366, loc='ar-IQ')
        await pg2.goto(base + '/__test/login?u=s1&to=settings'); await pg2.wait_for_timeout(1500)
        c.eq(await pg2.evaluate('document.documentElement.lang'), 'en', 'language restored from the server')
        c.eq(await pg2.locator('[data-act=ac-set][data-k=playSpeed][aria-pressed=true]').get_attribute('data-v'), '1.5', 'speed restored from the server')
        await pg2.goto(base + '/app/index.html#account'); await pg2.wait_for_timeout(700)
        c.eq(await pg2.input_value('#a-ph'), '7701234567', 'phone restored from the server')
        await pg2.goto(base + '/app/index.html#notifications'); await pg2.wait_for_timeout(700)
        c.eq(await pg2.locator('.nrow.unread').count(), 0, 'read state restored from the server')
        # a second account sees none of it
        await pg2.context.clear_cookies(); await pg2.evaluate('localStorage.clear()')
        await pg2.goto(base + '/__test/login?u=s2&to=account'); await pg2.wait_for_timeout(1500)
        c.eq(await pg2.input_value('#a-ph'), '', 'second account has its own empty profile')
        await pg2.context.close()
        c.ok(not errs, f'console errors {errs[:3]}')
    finally:
        srv.terminate(); srv.wait(5)
