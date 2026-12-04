"""Sign-up details (Phase 4 · Batch 2): a new account fills role → field → university → year with drop-down pickers;
each list opens by itself after the previous choice, the university list is searchable, and the profile reaches the server."""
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
        await pg.goto(base + '/__test/login?u=n1&to=home'); await pg.wait_for_timeout(2500)
        c.ok(await pg.locator('.onb .pk-form').count() == 1, 'new account sees the details form')
        c.eq(await pg.locator('.onb .pk-f[disabled]').count(), 3, 'field, university and year wait for the role')
        await pg.click('.onb [data-onb=pk][data-v=path]'); await pg.wait_for_timeout(250)
        c.eq(await pg.locator('.onb [data-onb=path]').count(), 2, 'role list: student and instructor')
        await pg.click('.onb [data-onb=path][data-v=student]'); await pg.wait_for_timeout(250)
        c.ok(await pg.locator('.onb [data-onb=disc]').count() >= 5, 'the field list opens by itself')
        await pg.click('.onb [data-onb=disc][data-v=pharm]'); await pg.wait_for_timeout(250)
        c.ok(await pg.locator('#onb-q').count() == 1, 'the university list opens with a search box')
        before = await pg.locator('.onb [data-onb=uni]').count()
        await pg.fill('#onb-q', 'بغداد'); await pg.wait_for_timeout(250)
        after = await pg.locator('.onb [data-onb=uni]').count()
        c.ok(0 < after <= before, f'search narrows the list ({before} → {after})')
        await pg.locator('.onb [data-onb=uni]').first.click(); await pg.wait_for_timeout(250)
        c.ok(await pg.locator('.onb [data-onb=stage]').count() >= 4, 'the year list opens by itself')
        await pg.screenshot(path='/tmp/onb-open.png')
        await pg.locator('.onb [data-onb=stage]').nth(2).click(); await pg.wait_for_timeout(250)
        await pg.screenshot(path='/tmp/onb-done.png')
        c.ok(await pg.locator('.onb [data-onb=finish-s]:not([disabled])').count() == 1, 'start button enabled when complete')
        await pg.click('.onb [data-onb=finish-s]'); await pg.wait_for_timeout(1800)
        c.eq(await pg.locator('.onb').count(), 0, 'the form closes')
        row = sql(base, "SELECT field,university,study_year FROM user_profiles WHERE user_id='n1'")
        c.ok(row and row[0]['field'] == 'pharm' and row[0]['university'] and row[0]['study_year'] == 2, f'profile saved on the server: {row}')
        c.eq([e for e in errs if 'favicon' not in e], [], 'no console errors')
    finally:
        srv.kill()
