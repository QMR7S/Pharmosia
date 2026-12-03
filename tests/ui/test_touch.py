"""Touch (Batch 2): every main page scrolls with a finger swipe on a phone, nothing moves sideways,
touch targets are at least 40 px tall (small icon buttons get a larger invisible hit area), and the Android back button closes the menu before leaving the page."""
import time
from harness import page, seed, STUDENT, Check
NOW = int(time.time() * 1000)
async def swipe(cdp, pg, x=200, y0=640, y1=200, steps=12):
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]})
    for i in range(1, steps + 1):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 + (y1 - y0) * i / steps}]})
        await pg.wait_for_timeout(16)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    await pg.wait_for_timeout(600)
SMALL = '''[...document.querySelectorAll('a,button,[role=button]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>4&&r.height>4&&r.height<40&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[inert],.sr')&&!/\\bibtn\\b/.test(e.className)}).map(e=>(e.dataset.act||e.className)+':'+Math.round(e.getBoundingClientRect().height)).slice(0,6)'''
async def run(b, c):
    errs = []; pg = await page(b, 390, 844, errs, locale='ar-IQ', touch=True)
    await pg.add_init_script(seed({'ph.user': STUDENT, 'ph.goalSet': 'true', 'ph.splashAt': NOW, 'ph.enroll': {'c1': {'code': 'X', 'since': NOW, 'ends': NOW + 864e5 * 90, 'done': ['0-0'], 'last': NOW}}}))
    cdp = await pg.context.new_cdp_session(pg)
    await pg.goto('http://test.local/index.html#home'); await pg.wait_for_timeout(2500)
    for r in ['home', 'explore', 'account', 'settings', 'progress', 'help']:
        await pg.evaluate(f"scrollTo(0,0);location.hash='#{r}'"); await pg.wait_for_timeout(700)
        room = await pg.evaluate('document.scrollingElement.scrollHeight-innerHeight')
        await swipe(cdp, pg)
        y = await pg.evaluate('scrollY')
        if room > 60: c.ok(y > 40, f'{r}: a finger swipe scrolls the page (moved {y} of {room})')
        c.eq(await pg.evaluate('document.documentElement.scrollWidth-innerWidth'), 0, f'{r}: nothing moves sideways')
        await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(200)
        c.eq(await pg.evaluate(SMALL), [], f'{r}: touch targets at least 40 px')
    await pg.evaluate("location.hash='#explore'"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('.menu-btn').click()"); await pg.wait_for_timeout(400)
    c.ok(await pg.locator('.shell.drawer-open').count() == 1, 'menu opens')
    await pg.go_back(); await pg.wait_for_timeout(600)
    c.ok(await pg.locator('.shell.drawer-open').count() == 0 and pg.url.endswith('#explore'), 'back closes the menu and stays on the page')
    c.ok(not errs, f'console errors {errs[:3]}')
    await pg.context.close()
