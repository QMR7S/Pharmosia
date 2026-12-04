"""Appearance (Phase 4 · Batch 1): language, four themes + device, Arabic/English fonts and five text sizes.
Every choice applies at once, survives a reload, and the touch targets stay large."""
import time
from harness import page, seed, STUDENT, Check
NOW = int(time.time() * 1000)
async def run(b, c):
    errs = []; pg = await page(b, 390, 844, errs, locale='ar-IQ', touch=True)
    await pg.add_init_script(seed({'ph.user': STUDENT, 'ph.goalSet': 'true', 'ph.splashAt': NOW}))
    await pg.goto('http://test.local/index.html#settings'); await pg.wait_for_timeout(2600)
    card = pg.locator('[data-key=look]')
    c.ok(await card.count() == 1, 'appearance card present')
    c.eq(await pg.locator('[data-key=look] [data-act=look]').count(), 6, 'six theme choices')
    c.eq(await pg.locator('[data-key=look] [data-act=fa]').count(), 5, 'five Arabic fonts')
    c.eq(await pg.locator('[data-key=look] #fs-range').count(), 1, 'text size slider')
    shots = {}
    for v, theme, pal, bg in [('indigo', 'dark', 'indigo', '#0E1130'), ('sand', 'light', 'sand', '#F5EFE3'), ('black', 'dark', 'black', '#000000'), ('dark', 'dark', None, '#0C1928'), ('light', 'light', None, '#F4F7FA')]:
        await pg.locator(f'[data-key=look] [data-act=look][data-v={v}]').click(); await pg.wait_for_timeout(700)
        got = await pg.evaluate("[document.documentElement.dataset.theme, document.documentElement.dataset.palette||null, getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toUpperCase()]")
        c.eq(got[0], theme, f'{v}: base theme'); c.eq(got[1], pal, f'{v}: palette'); c.eq(got[2], bg, f'{v}: page colour')
        await card.screenshot(path=f'/tmp/look-{v}.png')
    await pg.locator('[data-key=look] [data-act=fa][data-v=cairo]').click(); await pg.wait_for_timeout(500)
    c.ok('Cairo' in await pg.evaluate("getComputedStyle(document.body).fontFamily"), 'Arabic font switches to Cairo')
    await pg.locator('#fs-range').focus(); await pg.keyboard.press('End'); await pg.wait_for_timeout(500)
    c.eq(await pg.evaluate("document.documentElement.dataset.fs"), 'xxl', 'largest text size')
    await pg.locator('[data-key=look] [data-act=look][data-v=indigo]').click(); await pg.wait_for_timeout(500)
    await pg.reload(); await pg.wait_for_timeout(2600)
    c.eq(await pg.evaluate("[document.documentElement.dataset.palette, document.documentElement.dataset.fa, document.documentElement.dataset.fs]"), ['indigo', 'cairo', 'xxl'], 'choices survive a reload')
    small = await pg.evaluate("[...document.querySelectorAll('[data-key=look] button')].filter(e=>e.getBoundingClientRect().height<40).length")
    c.eq(small, 0, 'no small touch targets in the appearance card')
    await pg.locator('[data-key=look] [data-act=look][data-v=auto]').click(); await pg.wait_for_timeout(600)
    c.eq(await pg.evaluate("document.documentElement.dataset.palette||null"), None, 'device theme clears the palette')
    # collapsible cards: by default only the first card is open; a tap opens another and it is remembered
    await pg.evaluate("localStorage.setItem('ph.fold','{}')"); await pg.reload(); await pg.wait_for_timeout(2600)
    c.eq(await pg.locator('[data-key=look].folded').count(), 0, 'appearance card starts open')
    c.eq(await pg.locator('[data-key=notif].folded').count(), 1, 'notifications card starts closed')
    await pg.click('[data-act=fold][data-v=notif]'); await pg.wait_for_timeout(500)
    c.eq(await pg.locator('[data-key=notif].folded').count(), 0, 'tapping the title opens it')
    c.eq(await pg.locator('[data-act=fold][data-v=notif]').get_attribute('aria-expanded'), 'true', 'aria-expanded follows')
    await pg.screenshot(path='/tmp/settings-fold.png')
    c.eq(errs, [], 'no console errors')
