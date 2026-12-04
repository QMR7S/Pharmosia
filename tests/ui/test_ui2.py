"""Interface (Phase 4 · Batch 2): quick search from the top bar, back returns to the same scroll position,
the side panel theme row, and the settings summary."""
import time
from harness import page, seed, STUDENT, Check
NOW = int(time.time() * 1000)
async def run(b, c):
    errs = []; pg = await page(b, 390, 844, errs, locale='ar-IQ', touch=True)
    await pg.add_init_script(seed({'ph.user': STUDENT, 'ph.goalSet': 'true', 'ph.splashAt': NOW}))
    await pg.goto('http://test.local/index.html#explore'); await pg.wait_for_timeout(2600)
    # quick search
    await pg.click('.top [data-act=qs]'); await pg.wait_for_timeout(300)
    c.ok(await pg.locator('.qs #qs-in').count() == 1, 'search opens from the top bar')
    c.ok(await pg.locator('.qs .qs-i').count() >= 3, 'suggestions before typing (pages from the menu)')
    name = await pg.evaluate("(window.PH_DATA&&PH_DATA.courses&&PH_DATA.courses[0]&&(PH_DATA.courses[0].t[0]||''))||''")
    word = (name.split() or ['ال'])[0]
    await pg.fill('#qs-in', word); await pg.wait_for_timeout(250)
    c.ok(await pg.locator('.qs .qs-i').count() >= 1, f'typing finds results for «{word}»')
    await pg.fill('#qs-in', 'خط'); await pg.wait_for_timeout(250)
    c.ok(await pg.locator('.qs .qs-i:has-text("اللغة والثيم والخط")').count() == 1, 'settings are searchable')
    await pg.fill('#qs-in', 'zzzzqqq'); await pg.wait_for_timeout(250)
    c.ok(await pg.locator('.qs .qs-empty').count() == 1, 'clear empty state')
    await pg.fill('#qs-in', 'الإعدادات'); await pg.wait_for_timeout(250)
    await pg.press('#qs-in', 'Enter'); await pg.wait_for_timeout(700)
    c.eq(await pg.evaluate("location.hash"), '#settings', 'Enter opens the first result')
    c.eq(await pg.locator('.qs').count(), 0, 'search closes after choosing')
    await pg.go_back(); await pg.wait_for_timeout(700)
    c.eq(await pg.evaluate("location.hash"), '#explore', 'one back returns to where search was opened')
    await pg.click('.top [data-act=qs]'); await pg.wait_for_timeout(250)
    await pg.go_back(); await pg.wait_for_timeout(400)
    c.eq(await pg.locator('.qs').count(), 0, 'the back button closes search first')
    c.eq(await pg.evaluate("location.hash"), '#explore', '… without leaving the page')
    # scroll memory
    await pg.evaluate("window.scrollTo(0, 700)"); await pg.wait_for_timeout(300)
    y0 = await pg.evaluate("Math.round(scrollY)")
    link = pg.locator('#view a[href^="#course-"]').first
    if await link.count():
        await pg.evaluate("location.hash = document.querySelector('#view a[href^=\"#course-\"]').getAttribute('href')"); await pg.wait_for_timeout(800)
        c.ok(await pg.evaluate("scrollY") < 50, 'a new page starts at the top')
        await pg.go_back(); await pg.wait_for_timeout(900)
        y1 = await pg.evaluate("Math.round(scrollY)")
        c.ok(abs(y1 - y0) < 60, f'back returns to the same place ({y0} → {y1})')
    # side panel theme row
    await pg.click('.top [data-act=drawer]'); await pg.wait_for_timeout(500)
    c.eq(await pg.locator('#side .side-looks .sl').count(), 5, 'five themes in the side panel')
    await pg.click('#side .side-looks [data-v=indigo]'); await pg.wait_for_timeout(700)
    c.eq(await pg.evaluate("document.documentElement.dataset.palette"), 'indigo', 'side panel switches the theme')
    await pg.screenshot(path='/tmp/side-indigo.png')
    # design style: simple = solid surfaces, kept across reloads; no tap ripple layer is ever added
    await pg.click('#side [data-act=style][data-v=simple]'); await pg.wait_for_timeout(700)
    c.eq(await pg.evaluate("[document.documentElement.dataset.style, localStorage.getItem('ph.style'), getComputedStyle(document.querySelector('.glass')).backdropFilter]"), ['simple', 'simple', 'none'], 'simple style applied and saved')
    c.eq(await pg.locator('.rip-box, .rip').count(), 0, 'no ripple overlay after taps')
    await pg.reload(); await pg.wait_for_timeout(1500)
    c.eq(await pg.evaluate("document.documentElement.dataset.style"), 'simple', 'simple style survives a reload')
    await pg.evaluate("localStorage.removeItem('ph.style')")
    c.eq([e for e in errs], [], 'no console errors')
